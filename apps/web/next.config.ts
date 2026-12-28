import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@vintago/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
