/** @type {import('next').NextConfig} */
const BACKEND_PROXY_TARGET = process.env.BACKEND_PROXY_TARGET || "http://127.0.0.1:8000";
const EXTRA_ALLOWED_DEV_ORIGINS = (process.env.NEXT_ALLOWED_DEV_ORIGINS || "")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);
const ALLOWED_DEV_ORIGINS = Array.from(
  new Set(["localhost", "127.0.0.1", ...EXTRA_ALLOWED_DEV_ORIGINS])
);

const nextConfig = {
  /* config options here */
  reactStrictMode: true,
  allowedDevOrigins: ALLOWED_DEV_ORIGINS,
  // Increase proxy timeout for long-running AI operations
  experimental: {
    proxyTimeout: 300000, // 5 minutes timeout for proxy requests
  },
  async rewrites() {
    return [
      {
        source: "/backend-api/:path*",
        destination: `${BACKEND_PROXY_TARGET}/:path*`,
      },
    ];
  },
};

export default nextConfig;
