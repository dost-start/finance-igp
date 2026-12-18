import type { NextConfig } from "next";

// Security headers for every route, with a full Content-Security-Policy. It uses no nonces on purpose:
// a nonce must be new on every request, which forces every page to render on demand, and the bundled
// Next.js guide (app/guides/content-security-policy.md) says that does not work with the partial
// prerendering that cacheComponents uses here. So scripts are limited to this site ('self'), with
// 'unsafe-inline' for Next's own inline boot scripts and the theme script in app/layout.tsx. The
// receipt reader needs worker-src 'self' blob: and 'wasm-unsafe-eval' (tesseract.js runs a WebAssembly
// engine in a worker from /ocr). Development also needs 'unsafe-eval' for fast refresh.
const isDev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Google profile pictures in the admin header load straight from Google (next/image unoptimized).
  "img-src 'self' blob: data: https://*.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  {
    key: "Content-Security-Policy",
    value: csp,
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
