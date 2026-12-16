import type { NextConfig } from "next";

// Baseline security headers for every route. A full Content-Security-Policy with nonces is
// added in Sprint 3 hardening; this partial one already blocks framing and base/form hijacks.
// When that CSP is written it must allow the receipt reader: worker-src 'self' blob: and
// script-src 'wasm-unsafe-eval' (tesseract.js runs a WebAssembly engine in a worker from /ocr).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The shop is the home page (Dec 11 re-calibration with finance); the landing page stays at /launch. Old /shop
  // links, shared before the move, land on it too. Temporary (307), so browsers do not remember it.
  async redirects() {
    return [{ source: "/shop", destination: "/", permanent: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
