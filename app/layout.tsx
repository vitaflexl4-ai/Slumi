import './globals.css';
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
export const metadata: Metadata = {
  title: 'SLUMI', description: 'Build together. Grow independently.', manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'SLUMI', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#0f0f11', viewportFit: 'cover', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
