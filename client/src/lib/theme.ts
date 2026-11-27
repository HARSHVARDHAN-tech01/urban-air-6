const THEME_STORAGE_KEY = 'airwise-color-scheme';

export type ColorSchemePreference = 'light' | 'dark' | 'system';

export function getSystemDarkPreference(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getStoredThemePreference(): ColorSchemePreference {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore blocked storage
  }
  return 'system';
}

export function getEffectiveTheme(
  pref: ColorSchemePreference,
  systemDark: boolean,
): 'light' | 'dark' {
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

export function applyThemeMeta(pref: ColorSchemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = pref === 'system' ? 'light dark' : pref;
  }
}

/**
 * Implements the 2-state toggle pattern from modern-web-guidance:
 * toggles to the opposite of currently rendered scheme, reverting to system
 * (removing the stored override) whenever the target matches system default.
 */
export function toggleColorScheme(
  currentPref: ColorSchemePreference,
  systemDark: boolean,
): ColorSchemePreference {
  const rendered = getEffectiveTheme(currentPref, systemDark);
  const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';
  const systemScheme: 'light' | 'dark' = systemDark ? 'dark' : 'light';

  let nextPref: ColorSchemePreference;
  try {
    if (target === systemScheme) {
      localStorage.removeItem(THEME_STORAGE_KEY);
      nextPref = 'system';
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, target);
      nextPref = target;
    }
  } catch {
    nextPref = target === systemScheme ? 'system' : target;
  }

  applyThemeMeta(nextPref);
  return nextPref;
}

export { THEME_STORAGE_KEY };
