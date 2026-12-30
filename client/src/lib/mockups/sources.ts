import type { PageSource } from "./standards";

// Turns whatever the seller dropped in into drawable pages, in the browser.
// Nothing is uploaded at this stage.
//
//   PDF     the first three pages, plus their text for the listing writer
//   image   the picture itself (a cover, a screenshot of a template)
//
// Anything else (zip, video, a link) has no page to show: the seller is asked
// for a cover picture or a PDF instead.

export const MAX_SOURCE_BYTES = 80 * 1024 * 1024;
const MAX_PAGES = 3;
const TARGET_WIDTH = 1400;
// Kept small: the listing request must fit the server's 100 KB request limit.
const MAX_TEXT_CHARS = 8_000;

export interface LoadedSource {
  pages: PageSource[];
  /** Text found in the file (PDF only), for the listing writer. */
  text: string;
  pageCount: number;
  kind: "pdf" | "image";
}

export class UnsupportedSourceError extends Error {}

const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);
const isImage = (file: File) => /^image\/(png|jpe?g|webp|gif|avif)$/i.test(file.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);

async function loadPdf(file: File): Promise<LoadedSource> {
  // Loaded only when a PDF is dropped: it is a large library.
  const [pdfjs, worker] = await Promise.all([
    // The "legacy" build carries its own polyfills, so it also runs on
    // browsers a year or two old. The default build does not.
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const pages: PageSource[] = [];
    let text = "";
    const count = Math.min(doc.numPages, MAX_PAGES);
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, TARGET_WIDTH / base.width) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push({ image: canvas, width: canvas.width, height: canvas.height });
    }
    // Text from the first pages, enough for the writer to know the product.
    for (let n = 1; n <= Math.min(doc.numPages, 12) && text.length < MAX_TEXT_CHARS; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      text += content.items.map((item) => ("str" in item ? item.str : "")).join(" ") + "\n\n";
    }
    return { pages, text: text.replace(/[ \t]+/g, " ").trim().slice(0, MAX_TEXT_CHARS), pageCount: doc.numPages, kind: "pdf" };
  } finally {
    void task.destroy();
  }
}

async function loadImage(file: File): Promise<LoadedSource> {
  const bitmap = await createImageBitmap(file);
  return { pages: [{ image: bitmap, width: bitmap.width, height: bitmap.height }], text: "", pageCount: 1, kind: "image" };
}

export async function loadSource(file: File): Promise<LoadedSource> {
  if (file.size > MAX_SOURCE_BYTES) throw new UnsupportedSourceError("That file is larger than 80 MB. Drop a smaller PDF, or a cover picture.");
  if (isPdf(file)) return loadPdf(file);
  if (isImage(file)) return loadImage(file);
  throw new UnsupportedSourceError("Mockups are made from a PDF or a picture. For other products, drop a cover picture or a screenshot.");
}
