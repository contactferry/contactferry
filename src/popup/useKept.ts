import { useCallback, useState } from 'react';

// In memory only: closing the popup forgets everything here.
const kept = new Map<string, unknown>();

/** Like useState, but the value survives a look at another tab, and reading again. */
export function useKept<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  const keep = useCallback((next: T) => {
    kept.set(key, next);
    setValue(next);
  }, [key]);
  return [value, keep];
}
