import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["postgres"],
  // Expose AI_PROVIDER to client so UI can hide AI controls when off (default none).
  env: {
    AI_PROVIDER: process.env.AI_PROVIDER ?? "none",
  },
};

export default nextConfig;
