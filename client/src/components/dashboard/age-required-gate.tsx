import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useClerk } from "@clerk/react";
import { AgeScreenForm, UnderAgeNotice, isAgeBlocked } from "@/components/age-gate";
import { Button } from "@/components/ui/button";
import type { AgeAttestation } from "@shared/age";

// Catches Clerk identities that reached the dashboard WITHOUT passing the
// sign-up age screen (e.g. "Continue with Google" from the sign-in tab, which
// Clerk can turn into a new account). The server refuses to create their
// local account (403 AGE_REQUIRED) until /api/auth/verify-age passes.
export function AgeRequiredGate({ children }: { children: ReactNode }) {
  const clerk = useClerk();
  const [state, setState] = useState<"idle" | "saving" | "refused" | "error">("idle");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/auth/user", "age-status"],
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const res = await fetch("/api/auth/user", { credentials: "include" });
      if (res.status !== 403) return { ageRequired: false };
      const body = await res.json().catch(() => ({}));
      return { ageRequired: body?.code === "AGE_REQUIRED" };
    },
  });

  if (isLoading || !data?.ageRequired) return <>{children}</>;

  const submit = async (ageAttestation: AgeAttestation) => {
    setState("saving");
    try {
      const res = await fetch("/api/auth/verify-age", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ageAttestation }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      setState(res.status === 403 ? "refused" : "error");
    } catch {
      setState("error");
    }
  };

  // Under age: the server deletes the Clerk identity; we then sign out.
  const refuse = async (ageAttestation: AgeAttestation) => {
    setState("refused");
    await fetch("/api/auth/verify-age", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ageAttestation }),
    }).catch(() => {});
    await clerk.signOut().catch(() => {});
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4" data-testid="page-age-required">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 space-y-4">
        <h1 className="text-lg font-semibold">One more step</h1>
        {state === "refused" || isAgeBlocked() ? (
          <>
            <UnderAgeNotice />
            <Button variant="outline" className="w-full" onClick={() => clerk.signOut({ redirectUrl: "/" })} data-testid="button-age-signout">Sign out</Button>
          </>
        ) : state === "saving" ? (
          <p className="text-sm text-muted-foreground">Saving…</p>
        ) : (
          <>
            <AgeScreenForm onPass={submit} onFail={refuse} />
            {state === "error" && <p className="text-sm text-destructive">Something went wrong. Please try again.</p>}
          </>
        )}
      </div>
    </div>
  );
}
