import type { NextConfig } from "next";

// The site's own address: media is loaded from `${site}/media` (see src/constants/media.ts).
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");

// Supabase Storage, where user uploads and generated results are served from.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : undefined;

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
    // Only for `next dev`, where the site is localhost: Next refuses to fetch local addresses unless told to.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    // Remote media used by reusable legacy widgets and ImageKit templates.
    remotePatterns: [
      new URL("https://static.higgsfield.ai/**"),
      new URL("https://static-public-media.higgsfield.ai/**"),
      {
        protocol: site.protocol === "https:" ? "https" : "http",
        hostname: site.hostname,
        port: site.port,
        pathname: "/media/**",
      },
      ...(supabaseUrl
        ? [
            {
              protocol: supabaseUrl.protocol === "https:" ? ("https" as const) : ("http" as const),
              hostname: supabaseUrl.hostname,
              port: supabaseUrl.port,
              pathname: "/storage/v1/object/**",
            },
          ]
        : []),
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
