import type { Metadata, Viewport } from 'next';
import { Archivo, Inter, JetBrains_Mono, Fraunces } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmDialogProvider } from '@/components/ui/ConfirmDialog';
import { SilkWaveBackground } from '@/components/layout/SilkWaveBackground';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  axes: ['SOFT', 'opsz'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

// Wide architectural grotesque for the public pages; the app itself keeps Fraunces.
const archivo = Archivo({
  subsets: ['latin'],
  variable: '--font-poster',
  display: 'swap',
  axes: ['wdth'],
});

export const viewport: Viewport = {
  themeColor: '#F5F1E8',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'IndiaCalling.ai — Enterprise Voice AI Platform',
  description: 'Autonomous Conversational Voice Agent Infrastructure for Indian Businesses',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/indiacalling-logo-full.png', type: 'image/png' },
    ],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${jetbrainsMono.variable} ${archivo.variable} scroll-smooth`}>
      <body className="min-h-screen bg-[#F5F1E8] text-[#17150F] font-sans antialiased selection:bg-[#FFF4E8] selection:text-[#C24D00] relative">
        <SilkWaveBackground />
        <ToastProvider>
          <ConfirmDialogProvider>
            {children}
          </ConfirmDialogProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
