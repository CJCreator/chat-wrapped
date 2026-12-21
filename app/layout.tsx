import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import RegisterServiceWorker from '@/components/RegisterServiceWorker';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const grotesk = Space_Grotesk({ subsets: ['latin'], weight: ['700'], variable: '--font-space-grotesk' });

export const metadata: Metadata = {
  title: 'WhatsApp Chat Wrapped — 100% private',
  description: 'Drop your exported WhatsApp chat and get 6 shareable Wrapped cards. Processed on your device, never uploaded.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta
          httpEquiv="Content-Security-Policy"
          content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self'; manifest-src 'self'"
        />
      </head>
      <body className={`${inter.variable} ${grotesk.variable} font-sans antialiased`}>
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}
