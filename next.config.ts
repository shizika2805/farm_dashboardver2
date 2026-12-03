import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "192.168.254.116",
    "10.42.0.1",
    "localhost",
  ],
};

export default nextConfig;
