import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/events/\\[id\\]/mystery-play": ["./scripts/mystery-room.html"],
  },
};

export default nextConfig;
