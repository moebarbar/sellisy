// Tracking consent: opt-in, stored, revocable.
//
// Nothing non-essential (marketing pixels, session recording, heatmaps) may
// load until the visitor has said yes. "No answer yet" is treated as NO. The
// choice is stored on the device and can be changed at any time from the
// "Cookie settings" link in the footer.
//
// A browser sending Global Privacy Control is treated as a standing "no"
// (CCPA/CPRA opt-out signal) and is never prompted.

const KEY = "sellisy_consent";
const EVENT = "sellisy:consent-changed";
export const OPEN_EVENT = "sellisy:open-consent";

export type Consent = { analytics: boolean; decidedAt: string; version: 1 };

export function hasGlobalPrivacyControl(): boolean {
  return typeof navigator !== "undefined" && (navigator as any).globalPrivacyControl === true;
}

/** The stored choice, or null when the visitor has not decided. */
export function getConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    return c && typeof c.analytics === "boolean" ? c : null;
  } catch {
    return null;
  }
}

/** True only after an explicit yes (and never under Global Privacy Control). */
export function analyticsAllowed(): boolean {
  if (hasGlobalPrivacyControl()) return false;
  return getConsent()?.analytics === true;
}

export function setConsent(analytics: boolean): void {
  const c: Consent = { analytics, decidedAt: new Date().toISOString(), version: 1 };
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage blocked: stays "no" */ }
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function onConsentChange(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

export function openConsentSettings(): void {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
}
