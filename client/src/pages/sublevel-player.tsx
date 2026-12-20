import { useEffect, useMemo, useState } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Lock, Check, Sparkles, Lightbulb, Play, Trophy } from "lucide-react";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAgeGate } from "@/components/age-gate";
import { ReportCopyrightLink } from "@/components/report-copyright-link";
import { fireConfetti } from "@/lib/confetti";
import { isLevelComplete, isLevelUnlocked, isSublevelComplete, progressPercent, type PublicBlock, type PublicSpec } from "@shared/sublevel";

// The Sublevel player. Dark, self-contained styling so it looks the same on
// any store. All grading happens on the server; this page never holds answers.

const C = { bg: "#050505", card: "rgba(255,255,255,0.04)", line: "rgba(250,250,245,0.12)", text: "#FAFAF5", dim: "rgba(250,250,245,0.62)", yellow: "#F5E642", pink: "#FF3CAC", teal: "#00F5D4", red: "#ff6b6b" };
const mono: React.CSSProperties = { fontFamily: "'Space Mono', monospace", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.16em" };
const display: React.CSSProperties = { fontFamily: "'Bebas Neue', sans-serif", letterSpacing: "1px", lineHeight: 1 };
const cardStyle: React.CSSProperties = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 20 };
const btn = (primary = true, disabled = false): React.CSSProperties => ({
  padding: "10px 18px", borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1,
  background: primary ? C.yellow : "transparent", color: primary ? "#050505" : C.text, border: primary ? "none" : `1px solid ${C.line}`,
});
const field: React.CSSProperties = { width: "100%", background: "rgba(0,0,0,0.4)", color: C.text, border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, fontSize: 14, lineHeight: 1.5, fontFamily: "inherit", resize: "vertical" };

type PlayData = { id: string; title: string; description: string; storeName: string; storeSlug: string; spec: PublicSpec; completed: string[]; aiCallsLeft: number };
type Review = { score: number; passed: boolean; criteria: { criterion: string; met: boolean; note: string }[]; strengths: string[]; improvements: string[] };

/** A random id kept in this browser so progress survives a reload. No account needed. */
let sessionKey: string | null = null;
function getPlayerKey(): string {
  const KEY = "sellisy_player_key";
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
  } catch { /* storage blocked: fall through to a per-page id */ }
  // Always a fresh random id. If it can't be saved, it lives for this page
  // load only, so two visitors never share progress or AI allowance.
  if (!sessionKey) sessionKey = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("");
  try { localStorage.setItem(KEY, sessionKey); } catch { /* fine */ }
  return sessionKey;
}

/** Server errors carry the up-to-date AI allowance; keep it with the error. */
class ApiError extends Error {
  constructor(message: string, public aiCallsLeft?: number) { super(message); }
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || "Something went wrong. Please try again.", typeof data.aiCallsLeft === "number" ? data.aiCallsLeft : undefined);
  return data as T;
}

