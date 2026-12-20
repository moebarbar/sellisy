import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCard } from "lucide-react";
import { SELLER_CANCEL_HOW, renewalTermsText } from "@shared/renewal";

type PlanStatus =
  | { active: false }
  | { active: true; plan: string; planLabel: string; priceCents: number | null; interval: "month"; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null };

// Plan & billing. Cancelling must be as easy as subscribing: one button,
// online, no email. Cancelling keeps access until the paid period ends and
// can be undone until then.
export function PlanBillingCard() {
  const { toast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery<PlanStatus>({ queryKey: ["/api/subscription"], retry: 1 });

  const act = useMutation({
    mutationFn: async (action: "cancel" | "resume") => (await apiRequest("POST", `/api/subscription/${action}`)).json(),
    onSuccess: (next: PlanStatus, action) => {
      queryClient.setQueryData(["/api/subscription"], next);
      setConfirming(false);
      toast({ title: action === "cancel" ? "Plan cancelled. You won't be charged again." : "Plan resumed." });
    },
    onError: (e: Error) => toast({ title: "That didn't work", description: e.message, variant: "destructive" }),
  });

  const endDate = data?.active && data.currentPeriodEnd ? new Date(data.currentPeriodEnd).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : null;

  return (
    <Card data-testid="card-plan-billing">
      <CardHeader className="flex flex-row items-center gap-2 space-y-0">
        <CreditCard className="h-4 w-4" />
        <CardTitle className="text-base">Plan & billing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : isError || !data ? (
          // Never show "no plan" when we simply could not find out: a paying
          // customer must not be told they won't be charged.
          <div className="space-y-2" data-testid="text-plan-error">
            <p className="text-muted-foreground">We couldn't load your plan right now. If you have a paid plan, it is unchanged.</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : !data.active ? (
          <p className="text-muted-foreground" data-testid="text-no-plan">
            You don't have a paid plan, so there is nothing to cancel and you won't be charged. <a href="/#pricing" className="underline">See plans</a>
          </p>
        ) : (
          <>
            <p data-testid="text-plan-summary">
              <span className="font-semibold">{data.planLabel}</span>
              {data.priceCents != null && <> at ${(data.priceCents / 100).toFixed(2)} per month</>}
            </p>
            {data.cancelAtPeriodEnd ? (
              <>
                <p className="text-muted-foreground" data-testid="text-plan-cancelled">
                  Cancelled. You keep access{endDate ? ` until ${endDate}` : " until the end of the paid period"} and won't be charged again.
                </p>
                <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate("resume")} data-testid="button-resume-plan">
                  Resume plan
                </Button>
              </>
            ) : (
              <>
                {data.priceCents != null && (
                  <p className="text-muted-foreground">
                    {renewalTermsText({ priceCents: data.priceCents, interval: "month", cancelHow: SELLER_CANCEL_HOW })}
                    {endDate && <> Next charge: {endDate}.</>}
                  </p>
                )}
                {confirming ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Cancel your plan?{endDate ? ` You keep access until ${endDate}.` : ""}</span>
                    <Button size="sm" variant="destructive" disabled={act.isPending} onClick={() => act.mutate("cancel")} data-testid="button-confirm-cancel-plan">
                      {act.isPending ? "Cancelling…" : "Yes, cancel"}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => setConfirming(false)}>Keep plan</Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setConfirming(true)} data-testid="button-cancel-plan">
                    Cancel plan
                  </Button>
                )}
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
