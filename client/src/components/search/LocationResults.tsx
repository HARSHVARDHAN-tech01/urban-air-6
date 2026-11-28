import { type KeyboardEvent } from 'react';
import type { LocationResult, TranslationBundle } from '@airwise/shared';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import type { useLocationSearch } from '../../hooks/useLocationSearch.js';

/** Accessible listbox dropdown displaying geocoded city search matches. */
export function LocationDropdownList({
  listboxId,
  label,
  results,
  activeIndex,
  onSelect,
}: {
  listboxId: string;
  label: string;
  results: LocationResult[];
  activeIndex: number;
  onSelect: (loc: LocationResult) => void;
}) {
  return (
    <ul
      id={listboxId}
      role="listbox"
      aria-label={label}
      className="surface-card absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto p-1.5 shadow-xl"
    >
      {results.map((loc, idx) => {
        const isActive = idx === activeIndex;
        const itemClass = isActive
          ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
          : 'hover:bg-[var(--bg-subtle)]';
        return (
          <li
            key={`${String(loc.id ?? loc.name)}-${String(loc.latitude)}-${String(loc.longitude)}`}
            id={`${listboxId}-opt-${String(idx)}`}
            role="option"
            aria-selected={isActive}
          >
            <button
              type="button"
              onClick={() => {
                onSelect(loc);
              }}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${itemClass}`}
            >
              <MapPin className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
              <span>
                <strong className="font-semibold">{loc.name}</strong>
                <span className="ml-1.5 opacity-80">
                  {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function SearchCityInput({
  inputId,
  listboxId,
  t,
  search,
  onKeyDown,
}: {
  inputId: string;
  listboxId: string;
  t: TranslationBundle;
  search: ReturnType<typeof useLocationSearch>;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const showDropdown = search.isOpen && search.results.length > 0;
  const activeDescendant =
    search.isOpen && search.activeIndex >= 0
      ? `${listboxId}-opt-${String(search.activeIndex)}`
      : undefined;
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        id={inputId}
        type="search"
        name="city"
        value={search.query}
        onChange={(e) => {
          search.setQuery(e.target.value);
        }}
        onFocus={() => {
          if (search.results.length > 0) search.setIsOpen(true);
        }}
        onKeyDown={onKeyDown}
        placeholder={t.searchPlaceholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-expanded={search.isOpen}
        aria-controls={showDropdown ? listboxId : undefined}
        aria-activedescendant={activeDescendant}
        className="min-h-[48px] w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] pl-10 pr-4 text-base text-[var(--text-primary)] placeholder:text-muted"
      />
    </div>
  );
}

/** Label, combobox input, and suggestion listbox wrapper for city lookup. */
export function SearchComboboxField({
  inputId,
  listboxId,
  t,
  search,
  onKeyDown,
  onSelect,
}: {
  inputId: string;
  listboxId: string;
  t: TranslationBundle;
  search: ReturnType<typeof useLocationSearch>;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  onSelect: (loc: LocationResult) => void;
}) {
  const showDropdown = search.isOpen && search.results.length > 0;
  return (
    <div className="relative flex-1">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold">
        {t.searchLabel}
      </label>
      <SearchCityInput
        inputId={inputId}
        listboxId={listboxId}
        t={t}
        search={search}
        onKeyDown={onKeyDown}
      />
      {showDropdown && (
        <LocationDropdownList
          listboxId={listboxId}
          label={t.searchLabel}
          results={search.results}
          activeIndex={search.activeIndex}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}

/** Search submit and browser geolocation trigger button group. */
export function SearchActionButtons({
  t,
  canSubmit,
  isBusy,
  isLocating,
  onUseMyLocation,
}: {
  t: TranslationBundle;
  canSubmit: boolean;
  isBusy: boolean;
  isLocating: boolean;
  onUseMyLocation: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="submit"
        disabled={isBusy || !canSubmit}
        className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-sm disabled:opacity-50"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        <span>{t.searchButton}</span>
      </button>
      <button
        type="button"
        onClick={onUseMyLocation}
        disabled={isLocating || isBusy}
        className="btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-50"
      >
        <LocateFixed className="h-4 w-4" aria-hidden="true" />
        <span>{isLocating ? t.locating : t.useMyLocation}</span>
      </button>
    </div>
  );
}

/** Live-region inline error banner with retry button for failed city lookups. */
export function SearchErrorBanner({
  error,
  canRetry,
  disabled,
  retryLabel,
  onRetry,
}: {
  error: string | null;
  canRetry: boolean;
  disabled: boolean;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div aria-live="polite" aria-atomic="true" className="mt-2">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 text-xs font-medium text-red-700 dark:text-red-300"
        >
          <span>{error}</span>
          {canRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={disabled}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/60"
            >
              {retryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Computes next keyboard selection index (`ArrowUp`/`ArrowDown`/`Escape`) in the listbox. */
export function resolveDropdownKeyIndex(
  key: string,
  prev: number,
  total: number,
): number | 'close' | null {
  if (key === 'ArrowDown') return (prev + 1) % total;
  if (key === 'ArrowUp') return prev <= 0 ? total - 1 : prev - 1;
  if (key === 'Escape') return 'close';
  return null;
}
