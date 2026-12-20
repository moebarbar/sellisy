import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { legalOrigin } from "@/lib/legal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { checkAgeAttestation, MIN_AGE, type AgeAttestation } from "@shared/age";

// COPPA neutral age screen.
//
// Asks for birth MONTH + YEAR with no default selected and no hint of the
// cut-off (FTC guidance: a neutral screen, not "are you 13+?"). The answer is
// re-validated by the server on every request that creates an account or
// collects an email; this component only gathers it.
//
// - Passing answer: cached on this device so a buyer isn't asked on every
//   click. Sent as `ageAttestation` with each gated request.
// - Failing answer: the device is marked blocked so the visitor can't just
//   pick a different year (FTC: prevent back-button retries). Nothing is sent
//   to the server.

const ATTEST_KEY = "sellisy_age_attestation";
const BLOCK_KEY = "sellisy_age_blocked";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Attestation previously given on this device, if it still passes. */
export function getStoredAgeAttestation(): AgeAttestation | null {
  return readStored();
}

function readStored(): AgeAttestation | null {
  try {
    const raw = localStorage.getItem(ATTEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return checkAgeAttestation(parsed).ok ? parsed : null;
  } catch {
    return null;
  }
}

export function isAgeBlocked(): boolean {
  try { return localStorage.getItem(BLOCK_KEY) === "1"; } catch { return false; }
}

function markBlocked() {
  try {
    localStorage.setItem(BLOCK_KEY, "1");
    localStorage.removeItem(ATTEST_KEY);
  } catch { /* storage unavailable — the server still refuses */ }
}

function store(a: AgeAttestation) {
  try { localStorage.setItem(ATTEST_KEY, JSON.stringify(a)); } catch { /* fine */ }
}

/** Inline neutral form. Calls onPass / onFail; never reveals the threshold up front. */
export function AgeScreenForm({
  onPass,
  onFail,
  submitLabel = "Continue",
}: {
  onPass: (a: AgeAttestation) => void;
  onFail?: (a: AgeAttestation) => void;
  submitLabel?: string;
}) {
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [blocked, setBlocked] = useState(isAgeBlocked());
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 101 }, (_, i) => thisYear - i);

  if (blocked) return <UnderAgeNotice />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = { birthYear: Number(year), birthMonth: Number(month) };
    if (!month || !year) return;
    if (checkAgeAttestation(a).ok) {
      store(a);
      onPass(a);
    } else {
      markBlocked();
      setBlocked(true);
      onFail?.(a);
    }
  };

  const selectCls = "flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground";
  return (
    <form onSubmit={submit} className="space-y-3" data-testid="form-age-screen">
      <p className="text-sm text-muted-foreground">What is your date of birth?</p>
      <div className="flex gap-2">
        <select aria-label="Birth month" className={selectCls} value={month} onChange={(e) => setMonth(e.target.value)} required data-testid="select-birth-month">
          <option value="" disabled>Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select aria-label="Birth year" className={selectCls} value={year} onChange={(e) => setYear(e.target.value)} required data-testid="select-birth-year">
          <option value="" disabled>Year</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <Button type="submit" className="w-full" disabled={!month || !year} data-testid="button-age-continue">{submitLabel}</Button>
      <p className="text-xs text-muted-foreground">
        We use this only to confirm eligibility and don't store your birth date. See our{" "}
        <a href={`${legalOrigin()}/privacy`} target="_blank" rel="noopener noreferrer" className="underline">Privacy Policy</a>.
      </p>
    </form>
  );
}

export function UnderAgeNotice() {
  return (
    <div className="space-y-2 text-center" data-testid="text-under-age">
      <p className="font-semibold text-foreground">Sorry, you can't continue.</p>
      <p className="text-sm text-muted-foreground">
        You must be at least {MIN_AGE} years old to create an account, make a purchase, or share your email here.
        We haven't saved any of your information.
      </p>
    </div>
  );
}

type Ctx = { ensureAge: () => Promise<AgeAttestation | null> };

const AgeGateContext = createContext<Ctx>({
  // No provider (e.g. SSR prerender): nothing interactive runs there.
  ensureAge: async () => readStored(),
});

/** Mount once near the app root. */
export function AgeGateProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const resolver = useRef<((a: AgeAttestation | null) => void) | null>(null);
  const pending = useRef<Promise<AgeAttestation | null> | null>(null);

  const settle = (a: AgeAttestation | null) => {
    resolver.current?.(a);
    resolver.current = null;
    pending.current = null;
  };

  const ensureAge = useCallback(async () => {
    const stored = readStored();
    if (stored) return stored;
    // A second call while the dialog is open (fast double click, two forms)
    // shares the same answer instead of orphaning the first caller.
    if (pending.current) return pending.current;
    pending.current = new Promise<AgeAttestation | null>((resolve) => {
      resolver.current = resolve;
      setOpen(true);
    });
    return pending.current;
  }, []);

  return (
    <AgeGateContext.Provider value={{ ensureAge }}>
      {children}
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) settle(null); // dismissed = not confirmed
        }}
      >
        <DialogContent className="max-w-sm" data-testid="dialog-age-gate">
          <DialogHeader>
            <DialogTitle>Before you continue</DialogTitle>
            <DialogDescription>Please confirm your date of birth.</DialogDescription>
          </DialogHeader>
          <AgeScreenForm
            onPass={(a) => { settle(a); setOpen(false); }}
            onFail={() => settle(null)}
          />
        </DialogContent>
      </Dialog>
    </AgeGateContext.Provider>
  );
}

/**
 * Returns `ensureAge()`: resolves to the attestation to send as
 * `ageAttestation` in the request body, or null if the visitor is under age
 * or dismissed the screen (caller must then abort without sending anything).
 */
export function useAgeGate() {
  return useContext(AgeGateContext);
}
