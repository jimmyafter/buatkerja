import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Self-contained server bundle for Node hosting (cPanel). The monorepo root lets the tracer find workspace packages.
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  poweredByHeader: false,
  // Read prerendered pages from disk on every request instead of holding them in memory, so a deploy that replaces
  // files is never masked by a long-lived server process serving the previous build.
  cacheMaxMemorySize: 0,
  // Shared workspace packages are consumed as TypeScript source.
  transpilePackages: ["@buatkerja/tokens", "@buatkerja/validation", "@buatkerja/data", "@buatkerja/db-types"],
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
