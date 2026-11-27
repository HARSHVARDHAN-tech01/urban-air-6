import { useEffect, useState } from 'react';
import {
  getLocaleMeta,
  getTranslations,
  loadTranslations,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';

/**
 * Manages the active locale, lazily loads non-English bundles, and keeps
 * document `<html lang dir>` synchronized so RTL languages like Arabic flip layout automatically.
 */
export function useLocale(initialLocale: Locale) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [bundle, setBundle] = useState<TranslationBundle>(() => getTranslations(initialLocale));
  const meta = getLocaleMeta(locale);

  useEffect(() => {
    let cancelled = false;
    setBundle(getTranslations(locale));
    void loadTranslations(locale).then((loaded) => {
      if (!cancelled) setBundle(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  useEffect(() => {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [meta.code, meta.dir]);

  return {
    locale,
    setLocale,
    t: bundle,
    dir: meta.dir,
  };
}
