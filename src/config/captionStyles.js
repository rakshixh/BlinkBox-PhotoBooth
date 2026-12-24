import { handwrittenFont, serifFont, stampFont, typewriterFont } from './fonts';

const makeStyle = (id, name, font, weight, fontStyle = 'normal') => ({
  id,
  name,
  weight,
  fontStyle,
  fontFamily: font.style.fontFamily,
});

export const captionStyles = [
  makeStyle('typewriter', 'Typewriter', typewriterFont, 400),
  makeStyle('handwritten', 'Handwritten', handwrittenFont, 600),
  makeStyle('serif', 'Classic serif', serifFont, 500, 'italic'),
  makeStyle('stamp', 'Booth stamp', stampFont, 700),
];

export const CAPTION_LIMIT = 32;
