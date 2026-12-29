// The Sellisy mockup standard.
//
// Every product mockup on Sellisy is drawn by this file, so they all share one
// look: the seller's REAL pages (never redrawn by AI) resting on a soft paper
// backdrop tinted with the store's accent colour, with one consistent shadow.
//
// A set is always four shots, in the shapes the store already uses:
//
//   cover    1200 x 1200   the product on its own; becomes the main image
//   inside   1200 x 1200   what is inside: more pages, or a close-up
//   banner   1600 x 900    wide, with calm space on the left for store text
//   pin      1200 x 1600   tall, ready for Pinterest
//
// Two frames, chosen from the shape of what the seller dropped in:
//
//   paper    upright pages (ebooks, printables, planners): a sheet with a
//            hairline edge
//   browser  wide screenshots (web templates, dashboards): a browser window
//
// This file only uses the plain canvas 2D API and no browser globals, so the
// same code can be run outside a browser to check the output.

export type ShotId = "cover" | "inside" | "banner" | "pin";
export type FrameKind = "paper" | "browser";

export interface ShotSize { id: ShotId; label: string; width: number; height: number }

export const SHOTS: ShotSize[] = [
  { id: "cover", label: "Cover", width: 1200, height: 1200 },
  { id: "inside", label: "Inside", width: 1200, height: 1200 },
  { id: "banner", label: "Banner", width: 1600, height: 900 },
  { id: "pin", label: "Pinterest", width: 1200, height: 1600 },
];

/** One page of the seller's product, already decoded into something drawable. */
export interface PageSource { image: unknown; width: number; height: number }

export const PAPER = "#F7F5EE";
export const DEFAULT_ACCENT = "#F5E642";

// ── Colour ──────────────────────────────────────────────────────────────

export function parseHex(hex: string | null | undefined): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

/** Blend `amount` (0..1) of colour b into colour a. */
export function mix(a: string, b: string, amount: number): string {
  const x = parseHex(a) ?? [247, 245, 238];
  const y = parseHex(b) ?? x;
  return toHex(x.map((v, i) => v + (y[i] - v) * amount));
}

/** The backdrop colours for a store accent. Always light, whatever the accent. */
export function backdropFor(accent: string | null | undefined): { top: string; bottom: string; disc: string } {
  const a = parseHex(accent) ? (accent as string) : DEFAULT_ACCENT;
  return { top: mix(PAPER, a, 0.1), bottom: mix(PAPER, a, 0.3), disc: mix(PAPER, a, 0.52) };
}

// ── Layout ──────────────────────────────────────────────────────────────

export function frameFor(page: Pick<PageSource, "width" | "height">): FrameKind {
  return page.width > page.height * 1.15 ? "browser" : "paper";
}

/**
 * One page placed in a shot. Positions and sizes are fractions of the shot
 * (centre x/y, and the size of the box the page must fit inside), so the same
 * layout works at any resolution.
 */
export interface Placement {
  page: number;
  cx: number;
  cy: number;
  boxW: number;
  boxH: number;
  /** Degrees, clockwise. */
  rotate: number;
  /** Show only the top part of the page: the fraction of its height to keep. */
  cropTop?: number;
}

/** Largest size with the page's proportions that fits inside the box. */
export function fit(pageW: number, pageH: number, boxW: number, boxH: number): { w: number; h: number } {
  const scale = Math.min(boxW / pageW, boxH / pageH);
  return { w: pageW * scale, h: pageH * scale };
}

/**
 * Where each page goes, drawn back to front. With one page, the second page
 * slot becomes a close-up of the same page: nothing is invented.
 */
