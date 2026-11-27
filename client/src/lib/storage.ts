import type { AirQualityData, AirWisePlan, ChatMessage, Locale, UserProfile } from '@airwise/shared';

const STORAGE_KEY = 'airwise-state-v1';

export interface PersistedState {
  profile: UserProfile;
  airQuality: AirQualityData | null;
  plan: AirWisePlan | null;
  adoptedTipIds: string[];
  chatMessages: ChatMessage[];
  lastInteractionId?: string;
  locale: Locale;
}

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

export function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      return null;
    }
    return {
      profile: {
        ...DEFAULT_PROFILE,
        ...parsed.profile,
        homeType: {
          ...DEFAULT_PROFILE.homeType,
          ...(parsed.profile.homeType ?? {}),
        },
      },
      airQuality: parsed.airQuality ?? null,
      plan: parsed.plan ?? null,
      adoptedTipIds: Array.isArray(parsed.adoptedTipIds) ? parsed.adoptedTipIds : [],
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
      lastInteractionId: parsed.lastInteractionId,
      locale: parsed.locale === 'hi' ? 'hi' : 'en',
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

