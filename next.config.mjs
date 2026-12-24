import { getSecurityHeaders } from './securityHeaders.mjs';

const securityHeaders = getSecurityHeaders(process.env.NODE_ENV === 'production');
// The Docker image serves plain files, so it needs no Node.js. Other hosts use the normal build.
const isStaticExport = process.env.BUILD_STATIC === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets you open the development server from a phone on the same network.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*'],
  ...(isStaticExport
    ? { output: 'export' }
    : {
        headers: async () => [
          { source: '/:path*', headers: securityHeaders },
          {
            source: '/service-worker.js',
            headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
          },
        ],
      }),
};

export default nextConfig;
