import { randomInt } from "crypto";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { licenseKeys, licenseSettings, orders, products, type LicenseKey } from "@shared/schema";

// Licence keys: one per purchased item, for products whose seller turned them on.
//
// Rules, enforced here:
//   - a key is issued only for a paid order, and only once per purchased item
//   - a key stops being valid when the seller revokes it or the order is refunded
//   - a check never reveals who bought it

// No 0/O, 1/I/L: keys get read aloud and typed by hand.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const GROUPS = 5;
const GROUP_LENGTH = 5;
export const LICENSE_KEY_PATTERN = /^[A-HJKMNP-Z2-9]{5}(-[A-HJKMNP-Z2-9]{5}){4}$/;

export function generateLicenseKey(): string {
  const groups: string[] = [];
  for (let g = 0; g < GROUPS; g++) {
    let group = "";
    for (let i = 0; i < GROUP_LENGTH; i++) group += ALPHABET[randomInt(ALPHABET.length)];
    groups.push(group);
  }
  return groups.join("-");
}

/** Accepts what people actually paste: lower case, spaces, missing dashes. */
export function normalizeLicenseKey(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 80) return null;
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length !== GROUPS * GROUP_LENGTH) return null;
  const key = raw.match(/.{5}/g)!.join("-");
  return LICENSE_KEY_PATTERN.test(key) ? key : null;
}

/** Orders that still count as paid for. A partial refund keeps the licence. */
const PAID = new Set(["COMPLETED", "PARTIALLY_REFUNDED"]);

export type LicenseVerdict =
  | { valid: true; productId: string; issuedAt: Date }
  | { valid: false; reason: "not_found" | "wrong_product" | "revoked" | "refunded" };

/** The decision, separate from the database so it can be tested on its own. */
export function judgeLicense(
  row: { productId: string; revokedAt: Date | null; createdAt: Date; orderStatus: string } | null,
  expectedProductId?: string,
): LicenseVerdict {
  if (!row) return { valid: false, reason: "not_found" };
  if (expectedProductId && row.productId !== expectedProductId) return { valid: false, reason: "wrong_product" };
  if (row.revokedAt) return { valid: false, reason: "revoked" };
  if (!PAID.has(row.orderStatus)) return { valid: false, reason: "refunded" };
  return { valid: true, productId: row.productId, issuedAt: row.createdAt };
}

/** True when the 0036 tables are not there yet. Callers then act as if keys are off. */
function tablesMissing(err: unknown): boolean {
  const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = e?.code ?? e?.cause?.code;
  const message = `${e?.message ?? ""} ${e?.cause?.message ?? ""}`;
  return code === "42P01" || /relation "license_(keys|settings)" does not exist/.test(message);
}

export async function licenseKeysEnabled(productId: string): Promise<boolean> {
  try {
    const [row] = await db.select().from(licenseSettings).where(eq(licenseSettings.productId, productId));
    return !!row?.enabled;
  } catch (err) {
    if (tablesMissing(err)) return false;
    throw err;
  }
}

export async function setLicenseKeysEnabled(productId: string, enabled: boolean): Promise<void> {
  await db
    .insert(licenseSettings)
    .values({ productId, enabled })
    .onConflictDoUpdate({ target: licenseSettings.productId, set: { enabled, updatedAt: new Date() } });
}

export async function licenseKeyCount(productId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(licenseKeys).where(eq(licenseKeys.productId, productId));
  return Number(row?.n ?? 0);
}

/**
 * The key for one purchased item, created on first ask. Returns null when the
 * product does not issue keys or the order is not paid for. Safe to call twice
 * at once: the unique index on the item keeps a single key.
 */
export async function licenseKeyForItem(item: {
  orderItemId: string;
  orderId: string;
  productId: string;
  storeId: string;
  orderStatus: string;
}): Promise<string | null> {
  if (!PAID.has(item.orderStatus)) return null;
  try {
    const find = async (): Promise<LicenseKey | undefined> =>
      (await db.select().from(licenseKeys).where(eq(licenseKeys.orderItemId, item.orderItemId)))[0];

    const existing = await find();
    // A key already handed out stays visible even if the seller later turns keys off.
    if (existing) return existing.revokedAt ? null : existing.licenseKey;
    if (!(await licenseKeysEnabled(item.productId))) return null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const inserted = await db
        .insert(licenseKeys)
        .values({
          licenseKey: generateLicenseKey(),
          orderId: item.orderId,
          orderItemId: item.orderItemId,
          productId: item.productId,
          storeId: item.storeId,
        })
        .onConflictDoNothing()
        .returning();
      if (inserted[0]) return inserted[0].licenseKey;
      // Nothing inserted: either another request made this item's key, or the
      // random key collided with an existing one (then try again).
      const now = await find();
      if (now) return now.revokedAt ? null : now.licenseKey;
    }
    return null;
  } catch (err) {
    if (tablesMissing(err)) return null;
    throw err;
  }
}

/** Looks a key up, records the check, and returns the verdict with the product's title. */
export async function checkLicenseKey(
  input: unknown,
  expectedProductId?: string,
): Promise<LicenseVerdict & { productTitle?: string }> {
  const key = normalizeLicenseKey(input);
  if (!key) return { valid: false, reason: "not_found" };
  try {
    const [row] = await db
      .select({
        id: licenseKeys.id,
        productId: licenseKeys.productId,
        revokedAt: licenseKeys.revokedAt,
        createdAt: licenseKeys.createdAt,
        orderStatus: orders.status,
        productTitle: products.title,
      })
      .from(licenseKeys)
      .innerJoin(orders, eq(orders.id, licenseKeys.orderId))
      .innerJoin(products, eq(products.id, licenseKeys.productId))
      .where(eq(licenseKeys.licenseKey, key));
    const verdict = judgeLicense(row ?? null, expectedProductId);
    if (row) {
      await db
        .update(licenseKeys)
        .set({ checkCount: sql`${licenseKeys.checkCount} + 1`, lastCheckedAt: new Date() })
        .where(eq(licenseKeys.id, row.id));
    }
    return verdict.valid ? { ...verdict, productTitle: row!.productTitle } : verdict;
  } catch (err) {
    if (tablesMissing(err)) return { valid: false, reason: "not_found" };
    throw err;
  }
}

/** Seller's list of keys for one product, newest first. */
export async function listLicenseKeys(productId: string, limit = 200) {
  return db
    .select({
      id: licenseKeys.id,
      licenseKey: licenseKeys.licenseKey,
      orderId: licenseKeys.orderId,
      buyerEmail: orders.buyerEmail,
      orderStatus: orders.status,
      revokedAt: licenseKeys.revokedAt,
      checkCount: licenseKeys.checkCount,
      lastCheckedAt: licenseKeys.lastCheckedAt,
      createdAt: licenseKeys.createdAt,
    })
    .from(licenseKeys)
    .innerJoin(orders, eq(orders.id, licenseKeys.orderId))
    .where(eq(licenseKeys.productId, productId))
    .orderBy(sql`${licenseKeys.createdAt} desc`)
    .limit(limit);
}

/** Seller ends one key. Returns false when it is not theirs or already ended. */
export async function revokeLicenseKey(id: string, productId: string): Promise<boolean> {
  const rows = await db
    .update(licenseKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(licenseKeys.id, id), eq(licenseKeys.productId, productId), isNull(licenseKeys.revokedAt)))
    .returning({ id: licenseKeys.id });
  return rows.length > 0;
}
