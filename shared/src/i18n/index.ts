import type { Locale } from '../types.js';
import { AR_TRANSLATIONS } from './ar.js';
import { EN_TRANSLATIONS } from './en.js';
import { ES_TRANSLATIONS } from './es.js';
import { HI_TRANSLATIONS } from './hi.js';
import { LOCALE_META, type LocaleMeta, type TranslationBundle } from './types.js';

export type { LocaleMeta, TranslationBundle };
export { LOCALE_META };

const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: EN_TRANSLATIONS,
  hi: HI_TRANSLATIONS,
  es: ES_TRANSLATIONS,
  ar: AR_TRANSLATIONS,
};

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'hi', 'es', 'ar'] as const;

export function getTranslations(locale: Locale): TranslationBundle {
  return TRANSLATIONS[locale] ?? EN_TRANSLATIONS;
}

export function getLocaleMeta(locale: Locale): LocaleMeta {
  return LOCALE_META[locale] ?? LOCALE_META.en;
}

