import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Copy, ExternalLink, Layers3, Loader2, Sparkles, Trash2 } from "lucide-react";
import type { SublevelBlock, SublevelSpec } from "@shared/sublevel";

type Row = { id: string; title: string; description: string; status: string; levelCount: number; players: number; aiBudgetCents: number; aiSpendMicros: number };
type Full = { id: string; title: string; description: string; status: "draft" | "published"; aiBudgetCents: number; spec: SublevelSpec };

const BLOCK_LABEL: Record<SublevelBlock["type"], string> = { lesson: "Lesson", quiz: "Quiz", lab: "AI-reviewed task", playground: "AI playground" };
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

function BlockEditor({ block, onChange, onRemove, canRemove }: { block: SublevelBlock; onChange: (b: SublevelBlock) => void; onRemove: () => void; canRemove: boolean }) {
  return (
    <div className="space-y-2 rounded-md border p-3" data-testid={`editor-block-${block.id}`}>
      <div className="flex items-center justify-between">
        <Badge variant="secondary">{BLOCK_LABEL[block.type]}</Badge>
        <Button size="icon" variant="ghost" onClick={onRemove} disabled={!canRemove} aria-label="Remove block" title={canRemove ? "Remove block" : "A level needs at least one block"}><Trash2 className="h-4 w-4" /></Button>
      </div>
      {block.type === "lesson" && (
        <>
          <Input value={block.title} onChange={(e) => onChange({ ...block, title: e.target.value })} aria-label="Lesson title" />
          <Textarea rows={5} value={block.body} onChange={(e) => onChange({ ...block, body: e.target.value })} aria-label="Lesson text" />
        </>
      )}
      {block.type === "quiz" && (
        <>
          <Input value={block.question} onChange={(e) => onChange({ ...block, question: e.target.value })} aria-label="Question" />
          <Label className="text-xs text-muted-foreground">Answer choices, one per line</Label>
          <Textarea
            rows={4} value={block.options.join("\n")} aria-label="Answer choices"
            onChange={(e) => { const options = e.target.value.split("\n"); onChange({ ...block, options, answerIndex: Math.min(block.answerIndex, Math.max(0, options.length - 1)) }); }}
          />
          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground">Correct choice</Label>
            <Select value={String(block.answerIndex)} onValueChange={(v) => onChange({ ...block, answerIndex: Number(v) })}>
              <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent>{block.options.map((o, i) => <SelectItem key={i} value={String(i)}>{i + 1}. {o.slice(0, 40) || "(empty)"}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Input value={block.explanation} placeholder="Why this is the right answer" onChange={(e) => onChange({ ...block, explanation: e.target.value })} aria-label="Explanation" />
        </>
      )}
      {block.type === "lab" && (
        <>
          <Textarea rows={3} value={block.task} onChange={(e) => onChange({ ...block, task: e.target.value })} aria-label="Task" />
          <Label className="text-xs text-muted-foreground">What the AI checks, one criterion per line. Learners see which ones they met after each review.</Label>
          <Textarea rows={4} value={block.rubric.join("\n")} onChange={(e) => onChange({ ...block, rubric: e.target.value.split("\n") })} aria-label="Rubric" />
          <Input value={block.hint} placeholder="Hint (optional)" onChange={(e) => onChange({ ...block, hint: e.target.value })} aria-label="Hint" />
        </>
      )}
      {block.type === "playground" && (
        <>
          <Textarea rows={3} value={block.instructions} onChange={(e) => onChange({ ...block, instructions: e.target.value })} aria-label="Instructions" />
          <Input value={block.goal} placeholder="What a strong prompt achieves" onChange={(e) => onChange({ ...block, goal: e.target.value })} aria-label="Goal" />
        </>
      )}
    </div>
  );
}

function Editor({ id, storeId, onBack }: { id: string; storeId: string; onBack: () => void }) {
  const { toast } = useToast();
  const { data, isLoading, isError } = useQuery<Full>({ queryKey: ["/api/sublevels", id], queryFn: async () => (await apiRequest("GET", `/api/sublevels/${id}`)).json() });
  const [draft, setDraft] = useState<Full | null>(null);
  useEffect(() => { if (data) setDraft(data); }, [data]);

  const save = useMutation({
    mutationFn: async (patch: Partial<Full>) => (await apiRequest("PUT", `/api/sublevels/${id}`, patch)).json(),
    onSuccess: (saved: Full) => {
      setDraft(saved);
      // Keep the cached copy in step, or reopening this editor would show the
      // pre-save version and the next save would overwrite the new one.
      queryClient.setQueryData(["/api/sublevels", id], saved);
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "sublevels"] });
      toast({ title: "Saved" });
    },
    onError: (e: Error) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
  });

  if (isError) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 h-4 w-4" /> All Sublevels</Button>
        <p className="text-sm text-muted-foreground">This Sublevel couldn't be loaded. Go back and try again.</p>
      </div>
    );
  }
  if (isLoading || !draft) return <Skeleton className="h-96 w-full" />;
  const playUrl = `${window.location.origin}/play/${draft.id}`;
  // Trim the line-based fields only when saving, so typing a new line works.
  const cleanSpec = (): SublevelSpec => ({
    levels: draft.spec.levels.map((l) => ({
      ...l,
      blocks: l.blocks.map((b) => {
        if (b.type === "lab") return { ...b, rubric: lines(b.rubric.join("\n")) };
        if (b.type !== "quiz") return b;
        // Dropping blank option lines shifts the positions after them, so the
        // correct-answer index must shift too or learners get graded wrong.
        const kept = b.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o);
        const answerIndex = kept.findIndex((x) => x.i === b.answerIndex);
        return { ...b, options: kept.map((x) => x.o), answerIndex: answerIndex === -1 ? b.options.length : answerIndex };
      }),
    })),
  });
  // Everything on screen is saved together, whichever button is pressed, so
  // publishing or unpublishing never throws away unsaved edits.
  const allEdits = () => ({ title: draft.title, description: draft.description, aiBudgetCents: draft.aiBudgetCents, spec: cleanSpec() });
  const setLevel = (li: number, patch: Partial<SublevelSpec["levels"][number]>) =>
    setDraft({ ...draft, spec: { levels: draft.spec.levels.map((l, i) => (i === li ? { ...l, ...patch } : l)) } });

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 h-4 w-4" /> All Sublevels</Button>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="sl-title">Title</Label><Input id="sl-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} data-testid="input-sublevel-title" /></div>
            <div className="space-y-2">
              <Label htmlFor="sl-budget">Monthly AI budget (USD)</Label>
              <Input id="sl-budget" type="number" min="0" value={draft.aiBudgetCents / 100} onChange={(e) => setDraft({ ...draft, aiBudgetCents: Math.max(0, Math.round(parseFloat(e.target.value || "0") * 100)) })} />
              <p className="text-xs text-muted-foreground">AI reviews pause for the month once this is reached. Each learner also gets a fixed number of reviews.</p>
            </div>
          </div>
          <div className="space-y-2"><Label htmlFor="sl-desc">Description</Label><Textarea id="sl-desc" rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={save.isPending} onClick={() => save.mutate(allEdits())} data-testid="button-sublevel-save">Save changes</Button>
            {draft.status === "published" ? (
              <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate({ ...allEdits(), status: "draft" })}>Unpublish</Button>
            ) : (
              <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate({ ...allEdits(), status: "published" })} data-testid="button-sublevel-publish">Save and publish</Button>
            )}
            <Badge variant={draft.status === "published" ? "default" : "secondary"}>{draft.status}</Badge>
            {draft.status === "published" && (
              <>
                <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(playUrl).then(() => toast({ title: "Link copied" }), () => toast({ title: "Couldn't copy", description: playUrl, variant: "destructive" }))}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copy link</Button>
                <a href={playUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm underline"><ExternalLink className="mr-1 h-3.5 w-3.5" /> Open</a>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {draft.spec.levels.map((level, li) => (
        <Card key={level.id} data-testid={`editor-level-${li}`}>
          <CardHeader className="space-y-2">
            <CardTitle className="text-sm text-muted-foreground">Level {li + 1}</CardTitle>
            <Input value={level.title} onChange={(e) => setLevel(li, { title: e.target.value })} aria-label={`Level ${li + 1} title`} />
            <Input value={level.summary} placeholder="One-line summary (optional)" onChange={(e) => setLevel(li, { summary: e.target.value })} aria-label={`Level ${li + 1} summary`} />
          </CardHeader>
          <CardContent className="space-y-3">
            {level.blocks.map((b, bi) => (
              <BlockEditor
                key={b.id} block={b} canRemove={level.blocks.length > 1}
                onChange={(nb) => setLevel(li, { blocks: level.blocks.map((x, i) => (i === bi ? nb : x)) })}
                onRemove={() => level.blocks.length > 1 && setLevel(li, { blocks: level.blocks.filter((_, i) => i !== bi) })}
              />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function SublevelsPage() {
  const { activeStoreId, storesLoading } = useActiveStore();
  const { toast } = useToast();
  const storeId = activeStoreId || "";
  const [editing, setEditing] = useState<string | null>(null);
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [levelCount, setLevelCount] = useState("4");

  const list = useQuery<Row[]>({
    queryKey: ["/api/stores", storeId, "sublevels"],
    queryFn: async () => (await apiRequest("GET", `/api/stores/${storeId}/sublevels`)).json(),
    enabled: !!storeId,
  });

  const build = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/stores/${storeId}/sublevels/generate`, { topic, audience, levelCount: Number(levelCount) })).json(),
    onSuccess: (out: { id: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stores", storeId, "sublevels"] });
      setTopic("");
      setEditing(out.id);
      toast({ title: "Draft ready", description: "Review it, edit anything, then publish." });
    },
    onError: (e: Error) => toast({ title: "Couldn't build it", description: e.message, variant: "destructive" }),
  });

  if (!storesLoading && !storeId) {
    return <div className="p-6"><Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Select a store first.</CardContent></Card></div>;
  }
  if (editing) return <div className="p-6"><Editor id={editing} storeId={storeId} onBack={() => setEditing(null)} /></div>;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="d-page-title text-2xl font-bold tracking-tight" data-testid="text-sublevels-title">Sublevels</h1>
        <p className="text-sm text-muted-foreground">Interactive products where learners do real tasks and the AI reviews their work, level by level.</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 space-y-0"><Sparkles className="h-4 w-4" /><CardTitle className="text-base">Build one with AI</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2"><Label htmlFor="sl-topic">What should it teach?</Label><Input id="sl-topic" value={topic} maxLength={300} placeholder="Writing ChatGPT prompts that get usable marketing copy" onChange={(e) => setTopic(e.target.value)} data-testid="input-sublevel-topic" /></div>
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <div className="space-y-2"><Label htmlFor="sl-aud">Who is it for? (optional)</Label><Input id="sl-aud" value={audience} maxLength={200} placeholder="Small business owners new to AI" onChange={(e) => setAudience(e.target.value)} /></div>
            <div className="space-y-2">
              <Label>Levels</Label>
              <Select value={levelCount} onValueChange={setLevelCount}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{[2, 3, 4, 5, 6, 8].map((n) => <SelectItem key={n} value={String(n)}>{n} levels</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <Button disabled={build.isPending || topic.trim().length < 3} onClick={() => build.mutate()} data-testid="button-sublevel-build">
            {build.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building, about a minute…</> : <><Sparkles className="mr-2 h-4 w-4" /> Build draft</>}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 space-y-0"><Layers3 className="h-4 w-4" /><CardTitle className="text-base">Your Sublevels</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {list.isLoading ? <Skeleton className="h-20 w-full" /> : (list.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-no-sublevels">None yet. Describe a topic above and the AI drafts the whole thing.</p>
          ) : (
            list.data!.map((s) => (
              <button key={s.id} type="button" onClick={() => setEditing(s.id)} className="flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left hover-elevate" data-testid={`row-sublevel-${s.id}`}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.levelCount} levels · {s.players} player{s.players === 1 ? "" : "s"} · ${(s.aiSpendMicros / 1_000_000).toFixed(2)} of ${(s.aiBudgetCents / 100).toFixed(2)} AI budget used this month</p>
                </div>
                <Badge variant={s.status === "published" ? "default" : "secondary"}>{s.status}</Badge>
              </button>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
