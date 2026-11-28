import { useEffect, useState } from 'react';
import {
  THEME_STORAGE_KEY,
  applyThemeMeta,
  getEffectiveTheme,
  getStoredThemePreference,
  getSystemDarkPreference,
  toggleColorScheme,
  type ColorSchemePreference,
} from '../lib/theme.js';

export type { ColorSchemePreference };

/**
 * Synchronizes user theme override, OS color-scheme media query, and cross-tab storage.
 */
export function useTheme() {
  const [themePref, setThemePref] = useState<ColorSchemePreference>(() =>
    getStoredThemePreference(),
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDarkPreference());
  const effectiveTheme = getEffectiveTheme(themePref, systemDark);

  useEffect(() => {
    applyThemeMeta(themePref);
  }, [themePref]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => {
      setSystemDark(e.matches);
    };
    media.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = getStoredThemePreference();
        setThemePref(next);
        applyThemeMeta(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function toggleTheme() {
    setThemePref((prev) => toggleColorScheme(prev, systemDark));
  }

  return {
    themePref,
    effectiveTheme,
    toggleTheme,
  };
}