export function layout(shot: ShotId, frame: FrameKind, pageCount: number): Placement[] {
  const many = pageCount >= 2;
  const p = (i: number) => Math.min(i, pageCount - 1);

  if (frame === "browser") {
    switch (shot) {
      case "cover":
        return [{ page: 0, cx: 0.5, cy: 0.5, boxW: 0.84, boxH: 0.7, rotate: 0 }];
      case "inside":
        return many
          ? [
              { page: p(2), cx: 0.6, cy: 0.33, boxW: 0.66, boxH: 0.42, rotate: 3 },
              { page: p(1), cx: 0.42, cy: 0.67, boxW: 0.7, boxH: 0.46, rotate: -3 },
            ]
          : [{ page: 0, cx: 0.5, cy: 0.5, boxW: 0.9, boxH: 0.74, rotate: -2, cropTop: 0.5 }];
      case "banner":
        return many
          ? [
              { page: p(1), cx: 0.76, cy: 0.42, boxW: 0.4, boxH: 0.6, rotate: 3 },
              { page: 0, cx: 0.6, cy: 0.55, boxW: 0.52, boxH: 0.72, rotate: -2 },
            ]
          : [{ page: 0, cx: 0.64, cy: 0.5, boxW: 0.6, boxH: 0.78, rotate: -2 }];
      case "pin":
        return many
          ? [
              { page: 0, cx: 0.5, cy: 0.3, boxW: 0.86, boxH: 0.4, rotate: -2 },
              { page: p(1), cx: 0.5, cy: 0.72, boxW: 0.8, boxH: 0.38, rotate: 2 },
            ]
          : [
              { page: 0, cx: 0.5, cy: 0.3, boxW: 0.86, boxH: 0.4, rotate: -2 },
              { page: 0, cx: 0.5, cy: 0.72, boxW: 0.84, boxH: 0.36, rotate: 2, cropTop: 0.45 },
            ];
    }
  }

  switch (shot) {
    case "cover":
      return [{ page: 0, cx: 0.5, cy: 0.5, boxW: 0.62, boxH: 0.76, rotate: -4 }];
    case "inside":
      return many
        ? [
            { page: p(2), cx: 0.7, cy: 0.5, boxW: 0.42, boxH: 0.62, rotate: 9 },
            { page: p(1), cx: 0.3, cy: 0.5, boxW: 0.42, boxH: 0.62, rotate: -9 },
            { page: 0, cx: 0.5, cy: 0.52, boxW: 0.46, boxH: 0.7, rotate: 0 },
          ]
        : [{ page: 0, cx: 0.5, cy: 0.5, boxW: 0.8, boxH: 0.74, rotate: 3, cropTop: 0.5 }];
    case "banner":
      return many
        ? [
            { page: p(2), cx: 0.86, cy: 0.52, boxW: 0.24, boxH: 0.66, rotate: 8 },
            { page: p(1), cx: 0.74, cy: 0.5, boxW: 0.26, boxH: 0.72, rotate: 3 },
            { page: 0, cx: 0.6, cy: 0.5, boxW: 0.3, boxH: 0.8, rotate: -4 },
          ]
        : [{ page: 0, cx: 0.68, cy: 0.5, boxW: 0.34, boxH: 0.82, rotate: -4 }];
    case "pin":
      return many
        ? [
            { page: p(2), cx: 0.68, cy: 0.56, boxW: 0.52, boxH: 0.52, rotate: 8 },
            { page: p(1), cx: 0.34, cy: 0.58, boxW: 0.52, boxH: 0.52, rotate: -8 },
            { page: 0, cx: 0.5, cy: 0.48, boxW: 0.62, boxH: 0.62, rotate: -2 },
          ]
        : [{ page: 0, cx: 0.5, cy: 0.5, boxW: 0.72, boxH: 0.74, rotate: -3 }];
  }
}

// ── Drawing ─────────────────────────────────────────────────────────────

