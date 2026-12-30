import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { storage } from "../storage";
import { isAuthenticated } from "../replit_integrations/auth";
import { getUserId } from "./_helpers";
import {
  checkLicenseKey,
  licenseKeyCount,
  licenseKeysEnabled,
  listLicenseKeys,
  revokeLicenseKey,
  setLicenseKeysEnabled,
} from "../lib/license-keys";

export const licensesRouter = Router();

async function ownedProduct(req: any, res: any) {
  const product = await storage.getProductById(req.params.id as string);
  if (!product || product.ownerId !== getUserId(req)) {
    res.status(404).json({ message: "Product not found" });
    return null;
  }
  return product;
}

licensesRouter.get("/api/products/:id/license-keys", isAuthenticated, async (req, res) => {
  const product = await ownedProduct(req, res);
  if (!product) return;
  try {
    const [enabled, issued, keys] = await Promise.all([
      licenseKeysEnabled(product.id),
      licenseKeyCount(product.id),
      listLicenseKeys(product.id),
    ]);
    res.json({ ready: true, enabled, issued, keys });
  } catch (err: any) {
    // Tables from migration 0036 are not there yet.
    console.error("[licenses] list failed:", err?.message);
    res.json({ ready: false, enabled: false, issued: 0, keys: [] });
  }
});

licensesRouter.put("/api/products/:id/license-keys", isAuthenticated, async (req, res) => {
  const product = await ownedProduct(req, res);
  if (!product) return;
  const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid data" });
  try {
    await setLicenseKeysEnabled(product.id, parsed.data.enabled);
    res.json({ enabled: parsed.data.enabled });
  } catch (err: any) {
    console.error("[licenses] save failed:", err?.message);
    res.status(503).json({ message: "Licence keys are not set up on this server yet." });
  }
});

licensesRouter.post("/api/products/:id/license-keys/:keyId/revoke", isAuthenticated, async (req, res) => {
  const product = await ownedProduct(req, res);
  if (!product) return;
  const done = await revokeLicenseKey(req.params.keyId as string, product.id);
  if (!done) return res.status(404).json({ message: "Key not found or already revoked" });
  res.json({ ok: true });
});

// Public: the seller's own app or site calls this to check a buyer's key.
// It never returns who bought it. Limited per address so keys can't be guessed
// at speed (a key has 31^25 possibilities, so guessing is not practical anyway).
const validateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { valid: false, reason: "rate_limited" },
  standardHeaders: true,
  legacyHeaders: false,
});

licensesRouter.post("/api/licenses/validate", validateLimiter, async (req, res) => {
  const parsed = z
    .object({ key: z.string().min(1).max(80), productId: z.string().max(64).optional() })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ valid: false, reason: "bad_request" });
  const verdict = await checkLicenseKey(parsed.data.key, parsed.data.productId);
  // Let apps running in a browser or desktop shell call this directly.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.json(verdict);
});
