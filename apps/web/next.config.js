const path = require('path');

const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  cacheOnFrontEndNav: false,
  aggressiveFrontEndNavCaching: false,
  reloadOnOnline: true,
  swcMinify: true,
  disable: process.env.NODE_ENV === 'development',
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      {
        urlPattern: /^\/_vercel\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /\/_next\/image.*/i,
        handler: 'NetworkOnly',
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  compress: true,
  transpilePackages: ['lucide-react'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'firebaseio.com',
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: '*.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  experimental: {
    serverComponentsExternalPackages: ['firebase-admin'],
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  webpack(config) {
    // Ensure server SSR and client bundles resolve the exact same lucide-react version in the monorepo
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'lucide-react': path.resolve(__dirname, 'node_modules/lucide-react'),
    };
    return config;
  },
  async headers() {
    return [
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/hq/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
        ],
      },
      {
        source: '/developer/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
        ],
      },
      {
        source: '/departments/:dept/dashboard/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
        ],
      },
      {
        source: '/departments/:dept/login',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/about-us', destination: '/about', permanent: true },
      { source: '/affiliate-program', destination: '/affiliate', permanent: true },
      { source: '/terms-and-conditions', destination: '/terms', permanent: true },
      { source: '/contact.php', destination: '/contact', permanent: true },
      { source: '/about.php', destination: '/about', permanent: true },
      { source: '/media.php', destination: '/media', permanent: true },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '3' }],
        destination: '/departments/education',
        permanent: true,
      },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '5' }],
        destination: '/departments/job-placement',
        permanent: true,
      },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '9' }],
        destination: '/departments/surgical-services',
        permanent: true,
      },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '12' }],
        destination: '/departments/tourism',
        permanent: true,
      },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '15' }],
        destination: '/departments/institute-health-sciences',
        permanent: true,
      },
      {
        source: '/departments_details.php',
        has: [{ type: 'query', key: 'id', value: '16' }],
        destination: '/departments',
        permanent: true,
      },
      { source: '/departments_details.php', destination: '/departments', permanent: true },
    ];
  },
};

module.exports = withPWA(nextConfig);
