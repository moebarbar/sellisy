import { describe, it, expect } from "vitest";
import { storeProductGate } from "../server/lib/store-product-gate";

const own = { source: "USER", ownerId: "me", requiredTier: null, productType: "ebook" };
const library = { source: "PLATFORM", ownerId: null, requiredTier: "basic", productType: "ebook" };

describe("adding a product to a store", () => {
  it("every plan can list its own products, including Starter", () => {
    for (const tier of ["basic", "pro", "max"] as const) expect(storeProductGate(own, "me", tier)).toEqual({ ok: true });
  });

  it("nobody can list another seller's product", () => {
    for (const tier of ["basic", "pro", "max"] as const) {
      expect(storeProductGate(own, "someone-else", tier)).toMatchObject({ ok: false, status: 404 });
    }
    expect(storeProductGate({ ...own, ownerId: null }, "me", "max")).toMatchObject({ ok: false, status: 404 });
  });

  it("library products need a plan that includes imports, and the product's tier", () => {
    expect(storeProductGate(library, "me", "basic")).toMatchObject({ ok: false, status: 403 });
    expect(storeProductGate(library, "me", "pro")).toEqual({ ok: true });
    expect(storeProductGate({ ...library, requiredTier: "max" }, "me", "pro")).toMatchObject({ ok: false, status: 403 });
    expect(storeProductGate({ ...library, requiredTier: "max" }, "me", "max")).toEqual({ ok: true });
  });

  it("software stays limited to the top plan, own or library", () => {
    expect(storeProductGate({ ...own, productType: "software" }, "me", "pro")).toMatchObject({ ok: false, status: 403 });
    expect(storeProductGate({ ...own, productType: "software" }, "me", "max")).toEqual({ ok: true });
  });
});
