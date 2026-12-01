import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Off on purpose (T-08): with Cache Components the page is streamed from a static shell, and the validation
  // message of a native (no JavaScript) submit then reaches only the RSC payload, not the visible HTML.
  // partialPrefetching is left out: the docs make it require cacheComponents.
  cacheComponents: false,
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
