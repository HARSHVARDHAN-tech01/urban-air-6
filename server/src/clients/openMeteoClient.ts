/** Open-Meteo geocoding search payload shape. */
export interface GeocodingApiResponse {
  results?: {
    id: number;
    name: string;
    admin1?: string;
    country?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }[];
}

/** Open-Meteo air quality current and hourly forecast payload shape. */
export interface AirQualityApiResponse {
  timezone?: string;
  current?: {
    time?: string;
    us_aqi?: number | null;
    european_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    ozone?: number | null;
  };
  hourly?: {
    time?: string[];
    pm2_5?: (number | null)[];
    us_aqi?: (number | null)[];
  };
}

/** Open-Meteo weather current and hourly forecast payload shape. */
export interface WeatherApiResponse {
  current?: {
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
}

/** OpenStreetMap Nominatim reverse-geocoding response payload shape. */
export interface NominatimReverseResponse {
  address?: {
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    county?: string;
    state?: string;
    country?: string;
    country_code?: string;
  };
}

const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const OPEN_METEO_AQ_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const OPEN_METEO_WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

const UPSTREAM_TIMEOUT_MS = 4000;
const RETRY_BASE_DELAY_MS = 150;

const NETWORK_ERROR_CODES = new Set([
  'ENOTFOUND',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
]);

const UPSTREAM_ERROR_NAMES = new Set(['AbortError', 'TimeoutError', 'FetchError']);

/** Classified upstream HTTP or transport failure mapped cleanly by API middleware. */
export class UpstreamError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'UpstreamError';
    this.statusCode = statusCode;
  }
}

function isDirectTransportError(err: Error): boolean {
  if (UPSTREAM_ERROR_NAMES.has(err.name)) return true;
  if (err instanceof TypeError || err instanceof SyntaxError) return true;
  return (
    err.message.startsWith('Upstream HTTP') || err.message.toLowerCase().includes('fetch failed')
  );
}

function hasNetworkErrorCode(err: Error): boolean {
  const errCode = 'code' in err ? err.code : undefined;
  return typeof errCode === 'string' && NETWORK_ERROR_CODES.has(errCode);
}

/** Identifies upstream HTTP, timeout, abort, JSON-parse, or network transport failures. */
export function isUpstreamFailure(err: unknown, depth = 0): boolean {
  if (depth > 2 || !(err instanceof Error)) return false;
  if (err instanceof UpstreamError || isDirectTransportError(err) || hasNetworkErrorCode(err)) {
    return true;
  }
  const errCause = 'cause' in err ? err.cause : undefined;
  return errCause !== undefined && isUpstreamFailure(errCause, depth + 1);
}

function toUpstreamError(err: unknown, host: string): UpstreamError {
  if (err instanceof UpstreamError) return err;
  const detail = err instanceof Error ? `: ${err.message}` : '';
  return new UpstreamError(`Upstream failure from ${host}${detail}`, undefined, err);
}

function isNonRetryableClientError(err: unknown): boolean {
  return err instanceof UpstreamError && err.statusCode !== undefined && err.statusCode < 500;
}

async function fetchJsonOnce<T>(
  url: string,
  headers: Record<string, string>,
  host: string,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new UpstreamError(
        `Upstream HTTP ${String(response.status)} from ${host}`,
        response.status,
      );
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Performs an HTTP JSON request with AbortController timeout and bounded short-backoff retry
 * for transient 5xx, timeout, JSON parse, or network failures.
 */
async function fetchJsonWithRetry<T>(
  url: string,
  headers: Record<string, string> = {},
  maxAttempts = 2,
): Promise<T> {
  const host = new URL(url).hostname;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetchJsonOnce<T>(url, headers, host);
    } catch (err) {
      if (isNonRetryableClientError(err)) throw err;
      lastError = toUpstreamError(err, host);
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * attempt));
      }
    }
  }

  throw toUpstreamError(lastError, host);
}

/** Fetches candidate city matches from Open-Meteo Geocoding API. */
export async function fetchGeocodingRaw(query: string): Promise<GeocodingApiResponse> {
  const url = new URL(OPEN_METEO_GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');
  return fetchJsonWithRetry<GeocodingApiResponse>(url.toString());
}

/** Fetches current and 48-hour pollutant forecasts from Open-Meteo Air Quality API. */
export async function fetchAirQualityRaw(lat: number, lon: number): Promise<AirQualityApiResponse> {
  const url = new URL(OPEN_METEO_AQ_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone');
  url.searchParams.set('hourly', 'pm2_5,us_aqi');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');
  return fetchJsonWithRetry<AirQualityApiResponse>(url.toString());
}

/** Fetches current and 48-hour meteorological data from Open-Meteo Forecast API. */
export async function fetchWeatherRaw(lat: number, lon: number): Promise<WeatherApiResponse> {
  const url = new URL(OPEN_METEO_WEATHER_URL);
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'temperature_2m,relative_humidity_2m,wind_speed_10m');
  url.searchParams.set('hourly', 'temperature_2m,wind_speed_10m');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');
  return fetchJsonWithRetry<WeatherApiResponse>(url.toString());
}

/** Fetches nearest administrative place name for coordinates via Nominatim. */
export async function fetchReverseGeocodeRaw(
  lat: number,
  lon: number,
): Promise<NominatimReverseResponse> {
  const url = new URL(NOMINATIM_REVERSE_URL);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('zoom', '12');
  return fetchJsonWithRetry<NominatimReverseResponse>(
    url.toString(),
    {
      'User-Agent':
        'AirWise-Urban-Air-Assistant/1.0 (https://github.com/HARSHVARDHAN-tech01/urban-air-6)',
    },
    2,
  );
}
