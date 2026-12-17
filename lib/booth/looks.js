const deepFreeze = (value) => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};

const makeLook = (id, name, note, params, options = {}) => Object.freeze({
  id,
  name,
  note,
  ...options,
  params: deepFreeze(params),
});

export const looks = Object.freeze([
  makeLook('booth-sepia', 'Booth Sepia', 'Coin-operated, 1962.', {
    channelMix: [0.30, 0.59, 0.11],
    blackPoint: 0.08,
    whitePoint: 0.975,
    contrast: 0.35,
    gradientStops: ['#171514', '#857d74', '#f6f0e8'],
    diffusion: { amount: 0.18, radius: 0.008, glow: 0.035 },
    grain: { amount: 0.12, size: 1.2 },
    vignette: { amount: 0.25, midpoint: 0.60, feather: 0.50 },
    edgeBurn: 0.05,
    defects: { dust: 0.25, hairs: 1, scratches: 0.3 },
    sharpen: { amount: 0, radius: 0 },
    frameEdge: 0,
  }, { coverLabel: 'SEPIA · 1962' }),
  makeLook('aged-strip', 'Aged Strip', "Found in a grandparent's drawer.", {
    channelMix: [0.30, 0.59, 0.11],
    blackPoint: 0.055,
    whitePoint: 0.97,
    contrast: 0.15,
    gradientStops: ['#0e0e0d', '#8d8c88', '#f4f3ec'],
    diffusion: { amount: 0.12, radius: 0.006, glow: 0.015 },
    grain: { amount: 0.30, size: 1.6 },
    vignette: { amount: 0.15, midpoint: 0.65, feather: 0.60 },
    edgeBurn: 0.10,
    defects: { dust: 0.50, hairs: 2, scratches: 0.30 },
    sharpen: { amount: 0, radius: 0 },
    frameEdge: 0.12,
    paperRotation: 0.6,
  }, { defaultBackdropId: 'aged-paper', coverLabel: 'AGED PAPER' }),
  makeLook('smoky-vignette', 'Smoky Vignette', 'Moody, soft, a little mysterious.', {
    channelMix: [0.32, 0.58, 0.10],
    blackPoint: 0.09,
    whitePoint: 0.95,
    contrast: 0.45,
    gradientStops: ['#1f1918', '#8b7b71', '#f2ebe3'],
    diffusion: { amount: 0.30, radius: 0.012, glow: 0.05 },
    grain: { amount: 0.22, size: 1.4 },
    vignette: { amount: 0.60, midpoint: 0.45, feather: 0.55 },
    edgeBurn: 0.15,
    defects: { dust: 0.30, hairs: 1, scratches: 0.15 },
    sharpen: { amount: 0, radius: 0 },
    frameEdge: 0,
  }, { coverLabel: 'SOFT FOCUS' }),
  makeLook('clean-mono', 'Clean Mono', 'Sharp black & white, zero fuss.', {
    channelMix: [0.28, 0.60, 0.12],
    blackPoint: 0.03,
    whitePoint: 0.92,
    contrast: 0.50,
    gradientStops: ['#080807', '#7f7e7b', '#ebeae6'],
    diffusion: { amount: 0, radius: 0, glow: 0 },
    grain: { amount: 0.06, size: 1.0 },
    vignette: { amount: 0.05, midpoint: 0.70, feather: 0.60 },
    edgeBurn: 0,
    defects: { dust: 0, hairs: 0, scratches: 0 },
    sharpen: { amount: 0.35, radius: 0.003 },
    frameEdge: 0,
  }, { coverLabel: 'CLEAN MONO' }),
]);

export const DEFAULT_LOOK_ID = 'booth-sepia';
