import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ESLint runs in the prebuild script so the build does not run a second copy.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
