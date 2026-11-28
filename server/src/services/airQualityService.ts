import {
  resolveEffectiveAqi,
  type AirQualityData,
  type HourlyPoint,
  type LocationResult,
} from '@airwise/shared';
import {
  fetchAirQualityRaw,
  fetchGeocodingRaw,
  fetchReverseGeocodeRaw,
  fetchWeatherRaw,
  isUpstreamFailure,
  type AirQualityApiResponse,
  type WeatherApiResponse,
} from '../clients/openMeteoClient.js';
import { TtlCache } from '../utils/ttlCache.js';
import { computeBestOutdoorWindow } from './outdoorWindow.js';

export { computeBestOutdoorWindow, isUpstreamFailure };

const geocodeCache = new TtlCache<string, LocationResult[]>(60 * 60 * 1000, 200);
const reverseCache = new TtlCache<string, LocationResult>(24 * 60 * 60 * 1000, 200);
const airQualityCache = new TtlCache<string, AirQualityData>(10 * 60 * 1000, 150);

/** Clears all in-memory Open-Meteo geocoding, reverse-lookup, and AQI caches. */
export function clearOpenMeteoCache(): void {
  geocodeCache.clear();
  reverseCache.clear();
  airQualityCache.clear();
}

function roundTenth(value: number | null | undefined): number | null {
  return typeof value === 'number' ? Math.round(value * 10) / 10 : null;
}

function nonEmpty(value: string | undefined): string | undefined {
  return value !== undefined && value.length > 0 ? value : undefined;
}

/** Searches matching urban locations via Open-Meteo Geocoding with 60-minute TTL cache. */
export async function searchLocations(query: string): Promise<LocationResult[]> {
  const cacheKey = query.trim().toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const data = await fetchGeocodingRaw(query);
  const mapped = (data.results ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    admin1: item.admin1,
    country: nonEmpty(item.country) ?? nonEmpty(item.country_code) ?? 'Unknown',
    countryCode: item.country_code,
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone,
  }));

  geocodeCache.set(cacheKey, mapped);
  return mapped;
}

/** Resolves coordinates to a city label via Nominatim with coordinate fallback. */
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
    const data = await fetchReverseGeocodeRaw(lat, lon);
    const addr = data.address;
    if (!addr) return fallback;

    const candidates = [addr.city, addr.town, addr.village, addr.suburb, addr.county];
    const resolved: LocationResult = {
      name: candidates.find((c): c is string => Boolean(c)) ?? fallback.name,
      admin1: addr.state,
      country: nonEmpty(addr.country) ?? 'Unknown',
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

interface WeatherHourlyEntry {
  temp: number | null;
  wind: number | null;
}

function buildWeatherHourlyMap(weatherRes: WeatherApiResponse): Map<string, WeatherHourlyEntry> {
  const map = new Map<string, WeatherHourlyEntry>();
  const hourly = weatherRes.hourly;
  if (!hourly?.time) return map;
  const temps = hourly.temperature_2m ?? [];
  const winds = hourly.wind_speed_10m ?? [];
  hourly.time.forEach((key, idx) => {
    if (key) map.set(key, { temp: roundTenth(temps[idx]), wind: roundTenth(winds[idx]) });
  });
  return map;
}

function toHourlyPoint(
  time: string,
  rawPm: number | null,
  rawAqi: number | null,
  weather: WeatherHourlyEntry | undefined,
): HourlyPoint {
  return {
    time,
    pm25: roundTenth(rawPm),
    usAqi: resolveEffectiveAqi(rawAqi, rawPm),
    temperatureC: weather?.temp ?? null,
    windSpeedKmh: weather?.wind ?? null,
  };
}

function buildHourlySeries(
  aqRes: AirQualityApiResponse,
  weatherMap: Map<string, WeatherHourlyEntry>,
): HourlyPoint[] {
  const hourly = aqRes.hourly;
  const times = hourly?.time ?? [];
  const hourlyPm25 = hourly?.pm2_5 ?? [];
  const hourlyAqi = hourly?.us_aqi ?? [];
  const currentTime = aqRes.current?.time;
  const hourPrefix = currentTime ? currentTime.slice(0, 13) : new Date().toISOString().slice(0, 13);
  const foundIdx = times.findIndex((t) => t.slice(0, 13) >= hourPrefix);
  const startIdx = Math.max(0, foundIdx);

  return times.slice(startIdx, startIdx + 24).map((time, offset) => {
    const idx = startIdx + offset;
    return toHourlyPoint(
      time,
      hourlyPm25[idx] ?? null,
      hourlyAqi[idx] ?? null,
      weatherMap.get(time),
    );
  });
}

function buildCurrentSnapshot(
  aqRes: AirQualityApiResponse,
  weatherRes: WeatherApiResponse,
): AirQualityData['current'] {
  const aq = aqRes.current ?? {};
  const wx = weatherRes.current ?? {};
  const rawPm25 = aq.pm2_5 ?? null;
  return {
    usAqi: resolveEffectiveAqi(aq.us_aqi ?? null, rawPm25),
    europeanAqi: aq.european_aqi ?? null,
    pm25: roundTenth(rawPm25),
    pm10: roundTenth(aq.pm10),
    no2: roundTenth(aq.nitrogen_dioxide),
    o3: roundTenth(aq.ozone),
    temperatureC: roundTenth(wx.temperature_2m),
    humidityPct: wx.relative_humidity_2m ?? null,
    windSpeedKmh: roundTenth(wx.wind_speed_10m),
  };
}

function applyLocationOverride(
  base: LocationResult,
  override?: Partial<LocationResult>,
): LocationResult {
  if (!override?.name) return base;
  return {
    ...base,
    name: override.name,
    admin1: override.admin1 ?? base.admin1,
    country: override.country ?? base.country,
    timezone: override.timezone ?? base.timezone,
  };
}

/** Fetches live air quality and hourly/current weather telemetry with 10-minute TTL caching. */
export async function fetchLiveAirQuality(
  lat: number,
  lon: number,
  locationOverride?: Partial<LocationResult>,
): Promise<AirQualityData> {
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = airQualityCache.get(cacheKey);
  if (cached) {
    return { ...cached, location: applyLocationOverride(cached.location, locationOverride) };
  }

  const [aqRes, weatherRes] = await Promise.all([
    fetchAirQualityRaw(lat, lon),
    fetchWeatherRaw(lat, lon),
  ]);
  const hourly = buildHourlySeries(aqRes, buildWeatherHourlyMap(weatherRes));

  const result: AirQualityData = {
    location: {
      name: nonEmpty(locationOverride?.name) ?? `Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
      admin1: locationOverride?.admin1,
      country: nonEmpty(locationOverride?.country) ?? 'Coordinates',
      countryCode: locationOverride?.countryCode,
      latitude: lat,
      longitude: lon,
      timezone: nonEmpty(locationOverride?.timezone) ?? aqRes.timezone,
    },
    fetchedAt: new Date().toISOString(),
    isLive: true,
    sourceNote: 'Open-Meteo Air Quality & Weather API',
    current: buildCurrentSnapshot(aqRes, weatherRes),
    hourly,
    bestOutdoorWindow: computeBestOutdoorWindow(hourly),
  };

  airQualityCache.set(cacheKey, result);
  return result;
}
