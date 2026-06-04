import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fix Next.js blocking Javascript chunk requests from the mobile device on the local network
  allowedDevOrigins: ["10.232.208.95", "localhost", "127.0.0.1"],
};

export default nextConfig;
