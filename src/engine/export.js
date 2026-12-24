import { boothCopy } from '@/data/data';
import { composeKeepsake } from '@/lib/booth/compose';

export async function exportKeepsake(options) {
  const canvas = await composeKeepsake({ ...options, scale: 1 });
  const blob =
    typeof canvas.convertToBlob === 'function'
      ? await canvas.convertToBlob({
          type: boothCopy.exportMimeType,
          quality: boothCopy.exportQuality,
        })
      : await new Promise((resolve, reject) => {
          canvas.toBlob(
            (result) => (result ? resolve(result) : reject(new Error('JPEG export failed'))),
            boothCopy.exportMimeType,
            boothCopy.exportQuality,
          );
        });
  if (!blob) throw new Error('JPEG export failed');
  return blob;
}
