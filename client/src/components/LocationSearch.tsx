import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import type { LocationResult, TranslationBundle } from '@airwise/shared';
import { useLocationSearch } from '../hooks/useLocationSearch.js';
import {
  SearchActionButtons,
  SearchComboboxField,
  SearchErrorBanner,
  resolveDropdownKeyIndex,
} from './search/LocationResults.js';

interface LocationSearchProps {
  t: TranslationBundle;
  onSelectLocation: (loc: LocationResult) => void;
  onUseMyLocation: () => void;
  isLocating: boolean;
  isLoadingAq: boolean;
}

function useOutsideDismiss(ref: RefObject<HTMLDivElement | null>, onClose: () => void) {
  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target))
        onClose();
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [ref, onClose]);
}

function handleComboboxKeys(
  e: KeyboardEvent<HTMLInputElement>,
  search: ReturnType<typeof useLocationSearch>,
) {
  if (!search.isOpen || search.results.length === 0) return;
  const next = resolveDropdownKeyIndex(e.key, search.activeIndex, search.results.length);
  if (next === null) return;
  if (next === 'close') {
    search.setIsOpen(false);
    search.setActiveIndex(-1);
    return;
  }
  e.preventDefault();
  search.setActiveIndex(next);
}

async function submitCitySearch(
  search: ReturnType<typeof useLocationSearch>,
  commitSelection: (loc: LocationResult) => void,
) {
  const chosen =
    (search.activeIndex >= 0 ? search.results[search.activeIndex] : undefined) ?? search.results[0];
  if (chosen) {
    commitSelection(chosen);
    return;
  }
  const trimmed = search.query.trim();
  if (trimmed.length >= 2) {
    const hit = await search.submitDirectLookup(trimmed);
    if (hit) commitSelection(hit);
  }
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
  const search = useLocationSearch();
  const { setIsOpen } = search;
  const dismissDropdown = useCallback(() => setIsOpen(false), [setIsOpen]);
  useOutsideDismiss(containerRef, dismissDropdown);

  function commitSelection(loc: LocationResult) {
    search.setQuery([loc.name, loc.admin1, loc.country].filter(Boolean).join(', '));
    search.setIsOpen(false);
    search.setActiveIndex(-1);
    onSelectLocation(loc);
  }

  const displayedError =
    search.searchErrorKind === 'unavailable' ? t.searchUnavailableError : search.searchError;

  return (
    <div ref={containerRef} className="relative">
      <div role="search">
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void submitCitySearch(search, commitSelection);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <SearchComboboxField
            inputId={inputId}
            listboxId={listboxId}
            t={t}
            search={search}
            onKeyDown={(e) => handleComboboxKeys(e, search)}
            onSelect={commitSelection}
          />
          <SearchActionButtons
            t={t}
            canSubmit={search.query.trim().length >= 2}
            isBusy={search.isSearching || isLoadingAq}
            isLocating={isLocating}
            onUseMyLocation={onUseMyLocation}
          />
        </form>
      </div>
      <SearchErrorBanner
        error={displayedError}
        canRetry={search.canRetry}
        disabled={search.isSearching || isLoadingAq}
        retryLabel={t.retryButton}
        onRetry={() => void search.retrySearch().then((hit) => hit && commitSelection(hit))}
      />
    </div>
  );
}
