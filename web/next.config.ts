import type { NextConfig } from "next";
import path from "node:path";

const projectRoot = path.resolve();

const nextConfig: NextConfig = {
  turbopack: { root: projectRoot },
  outputFileTracingRoot: projectRoot,
  // The hosted scanner spawns the vendored scanner by filesystem path, which
  // tracing cannot see statically. Include its dist in the API routes so
  // serverless bundles (Vercel) carry the files the child process imports.
  outputFileTracingIncludes: {
    "/api/**": ["./vendor/upgraderadar/dist/**/*"],
  },
  serverExternalPackages: ["@prisma/client", "prisma", "upgraderadar", "typescript"],
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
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
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
