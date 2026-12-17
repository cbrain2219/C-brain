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
    // Vercel image optimization is off: the account hit its image
    // optimization limit and optimized requests returned 402, so images
    // are served straight from Supabase until a paid option is chosen.
    unoptimized: true,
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
