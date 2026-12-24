import {
  Caveat,
  Cormorant_Garamond,
  Outfit,
  Roboto_Mono,
  Shrikhand,
  Special_Elite,
} from 'next/font/google';

export const interfaceFont = Outfit({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-ui',
});

export const displayFont = Shrikhand({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});

// Caption fonts are fetched when a print first needs them, so they never delay the first screen.
export const typewriterFont = Special_Elite({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

export const handwrittenFont = Caveat({
  weight: '600',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

export const serifFont = Cormorant_Garamond({
  weight: '500',
  style: 'italic',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

export const stampFont = Roboto_Mono({
  weight: '700',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});
