import './globals.scss';
import { boothCopy } from '@/data/data';
import {
  boothStampFont,
  classicCaptionFont,
  handwrittenFont,
  typewriterFont,
  vhsDisplayFont,
} from '@/app/fonts';

export const metadata = {
  metadataBase: new URL('https://blinkbox-photobooth.vercel.app'),
  title: boothCopy.metadataTitle,
  description: boothCopy.metadataDescription,
  applicationName: 'BlinkBox Photo Booth',
  appleWebApp: { capable: true, title: 'BlinkBox', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.svg', apple: '/icon-192.svg' },
  openGraph: {
    type: 'website',
    url: 'https://blinkbox-photobooth.vercel.app',
    title: boothCopy.metadataTitle,
    description: boothCopy.metadataDescription,
    siteName: 'BlinkBox Photo Booth',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'BlinkBox Photo Booth keepsakes' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: boothCopy.metadataTitle,
    description: boothCopy.metadataDescription,
    images: ['/opengraph-image'],
  },
};

export const viewport = {
  themeColor: '#f4f0e8',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        className={`${typewriterFont.variable} ${handwrittenFont.variable} ${classicCaptionFont.variable} ${boothStampFont.variable} ${vhsDisplayFont.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
