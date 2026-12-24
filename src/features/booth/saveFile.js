import { site } from '@/config/site';

export function createPrintFile(blob, printId) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  return new File([blob], `blinkbox-${printId}-${stamp}.jpg`, { type: 'image/jpeg' });
}

export const canShareFile = (file) => Boolean(navigator.canShare?.({ files: [file] }));

export const shareFile = (file) =>
  navigator.share({ files: [file], title: site.name, text: site.shareText });

/** iPhone home-screen apps cannot download files, so saving there goes through the share sheet. */
export const mustShareToSave = () => window.navigator.standalone === true;

export function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
