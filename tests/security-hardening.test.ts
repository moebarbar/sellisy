import { describe, it, expect, vi } from "vitest";

vi.mock("../server/db", () => ({ db: {} }));
vi.mock("../server/storage", () => ({ storage: {} }));

import proxyaddr from "proxy-addr";
import { isCloudflareIp, trustProxy } from "../server/lib/client-ip";
import { jsonForScript, renderMetaBlock } from "../server/og-tags";
import { generateVerificationCode } from "../server/certificate";
import { auditMeta } from "../server/audit";

// What Express computes for req.ip, given the socket address and headers.
const ipFor = (socket: string, xff?: string, hops = 1) =>
  proxyaddr({ socket: { remoteAddress: socket }, connection: { remoteAddress: socket }, headers: xff ? { "x-forwarded-for": xff } : {} } as any, trustProxy(hops));

const PROXY = "10.0.1.5";        // Coolify's proxy, on the container network
const CF = "172.68.10.20";       // a Cloudflare edge address
const VISITOR = "203.0.113.7";
const ATTACKER = "198.51.100.9";

describe("spoofed IP headers", () => {
  it("knows Cloudflare's addresses, v4 and v6, and nothing else", () => {
    expect(isCloudflareIp(CF)).toBe(true);
    expect(isCloudflareIp("::ffff:104.16.0.1")).toBe(true);
    expect(isCloudflareIp("2606:4700:10::6816:1")).toBe(true);
    for (const ip of [VISITOR, "10.0.0.1", "127.0.0.1", "8.8.8.8", "2001:db8::1", "not-an-ip", ""]) expect(isCloudflareIp(ip)).toBe(false);
  });

  it("resolves the real visitor through Cloudflare and our proxy", () => {
    expect(ipFor(PROXY, `${VISITOR}, ${CF}`)).toBe(VISITOR);
  });

  it("resolves the real visitor without Cloudflare", () => {
    expect(ipFor(PROXY, VISITOR)).toBe(VISITOR);
  });

  it("a forged X-Forwarded-For entry is ignored, through Cloudflare", () => {
    // The visitor sent "X-Forwarded-For: 1.2.3.4"; Cloudflare appended their real address.
    expect(ipFor(PROXY, `1.2.3.4, ${ATTACKER}, ${CF}`)).toBe(ATTACKER);
  });

  it("a forged entry is ignored when the server is reached directly", () => {
    expect(ipFor(PROXY, `1.2.3.4, ${ATTACKER}`)).toBe(ATTACKER);
  });

  it("claiming to be Cloudflare from a non-Cloudflare address does not work", () => {
    // Attacker connects directly and pretends a Cloudflare edge forwarded a victim's address.
    expect(ipFor(PROXY, `${VISITOR}, ${CF}, ${ATTACKER}`)).toBe(ATTACKER);
  });

  it("audit logs record req.ip and ignore CF-Connecting-IP and X-Forwarded-For", () => {
    const meta = auditMeta({ headers: { "cf-connecting-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8", "user-agent": "t" }, ip: ATTACKER });
    expect(meta.ip).toBe(ATTACKER);
  });
});

describe("script injection through product and store text", () => {
  const PAYLOAD = `Kit</script><script>alert(document.cookie)</script><!--`;

  it("JSON placed in a script element cannot close it, and still parses to the same value", () => {
    const value = { name: PAYLOAD, note: "a & b \u2028 c" };
    const out = jsonForScript(value);
    expect(out).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(out)).toEqual(value);
  });

  it("a hostile product title stays inside the structured-data block", () => {
    const html = renderMetaBlock({
      title: PAYLOAD, description: PAYLOAD, canonical: "https://sellisy.com/s/x",
      jsonLd: { "@type": "Product", name: PAYLOAD, description: PAYLOAD },
      storefrontSlug: "x",
    } as any);
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("</script><script>");
    // one structured-data block and one tracking script: nothing extra was opened
    expect(html.match(/<script/g)!.length).toBe(2);
    expect(html.match(/<\/script>/g)!.length).toBe(2);
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
    expect(JSON.parse(ld).name).toBe(PAYLOAD);
  });
});

describe("certificate verification codes", () => {
  it("do not use Math.random, and keep their format", () => {
    const spy = vi.spyOn(Math, "random");
    const codes = new Set(Array.from({ length: 200 }, generateVerificationCode));
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
});
