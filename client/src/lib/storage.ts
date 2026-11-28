import {
  SUPPORTED_LOCALES,
  type AirQualityData,
  type AirWisePlan,
  type ChatMessage,
  type Locale,
  type UserProfile,
} from '@airwise/shared';

const STORAGE_KEY = 'airwise-state-v1';
const DEFAULT_PLEDGES = ['no_waste_burning', 'wet_sweeping'];

/** Serialized AirWise UI state persisted in browser `localStorage`. */
export interface PersistedState {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  plan: AirWisePlan | null;
  adoptedTipIds: string[];
  selectedPledges: string[];
  chatMessages: ChatMessage[];
  locale: Locale;
}

/** Default household profile preselected for a first-time New Delhi visitor. */
export const DEFAULT_PROFILE: UserProfile = {
  householdType: 'family_with_kids',
  healthSensitivities: ['asthma'],
  commuteMode: 'car',
  commuteDistanceKm: 10,
  homeType: {
    dwelling: 'apartment',
    ventilation: 'drafty_gaps',
    hasAirPurifier: false,
  },
  budgetLevel: 'low',
  locale: 'en',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveStoredLocale(rawLocale: unknown): Locale {
  return SUPPORTED_LOCALES.find((loc) => loc === rawLocale) ?? 'en';
}

function mergeStoredProfile(rawProfile: Record<string, unknown>): UserProfile {
  const rawHomeType = isRecord(rawProfile.homeType) ? rawProfile.homeType : {};
  return {
    ...DEFAULT_PROFILE,
    ...rawProfile,
    homeType: {
      ...DEFAULT_PROFILE.homeType,
      ...rawHomeType,
    },
  };
}

function readStringArray(value: unknown, fallback: string[]): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : fallback;
}

function normalizePersistedObject(parsed: unknown): PersistedState | null {
  if (!isRecord(parsed) || !isRecord(parsed.profile)) return null;
  const airQuality = isRecord(parsed.airQuality)
    ? (parsed.airQuality as unknown as AirQualityData)
    : null;
  const plan = isRecord(parsed.plan) ? (parsed.plan as unknown as AirWisePlan) : null;
  return {
    profile: mergeStoredProfile(parsed.profile),
    airQuality,
    plan,
    adoptedTipIds: readStringArray(parsed.adoptedTipIds, []),
    selectedPledges: readStringArray(parsed.selectedPledges, DEFAULT_PLEDGES),
    chatMessages: Array.isArray(parsed.chatMessages) ? (parsed.chatMessages as ChatMessage[]) : [],
    locale: resolveStoredLocale(parsed.locale),
  };
}

/** Safely reads and validates persisted state from `localStorage`, returning `null` if corrupt. */
export function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizePersistedObject(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Persists the active AirWise session state to `localStorage`, ignoring quota errors. */
export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

/** Removes saved AirWise session state from `localStorage`. */
export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
