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
 * trusts the first X-Forwarded-For address, which the reverse proxy in front
 * must set by overwriting the header, never by appending to it.
 */
export function networkKey(headers: Headers): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const mapped = first.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  if (mapped && isIPv4(mapped)) return mapped;
  if (isIPv4(first)) return first;
  if (isIPv6(first)) return `${groups(first).slice(0, 4).join(":")}::/64`;
  return "unknown";
}
