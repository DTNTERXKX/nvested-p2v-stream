import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@p2v/core"],
  serverExternalPackages: ["pdfkit"],
  images: { unoptimized: true }
};

export default nextConfig;
