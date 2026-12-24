export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashLookSeed(sessionSeed, frameSeed, lookId) {
  let hash = (sessionSeed ^ Math.imul(frameSeed + 1, 0x9e3779b1)) >>> 0;
  for (let index = 0; index < lookId.length; index += 1) {
    hash = Math.imul(hash ^ lookId.charCodeAt(index), 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function getLookPhotoRotation(look) {
  const rotation = Number(look?.params?.paperRotation) || 0;
  if (rotation <= 0) return 0;
  return (mulberry32(hashLookSeed(0, 0, look.id))() * 2 - 1) * rotation;
}

export function getStoryRotation(lookId, backgroundId) {
  const stableSeed = hashLookSeed(1, 0, `${lookId}|${backgroundId}`);
  return mulberry32(stableSeed)() * 8 - 4;
}

export function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1)
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}