type Ctx = CanvasRenderingContext2D;

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBackdrop(ctx: Ctx, W: number, H: number, accent: string | null | undefined, focusX: number) {
  const c = backdropFor(accent);
  const wash = ctx.createLinearGradient(0, 0, W * 0.35, H);
  wash.addColorStop(0, c.top);
  wash.addColorStop(1, c.bottom);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  // One large disc of the accent colour behind the product: it gives the
  // shot depth and carries the store's colour without touching the product.
  const r = Math.min(W, H) * 0.4;
  const disc = ctx.createRadialGradient(focusX * W, H * 0.52, r * 0.2, focusX * W, H * 0.52, r);
  disc.addColorStop(0, c.disc);
  disc.addColorStop(1, mix(c.disc, c.bottom, 0.35));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(focusX * W, H * 0.52, r, 0, Math.PI * 2);
  ctx.fill();

  // A soft light from the upper left, so the surface does not look flat.
  const glow = ctx.createRadialGradient(W * 0.28, H * 0.2, 0, W * 0.28, H * 0.2, Math.max(W, H) * 0.75);
  glow.addColorStop(0, "rgba(255,255,255,0.45)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
}

/** The one shadow every mockup uses: a wide soft one plus a tight contact one. */
function castShadow(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, unit: number) {
  for (const [blur, offset, alpha] of [[unit * 0.06, unit * 0.028, 0.2], [unit * 0.012, unit * 0.006, 0.18]] as const) {
    ctx.save();
    ctx.shadowColor = `rgba(20,20,22,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetY = offset;
    ctx.fillStyle = "#FFFFFF";
    roundedRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlacement(ctx: Ctx, W: number, H: number, frame: FrameKind, pl: Placement, page: PageSource) {
  const unit = Math.min(W, H);
  const keep = pl.cropTop ?? 1;
  const srcH = page.height * keep;

  // The browser frame adds a title bar above the screenshot.
  const bar = frame === "browser" ? unit * 0.034 : 0;
  const boxW = pl.boxW * W;
  const boxH = pl.boxH * H - bar;
  const { w, h } = fit(page.width, srcH, boxW, boxH);
  const totalH = h + bar;
  const radius = frame === "browser" ? unit * 0.014 : unit * 0.006;

  ctx.save();
  ctx.translate(pl.cx * W, pl.cy * H);
  ctx.rotate((pl.rotate * Math.PI) / 180);
  const x = -w / 2;
  const y = -totalH / 2;

  castShadow(ctx, x, y, w, totalH, radius, unit);

  ctx.save();
  roundedRect(ctx, x, y, w, totalH, radius);
  ctx.clip();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, w, totalH);
  if (bar > 0) {
    ctx.fillStyle = "#ECEAE3";
    ctx.fillRect(x, y, w, bar);
    const dot = bar * 0.17;
    ["#E8695B", "#E9B949", "#5FB878"].forEach((colour, i) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x + bar * 0.55 + i * dot * 3.2, y + bar / 2, dot, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(page.image as CanvasImageSource, 0, 0, page.width, srcH, x, y + bar, w, h);
  ctx.restore();

  // Hairline edge, so a white page does not melt into a light backdrop.
  ctx.strokeStyle = "rgba(20,20,22,0.14)";
  ctx.lineWidth = Math.max(1, unit * 0.0012);
  roundedRect(ctx, x, y, w, totalH, radius);
  ctx.stroke();
  ctx.restore();
}

/** Draw one shot of the standard set onto a canvas of exactly the shot's size. */
export function drawShot(ctx: Ctx, shot: ShotSize, pages: PageSource[], accent?: string | null): void {
  if (pages.length === 0) throw new Error("A mockup needs at least one page.");
  const frame = frameFor(pages[0]);
  const placements = layout(shot.id, frame, pages.length);
  // The disc sits behind the middle of the product group.
  const focusX = placements.reduce((sum, pl) => sum + pl.cx, 0) / placements.length;
  drawBackdrop(ctx, shot.width, shot.height, accent, focusX);
  for (const pl of placements) {
    drawPlacement(ctx, shot.width, shot.height, frame, pl, pages[pl.page]);
  }
}
