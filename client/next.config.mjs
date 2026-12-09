/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

const nextConfig = {
  reactStrictMode: true,
  // Next.js cuts proxied requests after 30 s by default. The AI may need up to 1-2 minutes, so allow 3.
  experimental: { proxyTimeout: 180000 },
  // The browser only talks to /api/* on the Next.js origin. Next forwards it to Express.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};
export default nextConfig;