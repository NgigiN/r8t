import { isIPv4, isIPv6 } from "node:net";

/** The 8 groups of an IPv6 address, with "::" expanded. */
function groups(address: string): string[] {
  const [head = "", tail] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const fill = tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  return [...left, ...fill, ...right].map((group) => group.toLowerCase().replace(/^0+(?=.)/, ""));
}

/**
 * The client network a request came from, for rate limits: an IPv4 address,
 * or the /64 of an IPv6 one, since one household holds a whole /64. It
 * trusts the last X-Forwarded-For address, the one the reverse proxy in
 * front saw; anything before it came from the client.
 */
export function networkKey(headers: Headers): string {
  const last = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const mapped = last.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (mapped && isIPv4(mapped)) return mapped;
  if (isIPv4(last)) return last;
  if (isIPv6(last)) return `${groups(last).slice(0, 4).join(":")}::/64`;
  return "unknown";
}
