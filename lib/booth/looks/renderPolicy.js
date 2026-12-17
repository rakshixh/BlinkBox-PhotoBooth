export const MAX_LOOK_PROCESSING_EDGE = 4096;
export const LOOK_WORKER_PIXEL_THRESHOLD = 2_000_000;

export function getLookProcessingSize(width, height, maxEdge = MAX_LOOK_PROCESSING_EDGE) {
  const outputWidth = Math.max(1, Math.round(Number(width) || 1));
  const outputHeight = Math.max(1, Math.round(Number(height) || 1));
  const requestedLimit = Math.round(Number(maxEdge));
  const processingLimit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(MAX_LOOK_PROCESSING_EDGE, requestedLimit)
      : MAX_LOOK_PROCESSING_EDGE;
  const scale = Math.min(1, processingLimit / Math.max(outputWidth, outputHeight));

  return {
    outputWidth,
    outputHeight,
    width: Math.max(1, Math.round(outputWidth * scale)),
    height: Math.max(1, Math.round(outputHeight * scale)),
  };
}

export function shouldUseLookWorker(width, height) {
  const safeWidth = Math.max(1, Math.round(Number(width) || 1));
  const safeHeight = Math.max(1, Math.round(Number(height) || 1));
  return safeWidth * safeHeight > LOOK_WORKER_PIXEL_THRESHOLD;
}
