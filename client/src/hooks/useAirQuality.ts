import { useCallback, useRef, useState } from 'react';
import type { AirQualityData, LocationResult } from '@airwise/shared';
import { fetchAirQuality, reverseLookupLocation } from '../lib/api.js';

const AQ_FETCH_FALLBACK_MSG =
  'Unable to fetch live air quality. Please check your connection or try a sample scenario.';

function formatGeoError(geoErr: GeolocationPositionError): string {
  return geoErr.code === geoErr.PERMISSION_DENIED
    ? 'Location permission was declined. You can search any city above instead.'
    : 'Unable to detect your GPS location right now. Please search a city above.';
}

async function resolveCoordsToLocation(
  pos: GeolocationPosition,
  onResolved: (loc: LocationResult) => Promise<void>,
  onError: (msg: string) => void,
  onDone: () => void,
): Promise<void> {
  try {
    const loc = await reverseLookupLocation(pos.coords.latitude, pos.coords.longitude);
    await onResolved(loc);
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Could not load data for your GPS coordinates.');
  } finally {
    onDone();
  }
}

interface FetchAqContext {
  signal: AbortSignal;
  onSuccess: (aq: AirQualityData) => void;
  offlineFallback?: AirQualityData;
  onError?: (msg: string) => void;
  onStatus?: (msg: string) => void;
}

async function fetchLocationAqWithFallback(
  loc: LocationResult,
  ctx: FetchAqContext,
): Promise<AirQualityData | null> {
  try {
    const resolved = await fetchAirQuality(loc, ctx.signal);
    ctx.onSuccess(resolved);
    ctx.onStatus?.(`Loaded live air quality for ${resolved.location.name}`);
    return resolved;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return null;
    if (ctx.offlineFallback) {
      ctx.onSuccess(ctx.offlineFallback);
      return ctx.offlineFallback;
    }
    ctx.onError?.(err instanceof Error ? err.message : AQ_FETCH_FALLBACK_MSG);
    return null;
  }
}

function requestBrowserGeolocation(params: {
  onResolved: (loc: LocationResult) => Promise<void>;
  onError: (msg: string) => void;
  setIsLocating: (busy: boolean) => void;
}): void {
  const { onResolved, onError, setIsLocating } = params;
  const nav: { geolocation?: Partial<Geolocation> | null } = navigator;
  if (!nav.geolocation || typeof nav.geolocation.getCurrentPosition !== 'function') {
    onError('Geolocation is not supported by this browser. Search your city above.');
    return;
  }
  setIsLocating(true);
  nav.geolocation.getCurrentPosition(
    (pos) =>
      void resolveCoordsToLocation(pos, onResolved, onError, () => {
        setIsLocating(false);
      }),
    (geoErr) => {
      setIsLocating(false);
      onError(formatGeoError(geoErr));
    },
    { timeout: 10000, maximumAge: 300000 },
  );
}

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
        return await fetchLocationAqWithFallback(loc, {
          signal: controller.signal,
          onSuccess: setAirQuality,
          offlineFallback,
          onError,
          onStatus,
        });
      } finally {
        setIsLoadingAq(false);
      }
    },
    [],
  );

  const detectGeolocation = useCallback(
    (onResolved: (loc: LocationResult) => Promise<void>, onError: (msg: string) => void) => {
      requestBrowserGeolocation({ onResolved, onError, setIsLocating });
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
