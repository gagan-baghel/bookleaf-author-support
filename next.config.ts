import type { NextConfig } from "next";

// Every page in this app is per-user and rendered on request, so there is nothing to
// prerender; Cache Components / partial prefetching are left off to keep rendering simple.
const nextConfig: NextConfig = {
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
