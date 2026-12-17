/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return {
      afterFiles: [],
      beforeFiles: [
        {
          destination: "/api/sitemap",
          source: "/sitemap.xml",
        },
      ],
      fallback: [],
    };
  },
  images: {
    // Vercel image optimization is not used (its quota ran out and requests
    // returned 402). Supabase Storage resizes uploaded images instead; see
    // components/supabaseImageLoader.ts.
    loader: "custom",
    loaderFile: "./components/supabaseImageLoader.ts",
    deviceSizes: [640, 750, 828, 1080, 1440, 1920],
    minimumCacheTTL: 2678400,
    qualities: [75, 90],
    remotePatterns: [
      {
        hostname: "rtbbtyfjtjeihgovhdvz.supabase.co",
        pathname: "/storage/v1/object/public/public-assets/**",
        protocol: "https",
      },
      {
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
        protocol: "https",
      },
    ],
  },
  serverExternalPackages: ["popbill"],
  transpilePackages: ["@repo/content", "@repo/supabase"],
};

export default nextConfig;
