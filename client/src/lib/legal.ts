import { isCustomDomain } from "@/lib/utils";

// Legal contact details shown on the public policy pages.
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │ ACTION REQUIRED: DMCA designated agent                                    │
// │                                                                           │
// │ The safe harbor in 17 U.S.C. § 512 only applies once an agent is          │
// │ registered with the US Copyright Office AND the same details are shown    │
// │ on the site. After registering at https://www.copyright.gov/dmca-directory│
// │ fill in name, address and phone below EXACTLY as registered. Until then   │
// │ the page shows only the email address.                                    │
// └─────────────────────────────────────────────────────────────────────────┘
export const DMCA_AGENT = {
  /** Person or role registered as the agent, e.g. "Copyright Agent, Sellisy Inc." */
  name: "",
  /** Full postal address as registered (a P.O. box is allowed). */
  address: "",
  /** Phone number as registered. */
  phone: "",
  /** Monitored inbox for takedown notices. Must be a working address. */
  email: "copyright@sellisy.com",
};

export const DMCA_AGENT_REGISTERED = !!(DMCA_AGENT.name && DMCA_AGENT.address && DMCA_AGENT.phone);

/** Where a "Report copyright infringement" link points. Pre-fills the page being reported. */
export function reportCopyrightHref(url?: string): string {
  return `${legalOrigin()}/dmca${url ? `?url=${encodeURIComponent(url)}` : ""}`;
}

/**
 * Policy pages live on sellisy.com. A storefront on a seller's own domain has
 * no /dmca, /privacy or /terms route, so links from there must be absolute.
 */
export function legalOrigin(): string {
  return typeof window !== "undefined" && isCustomDomain() ? "https://sellisy.com" : "";
}

export const LEGAL_LAST_UPDATED = "December 19, 2026";
