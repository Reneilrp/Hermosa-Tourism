import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Sora, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { PreferencesProvider } from '@/components/layout/PreferencesContext';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AppShell } from '@/components/layout/AppShell';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] });
const sora = Sora({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-hero' });
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-brand' });

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'VintaGo — Zamboanga Halal & Cultural Tourism PWA',
  description:
    'Zero-install Halal dining, mosque finder, Qibla compass, RA 9593 accredited tours, and AI concierge for Zamboanga Peninsula & BARMM.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'VintaGo',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#BF1F46' },
    { media: '(prefers-color-scheme: dark)', color: '#150F1E' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sora.variable} ${spaceGrotesk.variable}`}>
      <body className={jakarta.className}>
        <PreferencesProvider>
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
