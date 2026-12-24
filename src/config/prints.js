/** Print formats. `template` names a layout in src/engine/layout.js. */
export const prints = [
  { id: 'strip', name: '3-photo strip', detail: 'The classic', template: 'strip-3', photoCount: 3 },
  {
    id: 'strip4',
    name: '4-photo strip',
    detail: 'One more pose',
    template: 'strip-4',
    photoCount: 4,
  },
  {
    id: 'polaroid',
    name: 'Instant print',
    detail: 'Square and framed',
    template: 'instant',
    photoCount: 1,
  },
  { id: 'mini', name: 'Mini print', detail: 'Tall pocket card', template: 'mini', photoCount: 1 },
  { id: 'story', name: 'Story', detail: 'Sized for sharing', template: 'story', photoCount: 1 },
  { id: 'photo', name: 'Just the photo', detail: 'No frame', template: 'single', photoCount: 1 },
];

/** Prints that can sit on a story card. */
export const storyPrints = [
  { id: 'instant', name: 'Instant print', photoCount: 1 },
  { id: 'strip-3', name: '3-photo strip', photoCount: 3 },
];

export const MAX_PHOTOS = 4;

export function getPhotoCount(printId, storyPrint) {
  if (printId === 'story') return storyPrints.find(({ id }) => id === storyPrint).photoCount;
  return prints.find(({ id }) => id === printId).photoCount;
}
