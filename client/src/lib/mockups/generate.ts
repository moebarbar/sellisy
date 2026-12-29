import { SHOTS, drawShot, type PageSource, type ShotId } from "./standards";

export interface Mockup { id: ShotId; label: string; width: number; height: number; file: File; url: string }

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the picture."))), "image/jpeg", quality),
  );

/** Draw the standard four shots. `url` is a temporary preview address: revoke it when done. */
export async function renderMockups(pages: PageSource[], accent: string | null | undefined, baseName: string): Promise<Mockup[]> {
  const safe = baseName.replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40) || "product";
  const out: Mockup[] = [];
  for (const shot of SHOTS) {
    const canvas = document.createElement("canvas");
    canvas.width = shot.width;
    canvas.height = shot.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot draw pictures.");
    drawShot(ctx, shot, pages, accent);
    const blob = await toBlob(canvas, 0.9);
    out.push({ ...shot, file: new File([blob], `${safe}-${shot.id}.jpg`, { type: "image/jpeg" }), url: URL.createObjectURL(blob) });
  }
  return out;
}

/** A small copy of the first page for the listing writer to look at (base64 JPEG, no prefix). */
export function coverForWriter(page: PageSource, maxSide = 512): string {
  const scale = Math.min(1, maxSide / Math.max(page.width, page.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(page.width * scale));
  canvas.height = Math.max(1, Math.round(page.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(page.image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL("image/jpeg", 0.6).split(",")[1] ?? "";
  // The server accepts requests up to 100 KB in all; skip the picture if it would not fit.
  return data.length <= 70_000 ? data : "";
}
