import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent } from 'react';
import type { LocationResult, TranslationBundle } from '@airwise/shared';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { useLocationSearch } from '../hooks/useLocationSearch.js';

interface LocationSearchProps {
  t: TranslationBundle;
  onSelectLocation: (loc: LocationResult) => void;
  onUseMyLocation: () => void;
  isLocating: boolean;
  isLoadingAq: boolean;
}

export function LocationSearch({
  t,
  onSelectLocation,
  onUseMyLocation,
  isLocating,
  isLoadingAq,
}: LocationSearchProps) {
  const inputId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    query,
    setQuery,
    results,
    isOpen,
    setIsOpen,
    isSearching,
    activeIndex,
    setActiveIndex,
    searchError,
    searchErrorKind,
    canRetry,
    retrySearch,
    submitDirectLookup,
  } = useLocationSearch();

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [setIsOpen]);

  function commitSelection(loc: LocationResult) {
    const label = [loc.name, loc.admin1, loc.country].filter(Boolean).join(', ');
    setQuery(label);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelectLocation(loc);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const activeHit = activeIndex >= 0 ? results[activeIndex] : undefined;
    if (activeHit) {
      commitSelection(activeHit);
      return;
    }
    const firstExisting = results[0];
    if (firstExisting) {
      commitSelection(firstExisting);
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const hit = await submitDirectLookup(trimmed);
    if (hit) commitSelection(hit);
  }

  async function handleRetry() {
    const hit = await retrySearch();
    if (hit) commitSelection(hit);
  }

  const displayedError = searchErrorKind === 'unavailable' ? t.searchUnavailableError : searchError;

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div role="search">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="relative flex-1">
            <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold">
              {t.searchLabel}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id={inputId}
                type="search"
                name="city"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => {
                  if (results.length > 0) setIsOpen(true);
                }}
                onKeyDown={handleKeyDown}
                placeholder={t.searchPlaceholder}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                role="combobox"
                aria-haspopup="listbox"
                aria-autocomplete="list"
                aria-expanded={isOpen}
                aria-controls={isOpen && results.length > 0 ? listboxId : undefined}
                aria-activedescendant={
                  isOpen && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
                }
                className="min-h-[48px] w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] pl-10 pr-4 text-base text-[var(--text-primary)] placeholder:text-muted"
              />
            </div>

            {isOpen && results.length > 0 && (
              <ul
                id={listboxId}
                role="listbox"
                aria-label={t.searchLabel}
                className="surface-card absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto p-1.5 shadow-xl"
              >
                {results.map((loc, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={`${loc.id ?? loc.name}-${loc.latitude}-${loc.longitude}`}
                      id={`${listboxId}-opt-${idx}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <button
                        type="button"
                        onClick={() => commitSelection(loc)}
                        className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          isActive
                            ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                            : 'hover:bg-[var(--bg-subtle)]'
                        }`}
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
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isSearching || isLoadingAq || query.trim().length < 2}
              className="btn-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 text-sm disabled:opacity-50"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{t.searchButton}</span>
            </button>

            <button
              type="button"
              onClick={onUseMyLocation}
              disabled={isLocating || isLoadingAq}
              className="btn-secondary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm disabled:opacity-50"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              <span>{isLocating ? t.locating : t.useMyLocation}</span>
            </button>
          </div>
        </form>
      </div>

      <div aria-live="polite" aria-atomic="true" className="mt-2">
        {displayedError && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-red-700 dark:text-red-300"
          >
            <span>{displayedError}</span>
            {canRetry && (
              <button
                type="button"
                onClick={() => void handleRetry()}
                disabled={isSearching || isLoadingAq}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200 dark:hover:bg-red-900/60"
              >
                {t.retryButton}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
