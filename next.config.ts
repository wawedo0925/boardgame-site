import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/events/\\[id\\]/mystery-play": ["./scripts/mystery-gm.html"],
  },
};

export default nextConfig;
