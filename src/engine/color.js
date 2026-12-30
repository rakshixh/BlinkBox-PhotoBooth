export const clamp = (value, min = 0, max = 1) => (value < min ? min : value > max ? max : value);

/** Turns #rrggbb into [red, green, blue], each from 0 to 255. */
export const parseHex = (color) =>
  [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));

export const toRgba = ([red, green, blue, alpha = 1]) =>
  `rgba(${red}, ${green}, ${blue}, ${alpha})`;
