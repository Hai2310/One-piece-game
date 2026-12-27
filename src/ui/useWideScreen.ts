import { useSyncExternalStore } from 'react';

/** Computer screens: wide enough for three columns and not a phone held sideways. */
const QUERY = '(min-width: 1024px) and (min-height: 480.02px)';
const subscribe = (run: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', run);
  return () => m.removeEventListener('change', run);
};
export const useWideScreen = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => true);
