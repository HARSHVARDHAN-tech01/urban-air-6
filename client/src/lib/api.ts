import type {
  AirQualityData,
  AirWisePlan,
  ChatMessage,
  ChatResponse,
  LocationResult,
  UserProfile,
} from '@airwise/shared';

const UNAVAILABLE_MSG = 'Service is temporarily unavailable. Please try again.';

/** Typed API error preserving HTTP status and network-unavailability classification. */
export class ApiRequestError extends Error {
  readonly isUnavailable: boolean;
  readonly status?: number;

  constructor(message: string, isUnavailable: boolean, status?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.isUnavailable = isUnavailable;
    this.status = status;
  }
}

function extractErrorMessage(parsed: unknown): string {
  if (typeof parsed !== 'object' || parsed === null || !('error' in parsed)) return '';
  return typeof parsed.error === 'string' ? parsed.error.trim() : '';
}

async function performFetch(url: string, options?: RequestInit): Promise<Response> {
  try {
    const headers = new Headers(options?.headers);
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return await fetch(url, {
      ...options,
      headers,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new ApiRequestError(UNAVAILABLE_MSG, true);
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await performFetch(url, options);
  const parsed: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const serverMessage = extractErrorMessage(parsed);
    const message = serverMessage || UNAVAILABLE_MSG;
    const isUnavailable = serverMessage ? response.status >= 500 : true;
    throw new ApiRequestError(message, isUnavailable, response.status);
  }

  if (parsed === null) {
    throw new ApiRequestError(UNAVAILABLE_MSG, true, response.status);
  }
  return parsed as T;
}

/** Queries the backend geocoding API for cities matching `query`. */
export async function searchCities(query: string, signal?: AbortSignal): Promise<LocationResult[]> {
  const url = `/api/locations/search?q=${encodeURIComponent(query)}`;
  const data = await requestJson<{ results: LocationResult[] }>(url, { signal });
  return data.results;
}

/** Resolves latitude and longitude coordinates to a named locality. */
export async function reverseLookupLocation(lat: number, lon: number): Promise<LocationResult> {
  const url = `/api/locations/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  const data = await requestJson<{ location: LocationResult }>(url);
  return data.location;
}

/** Fetches live merged air quality and weather telemetry for coordinates. */
export async function fetchAirQuality(
  location: {
    latitude: number;
    longitude: number;
    name?: string;
    admin1?: string;
    country?: string;
    timezone?: string;
  },
  signal?: AbortSignal,
): Promise<AirQualityData> {
  const params = new URLSearchParams({
    lat: String(location.latitude),
    lon: String(location.longitude),
  });
  if (location.name) params.set('name', location.name);
  if (location.admin1) params.set('admin1', location.admin1);
  if (location.country) params.set('country', location.country);
  if (location.timezone) params.set('timezone', location.timezone);

  return requestJson<AirQualityData>(`/api/air-quality?${params.toString()}`, { signal });
}

/** Requests a personalized Gemini (or offline fallback) action plan from `/api/plan`. */
export async function generatePlan(
  profile: UserProfile,
  airQuality: AirQualityData,
  signal?: AbortSignal,
): Promise<AirWisePlan> {
  return requestJson<AirWisePlan>('/api/plan', {
    method: 'POST',
    body: JSON.stringify({ profile, airQuality }),
    signal,
  });
}

/** Sends a grounded follow-up question and recent chat context to `/api/chat`. */
export async function sendChatMessage(params: {
  message: string;
  locale: UserProfile['locale'];
  profile: UserProfile;
  airQuality: AirQualityData;
  planSummary?: string;
  history: ChatMessage[];
  previousInteractionId?: string;
}): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
