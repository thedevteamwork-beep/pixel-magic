import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Landing and template media is proxied through our own /media path, so the
  // page only ever shows our domain. The real storage stays server-side.
  async rewrites() {
    const origin = "https://cdn.pixelbin.io/v2/dummy-cloudname/original";
    return [
      { source: "/media/assets/:path*", destination: `${origin}/__pixelbin_console_assets/:path*` },
      { source: "/media/:path*", destination: `${origin}/:path*` },
    ];
  },
  images: {
    localPatterns: [{ pathname: "/**" }],
    // Remote media used by reusable legacy widgets and ImageKit templates.
    remotePatterns: [
      new URL("https://static.higgsfield.ai/**"),
      new URL("https://static-public-media.higgsfield.ai/**"),
    ],
  },
  turbopack: {
    rules: {
      // Only the Tailwind entry needs this loader. Rewriting *.module.css
      // as plain CSS would remove its scoped class-name exports.
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
