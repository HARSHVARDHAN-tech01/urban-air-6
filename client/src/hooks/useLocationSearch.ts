import { useCallback, useEffect, useState } from 'react';
import type { LocationResult } from '@airwise/shared';
import { searchCities } from '../lib/api.js';

/**
 * Manages debounced (300ms) city search queries, AbortController cancellation,
 * dropdown suggestions, and submit lookups for `LocationSearch`.
 */
export function useLocationSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsOpen(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const hits = await searchCities(trimmed, controller.signal);
        setResults(hits);
        setIsOpen(hits.length > 0);
        setActiveIndex(-1);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setSearchError(err instanceof Error ? err.message : 'City lookup failed');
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
  }, [query]);

  const submitDirectLookup = useCallback(
    async (trimmedQuery: string): Promise<LocationResult | null> => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const hits = await searchCities(trimmedQuery);
        const first = hits[0] ?? null;
        if (!first) {
          setSearchError('No matching city found. Try another spelling or nearby city.');
        }
        return first;
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : 'Search failed');
        return null;
      } finally {
        setIsSearching(false);
      }
    },
    [],
  );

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
    submitDirectLookup,
  };
}
