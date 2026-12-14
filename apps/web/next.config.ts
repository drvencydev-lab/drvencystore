import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'drvenkys.b-cdn.net' },
      { protocol: 'https', hostname: 'pixlclients.b-cdn.net' },
    ],
  },
};

export default nextConfig;
