import { useCallback, useSyncExternalStore } from 'react';

const subscribeNever = () => () => {};

/** False on the server and during hydration, then true. */
export const useIsHydrated = () =>
  useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const memory = new Map();

function readFlag(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    return localStorage.getItem(key) === 'on';
  } catch {
    return false;
  }
}

/** An on/off setting remembered on this device. */
export function useStoredFlag(key) {
  const value = useSyncExternalStore(
    subscribe,
    () => readFlag(key),
    () => false,
  );
  const setValue = useCallback(
    (next) => {
      memory.set(key, next);
      try {
        localStorage.setItem(key, next ? 'on' : 'off');
      } catch {
        // The setting still works for this visit when storage is blocked.
      }
      listeners.forEach((listener) => listener());
    },
    [key],
  );
  return [value, setValue];
}
