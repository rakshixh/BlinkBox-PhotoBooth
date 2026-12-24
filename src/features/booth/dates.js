const formatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** Today in the visitor's time zone, in the YYYY-MM-DD form used by date inputs. */
export function getToday(now = new Date()) {
  const two = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Turns YYYY-MM-DD into the text printed on the photo, such as DEC 24, 2026. */
export function formatPrintDate(value) {
  const [year, month, day] = (value || getToday()).split('-').map(Number);
  return formatter.format(new Date(year, month - 1, day)).toUpperCase();
}
