import { describe, it, expect } from "vitest";
import { themes } from "../client/src/components/storefront/themes";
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
