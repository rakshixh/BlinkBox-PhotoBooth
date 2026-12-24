import { displayFont, interfaceFont } from '@/config/fonts';
import { site } from '@/config/site';
import '@/styles/globals.scss';

export const metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: '/' },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    url: '/',
    title: site.title,
    description: site.description,
    siteName: site.name,
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport = {
  themeColor: site.themeColor,
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${interfaceFont.variable} ${displayFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
