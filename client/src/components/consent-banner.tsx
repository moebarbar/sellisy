import { useEffect, useState } from "react";
import { getConsent, hasGlobalPrivacyControl, OPEN_EVENT, setConsent } from "@/lib/consent";

// Opt-in consent prompt. "Decline" and "Allow" have equal weight, nothing is
// pre-selected, and dismissing without choosing leaves tracking OFF.
//
// autoPrompt: show on first visit when no choice is stored (used on pages that
// actually have optional tracking). Everywhere else it only opens from the
// footer's "Cookie settings" link, where the choice can be changed or revoked.
export function ConsentBanner({ autoPrompt = false }: { autoPrompt?: boolean }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<boolean | null>(null);

  useEffect(() => {
    const stored = getConsent();
    setCurrent(stored ? stored.analytics : null);
    if (autoPrompt && !stored && !hasGlobalPrivacyControl()) setOpen(true);
    const onOpen = () => { setCurrent(getConsent()?.analytics ?? null); setOpen(true); };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [autoPrompt]);

  if (!open) return null;

  const choose = (analytics: boolean) => {
    const wasOn = current === true;
    setConsent(analytics);
    setOpen(false);
    // Revoking can't unload a script that already ran; reload so the page
    // comes back without it.
    if (wasOn && !analytics) window.location.reload();
  };

  const gpc = hasGlobalPrivacyControl();
  const btn: React.CSSProperties = {
    flex: 1, padding: "10px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer",
    border: "1px solid rgba(250,250,245,0.35)", background: "transparent", color: "#FAFAF5",
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and tracking settings"
      data-testid="consent-banner"
      style={{
        position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 60, maxWidth: 520, marginLeft: "auto",
        background: "#0b0b0b", color: "#FAFAF5", border: "1px solid rgba(250,250,245,0.14)",
        borderRadius: 12, padding: 18, boxShadow: "0 20px 60px rgba(0,0,0,0.6)", fontFamily: "'DM Sans', system-ui, sans-serif",
      }}
    >
      <p style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Optional marketing analytics</p>
      <p style={{ margin: "8px 0 14px", fontSize: 13, lineHeight: 1.55, color: "rgba(250,250,245,0.72)" }}>
        We'd like to use a marketing-analytics pixel from Analyio on this page to learn which ads and links bring
        visitors here. It is off unless you allow it. Sign-in and checkout cookies are essential and always on.{" "}
        <a href="/privacy" style={{ color: "#F5E642", textDecoration: "underline" }}>Privacy Policy</a>
      </p>
      {gpc && (
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "rgba(250,250,245,0.6)" }}>
          Your browser sends a Global Privacy Control signal, so analytics stays off.
        </p>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" style={btn} onClick={() => choose(false)} data-testid="button-consent-decline">
          Decline
        </button>
        <button type="button" style={btn} disabled={gpc} onClick={() => choose(true)} data-testid="button-consent-allow">
          Allow
        </button>
      </div>
      {current !== null && (
        <p style={{ margin: "10px 0 0", fontSize: 11, color: "rgba(250,250,245,0.5)" }} data-testid="text-consent-current">
          Current choice: {current ? "allowed" : "declined"}
        </p>
      )}
    </div>
  );
}
