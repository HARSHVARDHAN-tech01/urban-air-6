import type { Locale } from '../types.js';
import { EN_TRANSLATIONS } from './en.js';
import { LOCALE_META, type LocaleMeta, type TranslationBundle } from './types.js';

export type { LocaleMeta, TranslationBundle };
export { LOCALE_META, EN_TRANSLATIONS };

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'hi', 'es', 'ar'] as const;

const CACHE: Partial<Record<Locale, TranslationBundle>> = {
  en: EN_TRANSLATIONS,
};

/**
 * Lazily loads non-English translation modules so initial client JS stays lean
 * while synchronously returning cached/English bundles.
 */
export async function loadTranslations(locale: Locale): Promise<TranslationBundle> {
  const existing = CACHE[locale];
  if (existing) return existing;

  if (locale === 'hi') {
    const mod = await import('./hi.js');
    CACHE.hi = mod.HI_TRANSLATIONS;
    return mod.HI_TRANSLATIONS;
  }
  if (locale === 'es') {
    const mod = await import('./es.js');
    CACHE.es = mod.ES_TRANSLATIONS;
    return mod.ES_TRANSLATIONS;
  }
  if (locale === 'ar') {
    const mod = await import('./ar.js');
    CACHE.ar = mod.AR_TRANSLATIONS;
    return mod.AR_TRANSLATIONS;
  }
  return EN_TRANSLATIONS;
}

export function getTranslations(locale: Locale): TranslationBundle {
  return CACHE[locale] ?? EN_TRANSLATIONS;
}

export function getLocaleMeta(locale: Locale): LocaleMeta {
  return LOCALE_META[locale] ?? LOCALE_META.en;
}
