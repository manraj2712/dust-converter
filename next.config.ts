import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "**.jup.ag" },
      { hostname: "raw.githubusercontent.com" },
      { hostname: "arweave.net" },
      { hostname: "**.arweave.net" },
    ],
  },
};

export default nextConfig;
