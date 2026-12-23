import path from "node:path";
import type { NextConfig } from "next";

const root = path.join(__dirname, "..");
const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const dev = process.env.NODE_ENV === "development";

// Pages are prerendered, so scripts can't carry a per-request nonce: Next's own inline
// bootstrap needs 'unsafe-inline'. Everything else is limited to this origin and the API.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${api ? ` ${new URL(api).origin}` : ""}${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' mailto:",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The content folder is shared with the backend and sits next to this app.
  outputFileTracingRoot: root,
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 90] },
  turbopack: {
    root,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