function QuizBlock({ block, sid, player, done, onCompleted }: { block: Extract<PublicBlock, { type: "quiz" }>; sid: string; player: string; done: boolean; onCompleted: (c: string[]) => void }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [state, setState] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    if (choice == null) return;
    setBusy(true); setError("");
    try {
      const r = await post<{ correct: boolean; explanation: string; completed: string[] }>(`/api/sublevels/${sid}/quiz`, { player, blockId: block.id, choice });
      setState(r);
      if (r.correct) onCompleted(r.completed);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div style={cardStyle} data-testid={`block-quiz-${block.id}`}>
      <p style={{ ...mono, color: C.teal, marginBottom: 10 }}>Quick check {done && "· done"}</p>
      <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 14 }}>{block.question}</p>
      <div role="radiogroup" aria-label={block.question} style={{ display: "grid", gap: 8 }}>
        {block.options.map((o, i) => (
          <button
            key={i} type="button" role="radio" aria-checked={choice === i}
            onClick={() => { setChoice(i); setState(null); }}
            style={{ textAlign: "left", padding: "11px 14px", borderRadius: 10, fontSize: 14, cursor: "pointer", color: C.text, background: choice === i ? "rgba(245,230,66,0.12)" : "transparent", border: `1px solid ${choice === i ? C.yellow : C.line}` }}
            data-testid={`quiz-option-${block.id}-${i}`}
          >{o}</button>
        ))}
      </div>
      <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <button type="button" style={btn(true, choice == null || busy)} disabled={choice == null || busy} onClick={submit} data-testid={`quiz-submit-${block.id}`}>
          {busy ? "Checking…" : "Check answer"}
        </button>
        {state && <span style={{ fontSize: 14, color: state.correct ? C.teal : C.red }} data-testid={`quiz-result-${block.id}`}>{state.correct ? "Correct." : "Not quite. Try another answer."}</span>}
      </div>
      {state?.correct && state.explanation && <p style={{ marginTop: 10, fontSize: 14, color: C.dim }}>{state.explanation}</p>}
      {error && <p style={{ marginTop: 10, fontSize: 13, color: C.red }}>{error}</p>}
    </div>
  );
}

