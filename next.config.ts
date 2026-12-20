import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: true,
  experimental: {
    viewTransition: true,
    instantNavigationDevToolsToggle: true,
  },
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
