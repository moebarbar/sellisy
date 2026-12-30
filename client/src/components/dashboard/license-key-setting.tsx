import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

type KeyRow = {
  id: string;
  licenseKey: string;
  buyerEmail: string;
  orderStatus: string;
  revokedAt: string | null;
  checkCount: number;
  lastCheckedAt: string | null;
  createdAt: string;
};
type LicenseData = { ready: boolean; enabled: boolean; issued: number; keys: KeyRow[] };

const stateOf = (k: KeyRow) =>
  k.revokedAt ? "Revoked" : k.orderStatus === "COMPLETED" || k.orderStatus === "PARTIALLY_REFUNDED" ? "Active" : "Refunded";

/**
 * Licence keys for one product: a switch, the keys issued so far, and how the
 * seller's own app checks a key. Saves on its own, separate from the product form.
 */
export function LicenseKeySetting({ productId }: { productId: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const queryKey = ["/api/products", productId, "license-keys"];
  const { data } = useQuery<LicenseData>({ queryKey });

  const toggle = useMutation({
    mutationFn: async (enabled: boolean) => {
      await apiRequest("PUT", `/api/products/${productId}/license-keys`, { enabled });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (err: Error) => toast({ title: "Couldn't save", description: err.message, variant: "destructive" }),
  });

  const revoke = useMutation({
    mutationFn: async (keyId: string) => {
      await apiRequest("POST", `/api/products/${productId}/license-keys/${keyId}/revoke`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast({ title: "Key revoked" });
    },
    onError: (err: Error) => toast({ title: "Couldn't revoke", description: err.message, variant: "destructive" }),
  });

  if (!data) return null;
  if (!data.ready) {
    return (
      <div className="rounded-lg border border-border p-3 text-xs text-muted-foreground" data-testid="license-keys-unavailable">
        Licence keys are not switched on for this server yet.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-3" data-testid="license-key-setting">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="license-keys-switch">Licence keys</Label>
          <p className="text-xs text-muted-foreground">
            Each buyer gets their own key with their purchase. A refund ends the key.
          </p>
        </div>
        <Switch
          id="license-keys-switch"
          checked={data.enabled}
          disabled={toggle.isPending}
          onCheckedChange={(v) => toggle.mutate(v)}
          data-testid="switch-license-keys"
        />
      </div>

      {(data.enabled || data.issued > 0) && (
        <div className="space-y-2">
          <button
            type="button"
            className="text-xs font-medium underline underline-offset-2"
            onClick={() => setOpen((o) => !o)}
            data-testid="button-toggle-license-keys"
          >
            {open ? "Hide" : "Show"} keys issued ({data.issued}) and how to check a key
          </button>

          {open && (
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  From your app or site, send the buyer's key here. The answer says whether it is valid and never says who bought it.
                </p>
                <pre className="overflow-x-auto rounded-md bg-muted p-2 text-[11px] leading-relaxed" data-testid="text-license-check-example">
{`POST ${window.location.origin}/api/licenses/validate
Content-Type: application/json

{ "key": "XXXXX-XXXXX-XXXXX-XXXXX-XXXXX", "productId": "${productId}" }

→ { "valid": true, "productId": "...", "issuedAt": "..." }
→ { "valid": false, "reason": "not_found | wrong_product | revoked | refunded" }`}
                </pre>
              </div>

              {data.keys.length === 0 ? (
                <p className="text-xs text-muted-foreground">No keys yet. A buyer's key is made when they open their purchase.</p>
              ) : (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                  {data.keys.map((k) => (
                    <li key={k.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2 py-1.5 text-xs" data-testid={`row-license-key-${k.id}`}>
                      <div className="min-w-0">
                        <code className="block truncate font-mono">{k.licenseKey}</code>
                        <span className="text-muted-foreground">
                          {k.buyerEmail} · {stateOf(k)} · checked {k.checkCount} {k.checkCount === 1 ? "time" : "times"}
                        </span>
                      </div>
                      {stateOf(k) === "Active" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={revoke.isPending}
                          onClick={() => {
                            if (window.confirm("Revoke this key? The buyer's copy will stop passing the check. This can't be undone.")) revoke.mutate(k.id);
                          }}
                          data-testid={`button-revoke-key-${k.id}`}
                        >
                          Revoke
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
