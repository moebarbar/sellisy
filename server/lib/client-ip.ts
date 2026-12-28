import { BlockList, isIP } from "net";

// Who is the real visitor?
//
// Requests reach this app through Coolify's proxy, and usually through
// Cloudflare before that. Each proxy appends the address it received the
// request from to X-Forwarded-For. A visitor can put anything they like at the
// START of that header, and can send any CF-Connecting-IP header they like if
// they connect to the server directly, so neither is trustworthy on its own.
//
// The rule used here: walk back from our own socket and skip an address only
// if it is (a) one of the configured local proxy hops, or (b) a published
// Cloudflare address. The first address that is neither is the visitor.
// A forged header cannot change the result, because the forger's real address
// is the one that stops the walk.
//
// Cloudflare's ranges: https://www.cloudflare.com/ips/ (they change rarely;
// if one is missing, visitors through that range share a rate-limit bucket,
// which fails safe).

const CLOUDFLARE_V4 = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22",
  "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13",
  "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
];
const CLOUDFLARE_V6 = [
  "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32",
  "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32",
];

const cloudflare = new BlockList();
for (const cidr of CLOUDFLARE_V4) { const [net, bits] = cidr.split("/"); cloudflare.addSubnet(net, Number(bits), "ipv4"); }
for (const cidr of CLOUDFLARE_V6) { const [net, bits] = cidr.split("/"); cloudflare.addSubnet(net, Number(bits), "ipv6"); }

export function isCloudflareIp(ip: string): boolean {
  const addr = ip.startsWith("::ffff:") && isIP(ip.slice(7)) === 4 ? ip.slice(7) : ip;
  const family = isIP(addr);
  if (family === 0) return false;
  return cloudflare.check(addr, family === 4 ? "ipv4" : "ipv6");
}

/**
 * Express "trust proxy" function. `localHops` is how many proxies of our own
 * sit directly in front of the app (1 = Coolify's proxy).
 */
export function trustProxy(localHops: number) {
  return (ip: string, hopIndex: number) => hopIndex < localHops || isCloudflareIp(ip);
}
