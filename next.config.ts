import type { NextConfig } from "next";
import pkg from "./package.json" with { type: "json" };

const nextConfig: NextConfig = {
  // The version logs report comes from package.json, baked in at build time.
  env: { R8T_BUILD_VERSION: pkg.version },
  // The repository keeps its own agent instructions out of the build.
  agentRules: false,
  // And keeps `next dev` from writing an AGENTS.md.
  experimental: { agentUpgrade: false },
  // The image ships .next/standalone: server.js plus only the modules the
  // app imports.
  output: "standalone",
  // Left out of the server bundle, so the standalone output copies them into
  // node_modules: a native module with its platform binary, and Sentry's SDK,
  // which hooks into Node's own modules at run time.
  serverExternalPackages: ["@node-rs/argon2", "@sentry/node"],
  poweredByHeader: false,
  // The same on every response. The Content-Security-Policy carries a fresh
  // nonce per page, so src/proxy.ts sets it instead.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
