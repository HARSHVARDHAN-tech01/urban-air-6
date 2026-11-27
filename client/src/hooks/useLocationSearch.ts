import { useCallback, useEffect, useState } from 'react';
import type { LocationResult } from '@airwise/shared';
import { ApiRequestError, searchCities } from '../lib/api.js';

type FailedAttempt = {
  mode: 'autocomplete' | 'submit';
  query: string;
};

export type SearchErrorKind = 'unavailable' | 'not_found' | 'custom' | null;

const FRIENDLY_UNAVAILABLE = 'Location service is temporarily unavailable. Please try again.';

/**
 * Manages debounced (300ms) city search queries, AbortController cancellation,
 * dropdown suggestions, retry recovery, and submit lookups for `LocationSearch`.
 */
export function useLocationSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchErrorKind, setSearchErrorKind] = useState<SearchErrorKind>(null);
  const [failedAttempt, setFailedAttempt] = useState<FailedAttempt | null>(null);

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

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsOpen(false);
      setSearchError(null);
      setSearchErrorKind(null);
      setFailedAttempt(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      setSearchErrorKind(null);
      setFailedAttempt(null);
      try {
        const hits = await searchCities(trimmed, controller.signal);
        setResults(hits);
        setIsOpen(hits.length > 0);
        setActiveIndex(-1);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        recordFailure(err, 'autocomplete', trimmed);
        setResults([]);
        setIsOpen(false);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, recordFailure]);

  const submitDirectLookup = useCallback(
    async (trimmedQuery: string): Promise<LocationResult | null> => {
      setIsSearching(true);
      setSearchError(null);
      setSearchErrorKind(null);
      setFailedAttempt(null);
      try {
        const hits = await searchCities(trimmedQuery);
        const first = hits[0] ?? null;
        if (!first) {
          setSearchError('No matching city found. Try another spelling or nearby city.');
          setSearchErrorKind('not_found');
        }
        return first;
      } catch (err) {
        recordFailure(err, 'submit', trimmedQuery);
        return null;
      } finally {
        setIsSearching(false);
      }
    },
    [recordFailure],
  );

  const retrySearch = useCallback(async (): Promise<LocationResult | null> => {
    const attempt = failedAttempt;
    const retryQuery = attempt?.query || query.trim();
    if (retryQuery.length < 2) return null;

    if (attempt?.mode === 'submit') {
      return submitDirectLookup(retryQuery);
    }

    setIsSearching(true);
    setSearchError(null);
    setSearchErrorKind(null);
    setFailedAttempt(null);
    try {
      const hits = await searchCities(retryQuery);
      setResults(hits);
      setIsOpen(hits.length > 0);
      setActiveIndex(-1);
      return null;
    } catch (err) {
      recordFailure(err, 'autocomplete', retryQuery);
      setResults([]);
      setIsOpen(false);
      return null;
    } finally {
      setIsSearching(false);
    }
  }, [failedAttempt, query, recordFailure, submitDirectLookup]);

  return {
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
    canRetry: failedAttempt !== null,
    retrySearch,
    submitDirectLookup,
  };
}
