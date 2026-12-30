import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useActiveStore } from "@/lib/store-context";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, FileUp, Images, Loader2, PenLine } from "lucide-react";
import { loadSource, UnsupportedSourceError, type LoadedSource } from "@/lib/mockups/sources";
import { coverForWriter, renderMockups, type Mockup } from "@/lib/mockups/generate";

export interface DraftListing {
  title: string;
  tagline: string;
  description: string;
  highlights: string[];
  tags: string[];
  productType: string;
}

/**
 * Drop the product in, get the standard set of four mockups and a written
 * listing. The pictures are drawn in the browser from the seller's real pages;
 * only the listing uses AI.
 */
export function MockupMaker({
  onAddImages,
  onListing,
  onUseAsDownload,
  disabled,
}: {
  /** Upload these pictures and add them to the product. */
  /** Resolves to how many of the pictures were actually stored. */
  onAddImages: (files: File[]) => Promise<number>;
  onListing: (listing: DraftListing) => void;
  /** Offered for PDFs: use the dropped file as what buyers download. */
  onUseAsDownload?: (file: File) => Promise<void>;
  disabled?: boolean;
}) {
  const { toast } = useToast();
  const { activeStore } = useActiveStore();
  const accent = (activeStore as { accentColor?: string | null } | null)?.accentColor ?? null;
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<LoadedSource | null>(null);
  const [mockups, setMockups] = useState<Mockup[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<"" | "reading" | "adding" | "writing" | "download">("");
  const [dragging, setDragging] = useState(false);
  const [added, setAdded] = useState(false);

  // Preview addresses are temporary: release them when replaced or closed.
  useEffect(() => () => mockups.forEach((m) => URL.revokeObjectURL(m.url)), [mockups]);

  const take = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy("reading");
    setAdded(false);
    try {
      const loaded = await loadSource(f);
      const made = await renderMockups(loaded.pages, accent, f.name);
      setFile(f);
      setSource(loaded);
      setMockups(made);
      setChosen(new Set(made.map((m) => m.id)));
    } catch (err) {
      toast({
        title: err instanceof UnsupportedSourceError ? "Can't make mockups from that file" : "That file couldn't be read",
        description: err instanceof UnsupportedSourceError ? err.message : "Try another PDF or picture. Password-protected PDFs can't be opened.",
        variant: "destructive",
      });
    } finally {
      setBusy("");
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addPictures = async () => {
    const files = mockups.filter((m) => chosen.has(m.id)).map((m) => m.file);
    if (files.length === 0) return;
    setBusy("adding");
    try {
      const stored = await onAddImages(files);
      if (stored > 0) setAdded(true);
    } finally {
      setBusy("");
    }
  };

  const writeListing = async () => {
    if (!source || !file) return;
    setBusy("writing");
    try {
      const res = await apiRequest("POST", "/api/products/draft-listing", {
        fileName: file.name,
        pageCount: source.pageCount,
        text: source.text,
        notes: notes.trim(),
        image: coverForWriter(source.pages[0]),
      });
      onListing(await res.json());
      toast({ title: "Listing written", description: "Check it before you save: it was written by AI from your file." });
    } catch (err) {
      toast({ title: "The listing couldn't be written", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const useAsDownload = async () => {
    if (!file || !onUseAsDownload) return;
    setBusy("download");
    try {
      await onUseAsDownload(file);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4" data-testid="mockup-maker">
      <div>
        <Label>Start from your product</Label>
        <p className="text-xs text-muted-foreground">
          Drop a PDF or a picture of your product. You get four mockups in Sellisy&apos;s standard style, made from your real pages, and a written listing.
        </p>
      </div>

      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void take(e.dataTransfer.files?.[0]); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition-colors ${
          dragging ? "border-foreground bg-card" : "border-border bg-card/60 hover:bg-card"
        } ${disabled || busy ? "pointer-events-none opacity-60" : ""}`}
        data-testid="dropzone-mockup"
      >
        {busy === "reading" ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5 text-muted-foreground" />}
        <span className="font-medium">{busy === "reading" ? "Making your mockups…" : file ? "Drop another file to replace" : "Drop a PDF or picture here, or click to choose"}</span>
        <span className="text-xs text-muted-foreground">PDF, PNG, JPG or WebP. Nothing is uploaded until you add the pictures.</span>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={disabled || !!busy}
          onChange={(e) => void take(e.target.files?.[0])}
          data-testid="input-mockup-file"
        />
      </label>

      {mockups.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="grid-mockups">
            {mockups.map((m) => {
              const on = chosen.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggle(m.id)}
                  aria-pressed={on}
                  className={`group relative overflow-hidden rounded-lg border-2 bg-card text-left ${on ? "border-foreground" : "border-transparent opacity-60"}`}
                  data-testid={`mockup-${m.id}`}
                >
                  <div className="flex aspect-square items-center justify-center bg-muted/50">
                    <img src={m.url} alt={`${m.label} mockup`} className="max-h-full max-w-full object-contain" />
                  </div>
                  <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                    <span className="font-medium">{m.label}</span>
                    <span className="text-muted-foreground">{m.width}×{m.height}</span>
                  </div>
                  {on && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mockup-notes">Anything the listing should mention? (optional)</Label>
            <Input
              id="mockup-notes"
              maxLength={600}
              placeholder="Who it's for, what's included, the format…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-testid="input-mockup-notes"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={!!busy || chosen.size === 0 || added} onClick={addPictures} data-testid="button-mockup-add">
              {busy === "adding" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Images className="mr-1.5 h-3.5 w-3.5" />}
              {added ? "Pictures added" : `Add ${chosen.size} picture${chosen.size === 1 ? "" : "s"}`}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={writeListing} data-testid="button-mockup-listing">
              {busy === "writing" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <PenLine className="mr-1.5 h-3.5 w-3.5" />}
              {busy === "writing" ? "Writing…" : "Write the listing"}
            </Button>
            {onUseAsDownload && source?.kind === "pdf" && (
              <Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={useAsDownload} data-testid="button-mockup-download">
                {busy === "download" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <FileUp className="mr-1.5 h-3.5 w-3.5" />}
                Use this PDF as the download
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            The listing is written by AI from your file and overwrites the title, tagline, description, highlights and tags below. Read it before you save.
          </p>
        </>
      )}
    </div>
  );
}
