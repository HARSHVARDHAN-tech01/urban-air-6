import { useEffect, useState } from 'react';
import { getLocaleMeta, getTranslations, type Locale } from '@airwise/shared';

/**
 * Manages the active locale and keeps document `<html lang dir>` synchronized
 * so RTL languages like Arabic flip page layout automatically.
 */
export function useLocale(initialLocale: Locale) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const meta = getLocaleMeta(locale);
  const t = getTranslations(locale);

  useEffect(() => {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [meta.code, meta.dir]);

  return {
    locale,
    setLocale,
    t,
    dir: meta.dir,
  };
}

