import { describe, it, expect, beforeEach, vi } from "vitest";

// Minimal browser stand-ins; the consent module only needs these.
const store = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();
beforeEach(() => {
  store.clear();
  listeners.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal("CustomEvent", class { constructor(public type: string) {} });
  vi.stubGlobal("window", {
    addEventListener: (t: string, fn: () => void) => (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(fn),
    removeEventListener: (t: string, fn: () => void) => listeners.get(t)?.delete(fn),
    dispatchEvent: (e: { type: string }) => listeners.get(e.type)?.forEach((fn) => fn()),
  });
  vi.stubGlobal("navigator", {});
});

import { analyticsAllowed, getConsent, onConsentChange, setConsent } from "../client/src/lib/consent";

describe("tracking consent", () => {
  it("is OFF until the visitor decides", () => {
    expect(getConsent()).toBeNull();
    expect(analyticsAllowed()).toBe(false);
  });

  it("turns on only after an explicit yes, and stores the choice", () => {
    setConsent(true);
    expect(analyticsAllowed()).toBe(true);
    expect(getConsent()).toMatchObject({ analytics: true, version: 1 });
  });

  it("can be revoked", () => {
    setConsent(true);
    setConsent(false);
    expect(analyticsAllowed()).toBe(false);
  });

  it("stays OFF under Global Privacy Control even after a stored yes", () => {
    setConsent(true);
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    expect(analyticsAllowed()).toBe(false);
  });

  it("treats a corrupted stored value as no consent", () => {
    store.set("sellisy_consent", "{not json");
    expect(analyticsAllowed()).toBe(false);
  });

  it("notifies listeners when the choice changes, until they unsubscribe", () => {
    const fn = vi.fn();
    const off = onConsentChange(fn);
    setConsent(true);
    off();
    setConsent(false);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
