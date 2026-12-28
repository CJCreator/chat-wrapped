import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import RegisterServiceWorker from '@/components/RegisterServiceWorker';
import { FaqJsonLd } from '@/components/seo/FaqJsonLd';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { LANG_SCRIPT } from '@/lib/langScript';
import { SITE_URL } from '@/lib/site';
import { PAGE_BG } from '@/lib/theme';

const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter' });
const grotesk = Space_Grotesk({ subsets: ['latin', 'latin-ext'], weight: ['700'], variable: '--font-space-grotesk' });

const TITLE = 'Chat Wrapped: your WhatsApp group chat, wrapped';
const DESCRIPTION = 'Drop your exported WhatsApp chat and get shareable Wrapped cards for your group. Made on your device, never uploaded.';

const OG_ALT = 'Three Chat Wrapped cards next to the headline: Your group chat, Wrapped.';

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
    ...(SITE_URL && { url: '/', images: [{ url: '/og.png', width: 1200, height: 630, alt: OG_ALT }] }),
  },
  twitter: SITE_URL
    ? { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/og.png'] }
    : { card: 'summary', title: TITLE, description: DESCRIPTION },
  ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
};

export const viewport: Viewport = {
  // Lets the page reach under a notch; the bars add the safe area back as padding.
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: PAGE_BG.light },
    { media: '(prefers-color-scheme: dark)', color: PAGE_BG.dark },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`} suppressHydrationWarning>
      <head>
        <meta
          httpEquiv="Content-Security-Policy"
          content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self'; manifest-src 'self'"
        />
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <I18nProvider>
          <RegisterServiceWorker />
          {children}
        </I18nProvider>
        <FaqJsonLd />
      </body>
    </html>
  );
}
