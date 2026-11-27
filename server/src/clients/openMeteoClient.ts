export interface GeocodingApiResponse {
  results?: Array<{
    id: number;
    name: string;
    admin1?: string;
    country?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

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
    pm2_5?: Array<number | null>;
    us_aqi?: Array<number | null>;
  };
}

export interface WeatherApiResponse {
  current?: {
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
}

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

export class UpstreamError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'UpstreamError';
    this.statusCode = statusCode;
  }
}

/** Identifies upstream HTTP, timeout, abort, JSON-parse, or network transport failures. */
export function isUpstreamFailure(err: unknown, depth = 0): boolean {
  if (depth > 2 || !err || typeof err !== 'object') return false;
  if (err instanceof UpstreamError) return true;

  if (err instanceof Error) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError' || err.name === 'FetchError') {
      return true;
    }
    if (err instanceof TypeError || err instanceof SyntaxError) {
      return true;
    }
    if (
      err.message.startsWith('Upstream HTTP') ||
      err.message.toLowerCase().includes('fetch failed')
    ) {
      return true;
    }
    const errCode = (err as { code?: unknown }).code;
    if (typeof errCode === 'string' && NETWORK_ERROR_CODES.has(errCode)) {
      return true;
    }
    const errCause = (err as { cause?: unknown }).cause;
    if (errCause !== undefined && isUpstreamFailure(errCause, depth + 1)) {
      return true;
    }
  }

  return false;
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
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', ...headers },
        signal: controller.signal,
      });
      if (!response.ok) {
        const httpErr = new UpstreamError(
          `Upstream HTTP ${response.status} from ${host}`,
          response.status,
        );
        if (response.status >= 500 && attempt < maxAttempts) {
          lastError = httpErr;
          await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * attempt));
          continue;
        }
        throw httpErr;
      }
      return (await response.json()) as T;
    } catch (err) {
      if (err instanceof UpstreamError && err.statusCode !== undefined && err.statusCode < 500) {
        throw err;
      }
      const wrapped =
        err instanceof UpstreamError
          ? err
          : new UpstreamError(
              err instanceof Error
                ? `Upstream failure from ${host}: ${err.message}`
                : `Upstream failure from ${host}`,
              undefined,
              err,
            );
      lastError = wrapped;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * attempt));
        continue;
      }
      throw wrapped;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof UpstreamError
    ? lastError
    : new UpstreamError(`Upstream request failed for ${host}`, undefined, lastError);
}

export async function fetchGeocodingRaw(query: string): Promise<GeocodingApiResponse> {
  const url = new URL(OPEN_METEO_GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');
  return fetchJsonWithRetry<GeocodingApiResponse>(url.toString());
}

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
