import { useReducedMotion } from "@/hooks/use-reduced-motion";

// A self-contained "Command Center" preview panel for the marketing hero.
// It renders a stylized, non-interactive mock of the Sellisy dashboard in the
// exact brand DNA (neon triad, Bebas numbers, Space Mono labels, halftone) so
// the landing page SHOWS the product, not just describes it. All numbers are
// illustrative demo data — this is a product screenshot rendered in the DOM,
// never real user analytics.

const YELLOW = "#F5E642";
const PINK = "#FF3CAC";
const TEAL = "#00F5D4";
const ORANGE = "#FF6B35";

// A tiny sparkline from a fixed series (0..1 ratios) → smooth neon line.
function Spark({ points, color }: { points: number[]; color: string }) {
  const W = 60, H = 20;
  const path = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * W;
      const y = H - v * H;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <path d={path} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
    </svg>
  );
}

function SignalTile({
  label, value, delta, accent, spark,
}: { label: string; value: string; delta: string; accent: string; spark: number[] }) {
  return (
    <div className="cp-tile" style={{ borderColor: `${accent}38` }}>
      <div aria-hidden="true" className="cp-tile-edge" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <div className="flex items-center justify-between mb-1.5">
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 8.5, textTransform: "uppercase", letterSpacing: "0.14em", color: "rgba(250,250,245,0.5)" }}>
          {label}
        </span>
        <Spark points={spark} color={accent} />
      </div>
      <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 30, lineHeight: 0.9, letterSpacing: "0.5px", color: "var(--s-white)" }}>
        {value}
      </div>
      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 9, color: accent }}>{delta}</span>
    </div>
  );
}

// Mini Revenue Pulse — same visual language as the real dashboard chart.
function MiniPulse({ animate }: { animate: boolean }) {
  const W = 320, H = 74, PAD = 6;
  const series = [8, 14, 10, 22, 18, 30, 26, 40, 34, 52, 46, 66, 58, 78];
  const max = Math.max(...series);
  const pts = series.map((v, i) => {
    const x = PAD + (i / (series.length - 1)) * (W - 2 * PAD);
    const y = H - PAD - (v / max) * (H - 2 * PAD - 8);
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height: 74 }} aria-hidden="true">
      <defs>
        <linearGradient id="cp-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={YELLOW} stopOpacity="0.3" />
          <stop offset="60%" stopColor={PINK} stopOpacity="0.1" />
          <stop offset="100%" stopColor={PINK} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cp-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={YELLOW} />
          <stop offset="100%" stopColor={PINK} />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#cp-fill)" />
      <path d={line} fill="none" stroke="url(#cp-line)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 4px rgba(255,60,172,0.4))" }} />
      <circle cx={ex} cy={ey} r="6" fill={PINK} opacity="0.22">
        {animate && <animate attributeName="r" values="4;9;4" dur="2.4s" repeatCount="indefinite" />}
        {animate && <animate attributeName="opacity" values="0.24;0.04;0.24" dur="2.4s" repeatCount="indefinite" />}
      </circle>
      <circle cx={ex} cy={ey} r="3" fill="var(--s-white)" stroke={PINK} strokeWidth="1.6" />
    </svg>
  );
}

export function CommandPreview() {
  const animate = !useReducedMotion();
  return (
    // Decorative product mock — hidden from assistive tech so its illustrative
    // numbers ("LIVE · 7 VISITORS", "$4,280") aren't read as real data.
    <div className="cp-wrap s-float-card" aria-hidden="true">
      <div className="cp-panel">
        {/* halftone DNA texture */}
        <div aria-hidden="true" className="cp-halftone" />

        {/* top bar */}
        <div className="cp-topbar">
          <div className="flex items-center gap-2 min-w-0">
            <span className="cp-dot" style={{ background: "#FF5F57" }} />
            <span className="cp-dot" style={{ background: "#FEBC2E" }} />
            <span className="cp-dot" style={{ background: "#28C840" }} />
            <span className="cp-crumb">sellisy.com / dashboard</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="cp-live">
              <span className="cp-live-dot" /> LIVE · 7 VISITORS
            </span>
          </div>
        </div>

        {/* body */}
        <div className="cp-body">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.16em", color: "rgba(250,250,245,0.45)" }}>
                Command Center
              </span>
              <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 22, letterSpacing: "0.5px", color: "var(--s-white)", lineHeight: 1 }}>
                Good evening, creator
              </div>
            </div>
            <span className="cp-viewstore">View store →</span>
          </div>

          <div className="cp-tiles">
            <SignalTile label="Revenue" value="$4,280" delta="▲ 18%" accent={YELLOW} spark={[0.2, 0.35, 0.3, 0.5, 0.45, 0.7, 0.85]} />
            <SignalTile label="Orders" value="132" delta="▲ 9%" accent={PINK} spark={[0.3, 0.4, 0.35, 0.55, 0.5, 0.65, 0.8]} />
            <SignalTile label="Products" value="18" delta="▲ 3" accent={TEAL} spark={[0.4, 0.42, 0.5, 0.48, 0.6, 0.62, 0.75]} />
          </div>

          <div className="cp-chart">
            <div className="flex items-center justify-between mb-1">
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 8.5, textTransform: "uppercase", letterSpacing: "0.14em", color: "rgba(250,250,245,0.5)" }}>
                Revenue Pulse · 14d
              </span>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 8.5, color: ORANGE }}>NOW</span>
            </div>
            <MiniPulse animate={animate} />
          </div>

          <div className="cp-gdp">
            <div className="flex items-center justify-between mb-1.5">
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 8.5, textTransform: "uppercase", letterSpacing: "0.14em", color: "rgba(250,250,245,0.5)" }}>
                Your GDP · Leveling up
              </span>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 8.5, color: PINK }}>$720 to $5K</span>
            </div>
            <div className="cp-track">
              <div className="cp-fill" style={{ width: "86%" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
