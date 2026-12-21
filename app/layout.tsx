import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import RegisterServiceWorker from '@/components/RegisterServiceWorker';
import { SITE_URL } from '@/lib/site';
import { THEMES } from '@/lib/theme';

const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter' });
const grotesk = Space_Grotesk({ subsets: ['latin', 'latin-ext'], weight: ['700'], variable: '--font-space-grotesk' });

const TITLE = 'Chat Wrapped: your WhatsApp group chat, wrapped';
const DESCRIPTION = 'Drop your exported WhatsApp chat and get 6 shareable Wrapped cards. Processed on your device, never uploaded.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'Chat Wrapped',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: ['/icons/icon.svg', '/icons/icon-192.png'],
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'Chat Wrapped',
    locale: 'en_IN',
    type: 'website',
    ...(SITE_URL && { url: '/', images: [{ url: '/og.png', width: 1200, height: 630, alt: TITLE }] }),
  },
  twitter: SITE_URL ? { card: 'summary_large_image', images: ['/og.png'] } : { card: 'summary' },
  ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
};

export const viewport: Viewport = {
  themeColor: THEMES.dark.bg,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <head>
        <meta
          httpEquiv="Content-Security-Policy"
          content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self'; manifest-src 'self'"
        />
      </head>
      <body className="font-sans antialiased">
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}
