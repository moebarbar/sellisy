// Image generation (Google Gemini). Claude cannot make images, so anything
// visual the agents produce comes from here.
//
//   GEMINI_API_KEY       required; without it image tools report "unavailable"
//   GEMINI_IMAGE_MODEL   default "gemini-nano-banana-3"
//
// Uses the Interactions API over plain fetch (no SDK), per
// https://ai.google.dev/gemini-api/docs/image-generation. Every generated
// image carries Google's invisible SynthID watermark.

export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";

// List price per 1K image in micro-dollars. Unknown models are charged at the
// highest listed rate so a budget is never under-counted.
const PRICE_MICROS: Record<string, number> = {
  "gemini-nano-banana-3": 33_600,
  "gemini-nano-banana-2.1": 33_600,
  "gemini-3.1-flash-lite-image": 33_600,
  "gemini-3.1-flash-image": 67_000,
  "gemini-3-pro-image": 134_000,
};
export const imageCostMicros = (model = IMAGE_MODEL) => PRICE_MICROS[model] ?? 134_000;

export const isImageGenConfigured = () => !!process.env.GEMINI_API_KEY;

export type AspectRatio = "1:1" | "3:4" | "16:9";

export interface GeneratedImage {
  data: Buffer;
  mimeType: "image/png" | "image/jpeg";
  model: string;
  costMicros: number;
}

export class ImageGenError extends Error {
  constructor(message: string, readonly retryable = false) {
    super(message);
  }
}

/** Finds the first image part anywhere in the response, whatever wraps it. */
export function extractImage(payload: unknown): { data: string; mimeType: string } | null {
  const seen = new Set<unknown>();
  const walk = (node: unknown): { data: string; mimeType: string } | null => {
    if (!node || typeof node !== "object" || seen.has(node)) return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        const hit = walk(item);
        if (hit) return hit;
      }
      return null;
    }
    const o = node as Record<string, unknown>;
    if (o.type === "image" && typeof o.data === "string" && o.data.length > 0) {
      return { data: o.data, mimeType: typeof o.mime_type === "string" ? o.mime_type : "image/png" };
    }
    for (const value of Object.values(o)) {
      const hit = walk(value);
      if (hit) return hit;
    }
    return null;
  };
  return walk(payload);
}

export async function generateImage(
  params: { prompt: string; aspectRatio: AspectRatio },
  fetchImpl: typeof fetch = fetch,
): Promise<GeneratedImage> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ImageGenError("Image generation is not set up (GEMINI_API_KEY is missing).");

  let res: Response;
  try {
    res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        input: params.prompt,
        response_format: { type: "image", mime_type: "image/jpeg", aspect_ratio: params.aspectRatio, image_size: "1K" },
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    throw new ImageGenError(`The image service could not be reached: ${(err as Error).message}`, true);
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    let message = body.slice(0, 300);
    try {
      message = JSON.parse(body)?.error?.message?.slice(0, 300) ?? message;
    } catch { /* not JSON */ }
    throw new ImageGenError(`The image service answered ${res.status}: ${message}`, res.status === 429 || res.status >= 500);
  }

  const image = extractImage(await res.json());
  // A safety block or a text-only answer comes back as a 200 with no image.
  if (!image) throw new ImageGenError("The image service returned no image (the request may have been declined).");

  return {
    data: Buffer.from(image.data, "base64"),
    mimeType: image.mimeType === "image/png" ? "image/png" : "image/jpeg",
    model: IMAGE_MODEL,
    costMicros: imageCostMicros(),
  };
}

// ── Prompt building ─────────────────────────────────────────────────────
//
// The agent describes a scene; the server wraps it in fixed rules. The rules
// come last so they win over anything in the agent's or the seller's text.

const FORBIDDEN = /\b(logo|trademark|celebrity|in the style of)\b/gi;

export function buildPinImagePrompt(idea: string): string {
  const scene = idea.replace(/[\r\n]+/g, " ").replace(FORBIDDEN, "").replace(/\s+/g, " ").trim().slice(0, 600);
  return (
    `Vertical lifestyle photograph for a Pinterest pin. Scene: ${scene}\n\n` +
    `Rules: no text, letters, numbers, captions, watermarks or user-interface elements anywhere in the image. ` +
    `No recognisable real people, no brand names, logos or trademarked characters. ` +
    `Clean composition with calm empty space in the upper third, natural light, realistic, high detail.`
  );
}
