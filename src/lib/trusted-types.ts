type PolicyRules = {
  createScriptURL(value: string): string;
  createHTML(value: string): string;
  createScript(value: string): string;
};

type PolicyFactory = { createPolicy(name: string, rules: PolicyRules): unknown };

/**
 * The rules of the Trusted Types `default` policy, which every DOM sink given
 * a plain string calls. It admits a script URL only from this origin's
 * /_next/static/ (Next's chunk loader sets script.src from strings), handed
 * back exactly as given so the loader recognises its own tag. It never
 * admits HTML or script text.
 */
export function defaultPolicyRules(location: Pick<Location, "origin" | "href">): PolicyRules {
  return {
    createScriptURL(value) {
      const url = new URL(value, location.href);
      if (url.origin === location.origin && url.pathname.startsWith("/_next/static/")) return value;
      throw new TypeError("Trusted Types: script URL refused");
    },
    createHTML() {
      throw new TypeError("Trusted Types: HTML refused");
    },
    createScript() {
      throw new TypeError("Trusted Types: script text refused");
    },
  };
}

/** Installs the default policy once, in browsers that have Trusted Types. */
export function installDefaultPolicy(): void {
  if (typeof window === "undefined") return;
  const factory = (window as unknown as { trustedTypes?: PolicyFactory }).trustedTypes;
  if (!factory) return;
  try {
    factory.createPolicy("default", defaultPolicyRules(window.location));
  } catch {
    // Already installed by an earlier run of this module: keep that one.
  }
}
