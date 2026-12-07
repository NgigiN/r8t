import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, trustedTypesPolicy } from "./csp";

function directives(policy: string): Map<string, string> {
  return new Map(
    policy.split(";").map((part) => {
      const [name, ...values] = part.trim().split(/\s+/);
      return [name!, values.join(" ")];
    }),
  );
}

describe("contentSecurityPolicy in production", () => {
  const policy = directives(contentSecurityPolicy({ nonce: "N0nce", dev: false, https: false }));

  it("runs only scripts carrying the nonce, and what they load", () => {
    expect(policy.get("script-src")).toBe("'self' 'nonce-N0nce' 'strict-dynamic'");
  });

  it("shuts the doors an injected tag would use", () => {
    expect(policy.get("object-src")).toBe("'none'");
    expect(policy.get("base-uri")).toBe("'none'");
    expect(policy.get("form-action")).toBe("'self'");
    expect(policy.get("frame-ancestors")).toBe("'none'");
  });

  it("allows data: images for the two-factor QR code, and the web app manifest", () => {
    expect(policy.get("img-src")).toBe("'self' data:");
    expect(policy.get("manifest-src")).toBe("'self'");
  });

  it("never allows inline or eval'd script", () => {
    expect(policy.get("script-src")).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  it("does not upgrade requests over plain http", () => {
    expect(policy.has("upgrade-insecure-requests")).toBe(false);
  });
});

describe("contentSecurityPolicy elsewhere", () => {
  it("upgrades insecure requests over https", () => {
    expect(contentSecurityPolicy({ nonce: "n", dev: false, https: true })).toMatch(
      /; upgrade-insecure-requests$/,
    );
  });

  it("allows eval in development only, for live reload", () => {
    expect(
      directives(contentSecurityPolicy({ nonce: "n", dev: true, https: false })).get("script-src"),
    ).toContain("'unsafe-eval'");
  });
});

describe("trustedTypesPolicy", () => {
  it("enforces Trusted Types with only Next's policies and the default one", () => {
    const policy = trustedTypesPolicy();
    expect(policy).toContain("require-trusted-types-for 'script'");
    expect(policy).toContain("trusted-types nextjs nextjs#bundler default");
  });
});
