import { useCallback, useRef, useState } from 'react';
import type { AirQualityData, LocationResult } from '@airwise/shared';
import { fetchAirQuality, reverseLookupLocation } from '../lib/api.js';

/**
 * Fetches live Open-Meteo air quality + weather data with stale-request AbortController
 * cancellation and graceful geolocation handling.
 */
export function useAirQuality(initialData: AirQualityData | null) {
  const [airQuality, setAirQuality] = useState<AirQualityData | null>(initialData);
  const [isLoadingAq, setIsLoadingAq] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadLocationAirQuality = useCallback(
    async (
      loc: LocationResult,
      offlineFallback?: AirQualityData,
      onError?: (msg: string) => void,
      onStatus?: (msg: string) => void,
    ): Promise<AirQualityData | null> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoadingAq(true);
      try {
        const resolved = await fetchAirQuality(loc, controller.signal);
        setAirQuality(resolved);
        onStatus?.(`Loaded live air quality for ${resolved.location.name}`);
        return resolved;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return null;
        }
        if (offlineFallback) {
          setAirQuality(offlineFallback);
          return offlineFallback;
        }
        onError?.(
          err instanceof Error
            ? err.message
            : 'Unable to fetch live air quality. Please check your connection or try a sample scenario.',
        );
        return null;
      } finally {
        setIsLoadingAq(false);
      }
    },
    [],
  );

  const detectGeolocation = useCallback(
    (onResolved: (loc: LocationResult) => Promise<void>, onError: (msg: string) => void) => {
      if (!navigator.geolocation) {
        onError('Geolocation is not supported by this browser. Search your city above.');
        return;
      }
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const loc = await reverseLookupLocation(pos.coords.latitude, pos.coords.longitude);
            await onResolved(loc);
          } catch (err) {
            onError(
              err instanceof Error ? err.message : 'Could not load data for your GPS coordinates.',
            );
          } finally {
            setIsLocating(false);
          }
        },
        (geoErr) => {
          setIsLocating(false);
          onError(
            geoErr.code === geoErr.PERMISSION_DENIED
              ? 'Location permission was declined. You can search any city above instead.'
              : 'Unable to detect your GPS location right now. Please search a city above.',
          );
        },
        { timeout: 10000, maximumAge: 300000 },
      );
    },
    [],
  );

  return {
    airQuality,
    setAirQuality,
    isLoadingAq,
    isLocating,
    loadLocationAirQuality,
    detectGeolocation,
  };
}
