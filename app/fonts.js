import { Caveat, Cormorant_Garamond, Roboto_Mono, Special_Elite, VT323 } from 'next/font/google';

export const typewriterFont = Special_Elite({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-typewriter',
});

export const handwrittenFont = Caveat({
  weight: ['500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-caption-handwritten',
});

export const classicCaptionFont = Cormorant_Garamond({
  weight: ['500', '600'],
  style: ['italic'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-caption-serif',
});

export const boothStampFont = Roboto_Mono({
  weight: ['600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-caption-stamp',
});

export const vhsDisplayFont = VT323({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-vhs-display',
});
