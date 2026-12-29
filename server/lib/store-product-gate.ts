import { PLAN_FEATURES, canAccessTier, type PlanTier } from "@shared/schema";

// Who may add which product to a store.
//
//   - A library product (source PLATFORM) needs a plan that includes library
//     imports, and the product's own tier.
//   - Any other product can only be added by the seller who owns it. The plan
//     does not matter: every plan may sell its own products.

type ProductLike = { source: string; ownerId: string | null; requiredTier?: string | null; productType?: string | null };

export type GateResult = { ok: true } | { ok: false; status: 403 | 404; message: string };

export function storeProductGate(product: ProductLike, userId: string, tier: PlanTier): GateResult {
  const isLibrary = product.source === "PLATFORM";

  // Not yours and not from the library: answer as if it does not exist.
  if (!isLibrary && product.ownerId !== userId) return { ok: false, status: 404, message: "Product not found" };

  if (isLibrary) {
    if (!PLAN_FEATURES[tier].importProducts) {
      return { ok: false, status: 403, message: "Library imports require a Growth plan or higher. Upgrade to import products from the Sellisy library." };
    }
    if (product.requiredTier && product.requiredTier !== "basic" && !canAccessTier(tier, product.requiredTier as PlanTier)) {
      return { ok: false, status: 403, message: `This product requires a ${product.requiredTier} plan or higher. Upgrade to access it.` };
    }
  }

  if (product.productType === "software" && !PLAN_FEATURES[tier].sellSoftware) {
    return { ok: false, status: 403, message: "Software products require a max plan. Upgrade to sell software." };
  }
  return { ok: true };
}
