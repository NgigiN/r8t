import { describe, expect, it } from "vitest";
import { networkKey } from "./network";

const from = (forwarded?: string) =>
  networkKey(new Headers(forwarded ? { "x-forwarded-for": forwarded } : {}));

describe("networkKey", () => {
  it("keeps an IPv4 address as it is", () => {
    expect(from("203.0.113.7")).toBe("203.0.113.7");
  });

  it("groups IPv6 addresses by their /64", () => {
    expect(from("2001:db8:1:2:aaaa::1")).toBe(from("2001:db8:1:2:bbbb::9"));
    expect(from("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
  });

  it("keeps different /64s apart", () => {
    expect(from("2001:db8:1:3::1")).not.toBe(from("2001:db8:1:2::1"));
  });

  it("expands a compressed address before grouping", () => {
    expect(from("2001:db8::1")).toBe("2001:db8:0:0::/64");
  });

  it("treats an IPv4-mapped IPv6 address as IPv4", () => {
    expect(from("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("takes the address the nearest proxy saw, the last of a list", () => {
    expect(from("198.51.100.1, 203.0.113.7")).toBe("203.0.113.7");
  });

  it("ignores addresses a client put in front of the real one", () => {
    expect(from("198.51.100.1, 198.51.100.2, 203.0.113.7")).toBe(from("203.0.113.7"));
  });

  it("is unknown with no header, or one that is not an address", () => {
    expect(from()).toBe("unknown");
    expect(from("not-an-ip")).toBe("unknown");
  });
});
