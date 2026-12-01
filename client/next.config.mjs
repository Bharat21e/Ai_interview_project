/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

const nextConfig = {
  reactStrictMode: true,
  // The browser only ever talks to /api/* on the Next.js origin. Next forwards it to Express.
  // Result: the auth cookie is first-party (no CORS / third-party cookie problems on Vercel + Render).
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};
export default nextConfig;
