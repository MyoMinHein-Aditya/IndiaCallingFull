import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'India Calling — Enterprise Voice AI Platform',
  description: 'Production-Grade Multi-Tenant AI Calling SaaS Platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0A0A0A] text-[#F4F0EA]">
        {children}
      </body>
    </html>
  );
}
