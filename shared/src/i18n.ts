import type { Locale } from './types.js';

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
  liveBadge: string;
  fallbackBadge: string;
  bestOutdoorWindowLabel: string;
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
  medicalGuardrail: string;
}

const EN_TRANSLATIONS: TranslationBundle = {
  appName: 'AirWise',
  tagline: 'Urban Air Quality & Low-Emission Assistant',
  skipToContent: 'Skip to main content',
  darkMode: 'Dark',
  lightMode: 'Light',
  systemMode: 'Auto',
  themeToggleAria: 'Toggle color theme',
  languageLabel: 'Language',
  heroTitle: 'Breathe Smarter Through Winter Smog',
  heroSubtitle:
    'Live air quality, practical zero-cost indoor hacks, low-emission routines, and transparent personal impact estimates tailored to your household.',
  searchLabel: 'Search your city or neighborhood',
  searchPlaceholder: 'e.g. New Delhi, Lucknow, Bengaluru, London…',
  searchButton: 'Search',
  useMyLocation: 'Use my location',
  locating: 'Locating…',
  demoScenariosHeading: 'Try a sample scenario',
  liveBadge: 'Live Open-Meteo Feed',
  fallbackBadge: 'Estimated / Offline Sample',
  bestOutdoorWindowLabel: 'Best Outdoor Window Today',
  metrics: {
    usAqi: 'US AQI',
    euAqi: 'EU AQI',
    pm25: 'PM2.5',
    pm10: 'PM10',
    no2: 'NO₂',
    o3: 'O₃',
    temp: 'Temp',
    humidity: 'Humidity',
    wind: 'Wind',
  },
  profileHeading: 'Your Household & Commute Profile',
  profileSubtitle: 'Tailors every timing window, mask check, indoor hack, and impact calculation.',
  householdLabel: 'Household Type',
  sensitivitiesLabel: 'Health Sensitivities',
  commuteModeLabel: 'Primary Commute',
  commuteDistanceLabel: 'One-way Daily Distance (km)',
  dwellingLabel: 'Home Type',
  ventilationLabel: 'Windows & Ventilation',
  purifierLabel: 'Do you already own a HEPA air purifier?',
  budgetLabel: 'Budget Level',
  generatePlanBtn: 'Generate My AirWise Plan',
  generatingPlanBtn: 'Personalizing your plan…',
  householdOptions: {
    family_with_kids: 'Family with Kids',
    elderly_members: 'Elderly Members',
    students: 'Students',
    working_professionals: 'Working Professionals',
    community_rwa: 'Community / RWA',
  },
  sensitivityOptions: {
    asthma: 'Asthma',
    allergies: 'Dust / Pollen Allergies',
    respiratory_heart: 'Heart or Lung Condition',
    none: 'No Known Sensitivity',
  },
  commuteOptions: {
    walk: 'Walk',
    bike: 'Bicycle',
    bus: 'Bus',
    metro: 'Metro / Rail',
    car: 'Car',
    two_wheeler: 'Two-Wheeler',
  },
  dwellingOptions: {
    apartment: 'Apartment / Flat',
    independent_house: 'Independent House',
  },
  ventilationOptions: {
    well_ventilated: 'Well-Ventilated Windows',
    cross_breeze: 'Strong Cross-Breeze',
    drafty_gaps: 'Drafty Window / Door Gaps',
    sealed_ac: 'Sealed / AC-Controlled',
  },
  budgetOptions: {
    zero_cost: 'Zero-Cost Only',
    low: 'Low Budget (Under ₹500)',
    flexible: 'Flexible (Includes Purifier)',
  },
  planHeading: 'Your Personalized Action Plan',
  snapshotHeading: "Today's Air Snapshot",
  mostAtRiskLabel: 'Most at Risk Today',
  keyDriverLabel: 'Primary Driver',
  routineHeading: 'Low-Emission Daily Routine',
  indoorHeading: 'Indoor Air Quality Hacks',
  sustainableHeading: 'Sustainable Alternatives',
  communityHeading: 'Community & RWA Actions',
  costFilterAll: 'All Costs',
  costLabels: {
    free: 'Free (₹0)',
    under_500_inr: 'Under ₹500',
    purifier_level: 'Purifier / Gear',
  },
  effortLabels: {
    low: 'Low Effort',
    medium: 'Medium Effort',
    high: 'High Effort',
  },
  safetyLabels: {
    safe: 'Safe Outdoors',
    caution: 'Mild Caution',
    limit: 'Limit Outdoors',
    avoid: 'Stay Indoors',
  },
  periodLabels: {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
  },
  whyItMattersLabel: 'Why it matters',
  estimatedImpactLabel: 'Estimated impact',
  adoptActionLabel: "I'll do this today",
  adoptedActionLabel: 'Adopted today',
  impactHeading: 'Impact Explainer: Your Choices in Numbers',
  impactSubtitle:
    'Toggle actions in your plan above to see how your personal PM2.5 exposure and daily commute emissions change.',
  impactScoreLabel: 'Your Impact Score',
  estimateBadge: 'Estimate',
  beforeLabel: 'Baseline (Before)',
  afterLabel: 'With Adopted Actions (After)',
  exposureChartTitle: 'Estimated Daily PM2.5 Inhaled (µg/day)',
  emissionsChartTitle: 'Estimated Daily Commute & Burning CO₂e (g/day)',
  assumptionsTitle: 'Assumptions & Calculation Methodology',
  dataTableSummary: 'View exact comparison table',
  chatHeading: 'Ask AirWise in Context',
  chatSubtitle: 'Grounded in your live air quality telemetry and household profile.',
  chatPlaceholder: 'Ask e.g. "Is it safe for my 6-year-old to play outside at 4 PM?"',
  chatSend: 'Ask',
  chatThinking: 'Thinking with live AQI context…',
  clearSavedData: 'Reset saved data',
  savedBanner: 'Restored your saved profile and last plan from this device.',
  errorDismiss: 'Dismiss',
  medicalGuardrail:
    'Informational guidance only, not medical advice. Consult a qualified doctor for asthma, chest discomfort, or persistent symptoms.',
};

