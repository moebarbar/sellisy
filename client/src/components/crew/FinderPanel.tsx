import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink, Play, Unplug } from "lucide-react";

type Social = {
  imagesConfigured: boolean;
  maxPerWeek: number;
  pinterest: {
    configured: boolean;
    connected: boolean;
    accountName: string | null;
    boardId: string | null;
    boardName: string | null;
    needsReconnect: boolean;
  };
  pins: { id: string; title: string; imageUrl: string; status: string; url: string | null; error: string | null; createdAt: string }[];
};
type Board = { id: string; name: string; privacy: string };

const PIN_STATUS: Record<string, string> = {
  draft: "Waiting for you",
  posting: "Posting",
  posted: "Live",
  failed: "Failed",
};

/** Pinterest connection, board choice, "make pins now" and recent pins. Shown on the finder agent's card. */
export function FinderPanel({ storeId, agentOn }: { storeId: string; agentOn: boolean }) {
  const { toast } = useToast();
  const key = ["/api/stores", storeId, "social"];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: key });

  const q = useQuery<Social>({
    queryKey: key,
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/social`)).json(),
    enabled: !!storeId,
    refetchInterval: 30_000,
  });
  const p = q.data?.pinterest;
  const usable = !!p?.connected && !p.needsReconnect;

  const boardsQ = useQuery<Board[]>({
    queryKey: [...key, "boards"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/social/pinterest/boards`)).json(),
    enabled: !!storeId && usable,
    staleTime: 60_000,
    retry: false,
  });

  // Pinterest sends the browser back here with ?pinterest=connected|failed.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const outcome = params.get("pinterest");
    if (!outcome) return;
    toast(
      outcome === "connected"
        ? { title: "Pinterest connected", description: "Now choose the board your pins should go to." }
        : { title: "Pinterest was not connected", description: "Nothing changed. You can try again.", variant: "destructive" },
    );
    params.delete("pinterest");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, [toast]);

  const fail = (title: string) => (e: Error) => toast({ title, description: e.message, variant: "destructive" });

  const connect = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/stores/${storeId}/social/pinterest/connect`)).json(),
    onSuccess: (out: { url: string }) => { window.location.href = out.url; },
    onError: fail("Couldn't start the Pinterest connection"),
  });
  const setBoard = useMutation({
    mutationFn: async (boardId: string) => (await apiRequest("PUT", `/api/stores/${storeId}/social/pinterest/board`, { boardId })).json(),
    onSuccess: (out: { boardName: string }) => { invalidate(); toast({ title: `Pins will go to "${out.boardName}"` }); },
    onError: fail("Couldn't save the board"),
  });
  const disconnect = useMutation({
    mutationFn: async () => (await apiRequest("DELETE", `/api/stores/${storeId}/social/pinterest`)).json(),
    onSuccess: () => { invalidate(); toast({ title: "Pinterest disconnected" }); },
    onError: fail("Couldn't disconnect"),
  });
  const runNow = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/stores/${storeId}/agents/finder/run`)).json(),
    onSuccess: (out: { planned: number; reason?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-runs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-actions"] });
      toast(
        out.planned > 0
          ? { title: `Making ${out.planned} pin${out.planned === 1 ? "" : "s"}`, description: "They will appear in your approval inbox in a minute or two." }
          : out.reason === "weekly_limit"
            ? { title: "Weekly limit reached", description: `The finder makes at most ${q.data?.maxPerWeek ?? 5} pins in 7 days.` }
            : out.reason === "not_connected"
              ? { title: "Connect Pinterest and choose a board first" }
              : { title: "Nothing to pin right now", description: "Every published product has been pinned in the last two weeks." },
      );
    },
    onError: fail("Couldn't run it"),
  });

  if (q.isLoading) return <Skeleton className="h-24 w-full rounded-xl" />;
  if (q.isError || !q.data || !p) {
    return <p className="text-sm text-muted-foreground">Couldn&apos;t load the Pinterest connection. Refresh to try again.</p>;
  }

  const canRun = agentOn && usable && !!p.boardId && q.data.imagesConfigured;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card/80 p-4" data-testid="panel-finder">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="d-eyebrow">PINTEREST</p>
          <p className="mt-0.5 text-sm" data-testid="text-pinterest-status">
            {!p.configured
              ? "Pinterest posting isn't switched on for Sellisy yet."
              : p.needsReconnect
                ? "Your Pinterest connection has expired. Connect it again."
                : p.connected
                  ? <>Connected{p.accountName ? <> as <strong>@{p.accountName}</strong></> : null}</>
                  : "Not connected."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.configured && (!p.connected || p.needsReconnect) && (
            <Button size="sm" className="rounded-full" disabled={connect.isPending} onClick={() => connect.mutate()} data-testid="button-pinterest-connect">
              Connect Pinterest
            </Button>
          )}
          {p.connected && (
            <Button size="sm" variant="outline" className="rounded-full" disabled={disconnect.isPending} onClick={() => disconnect.mutate()} data-testid="button-pinterest-disconnect">
              <Unplug className="mr-1.5 h-3.5 w-3.5" /> Disconnect
            </Button>
          )}
        </div>
      </div>

      {usable && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label>Board your pins go to</Label>
            {boardsQ.isError ? (
              <p className="text-xs text-muted-foreground">Couldn&apos;t load your boards from Pinterest. Refresh to try again.</p>
            ) : (
              <Select value={p.boardId ?? ""} onValueChange={(v) => setBoard.mutate(v)} disabled={boardsQ.isLoading || setBoard.isPending}>
                <SelectTrigger className="bg-card" data-testid="select-pinterest-board">
                  <SelectValue placeholder={boardsQ.isLoading ? "Loading boards…" : "Choose a board"} />
                </SelectTrigger>
                <SelectContent>
                  {(boardsQ.data ?? []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}{b.privacy !== "PUBLIC" ? " (secret)" : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {boardsQ.data?.length === 0 && (
              <p className="text-xs text-muted-foreground">You have no boards yet. Create one on Pinterest, then refresh.</p>
            )}
          </div>
          <Button size="sm" variant="outline" className="rounded-full" disabled={!canRun || runNow.isPending} onClick={() => runNow.mutate()} data-testid="button-finder-run">
            <Play className="mr-1.5 h-3.5 w-3.5" /> Make pins now
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Every pin waits for your approval, whatever the setting above says. Pictures are AI-made and labelled as such on Pinterest. At most {q.data.maxPerWeek} pins in 7 days.
        {!q.data.imagesConfigured && " Image generation isn't switched on for Sellisy yet, so no pins can be made."}
        {usable && !agentOn && " Turn this agent on to start."}
      </p>

      {q.data.pins.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {q.data.pins.map((pin) => (
            <div key={pin.id} className="space-y-1" data-testid={`pin-${pin.id}`}>
              <img src={pin.imageUrl} alt={pin.title} loading="lazy" className="aspect-[3/4] w-full rounded-lg border border-border object-cover" />
              <p className="truncate text-xs" title={pin.title}>{pin.title}</p>
              <p className="text-[11px] text-muted-foreground" title={pin.error ?? undefined}>
                {pin.url ? (
                  <a href={pin.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                    Live <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  PIN_STATUS[pin.status] ?? pin.status
                )}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
