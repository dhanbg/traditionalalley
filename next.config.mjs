import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  compress: true,
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'drizzle-orm'],
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        '@/lib/db/strapiCompat': false,
        '@/lib/db/index': false,
        '@/lib/db/schema': false,
        '@/lib/db/r2': false,
        '@/lib/db/coupons': false,
        [path.resolve(__dirname, 'lib/db/strapiCompat')]: false,
        [path.resolve(__dirname, 'lib/db/strapiCompat.ts')]: false,
        [path.resolve(__dirname, 'lib/db/index')]: false,
        [path.resolve(__dirname, 'lib/db/index.ts')]: false,
        pg: false,
        'drizzle-orm': false,
      };
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dns: false,
        crypto: false,
        'util/types': false,
      };
    }
    return config;
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'react-icons',
      'motion',
      'framer-motion',
      '@radix-ui/react-slot',
      'swiper',
      'axios',
      'zustand',
      'clsx',
      'tailwind-merge',
      '@tanstack/react-query',
    ],
  },
  images: {
    // Disabled on-demand optimization on Vercel to prevent exceeding free tier transformation (5K/mo) and CPU limits.
    // Images are served directly without serverless transformation overhead.
    unoptimized: true,
    formats: ['image/webp'],
    minimumCacheTTL: 31536000,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'admin.traditionalalley.com.np',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'admin-staging.traditionalalley.com.np',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.ucarecd.net',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.ucarecdn.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.image2url.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'image2url.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '82.25.105.70',
        port: '1339',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'assets-api.kathmandupost.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'thebuzznepal.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'pub-981d3734e71641a38f5b88f620aefb35.r2.dev',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.r2.dev',
        port: '',
        pathname: '/**',
      },
      // Dynamic hostname based on NEXT_PUBLIC_API_URL
      ...(process.env.NEXT_PUBLIC_API_URL ? [{
        protocol: process.env.NEXT_PUBLIC_API_URL.startsWith('https') ? 'https' : 'http',
        hostname: new URL(process.env.NEXT_PUBLIC_API_URL).hostname,
        port: new URL(process.env.NEXT_PUBLIC_API_URL).port || '',
        pathname: '/**',
      }] : []),
    ],
  },
  sassOptions: {
    // Use the modern Sass API to fix the deprecation warning
    api: "modern",
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/css/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/logo.png',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/models/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*.:ext(svg|png|jpg|jpeg|webp|avif|mp3|ico|glb)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/404',
        destination: '/',
        permanent: true,
      },
      {
        source: '/terms-conditions',
        destination: '/term-of-use',
        permanent: true,
      },
      {
        source: '/delivery-return',
        destination: '/shipping',
        permanent: true,
      },
      {
        source: '/size-guide',
        destination: '/FAQs',
        permanent: true,
      },
      {
        source: '/orders-faqs',
        destination: '/FAQs',
        permanent: true,
      },
      {
        source: '/:path(home-.*)',
        destination: '/',
        permanent: true,
      },
      {
        source: '/:dim1(\\d{2})/:dim2(\\d{2})/:dim3(\\d{2})',
        destination: '/',
        permanent: true,
      },
      {
        source: '/women/collections/:slug',
        destination: '/collections/:slug',
        permanent: true,
      },
      {
        source: '/men/collections/:slug',
        destination: '/collections/:slug',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/google-shopping-feed.xml',
        destination: '/api/google-shopping-feed',
      },
      {
        source: '/google-merchant-feed.xml',
        destination: '/api/google-shopping-feed',
      },
    ];
  },
};

export default nextConfig;
