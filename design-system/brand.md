# Sellisy Brand DNA v2.0 — "The Governor & Your Economy Crew"

## Slogan & Positioning

- **Slogan:** **Grow your own economy.**
- **Supporting line:** *Other platforms stop at checkout. Sellisy starts there.*
- **Core Equation:** `Your Economy = Customers × Lifetime Value`

## Wordmark (`SellisyWordmark`)

**SELL`I`SY** set in **Bricolage Grotesque** (800 ExtraBold), with the center `I` framed in a Signal Yellow (`#F5E642`) pill badge so it reads with crisp contrast on both Archival Paper and Midnight Studio surfaces.

## Surface Rhythm (Dual-Polarity)

- **Archival Paper (Default):** Warm `#F7F5EE` canvas with subtle ink dot-grid (`.s-paper-dots`), pure white `#FFFFFF` rounded cards, soft pastel top-washes (`.s-wash-*`) per crew specialist.
- **Obsidian Power Blocks (`.s-obsidian-card`):** `#111114` high-contrast dark blocks reserved for the **Economy Scoreboard**, **Sublevels Showcase**, **Kinetic Ticker**, and **Closing CTA** — carrying Sellisy's GPU-composited drifting ambient orbs and glowing yellow-to-pink `RevenuePulse` curve.
- **Dark / Calm Modes:** Built-in toggles in the Dashboard sidebar footer (`useTheme()`).

## Typography (100% Self-Hosted in `client/public/fonts/`)

- **Display & Big Money:** `Bricolage Grotesque` (600–800) via `.s-font-display` / `font-display`
- **UI & Body:** `Plus Jakarta Sans` (fallback `DM Sans`, `Inter`)
- **Ledgers, Telemetry & Money:** `JetBrains Mono` (`tabular-nums`)

## The 8-Person Economy Crew (`client/public/crew/`)

1. **The Governor** (`governor.jpg`, `governor-desk.jpg`) — Chief Economist & Crew Lead (`LIVE`)
2. **Support** (`support.jpg`) — 24/7 Portal Concierge (`LIVE`)
3. **Reputation** (`reputation.jpg`) — Review Replies & Social Proof (`LIVE`)
4. **Growth** (`growth.jpg`) — Customer Memory & Win-Back (`LIVE`)
5. **Offers** (`offers.jpg`) — Bundles, Upsells & Memberships (`NEXT`)
6. **Sublevels** (`sublevels.jpg`) — Alive Interactive Products (`SUBLEVELS LIVE`)
7. **Finder** (`finder.jpg`) — New Buyer Discovery & Affiliates (`PLANNED`)
8. **Campaigns** (`campaigns.jpg`) — Launch & Seasonal Campaigns (`PLANNED`)

## Reusable Crew Components (`client/src/components/crew/`)

- `SellisyWordmark` — evolved `SELL[I]SY` logo
- `CrewAvatar` — circular bold-ink portrait with `"Psst, poke them"` spring bounce
- `CrewHeroBanner` — Governor desk hero with flanking poke-able crew & live speech bubbles
- `CrewOrgMap` — visual org chart connecting The Governor to all 7 specialists
- `LifetimeLedgerCard` — signature receipt-style buyer lifetime ledger (`$19 → $367`)
- `AskGovernorPill` — persistent bottom-right floating concierge pill & briefing drawer
