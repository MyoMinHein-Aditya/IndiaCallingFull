/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['lucide-react', 'react-toastify', 'clsx', 'tailwind-merge'],
  },
};

export default nextConfig;
