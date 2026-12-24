import { boothCopy } from '@/data/data';

export function formatPhotoDate(date = new Date()) {
  return new Intl.DateTimeFormat(boothCopy.dateLocale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

export function getTodayDateInputValue() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateInputValue(value) {
  if (!value) return formatPhotoDate();
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return formatPhotoDate();
  return formatPhotoDate(new Date(year, month - 1, day));
}
