import { composePrint } from './compose.js';

const JPEG_QUALITY = 0.92;

/** Renders the print at full size and returns it as a JPEG blob. */
export async function exportPrint(print) {
  const canvas = await composePrint({ ...print, scale: 1, quality: 'export' });
  try {
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The JPEG could not be made.'))),
        'image/jpeg',
        JPEG_QUALITY,
      );
    });
  } finally {
    // Safari holds on to canvas memory until the canvas is resized.
    canvas.width = 1;
    canvas.height = 1;
  }
}
