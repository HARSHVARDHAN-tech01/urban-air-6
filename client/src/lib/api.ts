import type {
  AirQualityData,
  AirWisePlan,
  ChatMessage,
  ChatResponse,
  LocationResult,
  UserProfile,
} from '@airwise/shared';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<LocationResult[]> {
  const url = `/api/locations/search?q=${encodeURIComponent(query)}`;
  const data = await requestJson<{ results: LocationResult[] }>(url, { signal });
  return data.results;
}

export async function reverseLookupLocation(lat: number, lon: number): Promise<LocationResult> {
  const url = `/api/locations/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  const data = await requestJson<{ location: LocationResult }>(url);
  return data.location;
}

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

