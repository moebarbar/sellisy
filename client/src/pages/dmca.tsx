import { useSearch } from "wouter";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { usePageMeta } from "@/hooks/use-page-meta";
import { DMCA_AGENT, DMCA_AGENT_REGISTERED, LEGAL_LAST_UPDATED } from "@/lib/legal";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ padding: 28, borderRadius: 16, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", backdropFilter: "blur(8px)" }}>
      <h2 className="s-heading" style={{ fontSize: 24, color: "var(--s-white)", marginBottom: 16, letterSpacing: 1 }}>{title}</h2>
      <div className="s-body" style={{ color: "rgba(250,250,245,0.7)", lineHeight: 1.7, fontSize: 15 }}>{children}</div>
    </section>
  );
}

const list: React.CSSProperties = { paddingLeft: 20, listStyle: "decimal", display: "flex", flexDirection: "column", gap: 8, marginTop: 12 };
const gold: React.CSSProperties = { color: "var(--s-yellow)" };

export default function DmcaPage() {
  usePageMeta({
    title: "Copyright & DMCA Policy",
    description: "How to report copyright infringement on Sellisy, how to send a counter-notice, and our repeat-infringer policy.",
  });
  // A "Report copyright infringement" link passes the page it was clicked on.
  const reported = new URLSearchParams(useSearch()).get("url");
  const mailto = `mailto:${DMCA_AGENT.email}?subject=${encodeURIComponent("DMCA takedown notice")}${reported ? `&body=${encodeURIComponent(`Infringing material is at: ${reported}\n\n`)}` : ""}`;

  return (
    <div className="min-h-screen bg-[#050505] relative overflow-hidden">
      <div className="absolute inset-0 s-hero-grid opacity-20 pointer-events-none" />
      <Navbar />
      <main className="relative z-10 pt-32 pb-16 px-6">
        <div className="max-w-3xl mx-auto">
          <div style={{ marginBottom: 56 }}>
            <p className="s-label" style={{ ...gold, marginBottom: 16, fontSize: 11, letterSpacing: 2 }}>// LEGAL</p>
            <h1 className="s-heading" style={{ fontSize: "clamp(44px, 8vw, 84px)", color: "var(--s-white)", marginBottom: 20, lineHeight: 1 }} data-testid="text-dmca-title">
              COPYRIGHT <span style={gold}>&amp; DMCA</span>
            </h1>
            <p style={{ color: "rgba(250,250,245,0.5)", fontSize: 16, fontFamily: "'DM Sans', sans-serif" }}>
              How to report copyright infringement, how to respond if your content was removed, and what happens to repeat infringers.
            </p>
            <p className="s-label" style={{ color: "rgba(250,250,245,0.3)", fontSize: 11, marginTop: 12, letterSpacing: 1 }}>
              Last updated: {LEGAL_LAST_UPDATED}
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {reported && (
              <Section title="YOU ARE REPORTING">
                <p style={{ wordBreak: "break-all" }} data-testid="text-dmca-reported-url">{reported}</p>
                <p style={{ marginTop: 12 }}>Follow the steps in section 02, and include this address in your notice.</p>
              </Section>
            )}

            <Section title="01 / OUR POLICY">
              <p>
                Sellisy hosts stores, products, courses, pages and files that sellers upload. Sellers must own or have the
                rights to everything they upload or sell. We respond to notices of alleged copyright infringement under
                the U.S. Digital Millennium Copyright Act (17 U.S.C. § 512) and remove or disable access to material that
                is reported in a valid notice.
              </p>
            </Section>

            <Section title="02 / REPORT INFRINGEMENT (TAKEDOWN NOTICE)">
              <p>If you believe material on Sellisy infringes your copyright, send our designated agent a written notice that includes all of the following:</p>
              <ol style={list}>
                <li>Your physical or electronic signature (or that of a person authorized to act for the copyright owner).</li>
                <li>Identification of the copyrighted work you say is infringed (or a representative list, for several works).</li>
                <li>Identification of the infringing material and where it is on Sellisy: the exact page address (URL) of the store, product, page or file.</li>
                <li>Your contact details: name, postal address, phone number and email address.</li>
                <li>A statement that you have a good-faith belief that the use is not authorized by the copyright owner, its agent, or the law.</li>
                <li>A statement that the information in the notice is accurate and, under penalty of perjury, that you are the owner or are authorized to act for the owner.</li>
              </ol>
              <p style={{ marginTop: 12 }}>
                Notices missing these items may not be actionable. Knowingly misrepresenting that material is infringing can make you liable for damages (17 U.S.C. § 512(f)).
              </p>
            </Section>

            <Section title="03 / DESIGNATED AGENT">
              <p>Send notices and counter-notices to:</p>
              <div style={{ marginTop: 12, padding: 16, borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }} data-testid="card-dmca-agent">
                {DMCA_AGENT_REGISTERED && (
                  <>
                    <p style={{ margin: 0, color: "var(--s-white)", fontWeight: 600 }}>{DMCA_AGENT.name}</p>
                    <p style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{DMCA_AGENT.address}</p>
                    <p style={{ margin: "4px 0 0" }}>Phone: {DMCA_AGENT.phone}</p>
                  </>
                )}
                <p style={{ margin: DMCA_AGENT_REGISTERED ? "4px 0 0" : 0 }}>
                  Email: <a href={mailto} style={gold} data-testid="link-dmca-email">{DMCA_AGENT.email}</a>
                </p>
              </div>
            </Section>

            <Section title="04 / WHAT HAPPENS NEXT">
              <ol style={list}>
                <li>We review the notice and, if it is valid, remove or disable access to the material promptly.</li>
                <li>We tell the seller who uploaded it and pass along the notice.</li>
                <li>The seller may send a counter-notice (section 05).</li>
                <li>If we receive a valid counter-notice, we forward it to you. We restore the material in 10 to 14 business days unless you tell us you have filed a court action against the seller.</li>
              </ol>
            </Section>

            <Section title="05 / COUNTER-NOTICE (IF YOUR CONTENT WAS REMOVED)">
              <p>If your material was removed by mistake or misidentification, send the designated agent a counter-notice that includes:</p>
              <ol style={list}>
                <li>Your physical or electronic signature.</li>
                <li>Identification of the material that was removed and where it appeared before removal.</li>
                <li>A statement, under penalty of perjury, that you have a good-faith belief the material was removed because of mistake or misidentification.</li>
                <li>Your name, postal address and phone number.</li>
                <li>A statement that you consent to the jurisdiction of the federal district court for your address (or, if you are outside the United States, any district where Sellisy may be found), and that you will accept service of process from the person who sent the original notice.</li>
              </ol>
            </Section>

            <Section title="06 / REPEAT INFRINGERS">
              <p>
                We terminate, in appropriate circumstances, the accounts of sellers who are repeat infringers. As a rule:
                each valid takedown notice counts as a strike against the account that uploaded the material; a strike is
                withdrawn if a valid counter-notice succeeds; and an account that reaches <strong style={{ color: "var(--s-white)" }}>three strikes</strong> is
                terminated and may not open a new one. We may terminate sooner for flagrant or commercial-scale infringement.
              </p>
            </Section>

            <Section title="07 / OTHER RIGHTS">
              <p>
                For trademark complaints, counterfeit goods, or other intellectual-property concerns that are not
                copyright, email <a href={`mailto:${DMCA_AGENT.email}`} style={gold}>{DMCA_AGENT.email}</a> with the details and we will review them.
              </p>
            </Section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
