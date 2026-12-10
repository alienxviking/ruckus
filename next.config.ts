import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Room links are /r/CODE, served by one static page: no server render per room.
  async rewrites() {
    return [
      { source: "/r/:code", destination: "/room" },
      { source: "/tv/:code", destination: "/tv" },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
