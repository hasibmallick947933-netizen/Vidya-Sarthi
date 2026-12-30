import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: [
    "@vidya-sarthi/config",
    "@vidya-sarthi/shared",
    "@vidya-sarthi/ui",
  ],
};

export default nextConfig;
