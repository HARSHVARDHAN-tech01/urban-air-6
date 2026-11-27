import {
  pm25ToUsAqi,
  resolveEffectiveAqi,
  type AirQualityData,
  type BestOutdoorWindow,
  type HourlyPoint,
  type LocationResult,
} from '@airwise/shared';
import {
  fetchAirQualityRaw,
  fetchGeocodingRaw,
  fetchReverseGeocodeRaw,
  fetchWeatherRaw,
  isUpstreamFailure,
} from '../clients/openMeteoClient.js';

export { isUpstreamFailure };
import { TtlCache } from '../utils/ttlCache.js';

const geocodeCache = new TtlCache<string, LocationResult[]>(60 * 60 * 1000, 200);
const reverseCache = new TtlCache<string, LocationResult>(24 * 60 * 60 * 1000, 200);
const airQualityCache = new TtlCache<string, AirQualityData>(10 * 60 * 1000, 150);

export function clearOpenMeteoCache(): void {
  geocodeCache.clear();
  reverseCache.clear();
  airQualityCache.clear();
}

/** Searches matching urban locations via Open-Meteo Geocoding with 60-minute TTL cache. */
export async function searchLocations(query: string): Promise<LocationResult[]> {
  const cacheKey = query.trim().toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const data = await fetchGeocodingRaw(query);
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

/** Finds the cleanest 3-hour window in the 24h forecast, favoring daytime 08:00–18:00. */
export function computeBestOutdoorWindow(hourly: HourlyPoint[]): BestOutdoorWindow | null {
  if (hourly.length < 3) return null;

  let bestWindow: { startIdx: number; score: number; avgAqi: number } | null = null;

  for (let i = 0; i <= hourly.length - 3; i++) {
    const first = hourly[i];
    const second = hourly[i + 1];
    const third = hourly[i + 2];
    if (!first || !second || !third) continue;

    const slice = [first, second, third];
    const pmValues = slice.map((p) => p.pm25).filter((v): v is number => v !== null);
    if (pmValues.length === 0) continue;

    const avgPm25 = pmValues.reduce((sum, v) => sum + v, 0) / pmValues.length;
    const hourNum = Number(first.time.slice(11, 13));
    const isDaytime = Number.isFinite(hourNum) && hourNum >= 8 && hourNum <= 18;
    const weightedScore = isDaytime ? avgPm25 : avgPm25 + 15;

    const aqiValues = slice
      .map((p) => resolveEffectiveAqi(p.usAqi, p.pm25))
      .filter((v): v is number => v !== null);
    const avgAqi =
      aqiValues.length > 0
        ? Math.round(aqiValues.reduce((sum, v) => sum + v, 0) / aqiValues.length)
        : pm25ToUsAqi(avgPm25);

    if (!bestWindow || weightedScore < bestWindow.score) {
      bestWindow = { startIdx: i, score: weightedScore, avgAqi };
    }
  }

  if (!bestWindow) return null;
  const startPt = hourly[bestWindow.startIdx];
  const endPt = hourly[bestWindow.startIdx + 2];
  if (!startPt || !endPt) return null;

  const rawPmValues = [startPt, hourly[bestWindow.startIdx + 1], endPt]
    .map((p) => p?.pm25 ?? null)
    .filter((v): v is number => v !== null);
  const trueAvgPm25 =
    rawPmValues.length > 0
      ? Math.round(rawPmValues.reduce((a, b) => a + b, 0) / rawPmValues.length)
      : null;

  const formatHour = (isoTime: string) => isoTime.slice(11, 16) || isoTime;

  return {
    startHour: formatHour(startPt.time),
    endHour: formatHour(endPt.time),
    avgPm25: trueAvgPm25,
    avgAqi: bestWindow.avgAqi,
    note:
      (trueAvgPm25 !== null && trueAvgPm25 > 55) || bestWindow.avgAqi > 150
        ? 'Lowest relative dip in the 24h cycle, though air remains polluted — keep outdoor trips brief and wear a fitted N95.'
        : 'Lowest forecasted PM2.5 window in the next 24 hours; safest time for short errands or brief cross-ventilation.',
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

  const [aqRes, weatherRes] = await Promise.all([
    fetchAirQualityRaw(lat, lon),
    fetchWeatherRaw(lat, lon),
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
  const usAqi = resolveEffectiveAqi(aqRes.current?.us_aqi ?? null, pm25);

  const times = aqRes.hourly?.time ?? [];
  const hourlyPm25 = aqRes.hourly?.pm2_5 ?? [];
  const hourlyAqi = aqRes.hourly?.us_aqi ?? [];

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
      pm10: aqRes.current?.pm10 != null ? Math.round(aqRes.current.pm10 * 10) / 10 : null,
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
