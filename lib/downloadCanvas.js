import { boothCopy } from '@/data/data';

export function createKeepsakeFile(blob, layout) {
  return new File([blob], createOutputFilename(layout), { type: 'image/jpeg' });
}

export function saveKeepsake(blob, layout) {
  const file = typeof File !== 'undefined' && blob instanceof File ? blob : createKeepsakeFile(blob, layout);
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return file;
}

export function canShareKeepsake(file) {
  return Boolean(
    typeof navigator !== 'undefined' &&
      navigator.share &&
      navigator.canShare?.({ files: [file] }),
  );
}

export async function shareKeepsake(file) {
  if (!canShareKeepsake(file)) return false;
  await navigator.share({
    files: [file],
    title: boothCopy.metadataTitle,
    text: boothCopy.shareText,
  });
  return true;
}

function createOutputFilename(layout) {
  const date = new Date();
  const two = (value) => String(value).padStart(2, '0');
  const three = (value) => String(value).padStart(3, '0');
  const timestamp = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}${three(date.getMilliseconds())}`;
  const unique =
    globalThis.crypto?.randomUUID?.().slice(0, 6) ?? Math.random().toString(36).slice(2, 8);
  return boothCopy.outputFilenameTemplate
    .replace('{layout}', layout)
    .replace('{timestamp}', timestamp)
    .replace('{unique}', unique)
    .replace('{extension}', 'jpg');
}
