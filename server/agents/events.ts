import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../db";
import { agentRuns, agents } from "@shared/schema";
import { agentsForTrigger } from "./catalog";

// The event bus entry point. Call emitAgentEvent() wherever something happens
// in a store; every ENABLED agent listening for that event gets a run.
//
// Runs go through the BullMQ "agent-run" queue when Redis is configured, and
// fall back to running in-process otherwise (local dev).

export async function emitAgentEvent(storeId: string, type: string, ref?: string): Promise<void> {
  const kinds = agentsForTrigger(type).map((a) => a.kind);
  if (kinds.length === 0) return;

  // Opportunistic cleanup of anything a crash or deploy left unfinished.
  import("./runner").then(({ sweepStaleAgentWork }) => sweepStaleAgentWork()).catch(() => {});

  // Per-store ceiling on agent runs (60 an hour), whatever the trigger.
  const [recent] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(and(eq(agentRuns.storeId, storeId), gte(agentRuns.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
  if ((recent?.n ?? 0) >= 60) {
    console.warn(`[agents] store ${storeId} hit the hourly run ceiling; event ${type} not dispatched`);
    return;
  }

  const listening = (
    await db.select().from(agents).where(and(eq(agents.storeId, storeId), eq(agents.enabled, true)))
  ).filter((a) => kinds.includes(a.kind));

  for (const agent of listening) {
    const [run] = await db
      .insert(agentRuns)
      .values({ agentId: agent.id, storeId, triggerType: type, triggerRef: ref ?? null })
      .returning({ id: agentRuns.id });
    await dispatch(run.id);
  }
}

async function dispatch(runId: string) {
  if (process.env.REDIS_URL) {
    const { agentRunQueue } = await import("../queue/queues");
    // jobId = runId: re-emitting can never run the same run twice.
    await agentRunQueue.add("run", { runId }, { jobId: `agent-run-${runId}` });
    return;
  }
  const { processAgentRun } = await import("./runner");
  setImmediate(() => {
    processAgentRun(runId).catch((err) => console.error("[agents] inline run failed:", err?.message));
  });
}
