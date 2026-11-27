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

/**
 * Performs an HTTP JSON request with AbortController timeout and bounded exponential-backoff retries
 * for transient 5xx / network failures.
 */
async function fetchJsonWithRetry<T>(
  url: string,
  headers: Record<string, string> = {},
  maxAttempts = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', ...headers },
        signal: controller.signal,
      });
      if (!response.ok) {
        const err = new Error(`Upstream HTTP ${response.status} from ${new URL(url).hostname}`);
        if (response.status >= 500 && attempt < maxAttempts) {
          lastError = err;
          await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
          continue;
        }
        throw err;
      }
      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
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
    1,
  );
}
