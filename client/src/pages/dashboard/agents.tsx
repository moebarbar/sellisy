import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bot, Check, X, ChevronDown, ChevronRight, Inbox, ScrollText, Wrench, TrendingUp, Play } from "lucide-react";

type AgentRow = {
  kind: string; title: string; description: string;
  tools: { name: string; risk: "read" | "write" | "public" | "money" }[];
  enabled: boolean; autonomy: "ask" | "auto"; instructions: string;
  monthlyBudgetCents: number; monthSpendMicros: number; monthRuns: number;
};
type Action = { id: string; tool: string; preview: string; status: string; result: string | null; createdAt: string };
type Step =
  | { type: "model"; text: string; at: string }
  | { type: "tool"; tool: string; input: unknown; outcome: string; result: string; at: string };
type Run = {
  id: string; status: string; summary: string | null; error: string | null; model: string | null;
  costMicros: number; createdAt: string; steps: Step[];
  message: { email: string; name: string | null; body: string; status: string } | null;
  touch: { email: string; kind: string; status: string } | null;
};
type Economy = {
  customers: number; repeatCustomers: number; repeatRate: number; revenueCents: number; valuePerCustomerCents: number;
  agent: { emailsSent: number; ordersAfter: number; earnedCents: number; aiCostMicros: number };
};
const usd = (cents: number) => `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const TOUCH_LABEL: Record<string, string> = { next_step: "two weeks after buying", winback: "gone quiet" };

function Stat({ label, value, hint, testId }: { label: string; value: string; hint?: string; testId: string }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-muted-foreground" style={mono}>{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums" data-testid={testId}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function EconomyCard({ storeId, growthOn }: { storeId: string; growthOn: boolean }) {
  const { toast } = useToast();
  const q = useQuery<Economy>({
    queryKey: ["/api/stores", storeId, "economy"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/economy`)).json(),
    enabled: !!storeId,
  });
  const runNow = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/stores/${storeId}/agents/growth/run`)).json(),
    onSuccess: (out: { planned: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-runs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-actions"] });
      toast(out.planned > 0
        ? { title: `Working on ${out.planned} customer${out.planned === 1 ? "" : "s"}`, description: "Drafts will appear below in a minute." }
        : { title: "No customers are due a note right now", description: "It looks for customers two weeks after a purchase, and customers who went quiet for two months." });
    },
    onError: (e: Error) => toast({ title: "Couldn't run it", description: e.message, variant: "destructive" }),
  });
  const e = q.data;
  return (
    <Card data-testid="card-economy">
      <CardHeader className="flex flex-row items-center gap-2 space-y-0">
        <TrendingUp className="h-4 w-4" />
        <CardTitle className="text-base">Your store's economy</CardTitle>
        {growthOn && (
          <Button size="sm" variant="outline" className="ml-auto" disabled={runNow.isPending} onClick={() => runNow.mutate()} data-testid="button-growth-run">
            <Play className="mr-1.5 h-3.5 w-3.5" /> Find customers to write to
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {q.isLoading ? <Skeleton className="h-20 w-full" /> : q.isError || !e ? (
          <p className="text-sm text-muted-foreground">Couldn't load these numbers. Refresh to try again.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Value per customer" value={usd(e.valuePerCustomerCents)} hint={`${e.customers} customer${e.customers === 1 ? "" : "s"}, after refunds`} testId="stat-value-per-customer" />
              <Stat label="Came back to buy again" value={`${Math.round(e.repeatRate * 100)}%`} hint={`${e.repeatCustomers} of ${e.customers}`} testId="stat-repeat-rate" />
              <Stat label="Earned after agent emails" value={usd(e.agent.earnedCents)} hint={`${e.agent.ordersAfter} order${e.agent.ordersAfter === 1 ? "" : "s"} within 14 days of ${e.agent.emailsSent} email${e.agent.emailsSent === 1 ? "" : "s"}`} testId="stat-agent-earned" />
              <Stat label="AI cost, all agents" value={dollars(e.agent.aiCostMicros)} hint="All time" testId="stat-agent-cost" />
            </div>
            {!growthOn && <p className="mt-3 text-sm text-muted-foreground">Turn on the customer growth agent below to start bringing past customers back.</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const dollars = (micros: number) => `$${(micros / 1_000_000).toFixed(micros < 10_000 ? 4 : 2)}`;
const mono = { fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: "uppercase" as const, letterSpacing: "0.14em" };

const STATUS_TONE: Record<string, string> = {
  completed: "text-emerald-600 dark:text-emerald-400",
  waiting_approval: "text-amber-600 dark:text-amber-400",
  failed: "text-red-600 dark:text-red-400",
  running: "text-sky-600 dark:text-sky-400",
  queued: "text-muted-foreground",
};

function AgentCard({ agent, storeId }: { agent: AgentRow; storeId: string }) {
  const { toast } = useToast();
  const [autonomy, setAutonomy] = useState(agent.autonomy);
  const [instructions, setInstructions] = useState(agent.instructions);
  const [budget, setBudget] = useState((agent.monthlyBudgetCents / 100).toString());
  useEffect(() => {
    setAutonomy(agent.autonomy);
    setInstructions(agent.instructions);
    setBudget((agent.monthlyBudgetCents / 100).toString());
  }, [agent.autonomy, agent.instructions, agent.monthlyBudgetCents]);

  const save = useMutation({
    mutationFn: async (patch: Record<string, unknown>) =>
      (await apiRequest("PUT", `/api/stores/${storeId}/agents/${agent.kind}`, patch)).json(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agents"] });
      toast({ title: "Agent settings saved" });
    },
    onError: (e: Error) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
  });

  const budgetCents = Math.round(parseFloat(budget || "0") * 100);
  const spentPct = agent.monthlyBudgetCents > 0 ? Math.min(100, (agent.monthSpendMicros / (agent.monthlyBudgetCents * 10_000)) * 100) : 0;

  return (
    <Card data-testid={`card-agent-${agent.kind}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{agent.title}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{agent.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{agent.enabled ? "On" : "Off"}</span>
          <Switch
            checked={agent.enabled}
            disabled={save.isPending}
            onCheckedChange={(enabled) => save.mutate({ enabled })}
            data-testid={`switch-agent-${agent.kind}`}
            aria-label={`Turn ${agent.title} ${agent.enabled ? "off" : "on"}`}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Messages it writes in your name</Label>
            <Select value={autonomy} onValueChange={(v) => setAutonomy(v as "ask" | "auto")}>
              <SelectTrigger data-testid="select-agent-autonomy"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ask">Ask me before sending</SelectItem>
                <SelectItem value="auto">Send automatically</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Anything involving money is always handed to you.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`budget-${agent.kind}`}>Monthly AI budget (USD)</Label>
            <Input id={`budget-${agent.kind}`} type="number" min="0" step="1" value={budget} onChange={(e) => setBudget(e.target.value)} data-testid="input-agent-budget" />
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${spentPct}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {dollars(agent.monthSpendMicros)} used this month across {agent.monthRuns} run{agent.monthRuns === 1 ? "" : "s"}. The agent stops when the budget is reached.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`instr-${agent.kind}`}>Extra instructions (optional)</Label>
          <Textarea
            id={`instr-${agent.kind}`}
            rows={3}
            maxLength={2000}
            placeholder="Tone, sign-off, things to always or never say…"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            data-testid="textarea-agent-instructions"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
            {agent.tools.map((t) => (
              <Badge key={t.name} variant="secondary" className="font-mono text-[10px]" title={`Risk: ${t.risk}`}>
                {t.name}
              </Badge>
            ))}
          </div>
          <Button
            size="sm"
            disabled={save.isPending || !Number.isFinite(budgetCents) || budgetCents < 0}
            onClick={() => save.mutate({ autonomy, instructions, monthlyBudgetCents: budgetCents })}
            data-testid="button-agent-save"
          >
            Save settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RunRow({ run }: { run: Run }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-md border" data-testid={`row-run-${run.id}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 p-3 text-left" aria-expanded={open}>
        {open ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={STATUS_TONE[run.status] ?? ""} style={mono}>{run.status.replace("_", " ")}</span>
            <span className="text-xs text-muted-foreground">{new Date(run.createdAt).toLocaleString()}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{dollars(run.costMicros)}</span>
          </div>
          {run.touch && <p className="mt-1 truncate text-sm"><span className="text-muted-foreground">Customer:</span> {run.touch.email} <span className="text-muted-foreground">({TOUCH_LABEL[run.touch.kind] ?? run.touch.kind})</span></p>}
          {run.message && <p className="mt-1 truncate text-sm"><span className="text-muted-foreground">{run.message.email}:</span> {run.message.body}</p>}
          {(run.summary || run.error) && <p className="mt-1 text-sm text-muted-foreground">{run.error ?? run.summary}</p>}
        </div>
      </button>
      {open && (
        <ol className="space-y-2 border-t bg-muted/30 p-3 text-sm">
          {run.steps.length === 0 && <li className="text-muted-foreground">No steps recorded.</li>}
          {run.steps.map((s, i) => (
            <li key={i} className="rounded border bg-background p-2">
              {s.type === "model" ? (
                <p className="whitespace-pre-wrap">{s.text}</p>
              ) : (
                <>
                  <p className="font-mono text-xs">
                    {s.tool} <span className="text-muted-foreground">· {s.outcome.replace(/_/g, " ")}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{s.result.slice(0, 600)}</p>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function AgentsPage() {
  const { activeStoreId, storesLoading } = useActiveStore();
  const { toast } = useToast();
  const storeId = activeStoreId || "";

  const agentsQ = useQuery<{ model: string; agents: AgentRow[] }>({
    queryKey: ["/api/stores", storeId, "agents"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/agents`)).json(),
    enabled: !!storeId,
  });
  const actionsQ = useQuery<Action[]>({
    queryKey: ["/api/stores", storeId, "agent-actions"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/agent-actions`)).json(),
    enabled: !!storeId,
    refetchInterval: 20_000,
  });
  const runsQ = useQuery<Run[]>({
    queryKey: ["/api/stores", storeId, "agent-runs"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/agent-runs`)).json(),
    enabled: !!storeId,
    refetchInterval: 20_000,
  });

  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approve" | "reject" }) =>
      (await apiRequest("POST", `/api/stores/${storeId}/agent-actions/${id}/${decision}`)).json(),
    onSuccess: (out: { status: string; result?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-actions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "agent-runs"] });
      toast(
        out.status === "executed" ? { title: "Approved and sent" }
        : out.status === "rejected" ? { title: "Rejected. Nothing was sent." }
        : { title: "The action failed", description: out.result, variant: "destructive" },
      );
    },
    onError: (e: Error) => toast({ title: "Couldn't complete that", description: e.message, variant: "destructive" }),
  });

  if (!storesLoading && !storeId) {
    return <div className="p-6"><Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Select a store to manage its agents.</CardContent></Card></div>;
  }

  const pending = (actionsQ.data ?? []).filter((a) => a.status === "pending");

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="d-page-title text-2xl font-bold tracking-tight" data-testid="text-agents-title">Agents</h1>
        <p className="text-sm text-muted-foreground">AI teammates that work on your store. They act only with the tools shown, and anything risky waits for you.</p>
      </div>

      <EconomyCard storeId={storeId} growthOn={!!agentsQ.data?.agents.find((a) => a.kind === "growth")?.enabled} />

      {agentsQ.isLoading ? <Skeleton className="h-64 w-full" /> : agentsQ.data?.agents.map((a) => <AgentCard key={a.kind} agent={a} storeId={storeId} />)}

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 space-y-0">
          <Inbox className="h-4 w-4" />
          <CardTitle className="text-base">Waiting for your approval</CardTitle>
          {pending.length > 0 && <Badge data-testid="badge-pending-count">{pending.length}</Badge>}
        </CardHeader>
        <CardContent className="space-y-3">
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-pending">Nothing is waiting. Actions that need your OK will appear here.</p>
          ) : (
            pending.map((a) => (
              <div key={a.id} className="rounded-md border p-3" data-testid={`row-action-${a.id}`}>
                <p className="font-mono text-xs text-muted-foreground">{a.tool}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{a.preview}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: "approve" })} data-testid={`button-approve-${a.id}`}>
                    <Check className="mr-1.5 h-3.5 w-3.5" /> Approve and send
                  </Button>
                  <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: "reject" })} data-testid={`button-reject-${a.id}`}>
                    <X className="mr-1.5 h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 space-y-0">
          <ScrollText className="h-4 w-4" />
          <CardTitle className="text-base">Run log</CardTitle>
          {agentsQ.data?.model && <span className="ml-auto text-xs text-muted-foreground">Model: {agentsQ.data.model}</span>}
        </CardHeader>
        <CardContent className="space-y-2">
          {runsQ.isLoading ? <Skeleton className="h-24 w-full" /> : (runsQ.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No runs yet. Turn an agent on, then send a test message from your storefront's Contact button, leave a test review, or use "Find customers to write to".</p>
          ) : (
            runsQ.data!.map((r) => <RunRow key={r.id} run={r} />)
          )}
        </CardContent>
      </Card>
    </div>
  );
}
