import { useState } from "react";
import { MessageCircle, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAgeGate } from "@/components/age-gate";

const QUICK_PROMPTS = [
  "What's included in a product?",
  "Commercial license question",
  "Help with my download",
];

// Floating "Contact" button shown on every storefront theme. A message lands
// in the store's inbox; if the owner enabled the support agent it answers (or
// drafts an answer for the owner to approve).
export function ContactStore({
  slug,
  storeName,
  accent,
  supportEnabled = false,
}: {
  slug: string;
  storeName: string;
  accent?: string | null;
  supportEnabled?: boolean;
}) {
  const { ensureAge } = useAgeGate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const color = accent || "#6366f1";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const ageAttestation = await ensureAge();
    if (!ageAttestation) return; // under age / dismissed — send nothing
    setState("sending");
    try {
      const res = await fetch(`/api/storefront/${slug}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || undefined, email: email.trim(), message: message.trim(), ageAttestation }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Couldn't send your message. Please try again.");
      }
      setState("sent");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); if (state === "sent") { setState("idle"); setMessage(""); } }}
        className="fixed bottom-20 md:bottom-5 left-4 md:left-5 z-40 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold shadow-lg transition-transform hover:scale-[1.03]"
        style={{ background: "#111827", color: "#ffffff", border: `1px solid ${color}` }}
        data-testid="button-contact-store"
      >
        {supportEnabled && (
          <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
        )}
        <MessageCircle className="h-4 w-4 shrink-0" style={{ color }} />
        {supportEnabled ? (
          <>
            <span className="hidden sm:inline">Ask {storeName}</span>
            <span className="sm:hidden">Ask</span>
          </>
        ) : (
          <span>Contact</span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-contact-store">
          <DialogHeader>
            {supportEnabled && (
              <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-3 w-3" />
                AI-assisted store concierge
              </div>
            )}
            <DialogTitle>{supportEnabled ? `Ask ${storeName}` : `Contact ${storeName}`}</DialogTitle>
            <DialogDescription>
              {supportEnabled
                ? "Questions about products, licenses, or an order? Our concierge responds fast by email."
                : "Ask a question about a product or an order. The reply comes by email."}
            </DialogDescription>
          </DialogHeader>
          {state === "sent" ? (
            <p className="py-4 text-sm" data-testid="text-contact-sent">Thanks! Your message was sent. Watch your inbox for a reply.</p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              {supportEnabled && !message && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Quick starters</p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setMessage(prompt)}
                        className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="contact-name">Name (optional)</Label>
                <Input id="contact-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} data-testid="input-contact-name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Email</Label>
                <Input id="contact-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-contact-email" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-message">Message</Label>
                <Textarea id="contact-message" required minLength={5} maxLength={4000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="textarea-contact-message" />
              </div>
              {error && <p className="text-sm text-destructive" data-testid="text-contact-error">{error}</p>}
              <Button type="submit" className="w-full" disabled={state === "sending"} data-testid="button-contact-send">
                {state === "sending" ? "Sending…" : "Send message"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
