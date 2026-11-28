import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { Moon, RotateCcw, Sun, Wind } from 'lucide-react';
import type { ColorSchemePreference } from '../hooks/useTheme.js';

interface HeaderProps {
  t: TranslationBundle;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  effectiveTheme: 'light' | 'dark';
  themePref: ColorSchemePreference;
  onToggleTheme: () => void;
  hasSavedData: boolean;
  onResetSaved: () => void;
}

function LocaleButtonGroup({
  t,
  locale,
  onLocaleChange,
}: Pick<HeaderProps, 't' | 'locale' | 'onLocaleChange'>) {
  return (
    <div
      role="group"
      aria-label={t.languageLabel}
      className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5"
    >
      {SUPPORTED_LOCALES.map((code) => {
        const meta = LOCALE_META[code];
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            aria-label={`${meta.shortLabel} (${meta.nativeName})`}
            onClick={() => {
              onLocaleChange(code);
            }}
            className={`min-h-[38px] rounded-md px-2.5 text-xs font-bold transition-colors ${
              active
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
            }`}
          >
            {meta.shortLabel}
          </button>
        );
      })}
    </div>
  );
}

function ThemeToggleButton({
  t,
  isDark,
  themePref,
  onToggleTheme,
}: {
  t: TranslationBundle;
  isDark: boolean;
  themePref: ColorSchemePreference;
  onToggleTheme: () => void;
}) {
  const modeSuffix = themePref === 'system' ? ` (${t.systemMode})` : '';
  const modeLabel = isDark ? t.lightMode : t.darkMode;
  return (
    <button
      type="button"
      onClick={onToggleTheme}
      aria-label={`${modeLabel}${modeSuffix} — ${t.themeToggleAria}`}
      aria-pressed={isDark}
      className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 text-xs"
    >
      {isDark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{modeLabel}</span>
      {themePref === 'system' && <span className="text-[10px] opacity-75">({t.systemMode})</span>}
    </button>
  );
}

/** Sticky top header with skip-to-content link, locale switcher, theme toggle, and reset control. */
export function Header({
  t,
  locale,
  onLocaleChange,
  effectiveTheme,
  themePref,
  onToggleTheme,
  hasSavedData,
  onResetSaved,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <a href="#main-content" className="skip-link visually-hidden">
        {t.skipToContent}
      </a>

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] shadow-sm"
            aria-hidden="true"
          >
            <Wind className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight leading-tight">{t.appName}</p>
            <p className="text-xs text-muted">{t.tagline}</p>
          </div>
        </div>

        <nav aria-label="Workspace controls" className="flex flex-wrap items-center gap-2">
          <LocaleButtonGroup t={t} locale={locale} onLocaleChange={onLocaleChange} />
          <ThemeToggleButton
            t={t}
            isDark={effectiveTheme === 'dark'}
            themePref={themePref}
            onToggleTheme={onToggleTheme}
          />
          {hasSavedData && (
            <button
              type="button"
              onClick={onResetSaved}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 text-xs"
              title={t.clearSavedData}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.clearSavedData}</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