function LabBlock({ block, sid, player, done, aiLeft, onCompleted, onAiUsed }: { block: Extract<PublicBlock, { type: "lab" }>; sid: string; player: string; done: boolean; aiLeft: number; onCompleted: (c: string[]) => void; onAiUsed: (left?: number) => void }) {
  const { ensureAge } = useAgeGate();
  const [text, setText] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setError("");
    const ageAttestation = await ensureAge();
    if (!ageAttestation) return;
    setBusy(true);
    try {
      const r = await post<{ review: Review; completed: string[]; aiCallsLeft: number }>(`/api/sublevels/${sid}/review`, { player, blockId: block.id, submission: text, ageAttestation });
      setReview(r.review); onAiUsed(r.aiCallsLeft);
      if (r.review.passed) onCompleted(r.completed);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.aiCallsLeft != null) onAiUsed(e.aiCallsLeft);
    } finally { setBusy(false); }
  };
  return (
    <div style={{ ...cardStyle, borderColor: "rgba(255,60,172,0.35)" }} data-testid={`block-lab-${block.id}`}>
      <p style={{ ...mono, color: C.pink, marginBottom: 10 }}>Your turn · AI reviewed {done && "· passed"}</p>
      <p style={{ fontSize: 15, lineHeight: 1.6, whiteSpace: "pre-wrap", marginBottom: 14 }}>{block.task}</p>
      <label htmlFor={`lab-${block.id}`} style={{ position: "absolute", left: -9999 }}>Your answer</label>
      <textarea id={`lab-${block.id}`} rows={6} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your answer here…" style={field} data-testid={`lab-input-${block.id}`} />
      <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button type="button" style={btn(true, busy || text.trim().length < 10 || aiLeft <= 0)} disabled={busy || text.trim().length < 10 || aiLeft <= 0} onClick={submit} data-testid={`lab-submit-${block.id}`}>
          <Sparkles size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />{busy ? "Reviewing…" : review ? "Review again" : "Get AI review"}
        </button>
        {block.hint && <button type="button" style={btn(false)} onClick={() => setShowHint((s) => !s)}><Lightbulb size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />Hint</button>}
        <span style={{ fontSize: 12, color: C.dim }}>{aiLeft} AI reviews left</span>
      </div>
      {showHint && <p style={{ marginTop: 12, fontSize: 14, color: C.yellow }}>{block.hint}</p>}
      {error && <p style={{ marginTop: 10, fontSize: 13, color: C.red }} data-testid={`lab-error-${block.id}`}>{error}</p>}
      {review && (
        <div style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "rgba(0,0,0,0.35)", border: `1px solid ${review.passed ? C.teal : C.line}` }} data-testid={`lab-review-${block.id}`} aria-live="polite">
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <span style={{ ...display, fontSize: 44, color: review.passed ? C.teal : C.yellow }}>{review.score}</span>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{review.passed ? "Passed. Next step unlocked." : "Not there yet. Revise and try again."}</span>
          </div>
          <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 8 }}>
            {review.criteria.map((c, i) => (
              <li key={i} style={{ fontSize: 13, lineHeight: 1.5 }}>
                <span style={{ color: c.met ? C.teal : C.red, fontWeight: 700 }}>{c.met ? "Met" : "Missing"}:</span> {c.criterion}
                {c.note && <span style={{ color: C.dim }}> · {c.note}</span>}
              </li>
            ))}
          </ul>
          {review.strengths.length > 0 && <p style={{ marginTop: 12, fontSize: 13 }}><strong>What worked:</strong> {review.strengths.join(" ")}</p>}
          {review.improvements.length > 0 && (
            <div style={{ marginTop: 10, fontSize: 13 }}>
              <strong>Do next:</strong>
              <ol style={{ margin: "6px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>{review.improvements.map((t, i) => <li key={i}>{t}</li>)}</ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PlaygroundBlock({ block, sid, player, aiLeft, onAiUsed }: { block: Extract<PublicBlock, { type: "playground" }>; sid: string; player: string; aiLeft: number; onAiUsed: (left?: number) => void }) {
  const { ensureAge } = useAgeGate();
  const [prompt, setPrompt] = useState("");
  const [out, setOut] = useState<{ output: string; critique: string; tips: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setError("");
    const ageAttestation = await ensureAge();
    if (!ageAttestation) return;
    setBusy(true);
    try {
      const r = await post<{ output: string; critique: string; tips: string[]; aiCallsLeft: number }>(`/api/sublevels/${sid}/playground`, { player, blockId: block.id, prompt, ageAttestation });
      setOut(r);
      onAiUsed(r.aiCallsLeft);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.aiCallsLeft != null) onAiUsed(e.aiCallsLeft);
    } finally { setBusy(false); }
  };
  return (
    <div style={{ ...cardStyle, borderColor: "rgba(0,245,212,0.35)" }} data-testid={`block-playground-${block.id}`}>
      <p style={{ ...mono, color: C.teal, marginBottom: 10 }}>AI playground</p>
      <p style={{ fontSize: 15, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{block.instructions}</p>
      <p style={{ fontSize: 13, color: C.dim, margin: "8px 0 14px" }}>Goal: {block.goal}</p>
      <label htmlFor={`pg-${block.id}`} style={{ position: "absolute", left: -9999 }}>Your prompt</label>
      <textarea id={`pg-${block.id}`} rows={4} maxLength={2000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Write your prompt…" style={{ ...field, fontFamily: "'Space Mono', monospace", fontSize: 13 }} data-testid={`pg-input-${block.id}`} />
      <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
        <button type="button" style={btn(true, busy || prompt.trim().length < 5 || aiLeft <= 0)} disabled={busy || prompt.trim().length < 5 || aiLeft <= 0} onClick={run} data-testid={`pg-run-${block.id}`}>
          <Play size={14} style={{ display: "inline", marginRight: 6, verticalAlign: -2 }} />{busy ? "Running…" : "Run it"}
        </button>
        <span style={{ fontSize: 12, color: C.dim }}>{aiLeft} AI runs left</span>
      </div>
      {error && <p style={{ marginTop: 10, fontSize: 13, color: C.red }}>{error}</p>}
      {out && (
        <div style={{ marginTop: 16, display: "grid", gap: 12 }} aria-live="polite" data-testid={`pg-output-${block.id}`}>
          <div style={{ padding: 14, borderRadius: 10, background: "rgba(0,0,0,0.4)", border: `1px solid ${C.line}` }}>
            <p style={{ ...mono, color: C.dim, marginBottom: 8 }}>What your prompt produced</p>
            <p style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{out.output}</p>
          </div>
          <div style={{ fontSize: 14, lineHeight: 1.6 }}>
            <p><strong>Coach:</strong> {out.critique}</p>
            {out.tips.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>{out.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SublevelPlayerPage() {
  const { id } = useParams<{ id: string }>();
  const player = useMemo(getPlayerKey, []);
  const { data, isLoading, error } = useQuery<PlayData>({
    queryKey: ["/api/sublevels", id, "play"],
    queryFn: async () => {
      const res = await fetch(`/api/sublevels/${id}/play?player=${player}`);
      if (!res.ok) throw new Error("not found");
      return res.json();
    },
    retry: false,
  });
  usePageMeta({ title: data?.title, description: data?.description });

  const [completedList, setCompletedList] = useState<string[]>([]);
  const [aiLeft, setAiLeft] = useState(0);
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!data) return;
    setCompletedList(data.completed);
    setAiLeft(data.aiCallsLeft);
    const done = new Set(data.completed);
    // Resume at the first level that still has work.
    const firstOpen = data.spec.levels.findIndex((_, i) => !isLevelComplete(data.spec, i, done));
    setActive(firstOpen === -1 ? data.spec.levels.length - 1 : firstOpen);
  }, [data]);

  const completed = useMemo(() => new Set(completedList), [completedList]);

  if (isLoading) return <main style={{ minHeight: "100vh", background: C.bg, color: C.dim, display: "grid", placeItems: "center" }}>Loading…</main>;
  if (error || !data) {
    return (
      <main style={{ minHeight: "100vh", background: C.bg, color: C.text, display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        <div><h1 style={{ ...display, fontSize: 48 }}>Not available</h1><p style={{ color: C.dim, marginTop: 8 }}>This Sublevel doesn't exist or isn't published yet.</p></div>
      </main>
    );
  }

  const spec = data.spec;
  const pct = progressPercent(spec, completed);
  const allDone = isSublevelComplete(spec, completed);
  const level = spec.levels[active];

  // Merge, never replace: two answers can finish at almost the same time and
  // each response only knows what the server had when it was written.
  const onCompleted = (next: string[]) => {
    setCompletedList((prev) => {
      const before = new Set(prev);
      const after = new Set([...prev, ...next]);
      if (!isLevelComplete(spec, active, before) && isLevelComplete(spec, active, after)) fireConfetti(isSublevelComplete(spec, after) ? 90 : 40);
      return Array.from(after);
    });
  };
  // The server reports the exact allowance left after each call.
  const onAiUsed = (left?: number) => setAiLeft((n) => (left != null ? left : Math.max(0, n - 1)));

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'DM Sans', system-ui, sans-serif" }} data-testid="page-sublevel-player">
      <main style={{ maxWidth: 820, margin: "0 auto", padding: "40px 20px 24px" }}>
        <p style={{ ...mono, color: C.yellow }}>Sublevel{data.storeName ? ` · ${data.storeName}` : ""}</p>
        <h1 style={{ ...display, fontSize: "clamp(40px, 8vw, 68px)", margin: "10px 0" }} data-testid="text-sublevel-title">{data.title}</h1>
        {data.description && <p style={{ color: C.dim, fontSize: 16, lineHeight: 1.6 }}>{data.description}</p>}

        <div style={{ margin: "24px 0 8px", height: 10, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
          <div style={{ width: `${pct}%`, height: "100%", background: `linear-gradient(90deg, ${C.yellow}, ${C.pink})`, transition: "width .6s" }} />
        </div>
        <p style={{ fontSize: 13, color: C.dim }} data-testid="text-sublevel-progress">{pct}% complete</p>

        <nav aria-label="Levels" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 10, margin: "22px 0 30px" }}>
          {spec.levels.map((l, i) => {
            const open = isLevelUnlocked(spec, i, completed);
            const done = isLevelComplete(spec, i, completed);
            const current = i === active;
            return (
              <button
                key={l.id} type="button" disabled={!open} onClick={() => setActive(i)} aria-current={current ? "step" : undefined}
                aria-label={`Level ${i + 1}: ${l.title}${done ? ", completed" : open ? "" : ", locked"}`}
                style={{ padding: "14px 8px", borderRadius: 12, cursor: open ? "pointer" : "not-allowed", color: C.text, textAlign: "center", background: done ? "rgba(0,245,212,0.10)" : current ? "rgba(245,230,66,0.10)" : C.card, border: `1px solid ${current ? C.yellow : done ? "rgba(0,245,212,0.5)" : C.line}`, opacity: open ? 1 : 0.45 }}
                data-testid={`level-tile-${i}`}
              >
                <div style={{ ...display, fontSize: 26 }}>{String(i + 1).padStart(2, "0")}</div>
                <div style={{ marginTop: 6, height: 16, display: "grid", placeItems: "center" }}>{done ? <Check size={15} color={C.teal} /> : !open ? <Lock size={13} /> : null}</div>
              </button>
            );
          })}
        </nav>

        {allDone && (
          <div style={{ ...cardStyle, borderColor: C.teal, textAlign: "center", marginBottom: 24 }} data-testid="card-sublevel-complete">
            <Trophy size={30} color={C.yellow} style={{ margin: "0 auto 8px" }} />
            <h2 style={{ ...display, fontSize: 38 }}>You cleared every level</h2>
            <p style={{ color: C.dim, marginTop: 6 }}>Nice work. You can revisit any level above.</p>
          </div>
        )}

        <section aria-labelledby="level-title">
          <p style={{ ...mono, color: C.dim }}>Level {active + 1} of {spec.levels.length}</p>
          <h2 id="level-title" style={{ ...display, fontSize: 38, margin: "6px 0 8px" }}>{level.title}</h2>
          {level.summary && <p style={{ color: C.dim, marginBottom: 18, lineHeight: 1.6 }}>{level.summary}</p>}
          <div style={{ display: "grid", gap: 16 }}>
            {level.blocks.map((b) => {
              if (b.type === "lesson") return (
                <article key={b.id} style={cardStyle} data-testid={`block-lesson-${b.id}`}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 10 }}>{b.title}</h3>
                  <p style={{ fontSize: 15, lineHeight: 1.7, color: "rgba(250,250,245,0.85)", whiteSpace: "pre-wrap" }}>{b.body}</p>
                </article>
              );
              if (b.type === "quiz") return <QuizBlock key={b.id} block={b} sid={data.id} player={player} done={completed.has(b.id)} onCompleted={onCompleted} />;
              if (b.type === "lab") return <LabBlock key={b.id} block={b} sid={data.id} player={player} done={completed.has(b.id)} aiLeft={aiLeft} onCompleted={onCompleted} onAiUsed={onAiUsed} />;
              return <PlaygroundBlock key={b.id} block={b} sid={data.id} player={player} aiLeft={aiLeft} onAiUsed={onAiUsed} />;
            })}
          </div>
          {isLevelComplete(spec, active, completed) && active < spec.levels.length - 1 && (
            <div style={{ marginTop: 22, textAlign: "right" }}>
              <button type="button" style={btn()} onClick={() => { setActive(active + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} data-testid="button-next-level">Next level →</button>
            </div>
          )}
        </section>
      </main>
      <ReportCopyrightLink color="rgba(250,250,245,0.45)" />
      <p style={{ textAlign: "center", fontSize: 11, color: "rgba(250,250,245,0.35)", paddingBottom: 24 }}>
        AI feedback is generated automatically and can be wrong. Powered by <a href="/" style={{ color: C.yellow }}>Sellisy</a>
      </p>
    </div>
  );
}
