import { looks } from './catalog.js';
import { developPhoto, releasePhoto } from './photo.js';

const looksById = new Map(looks.map((look) => [look.id, look]));
const jobs = [];
let isBusy = false;

async function work() {
  if (isBusy) return;
  isBusy = true;
  while (jobs.length > 0) {
    // Thumbnails wait until the preview, camera, and export have been served.
    const next = jobs.findIndex((job) => !job.isBackground);
    const { id, options } = jobs.splice(Math.max(0, next), 1)[0];
    try {
      const canvas = await developPhoto({ ...options, look: looksById.get(options.lookId) });
      const bitmap = canvas.transferToImageBitmap();
      self.postMessage({ id, bitmap }, [bitmap]);
    } catch (error) {
      self.postMessage({ id, error: error?.message || 'The photo could not be developed.' });
    } finally {
      options.bitmap?.close();
    }
    // Let new messages in, so a preview can overtake waiting thumbnails.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  isBusy = false;
}

self.addEventListener('message', ({ data }) => {
  if (data.release) {
    releasePhoto(data.release);
    return;
  }
  jobs.push(data);
  void work();
});
