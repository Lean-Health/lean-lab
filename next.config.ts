import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["postgres", "pdf-parse"],
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pdf-parse/dist/worker/pdf.worker.mjs"],
  },
  // Expose AI_PROVIDER to client so UI can hide AI controls when off (default none).
  env: {
    AI_PROVIDER: process.env.AI_PROVIDER ?? "none",
  },
};

export default nextConfig;
