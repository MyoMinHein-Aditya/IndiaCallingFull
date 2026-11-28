/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'bcryptjs', 'msedge-tts', 'ws'],
  experimental: {
    optimizePackageImports: ['lucide-react', 'react-toastify', 'clsx', 'tailwind-merge'],
  },
};

export default nextConfig;
