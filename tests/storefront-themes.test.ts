import { describe, it, expect } from "vitest";
import { themes } from "../client/src/components/storefront/themes";
import { buildDemoStorefront } from "../client/src/components/dashboard/demo-storefront";
import { VALID_TEMPLATES } from "../server/ai/launcher";

describe("storefront themes registry", () => {
  it("matches VALID_TEMPLATES exactly (all 16 themes in parity)", () => {
    const registeredKeys = Object.keys(themes).sort();
    const expectedKeys = [...VALID_TEMPLATES].sort();
    expect(registeredKeys).toEqual(expectedKeys);
    expect(registeredKeys).toHaveLength(16);
  });

  it("produces valid colors and CSS for dark/light modes and custom accents", () => {
    for (const [key, theme] of Object.entries(themes)) {
      expect(theme.id).toBe(key);
      expect(theme.name.length).toBeGreaterThan(0);

      for (const mode of ["dark", "light"] as const) {
        for (const accent of [null, "#ff5500"]) {
          const c = theme.colors(mode, accent);
          expect(c.bg.length).toBeGreaterThan(0);
          expect(c.text.length).toBeGreaterThan(0);
          expect(c.accent.length).toBeGreaterThan(0);
          expect(c.card.length).toBeGreaterThan(0);
          expect(c.btnGradient.length).toBeGreaterThan(0);

          const css = theme.css(c, mode);
          expect(typeof css).toBe("string");
          expect(css.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("respects custom accent color overrides across new themes", () => {
    for (const key of ["paper", "bento", "academy", "atelier", "zine"]) {
      const theme = themes[key];
      expect(theme).toBeDefined();
      expect(theme.colors("light", "#123456").accent).toBe("#123456");
      expect(theme.colors("dark", "#abcdef").accent).toBe("#abcdef");
    }
  });
});

describe("buildDemoStorefront", () => {
  it("matches StoreTestimonial, StoreReview, StoreFaq, and Product runtime contracts", () => {
    const demo = buildDemoStorefront("Acme Studio", "paper");
    expect(demo.store.name).toBe("Acme Studio");
    expect(demo.store.templateKey).toBe("paper");

    expect(demo.testimonials.length).toBeGreaterThan(0);
    for (const t of demo.testimonials) {
      expect(typeof t.name).toBe("string");
      expect(t.name.length).toBeGreaterThan(0);
      expect(typeof t.quote).toBe("string");
      expect(t.quote.length).toBeGreaterThan(0);
    }

    expect(demo.reviews.length).toBeGreaterThan(0);
    for (const r of demo.reviews as Array<typeof demo.reviews[number] & { customerName?: string }>) {
      expect(typeof r.content).toBe("string");
      expect(r.content.length).toBeGreaterThan(0);
      expect(typeof r.customerName).toBe("string");
      expect(r.customerName!.length).toBeGreaterThan(0);
      expect(r.rating).toBeGreaterThanOrEqual(1);
      expect(r.rating).toBeLessThanOrEqual(5);
    }

    expect(demo.faqs.length).toBeGreaterThan(0);
    for (const f of demo.faqs) {
      expect(typeof f.question).toBe("string");
      expect(f.question.length).toBeGreaterThan(0);
      expect(typeof f.answer).toBe("string");
      expect(f.answer.length).toBeGreaterThan(0);
    }

    expect(demo.products.length).toBeGreaterThan(0);
    for (const p of demo.products) {
      expect(p.id.length).toBeGreaterThan(0);
      expect(p.title.length).toBeGreaterThan(0);
    }
    expect(demo.products.some((p) => Boolean(p.billingInterval))).toBe(true);

    expect(demo.bundles.length).toBeGreaterThan(0);
    const b = demo.bundles[0];
    const regularTotal = b.products.reduce((sum, p) => sum + p.priceCents, 0);
    expect(regularTotal).toBeGreaterThan(b.priceCents);
  });
});
