import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/projects/index.html", destination: "/#lab", permanent: false }];
  },
};

export default nextConfig;
