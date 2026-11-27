import {
  pm25ToUsAqi,
  resolveEffectiveAqi,
  type AirQualityData,
  type BestOutdoorWindow,
  type HourlyPoint,
  type LocationResult,
} from '@airwise/shared';
import { TtlCache } from '../utils/ttlCache.js';

const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const OPEN_METEO_AQ_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const OPEN_METEO_WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

const geocodeCache = new TtlCache<string, LocationResult[]>(60 * 60 * 1000, 200);
const reverseCache = new TtlCache<string, LocationResult>(24 * 60 * 60 * 1000, 200);
const airQualityCache = new TtlCache<string, AirQualityData>(10 * 60 * 1000, 150);

export function clearOpenMeteoCache(): void {
  geocodeCache.clear();
  reverseCache.clear();
  airQualityCache.clear();
}

interface GeocodingApiResponse {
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

interface AirQualityApiResponse {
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

interface WeatherApiResponse {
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

interface NominatimReverseResponse {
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
  display_name?: string;
}

async function fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      ...headers,
    },
    signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) {
    throw new Error(`Upstream HTTP ${response.status} from ${new URL(url).hostname}`);
  }
  return (await response.json()) as T;
}

/**
 * Queries Open-Meteo Geocoding API for autocomplete city results.
 */
