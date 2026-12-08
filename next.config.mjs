/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep Next.js development asset access scoped to local and private-network hosts.
  allowedDevOrigins: ['localhost', '127.0.0.1', '192.168.*', '10.*'],
};
export default nextConfig;
