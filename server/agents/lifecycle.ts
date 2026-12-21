import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { agents, customerTouches } from "@shared/schema";
import { isMarketingOptedOut } from "../lib/marketing-email";
import { emitAgentEvent } from "./events";

// Customer lifecycle planning for the growth agent.
//
// A sweep looks at each store with the growth agent ON, finds past customers
// who are at a moment worth a personal note, and plans ONE contact ("touch")
// for each. The agent then decides what to write, or to write nothing.
//
// Contact limits, enforced here and by the database:
//   - at most one touch per customer per store per calendar month (unique index)
//   - never within 30 days of the previous touch
//   - never to someone who unsubscribed (checked here and again at send time)
//   - at most MAX_PER_SWEEP new touches per store per sweep

export type LifecycleKind = "next_step" | "winback";

export const MAX_PER_SWEEP = 20;
export const TRIGGER = "customer.lifecycle_due";

/**
 * Which moment a customer is at, from days since their last completed order.
 *   14–27 days   next_step  they have had time to use what they bought
 *   60–89 days   winback    they have gone quiet
 * The windows are wide so a customer is still picked up if a sweep is missed.
 */
export function lifecycleKind(daysSinceLastOrder: number): LifecycleKind | null {
  if (daysSinceLastOrder >= 14 && daysSinceLastOrder < 28) return "next_step";
  if (daysSinceLastOrder >= 60 && daysSinceLastOrder < 90) return "winback";
  return null;
}

// ISO text cast to timestamp: independent of the driver's Date/timezone handling.
const ago = (now: Date, days: number) => sql`${new Date(now.getTime() - days * 86_400_000).toISOString()}::timestamp`;

export const periodOf = (d: Date) => d.toISOString().slice(0, 7);

/** Plan this store's touches and wake the agent for each. Returns how many were planned. */
export async function planTouches(
  storeId: string,
  now = new Date(),
  limit = MAX_PER_SWEEP,
  emit: (storeId: string, type: string, ref: string) => Promise<void> = emitAgentEvent,
): Promise<number> {
  // Contacts that never went out (e.g. an approval nobody answered) expire, so
  // a stale draft can't be sent weeks later.
  await db
    .update(customerTouches)
    .set({ status: "skipped", note: "Expired without being sent." })
    .where(and(eq(customerTouches.storeId, storeId), eq(customerTouches.status, "queued"), lt(customerTouches.createdAt, new Date(now.getTime() - 14 * 86_400_000))));

  const due = await db.execute(sql`
    SELECT c.email, c.last_at AS "lastAt"
    FROM (
      SELECT lower(buyer_email) AS email, max(created_at) AS last_at
      FROM orders
      WHERE store_id = ${storeId} AND status = 'COMPLETED' AND deleted_at IS NULL
        AND buyer_email <> 'pending@checkout.com'
      GROUP BY 1
    ) c
    WHERE (
        (c.last_at <= ${ago(now, 14)} AND c.last_at > ${ago(now, 28)})
     OR (c.last_at <= ${ago(now, 60)} AND c.last_at > ${ago(now, 90)})
    )
    AND NOT EXISTS (
      SELECT 1 FROM customer_touches t
      WHERE t.store_id = ${storeId} AND t.email = c.email
        AND (t.created_at > ${ago(now, 30)} OR t.period = ${periodOf(now)})
    )
    ORDER BY c.last_at DESC
    LIMIT ${limit * 2}
  `);

  let planned = 0;
  for (const row of due.rows as { email: string; lastAt: string | Date }[]) {
    if (planned >= limit) break;
    const days = Math.floor((now.getTime() - new Date(row.lastAt).getTime()) / 86_400_000);
    const kind = lifecycleKind(days);
    if (!kind) continue;
    if (await isMarketingOptedOut(row.email, storeId)) continue;

    const [touch] = await db
      .insert(customerTouches)
      .values({ storeId, email: row.email, kind, period: periodOf(now) })
      .onConflictDoNothing()
      .returning({ id: customerTouches.id });
    if (!touch) continue; // another sweep planned it first
    planned++;
    await emit(storeId, TRIGGER, touch.id);
  }
  return planned;
}

/** The scheduled job: every store whose growth agent is switched on. */
export async function runLifecycleSweep(now = new Date()): Promise<{ stores: number; planned: number }> {
  const enabled = await db.select({ storeId: agents.storeId }).from(agents).where(and(eq(agents.kind, "growth"), eq(agents.enabled, true)));
  let planned = 0;
  for (const { storeId } of enabled) {
    try {
      planned += await planTouches(storeId, now);
    } catch (err) {
      console.error(`[growth] sweep failed for store ${storeId}:`, (err as Error).message);
    }
  }
  return { stores: enabled.length, planned };
}

/** Mark a touch that will not be sent. No-op once it has been sent or closed. */
export async function closeTouch(touchId: string, note: string): Promise<void> {
  await db
    .update(customerTouches)
    .set({ status: "skipped", note: note.slice(0, 500) })
    .where(and(eq(customerTouches.id, touchId), eq(customerTouches.status, "queued")));
}
