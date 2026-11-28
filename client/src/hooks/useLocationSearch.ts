import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { LocationResult } from '@airwise/shared';
import { ApiRequestError, searchCities } from '../lib/api.js';

interface FailedAttempt {
  mode: 'autocomplete' | 'submit';
  query: string;
}
/** Categorized UI state for failed or empty location search responses. */
export type SearchErrorKind = 'unavailable' | 'not_found' | 'custom' | null;

const FRIENDLY_UNAVAILABLE = 'Location service is temporarily unavailable. Please try again.';

function useDebouncedCityEffect(
  query: string,
  handledQueryRef: RefObject<string | null>,
  actions: {
    onHits: (hits: LocationResult[]) => void;
    onFailure: (err: unknown, attempted: string) => void;
    onBeforeFetch: () => void;
    onDone: () => void;
  },
) {
  const { onHits, onFailure, onBeforeFetch, onDone } = actions;
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      onBeforeFetch();
      onHits([]);
      return;
    }
    if (handledQueryRef.current === trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (handledQueryRef.current === trimmed) return;
      void (async () => {
        onBeforeFetch();
        try {
          onHits(await searchCities(trimmed, controller.signal));
        } catch (err) {
          if (!(err instanceof Error && err.name === 'AbortError')) onFailure(err, trimmed);
        } finally {
          onDone();
        }
      })();
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, handledQueryRef, onHits, onFailure, onBeforeFetch, onDone]);
}

function useSearchFeedbackCore() {
  const [results, setResults] = useState<LocationResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchErrorKind, setSearchErrorKind] = useState<SearchErrorKind>(null);
  const [failedAttempt, setFailedAttempt] = useState<FailedAttempt | null>(null);

  const clearErrorState = useCallback(() => {
    setSearchError(null);
    setSearchErrorKind(null);
    setFailedAttempt(null);
  }, []);

  const recordFailure = useCallback(
    (err: unknown, mode: 'autocomplete' | 'submit', attemptedQuery: string) => {
      if (err instanceof ApiRequestError && !err.isUnavailable) {
        setSearchError(err.message);
        setSearchErrorKind('custom');
        setFailedAttempt(null);
        return;
      }
      setSearchError(FRIENDLY_UNAVAILABLE);
      setSearchErrorKind('unavailable');
      setFailedAttempt({ mode, query: attemptedQuery });
    },
    [],
  );

  return {
    results,
    setResults,
    isOpen,
    setIsOpen,
    isSearching,
    setIsSearching,
    activeIndex,
    setActiveIndex,
    searchError,
    setSearchError,
    searchErrorKind,
    setSearchErrorKind,
    failedAttempt,
    clearErrorState,
    recordFailure,
  };
}

function useAutocompleteHandlers(query: string, core: ReturnType<typeof useSearchFeedbackCore>) {
  const { setResults, setIsOpen, setActiveIndex, setIsSearching, clearErrorState, recordFailure } =
    core;

  const handleAutocompleteHits = useCallback(
    (hits: LocationResult[]) => {
      setResults(hits);
      setIsOpen(hits.length > 0);
      setActiveIndex(-1);
    },
    [setResults, setIsOpen, setActiveIndex],
  );

  const handleAutocompleteFailure = useCallback(
    (err: unknown, attempted: string) => {
      recordFailure(err, 'autocomplete', attempted);
      setResults([]);
      setIsOpen(false);
    },
    [recordFailure, setResults, setIsOpen],
  );

  const handleBeforeFetch = useCallback(() => {
    setIsSearching(query.trim().length >= 2);
    clearErrorState();
  }, [query, setIsSearching, clearErrorState]);

  return {
    handleAutocompleteHits,
    handleAutocompleteFailure,
    handleBeforeFetch,
    handleDone: useCallback(() => {
      setIsSearching(false);
    }, [setIsSearching]),
  };
}

function useCitySearchActions(
  query: string,
  core: ReturnType<typeof useSearchFeedbackCore>,
  handledQueryRef: RefObject<string | null>,
) {
  const auto = useAutocompleteHandlers(query, core);

  const submitDirectLookup = useCallback(
    async (trimmedQuery: string): Promise<LocationResult | null> => {
      handledQueryRef.current = trimmedQuery;
      core.setIsSearching(true);
      try {
        const first = (await searchCities(trimmedQuery))[0] ?? null;
        core.clearErrorState();
        if (!first) {
          core.setSearchError('No matching city found. Try another spelling or nearby city.');
          core.setSearchErrorKind('not_found');
        }
        return first;
      } catch (err) {
        core.recordFailure(err, 'submit', trimmedQuery);
        return null;
      } finally {
        core.setIsSearching(false);
      }
    },
    [core, handledQueryRef],
  );

  const retrySearch = useCallback(async (): Promise<LocationResult | null> => {
    const attempt = core.failedAttempt;
    const retryQuery = attempt?.query.length ? attempt.query : query.trim();
    if (retryQuery.length < 2) return null;
    if (attempt?.mode === 'submit') return submitDirectLookup(retryQuery);
    handledQueryRef.current = retryQuery;
    core.setIsSearching(true);
    try {
      const hits = await searchCities(retryQuery);
      core.clearErrorState();
      auto.handleAutocompleteHits(hits);
      return null;
    } catch (err) {
      auto.handleAutocompleteFailure(err, retryQuery);
      return null;
    } finally {
      core.setIsSearching(false);
    }
  }, [core, query, handledQueryRef, submitDirectLookup, auto]);

  return { ...auto, submitDirectLookup, retrySearch };
}

/**
 * Manages debounced (300ms) city search queries, AbortController cancellation,
 * dropdown suggestions, retry recovery, and submit lookups for `LocationSearch`.
 */
export function useLocationSearch() {
  const [query, setQueryState] = useState('');
  const handledQueryRef = useRef<string | null>(null);
  const core = useSearchFeedbackCore();
  const actions = useCitySearchActions(query, core, handledQueryRef);

  const setQuery = useCallback((next: string) => {
    handledQueryRef.current = null;
    setQueryState(next);
  }, []);

  const commitQueryLabel = useCallback((label: string) => {
    handledQueryRef.current = label.trim();
    setQueryState(label);
  }, []);

  useDebouncedCityEffect(query, handledQueryRef, {
    onHits: actions.handleAutocompleteHits,
    onFailure: actions.handleAutocompleteFailure,
    onBeforeFetch: actions.handleBeforeFetch,
    onDone: actions.handleDone,
  });

  return {
    query,
    setQuery,
    commitQueryLabel,
    results: core.results,
    isOpen: core.isOpen,
    setIsOpen: core.setIsOpen,
    isSearching: core.isSearching,
    activeIndex: core.activeIndex,
    setActiveIndex: core.setActiveIndex,
    searchError: core.searchError,
    searchErrorKind: core.searchErrorKind,
    canRetry: core.failedAttempt !== null,
    retrySearch: actions.retrySearch,
    submitDirectLookup: actions.submitDirectLookup,
  };
}
