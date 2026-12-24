const MAX_BLOCK_MS = 24;
let lastPause = 0;

/**
 * Lets the page respond during long renders on the main thread. Workers never need to pause,
 * and pausing by elapsed time keeps small renders free of timer delays.
 */
export function pace() {
  if (typeof document === 'undefined') return undefined;
  const now = performance.now();
  if (now - lastPause < MAX_BLOCK_MS) return undefined;
  return new Promise((resolve) => {
    setTimeout(() => {
      lastPause = performance.now();
      resolve();
    }, 0);
  });
}
