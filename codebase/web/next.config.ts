import type { NextConfig } from "next";

// Cache Components is OFF on purpose: almost every page reads the session, and the
// "previous model" (dynamic by default) is simpler for an auth-heavy MVP.
// Next.js says Cache Components becomes the default in the next major — see docs/05-milestones.md (future work).
const nextConfig: NextConfig = {
  output: "standalone", // small Docker image (see Dockerfile)
  // Images ≤ 5 MB and CSV ≤ 10 MB are sent through Server Actions (default limit is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
