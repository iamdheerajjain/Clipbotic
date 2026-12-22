/** @type {import('next').NextConfig} */

import {
  IMMUTABLE,
  NO_STORE,
  SECURITY_HEADERS,
} from "./lib/security-headers.mjs";

const isAnalyze = process.env.ANALYZE === "true";

/**
 * Only our own derived assets are pinned here. /_next/static/* is already
 * fingerprinted and cached by the framework — overriding it trips Next's own
 * cache warnings. public/opt/* is written by scripts/optimize-images.mjs and
 * only changes when the script is re-run with new sources, so it can live in
 * the browser for a year. Everything else, including the HTML document, keeps
 * the framework's own revalidating headers.
 *
 * The header list itself lives in lib/security-headers.mjs so the proxy and this
 * file can never drift apart.
 */
const DAY = "public, max-age=86400, stale-while-revalidate=604800";

const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7 days
    // The UI only ever asks for these widths, so the optimizer does not build
    // and cache variants nothing requests.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 64, 96, 160, 320, 480, 640],
  },

  compress: true,
  poweredByHeader: false,
  generateEtags: true,

  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      {
        source: "/opt/(.*)",
        headers: [{ key: "Cache-Control", value: IMMUTABLE }],
      },
      {
        source: "/favicon.ico",
        headers: [{ key: "Cache-Control", value: DAY }],
      },
      {
        // API responses carry session and per-user data: never cacheable
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: NO_STORE }],
      },
    ];
  },

  webpack: (config, { isServer, dev }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
        stream: false,
        url: false,
        zlib: false,
        http: false,
        https: false,
        assert: false,
        os: false,
        path: false,
        "node:async_hooks": false,
        "node:events": false,
        "node:util": false,
        "node:buffer": false,
        "node:stream": false,
        "node:path": false,
        "node:fs": false,
        "node:os": false,
        "node:url": false,
        "node:querystring": false,
        "node:crypto": false,
        "node:zlib": false,
        "node:http": false,
        "node:https": false,
        "node:net": false,
        "node:tls": false,
        "node:assert": false,
      };
    }

    // Performance optimizations for production
    if (!dev) {
      // Only *add* library groups to Next's own splitChunks. Replacing the whole
      // optimization object forces every dependency into one catch-all vendor
      // chunk that the landing page then has to download.
      config.optimization = config.optimization || {};
      const splitChunks = config.optimization?.splitChunks || {};
      config.optimization.splitChunks = {
        ...splitChunks,
        cacheGroups: {
          ...splitChunks.cacheGroups,
          firebase: {
            test: /[\\/]node_modules[\\/]@?firebase[\\/]/,
            name: "vendor-firebase",
            chunks: "all",
            priority: 30,
          },
          remotion: {
            test: /[\\/]node_modules[\\/]@?remotion[\\/]/,
            name: "vendor-remotion",
            chunks: "all",
            priority: 30,
          },
          supabase: {
            test: /[\\/]node_modules[\\/]@supabase[\\/]/,
            name: "vendor-supabase",
            chunks: "all",
            priority: 30,
          },
          icons: {
            test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
            name: "vendor-icons",
            chunks: "all",
            priority: 25,
          },
        },
      };
    }

    if (isAnalyze) {
      const { BundleAnalyzerPlugin } = require("webpack-bundle-analyzer");
      config.plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: "static",
          openAnalyzer: false,
        }),
      );
    }

    // Handle Remotion bundler
    config.externals = config.externals || [];
    if (!isServer) {
      config.externals.push({
        "@remotion/bundler": "commonjs @remotion/bundler",
        "@remotion/renderer": "commonjs @remotion/renderer",
      });
    }

    return config;
  },

  serverExternalPackages: ["@remotion/bundler", "@remotion/renderer"],

  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },

  experimental: {
    optimizeCss: true,
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-icons",
      "firebase",
      "@supabase/supabase-js",
    ],
  },
};

export default nextConfig;
