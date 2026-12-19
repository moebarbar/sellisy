import { reportCopyrightHref } from "@/lib/legal";

// "Report copyright infringement" link shown near seller-uploaded content
// (storefronts, products, bundles, store blogs, knowledge bases, courses).
// Opens the DMCA page with the current page's address pre-filled.
export function ReportCopyrightLink({ color = "#9ca3af" }: { color?: string }) {
  return (
    <div style={{ textAlign: "center", padding: "12px 16px", fontSize: 11 }} data-testid="strip-report-copyright">
      <a
        href="/dmca"
        // Resolved on click so server-rendered HTML stays stable.
        onClick={(e) => { e.currentTarget.href = reportCopyrightHref(window.location.href); }}
        rel="nofollow"
        style={{ color, textDecoration: "underline" }}
        data-testid="link-report-copyright"
      >
        Report copyright infringement
      </a>
    </div>
  );
}