export async function searchLocations(query: string): Promise<LocationResult[]> {
  const cacheKey = query.trim().toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(OPEN_METEO_GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const data = await fetchJson<GeocodingApiResponse>(url.toString());
  const mapped = !data.results?.length
    ? []
    : data.results.map((item) => ({
        id: item.id,
        name: item.name,
        admin1: item.admin1,
        country: item.country || item.country_code || 'Unknown',
        countryCode: item.country_code,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
      }));

  geocodeCache.set(cacheKey, mapped);
  return mapped;
}

/**
 * Resolves GPS coordinates to a readable city/neighborhood label using Nominatim,
 * falling back safely to coordinate text if reverse lookup is unavailable.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<LocationResult> {
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached) return cached;

  const fallback: LocationResult = {
    name: `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    country: 'GPS Coordinates',
    latitude: lat,
    longitude: lon,
  };

  try {
    const url = new URL(NOMINATIM_REVERSE_URL);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lon));
    url.searchParams.set('zoom', '12');

    const data = await fetchJson<NominatimReverseResponse>(url.toString(), {
      'User-Agent': 'AirWise-Urban-Air-Assistant/1.0 (https://github.com/HARSHVARDHAN-tech01/urban-air-6)',
    });
    const addr = data.address;
    if (!addr) return fallback;

    const primaryName =
      addr.city || addr.town || addr.village || addr.suburb || addr.county || fallback.name;
    const resolved: LocationResult = {
      name: primaryName,
      admin1: addr.state,
      country: addr.country || 'Unknown',
      countryCode: addr.country_code?.toUpperCase(),
      latitude: lat,
      longitude: lon,
    };
    reverseCache.set(cacheKey, resolved);
    return resolved;
  } catch {
    return fallback;
  }
}

/**
 * Finds the cleanest 3-hour window in the next 24h hourly series (favoring daytime 08:00–19:00).
 */
export function computeBestOutdoorWindow(hourly: HourlyPoint[]): BestOutdoorWindow | null {
  if (hourly.length < 3) return null;

  let bestWindow: { startIdx: number; avgPm25: number; avgAqi: number } | null = null;

  for (let i = 0; i <= hourly.length - 3; i++) {
    const slice = hourly.slice(i, i + 3);
    const pmValues = slice.map((p) => p.pm25).filter((v): v is number => v !== null);
    if (pmValues.length === 0) continue;

    const avgPm25 = pmValues.reduce((sum, v) => sum + v, 0) / pmValues.length;
    const hourNum = Number(slice[0].time.slice(11, 13));
    const isDaytime = Number.isFinite(hourNum) && hourNum >= 8 && hourNum <= 18;
    const weightedScore = isDaytime ? avgPm25 : avgPm25 + 15;

    const aqiValues = slice
      .map((p) => resolveEffectiveAqi(p.usAqi, p.pm25))
      .filter((v): v is number => v !== null);
    const avgAqi =
      aqiValues.length > 0
        ? Math.round(aqiValues.reduce((sum, v) => sum + v, 0) / aqiValues.length)
        : pm25ToUsAqi(avgPm25);

    if (!bestWindow || weightedScore < bestWindow.avgPm25) {
      bestWindow = { startIdx: i, avgPm25: weightedScore, avgAqi };
    }
  }

  if (!bestWindow) return null;
  const startSlice = hourly.slice(bestWindow.startIdx, bestWindow.startIdx + 3);
  const rawPmValues = startSlice.map((p) => p.pm25).filter((v): v is number => v !== null);
  const trueAvgPm25 =
    rawPmValues.length > 0
      ? Math.round(rawPmValues.reduce((a, b) => a + b, 0) / rawPmValues.length)
      : null;

  const formatHour = (isoTime: string) => isoTime.slice(11, 16) || isoTime;

  return {
    startHour: formatHour(startSlice[0].time),
    endHour: formatHour(startSlice[2].time),
    avgPm25: trueAvgPm25,
    avgAqi: bestWindow.avgAqi,
    note:
      (trueAvgPm25 !== null && trueAvgPm25 > 55) || bestWindow.avgAqi > 150
        ? 'Lowest relative dip in the 24h cycle, though air remains polluted — keep outdoor trips brief and wear a fitted N95.'
        : 'Lowest forecasted PM2.5 window in the next 24 hours; safest time for short errands or brief cross-ventilation.',
  };
}

/**
 * Fetches live air quality and weather telemetry from Open-Meteo APIs in parallel.
 */
export async function fetchLiveAirQuality(
  lat: number,
  lon: number,
  locationOverride?: Partial<LocationResult>,
): Promise<AirQualityData> {
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = airQualityCache.get(cacheKey);
  if (cached) {
    return locationOverride?.name
      ? {
          ...cached,
          location: {
            ...cached.location,
            name: locationOverride.name,
            admin1: locationOverride.admin1 ?? cached.location.admin1,
            country: locationOverride.country ?? cached.location.country,
            timezone: locationOverride.timezone ?? cached.location.timezone,
          },
        }
      : cached;
  }

  const aqUrl = new URL(OPEN_METEO_AQ_URL);
  aqUrl.searchParams.set('latitude', String(lat));
  aqUrl.searchParams.set('longitude', String(lon));
  aqUrl.searchParams.set(
    'current',
    'us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone',
  );
  aqUrl.searchParams.set('hourly', 'pm2_5,us_aqi');
  aqUrl.searchParams.set('forecast_days', '2');
  aqUrl.searchParams.set('timezone', 'auto');

  const weatherUrl = new URL(OPEN_METEO_WEATHER_URL);
  weatherUrl.searchParams.set('latitude', String(lat));
  weatherUrl.searchParams.set('longitude', String(lon));
  weatherUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,wind_speed_10m');
  weatherUrl.searchParams.set('hourly', 'temperature_2m,wind_speed_10m');
  weatherUrl.searchParams.set('forecast_days', '2');
  weatherUrl.searchParams.set('timezone', 'auto');

  const [aqRes, weatherRes] = await Promise.all([
    fetchJson<AirQualityApiResponse>(aqUrl.toString()),
    fetchJson<WeatherApiResponse>(weatherUrl.toString()),
  ]);

  const weatherHourlyMap = new Map<string, { temp: number | null; wind: number | null }>();
  const wTimes = weatherRes.hourly?.time ?? [];
  const wTemps = weatherRes.hourly?.temperature_2m ?? [];
  const wWinds = weatherRes.hourly?.wind_speed_10m ?? [];
  for (let i = 0; i < wTimes.length; i++) {
    const tKey = wTimes[i];
    if (!tKey) continue;
    const tVal = wTemps[i];
    const wVal = wWinds[i];
    weatherHourlyMap.set(tKey, {
      temp: typeof tVal === 'number' ? Math.round(tVal * 10) / 10 : null,
      wind: typeof wVal === 'number' ? Math.round(wVal * 10) / 10 : null,
    });
  }

  const resolvedLocation: LocationResult = {
    name: locationOverride?.name || `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
    admin1: locationOverride?.admin1,
    country: locationOverride?.country || 'Coordinates',
    countryCode: locationOverride?.countryCode,
    latitude: lat,
    longitude: lon,
    timezone: locationOverride?.timezone || aqRes.timezone,
  };

  const pm25 = aqRes.current?.pm2_5 ?? null;
  const rawUsAqi = aqRes.current?.us_aqi ?? null;
  const usAqi = resolveEffectiveAqi(rawUsAqi, pm25);

  const times = aqRes.hourly?.time ?? [];
  const hourlyPm25 = aqRes.hourly?.pm2_5 ?? [];
  const hourlyAqi = aqRes.hourly?.us_aqi ?? [];

  // Align hourly slice to the city's local current hour returned by Open-Meteo (timezone=auto)
  const currentHourPrefix =
    aqRes.current?.time?.slice(0, 13) || new Date().toISOString().slice(0, 13);
  let startIndex = times.findIndex((t) => t.slice(0, 13) >= currentHourPrefix);
  if (startIndex < 0) startIndex = 0;

  const hourly: HourlyPoint[] = times.slice(startIndex, startIndex + 24).map((time, idx) => {
    const actualIdx = startIndex + idx;
    const p = hourlyPm25[actualIdx] ?? null;
    const a = resolveEffectiveAqi(hourlyAqi[actualIdx] ?? null, p);
    const wMatch = weatherHourlyMap.get(time);
    return {
      time,
      pm25: p !== null ? Math.round(p * 10) / 10 : null,
      usAqi: a,
      temperatureC: wMatch?.temp ?? null,
      windSpeedKmh: wMatch?.wind ?? null,
    };
  });

  const result: AirQualityData = {
    location: resolvedLocation,
    fetchedAt: new Date().toISOString(),
    isLive: true,
    sourceNote: 'Open-Meteo Air Quality & Weather API',
    current: {
      usAqi,
      europeanAqi: aqRes.current?.european_aqi ?? null,
      pm25: pm25 !== null ? Math.round(pm25 * 10) / 10 : null,
      pm10:
        aqRes.current?.pm10 != null ? Math.round(aqRes.current.pm10 * 10) / 10 : null,
      no2:
        aqRes.current?.nitrogen_dioxide != null
          ? Math.round(aqRes.current.nitrogen_dioxide * 10) / 10
          : null,
      o3: aqRes.current?.ozone != null ? Math.round(aqRes.current.ozone * 10) / 10 : null,
      temperatureC:
        weatherRes.current?.temperature_2m != null
          ? Math.round(weatherRes.current.temperature_2m * 10) / 10
          : null,
      humidityPct: weatherRes.current?.relative_humidity_2m ?? null,
      windSpeedKmh:
        weatherRes.current?.wind_speed_10m != null
          ? Math.round(weatherRes.current.wind_speed_10m * 10) / 10
          : null,
    },
    hourly,
    bestOutdoorWindow: computeBestOutdoorWindow(hourly),
  };

  airQualityCache.set(cacheKey, result);
  return result;
}

