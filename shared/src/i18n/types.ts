import type { Locale } from '../types.js';

/** Display labels and text direction metadata for a supported language. */
export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

/** Metadata lookup table indexed by supported locale code. */
export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { code: 'en', shortLabel: 'EN', nativeName: 'English', dir: 'ltr' },
  hi: { code: 'hi', shortLabel: 'हिं', nativeName: 'हिन्दी', dir: 'ltr' },
  es: { code: 'es', shortLabel: 'ES', nativeName: 'Español', dir: 'ltr' },
  ar: { code: 'ar', shortLabel: 'عر', nativeName: 'العربية', dir: 'rtl' },
};

/** Strongly typed contract implemented by every localized UI translation bundle. */
export interface TranslationBundle {
  appName: string;
  tagline: string;
  skipToContent: string;
  darkMode: string;
  lightMode: string;
  systemMode: string;
  themeToggleAria: string;
  languageLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchButton: string;
  useMyLocation: string;
  locating: string;
  demoScenariosHeading: string;
  simulatorHeading: string;
  simulateSmogBtn: string;
  simulateClearBtn: string;
  restoreLiveBtn: string;
  simulatedBadge: string;
  liveBadge: string;
  fallbackBadge: string;
  bestOutdoorWindowLabel: string;
  inversionTitle: string;
  inversionLevels: Record<'low' | 'moderate' | 'high' | 'severe', string>;
  metrics: {
    usAqi: string;
    euAqi: string;
    pm25: string;
    pm10: string;
    no2: string;
    o3: string;
    temp: string;
    humidity: string;
    wind: string;
  };
  profileHeading: string;
  profileSubtitle: string;
  householdLabel: string;
  sensitivitiesLabel: string;
  commuteModeLabel: string;
  commuteDistanceLabel: string;
  dwellingLabel: string;
  ventilationLabel: string;
  purifierLabel: string;
  budgetLabel: string;
  generatePlanBtn: string;
  generatingPlanBtn: string;
  householdOptions: Record<string, string>;
  sensitivityOptions: Record<string, string>;
  commuteOptions: Record<string, string>;
  dwellingOptions: Record<string, string>;
  ventilationOptions: Record<string, string>;
  budgetOptions: Record<string, string>;
  planHeading: string;
  geminiBadge: string;
  offlineBadge: string;
  snapshotHeading: string;
  mostAtRiskLabel: string;
  keyDriverLabel: string;
  routineHeading: string;
  indoorHeading: string;
  sustainableHeading: string;
  communityHeading: string;
  costFilterAll: string;
  costLabels: Record<string, string>;
  effortLabels: Record<string, string>;
  safetyLabels: Record<string, string>;
  periodLabels: Record<string, string>;
  whyItMattersLabel: string;
  estimatedImpactLabel: string;
  adoptActionLabel: string;
  adoptedActionLabel: string;
  hourlyTitle: string;
  hourlySubtitle: string;
  hourlyRecommendations: Record<'safe' | 'caution' | 'mask' | 'indoor', string>;
  ventilationActions: Record<'open_15m' | 'brief_only' | 'keep_sealed', string>;
  indoorCenterTitle: string;
  indoorCenterSubtitle: string;
  cadrCalcTitle: string;
  cadrLengthLabel: string;
  cadrWidthLabel: string;
  cadrHeightLabel: string;
  cadrAchLabel: string;
  cadrRequiredLabel: string;
  cadrClearanceLabel: string;
  corsiTitle: string;
  commuteCompareTitle: string;
  commuteCompareSubtitle: string;
  communityHubTitle: string;
  communityHubSubtitle: string;
  householdsCountLabel: string;
  rwaChecklistTitle: string;
  impactHeading: string;
  impactSubtitle: string;
  impactScoreLabel: string;
  estimateBadge: string;
  beforeLabel: string;
  afterLabel: string;
  exposureChartTitle: string;
  emissionsChartTitle: string;
  assumptionsTitle: string;
  dataTableSummary: string;
  chatHeading: string;
  chatSubtitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatThinking: string;
  clearSavedData: string;
  savedBanner: string;
  errorDismiss: string;
  searchUnavailableError: string;
  retryButton: string;
  medicalGuardrail: string;
}
