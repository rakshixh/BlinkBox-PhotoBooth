const SLOW_RENDER_MS = 80;
const SETTLE_MS = 160;
const DRAFT_SCALE = 0.5;

/**
 * Keeps a live preview responsive. Only one render runs at a time, edits made meanwhile replace
 * each other, and slow devices get a half-size draft first and the sharp version once edits stop.
 */
export function createPreviewQueue({ render, draw, onError }) {
  let latest = null;
  let version = 0;
  let isRunning = false;
  let isClosed = false;
  let lastDuration = 0;

  const attempt = async (current, factor) => {
    const isStale = () => isClosed || version !== current;
    const startedAt = performance.now();
    const canvas = await render(latest, { factor, isStale });
    if (isStale()) return false;
    // Measured per full-size render, so drafts do not make a slow device look fast.
    lastDuration = (performance.now() - startedAt) / (factor * factor);
    draw(canvas);
    return true;
  };

  const run = async () => {
    if (isRunning) return;
    isRunning = true;
    let done = 0;
    while (!isClosed && done !== version) {
      const current = version;
      try {
        if (lastDuration > SLOW_RENDER_MS) {
          if (!(await attempt(current, DRAFT_SCALE))) continue;
          await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
          if (version !== current) continue;
        }
        if (await attempt(current, 1)) done = current;
      } catch (error) {
        if (version !== current || isClosed) continue;
        done = current;
        onError?.(error);
      }
    }
    isRunning = false;
  };

  return {
    update(next) {
      latest = next;
      version += 1;
      void run();
    },
    close() {
      isClosed = true;
    },
  };
}