const HI_TRANSLATIONS: TranslationBundle = {
  appName: 'एयरवाइज़ (AirWise)',
  tagline: 'शहरी वायु गुणवत्ता और कम-उत्सर्जन सहायक',
  skipToContent: 'मुख्य सामग्री पर जाएं',
  darkMode: 'डार्क',
  lightMode: 'लाइट',
  systemMode: 'ऑटो',
  themeToggleAria: 'रंग थीम बदलें',
  languageLabel: 'भाषा',
  heroTitle: 'सर्दियों के स्मॉग में सुरक्षित सांस लें',
  heroSubtitle:
    'लाइव AQI डेटा, बिना खर्च के घरेलू उपाय, कम-उत्सर्जन दिनचर्या और आपके परिवार के अनुसार स्पष्ट प्रभाव अनुमान।',
  searchLabel: 'अपना शहर या इलाका खोजें',
  searchPlaceholder: 'जैसे: नई दिल्ली, लखनऊ, पुणे, बेंगलुरु…',
  searchButton: 'खोजें',
  useMyLocation: 'मेरा स्थान उपयोग करें',
  locating: 'स्थान खोज रहे हैं…',
  demoScenariosHeading: 'डेमो उदाहरण आज़माएं',
  liveBadge: 'लाइव Open-Meteo डेटा',
  fallbackBadge: 'अनुमानित / ऑफ़लाइन उदाहरण',
  bestOutdoorWindowLabel: 'आज बाहर जाने का सबसे सुरक्षित समय',
  metrics: {
    usAqi: 'US AQI',
    euAqi: 'EU AQI',
    pm25: 'PM2.5',
    pm10: 'PM10',
    no2: 'NO₂',
    o3: 'O₃',
    temp: 'तापमान',
    humidity: 'नमी',
    wind: 'हवा',
  },
  profileHeading: 'आपका परिवार और यात्रा प्रोफ़ाइल',
  profileSubtitle: 'इसके आधार पर समय, मास्क सलाह, घरेलू उपाय और प्रभाव की गणना बदलती है।',
  householdLabel: 'परिवार का प्रकार',
  sensitivitiesLabel: 'स्वास्थ्य संवेदनशीलता',
  commuteModeLabel: 'मुख्य यात्रा साधन',
  commuteDistanceLabel: 'दैनिक एकतरफ़ा दूरी (किमी)',
  dwellingLabel: 'घर का प्रकार',
  ventilationLabel: 'खिड़कियां और वेंटिलेशन',
  purifierLabel: 'क्या आपके पास HEPA एयर प्यूरीफायर है?',
  budgetLabel: 'बजट स्तर',
  generatePlanBtn: 'मेरा AirWise प्लान बनाएं',
  generatingPlanBtn: 'प्लान तैयार हो रहा है…',
  householdOptions: {
    family_with_kids: 'बच्चों वाला परिवार',
    elderly_members: 'बुजुर्ग सदस्य',
    students: 'छात्र / विद्यार्थी',
    working_professionals: 'कामकाजी पेशेवर',
    community_rwa: 'कॉलोनी / RWA समुदाय',
  },
  sensitivityOptions: {
    asthma: 'अस्थमा (दमा)',
    allergies: 'धूल / पराग एलर्जी',
    respiratory_heart: 'हृदय या फेफड़ों की समस्या',
    none: 'कोई ज्ञात समस्या नहीं',
  },
  commuteOptions: {
    walk: 'पैदल',
    bike: 'साइकिल',
    bus: 'बस',
    metro: 'मेट्रो / रेल',
    car: 'कार',
    two_wheeler: 'दोपहिया वाहन',
  },
  dwellingOptions: {
    apartment: 'अपार्टमेंट / फ्लैट',
    independent_house: 'स्वतंत्र मकान',
  },
  ventilationOptions: {
    well_ventilated: 'खुली हवादार खिड़कियां',
    cross_breeze: 'तेज़ क्रॉस-वेंटिलेशन',
    drafty_gaps: 'दरवाज़ों/खिड़कियों में दरारें',
    sealed_ac: 'बंद / एसी वाला घर',
  },
  budgetOptions: {
    zero_cost: 'बिना खर्च (₹0)',
    low: 'कम बजट (₹500 से कम)',
    flexible: 'लचीला बजट (प्यूरीफायर सहित)',
  },
  planHeading: 'आपकी व्यक्तिगत कार्य योजना',
  snapshotHeading: 'आज की हवा का हाल',
  mostAtRiskLabel: 'आज किसे अधिक खतरा है',
  keyDriverLabel: 'मुख्य प्रदूषक कारण',
  routineHeading: 'कम-उत्सर्जन दैनिक दिनचर्या',
  indoorHeading: 'घर के अंदर की हवा सुधारने के उपाय',
  sustainableHeading: 'पर्यावरण-अनुकूल विकल्प',
  communityHeading: 'समुदाय और RWA कदम',
  costFilterAll: 'सभी बजट',
  costLabels: {
    free: 'मुफ़्त (₹0)',
    under_500_inr: '₹500 से कम',
    purifier_level: 'प्यूरीफायर / उपकरण',
  },
  effortLabels: {
    low: 'कम मेहनत',
    medium: 'मध्यम मेहनत',
    high: 'अधिक मेहनत',
  },
  safetyLabels: {
    safe: 'बाहर सुरक्षित',
    caution: 'सावधानी बरतें',
    limit: 'बाहर समय घटाएं',
    avoid: 'अंदर ही रहें',
  },
  periodLabels: {
    morning: 'सुबह',
    afternoon: 'दोपहर',
    evening: 'शाम / रात',
  },
  whyItMattersLabel: 'यह क्यों ज़रूरी है',
  estimatedImpactLabel: 'अनुमानित प्रभाव',
  adoptActionLabel: 'मैं आज यह करूंगा',
  adoptedActionLabel: 'आज अपनाया गया',
  impactHeading: 'प्रभाव व्याख्याकार: आपके कदमों का असर',
  impactSubtitle:
    'ऊपर अपनी योजना के उपाय चुनें और देखें कि आपके दैनिक PM2.5 जोखिम व उत्सर्जन में कितनी कमी आती है।',
  impactScoreLabel: 'आपका प्रभाव स्कोर',
  estimateBadge: 'अनुमान',
  beforeLabel: 'पहले (सामान्य स्थिति)',
  afterLabel: 'उपाय अपनाने के बाद',
  exposureChartTitle: 'अनुमानित दैनिक PM2.5 श्वसन जोखिम (µg/दिन)',
  emissionsChartTitle: 'अनुमानित दैनिक यात्रा व दहन CO₂e (ग्राम/दिन)',
  assumptionsTitle: 'अनुमान और गणना के आधार',
  dataTableSummary: 'सटीक तुलना तालिका देखें',
  chatHeading: 'AirWise से सवाल पूछें',
  chatSubtitle: 'आपकी लाइव AQI स्थिति और परिवार प्रोफ़ाइल पर आधारित।',
  chatPlaceholder: 'जैसे पूछें: "क्या मेरा 6 साल का बच्चा शाम 4 बजे बाहर खेल सकता है?"',
  chatSend: 'पूछें',
  chatThinking: 'लाइव AQI डेटा देखकर उत्तर तैयार हो रहा है…',
  clearSavedData: 'सहेजा डेटा रीसेट करें',
  savedBanner: 'इस डिवाइस से आपकी पिछली प्रोफ़ाइल और योजना लोड की गई है।',
  errorDismiss: 'बंद करें',
  medicalGuardrail:
    'यह केवल जानकारीपूर्ण मार्गदर्शन है, चिकित्सीय सलाह नहीं। अस्थमा, सीने में तकलीफ या लगातार लक्षणों के लिए डॉक्टर से मिलें।',
};

const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  en: EN_TRANSLATIONS,
  hi: HI_TRANSLATIONS,
};

export function getTranslations(locale: Locale): TranslationBundle {
  return TRANSLATIONS[locale] ?? EN_TRANSLATIONS;
}

