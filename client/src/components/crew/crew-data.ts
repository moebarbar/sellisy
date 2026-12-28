export type CrewId =
  | "governor"
  | "support"
  | "reputation"
  | "growth"
  | "offers"
  | "sublevels"
  | "finder"
  | "campaigns";

export type CrewStatus = "LIVE" | "SUBLEVELS LIVE" | "NEXT" | "PLANNED";

export interface CrewMember {
  id: CrewId;
  /** Backend agent kind in /api/stores/:storeId/agents when wired */
  backendKind?: string;
  label: string;
  title: string;
  role: string;
  status: CrewStatus;
  avatar: string;
  accent: string;
  ringBg: string;
  washClass: string;
  description: string;
  cadence: string;
  pokeLines: string[];
}

export const CREW_MEMBERS: CrewMember[] = [
  {
    id: "governor",
    label: "The Governor",
    title: "Chief Economist",
    role: "Runs your economy",
    status: "LIVE",
    avatar: "/crew/governor.jpg",
    accent: "#F5E642",
    ringBg: "#FFF59D",
    washClass: "s-wash-yellow",
    description:
      "Holds your store's Customer Memory, tracks lifetime value, stages weekly moves for your nod, and enforces hard monthly AI spend caps.",
    cadence: "Leads the crew",
    pokeLines: [
      "Your economy grew while you slept.",
      "Zero platform fees. Good monetary policy.",
      "Nothing moves money without your nod.",
      "One customer. A lifetime of income.",
    ],
  },
  {
    id: "support",
    backendKind: "support",
    label: "Support",
    title: "Support Concierge",
    role: "Answers every buyer 24/7",
    status: "LIVE",
    avatar: "/crew/support.jpg",
    accent: "#00D6A3",
    ringBg: "#B9F6E5",
    washClass: "s-wash-mint",
    description:
      "Answers customer questions inside your branded portal using your FAQ, product catalog, and real order history — day and night.",
    cadence: "Works on its own",
    pokeLines: [
      "No buyer left in the dark after checkout.",
      "Coffee's hot. Portal inbox is clear.",
      "Answered from your real order history.",
    ],
  },
  {
    id: "reputation",
    backendKind: "reputation",
    label: "Reputation",
    title: "Reputation & Proof",
    role: "Protects your store's voice",
    status: "LIVE",
    avatar: "/crew/reputation.jpg",
    accent: "#FF6B35",
    ringBg: "#FFD0BC",
    washClass: "s-wash-coral",
    description:
      "Drafts thoughtful replies to every customer review in your exact tone and turns happy buyers into public social proof.",
    cadence: "Asks before posting",
    pokeLines: [
      "Another 5-star review — reply drafted.",
      "Your voice, zero generic templates.",
      "Happy buyers are your loudest ad.",
    ],
  },
  {
    id: "growth",
    backendKind: "growth",
    label: "Growth",
    title: "Customer Growth",
    role: "Brings buyers back for life",
    status: "LIVE",
    avatar: "/crew/growth.jpg",
    accent: "#FF3CAC",
    ringBg: "#FFC6E5",
    washClass: "s-wash-pink",
    description:
      "Reads Customer Memory to write past buyers a personal note at the right moment — two weeks after buying or after a quiet stretch. Max 1/month.",
    cadence: "Max 1 note / mo",
    pokeLines: [
      "Dana just bought again! +$49",
      "Personal notes, never spam blasts.",
      "Checking who went quiet for 45 days…",
    ],
  },
  {
    id: "offers",
    backendKind: "offer",
    label: "Offers",
    title: "Offers Strategist",
    role: "Crafts bundles & upsells",
    status: "NEXT",
    avatar: "/crew/offers.jpg",
    accent: "#7B5CFF",
    ringBg: "#DDD2FF",
    washClass: "s-wash-violet",
    description:
      "Spots natural product pairings across your catalog and proposes high-converting bundles, checkout bumps, and membership tiers.",
    cadence: "Coming next",
    pokeLines: [
      "112 buyers are ready for a bundle.",
      "Your best upsell is already in your catalog.",
      "Turn one-off buyers into monthly members.",
    ],
  },
  {
    id: "sublevels",
    backendKind: "product",
    label: "Sublevels",
    title: "Sublevels Architect",
    role: "Builds alive products",
    status: "SUBLEVELS LIVE",
    avatar: "/crew/sublevels.jpg",
    accent: "#00C2FF",
    ringBg: "#BDEEFF",
    washClass: "s-wash-cyan",
    description:
      "Turns static PDFs and ideas into interactive Sublevels — lessons, quizzes, AI-reviewed hands-on labs, and playgrounds buyers can't copy-paste.",
    cadence: "Sublevels live now",
    pokeLines: [
      "Let's turn that PDF into an alive Sublevel.",
      "AI-graded labs buyers actually finish.",
      "Products people can't prompt in 5 seconds.",
    ],
  },
  {
    id: "finder",
    backendKind: "finder",
    label: "Finder",
    title: "Buyer Finder",
    role: "Brings new customers in",
    status: "PLANNED",
    avatar: "/crew/finder.jpg",
    accent: "#2F6BFF",
    ringBg: "#C5D9FF",
    washClass: "s-wash-cobalt",
    description:
      "Finds high-intent buyers through search pages, social autopilot (Pinterest first), and self-serve affiliate recruiting.",
    cadence: "Planned",
    pokeLines: [
      "Found 14 buyers looking for this!",
      "Scouting Pinterest & search intent.",
      "New doors opening into your economy.",
    ],
  },
  {
    id: "campaigns",
    backendKind: "campaign",
    label: "Campaigns",
    title: "Campaign Director",
    role: "Runs launches across channels",
    status: "PLANNED",
    avatar: "/crew/campaigns.jpg",
    accent: "#128048",
    ringBg: "#C4F2DA",
    washClass: "s-wash-emerald",
    description:
      "Plans and coordinates product launches and seasonal campaigns across email newsletters and social channels from one calendar.",
    cadence: "Planned",
    pokeLines: [
      "Launch week calendar is staged.",
      "Newsletter + social lined up for Friday.",
      "Every launch builds your lifelong list.",
    ],
  },
];

export const CREW_BY_ID: Record<CrewId, CrewMember> = Object.fromEntries(
  CREW_MEMBERS.map((m) => [m.id, m]),
) as Record<CrewId, CrewMember>;

export function crewForAgentKind(kind: string): CrewMember {
  const k = kind.toLowerCase();
  const match = CREW_MEMBERS.find(
    (m) => m.backendKind === k || m.id === k || k.includes(m.id),
  );
  return match ?? CREW_BY_ID.governor;
}
