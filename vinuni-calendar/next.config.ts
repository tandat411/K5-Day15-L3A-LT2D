import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  poweredByHeader: false,
};

export default nextConfig;
