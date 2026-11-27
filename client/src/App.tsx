import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_SCENARIOS,
  calculateImpactMetrics,
  collectPlanTips,
  getTranslations,
  type AirQualityData,
  type AirWisePlan,
  type ChatMessage,
  type DemoScenario,
  type Locale,
  type LocationResult,
  type UserProfile,
} from '@airwise/shared';
import { AlertCircle, X } from 'lucide-react';
import { AqiHero } from './components/AqiHero.js';
import { ChatSection } from './components/ChatSection.js';
import { DemoScenarios } from './components/DemoScenarios.js';
import { Header } from './components/Header.js';
import { ImpactSection } from './components/ImpactSection.js';
import { LocationSearch } from './components/LocationSearch.js';
import { PlanSection } from './components/PlanSection.js';
import { ProfileForm } from './components/ProfileForm.js';
import {
  fetchAirQuality,
  generatePlan,
  reverseLookupLocation,
  sendChatMessage,
} from './lib/api.js';
import {
  DEFAULT_PROFILE,
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './lib/storage.js';
import {
  THEME_STORAGE_KEY,
  applyThemeMeta,
  getEffectiveTheme,
  getStoredThemePreference,
  getSystemDarkPreference,
  toggleColorScheme,
  type ColorSchemePreference,
} from './lib/theme.js';

export function App() {
  const saved = useMemo(() => loadPersistedState(), []);

  const [locale, setLocale] = useState<Locale>(saved?.locale ?? 'en');
  const [profile, setProfile] = useState<UserProfile>(saved?.profile ?? DEFAULT_PROFILE);
  const [airQuality, setAirQuality] = useState<AirQualityData | null>(
    saved?.airQuality ?? DEMO_SCENARIOS[0].fallbackAirQuality,
  );
  const [plan, setPlan] = useState<AirWisePlan | null>(saved?.plan ?? null);
  const [adoptedTipIds, setAdoptedTipIds] = useState<string[]>(saved?.adoptedTipIds ?? []);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(saved?.chatMessages ?? []);
  const [lastInteractionId, setLastInteractionId] = useState<string | undefined>(
    saved?.lastInteractionId,
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    saved ? null : DEMO_SCENARIOS[0].id,
  );
  const [restoredBanner, setRestoredBanner] = useState<boolean>(Boolean(saved?.plan));

  const [isLoadingAq, setIsLoadingAq] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const activeFetchRef = useRef<AbortController | null>(null);

  // Dark mode state synced with OS preference & cross-tab storage
  const [themePref, setThemePref] = useState<ColorSchemePreference>(() =>
    getStoredThemePreference(),
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDarkPreference());
  const effectiveTheme = getEffectiveTheme(themePref, systemDark);

  const t = getTranslations(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    applyThemeMeta(themePref);
  }, [themePref]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener('change', onMediaChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = getStoredThemePreference();
        setThemePref(next);
        applyThemeMeta(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      media.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Load initial live AQI for New Delhi only on fresh first visit
  useEffect(() => {
    if (saved?.airQuality) return;
    const initialLoc = DEMO_SCENARIOS[0].fallbackAirQuality.location;
    void loadAirQualityAndPlan(initialLoc, DEFAULT_PROFILE, DEMO_SCENARIOS[0].fallbackAirQuality);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist user profile, last airQuality, plan, adopted selections, and chat history
  useEffect(() => {
    savePersistedState({
      profile: { ...profile, locale },
      airQuality,
      plan,
      adoptedTipIds,
      chatMessages,
      lastInteractionId,
      locale,
    });
  }, [profile, airQuality, plan, adoptedTipIds, chatMessages, lastInteractionId, locale]);

  function autoSelectStarterTips(nextPlan: AirWisePlan): string[] {
    const tips = collectPlanTips(nextPlan);
    return tips.slice(0, 3).map((tip) => tip.id);
  }

  async function runPlanGeneration(
    targetAq: AirQualityData,
    targetProfile: UserProfile,
    signal?: AbortSignal,
  ) {
    setIsGeneratingPlan(true);
    setErrorMsg(null);
    try {
      const nextPlan = await generatePlan(targetProfile, targetAq, signal);
      setPlan(nextPlan);
      setAdoptedTipIds(autoSelectStarterTips(nextPlan));
      setLastInteractionId(undefined);
      setStatusAnnouncement(`Generated personalized plan for ${targetAq.location.name}`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate personalized plan.');
    } finally {
      setIsGeneratingPlan(false);
    }
  }

  async function loadAirQualityAndPlan(
    loc: LocationResult,
    targetProfile: UserProfile,
    offlineFallback?: AirQualityData,
  ) {
    activeFetchRef.current?.abort();
    const controller = new AbortController();
    activeFetchRef.current = controller;

    setIsLoadingAq(true);
    setErrorMsg(null);
    let resolvedAq: AirQualityData | null = null;
    try {
      resolvedAq = await fetchAirQuality(loc, controller.signal);
      setAirQuality(resolvedAq);
      setStatusAnnouncement(`Loaded live air quality for ${resolvedAq.location.name}`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setIsLoadingAq(false);
        return;
      }
      if (offlineFallback) {
        resolvedAq = offlineFallback;
        setAirQuality(offlineFallback);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to fetch live air quality. Please check your connection or try a sample scenario.',
        );
      }
    } finally {
      setIsLoadingAq(false);
    }

    if (resolvedAq && !controller.signal.aborted) {
      await runPlanGeneration(resolvedAq, targetProfile, controller.signal);
    }
  }

  function handleLocaleChange(nextLocale: Locale) {
    setLocale(nextLocale);
    const updatedProfile = { ...profile, locale: nextLocale };
    setProfile(updatedProfile);
    if (airQuality) {
      void runPlanGeneration(airQuality, updatedProfile);
    }
  }

  function handleToggleTheme() {
    setThemePref((prev) => toggleColorScheme(prev, systemDark));
  }

  function handleSelectLocation(loc: LocationResult) {
    setActiveScenarioId(null);
    setRestoredBanner(false);
    setChatMessages([]);
    void loadAirQualityAndPlan(loc, { ...profile, locale });
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by this browser. Search your city above.');
      return;
    }
    setIsLocating(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const loc = await reverseLookupLocation(pos.coords.latitude, pos.coords.longitude);
          setActiveScenarioId(null);
          setRestoredBanner(false);
          setChatMessages([]);
          await loadAirQualityAndPlan(loc, { ...profile, locale });
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not load data for your GPS coordinates.');
        } finally {
          setIsLocating(false);
        }
      },
      (geoErr) => {
        setIsLocating(false);
        setErrorMsg(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission was declined. You can search any city above instead.'
            : 'Unable to detect your GPS location right now. Please search a city above.',
        );
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  function handleSelectScenario(scenario: DemoScenario) {
    setActiveScenarioId(scenario.id);
    setRestoredBanner(false);
    const scenarioProfile: UserProfile = { ...scenario.profile, locale };
    setProfile(scenarioProfile);
    setChatMessages([]);
    void loadAirQualityAndPlan(
      scenario.fallbackAirQuality.location,
      scenarioProfile,
      scenario.fallbackAirQuality,
    );
  }

  function handleToggleAdopt(tipId: string) {
    setAdoptedTipIds((prev) =>
      prev.includes(tipId) ? prev.filter((id) => id !== tipId) : [...prev, tipId],
    );
  }

  function handleResetSaved() {
    clearPersistedState();
    setRestoredBanner(false);
    setChatMessages([]);
    setLastInteractionId(undefined);
    handleSelectScenario(DEMO_SCENARIOS[0]);
  }

  async function handleSendChat(question: string) {
    if (!airQuality) return;
    const userMsg: ChatMessage = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setIsSendingChat(true);
    setErrorMsg(null);

    const planSummary = plan
      ? `${plan.today_snapshot.aqi_category}. ${plan.today_snapshot.plain_language_meaning}`
      : undefined;

    try {
      const response = await sendChatMessage({
        message: question,
        locale,
        profile: { ...profile, locale },
        airQuality,
        planSummary,
        history: chatMessages,
        previousInteractionId: lastInteractionId,
      });

      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
        source: response.source,
      };
      setChatMessages([...nextHistory, assistantMsg]);
      if (response.interactionId) {
        setLastInteractionId(response.interactionId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send follow-up question.');
    } finally {
      setIsSendingChat(false);
    }
  }

  const allTips = useMemo(() => collectPlanTips(plan), [plan]);
  const adoptedIdSet = useMemo(() => new Set(adoptedTipIds), [adoptedTipIds]);
  const adoptedTips = useMemo(
    () => allTips.filter((tip) => adoptedIdSet.has(tip.id)),
    [allTips, adoptedIdSet],
  );
  const impactBreakdown = useMemo(
    () => calculateImpactMetrics(airQuality, profile, adoptedTips, allTips.length),
    [airQuality, profile, adoptedTips, allTips.length],
  );

  const suggestedQuestions = useMemo(() => {
    if (locale === 'hi') {
      return [
        'क्या आज मेरे 6 साल के बच्चे का बाहर खेलना सुरक्षित है?',
        'आज खिड़कियाँ किस समय खोलना सबसे कम जोखिम भरा होगा?',
        'मेरी यात्रा के लिए कौन-सा मास्क और रास्ता बेहतर है?',
      ];
    }
    return [
      'Is it safe for my 6-year-old to play outside today?',
      'When is the least polluted hour to open windows for 15 minutes?',
      'What mask and route lowers exposure for my commute today?',
    ];
  }, [locale]);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        t={t}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        effectiveTheme={effectiveTheme}
        themePref={themePref}
        onToggleTheme={handleToggleTheme}
        hasSavedData={Boolean(plan)}
        onResetSaved={handleResetSaved}
      />

      {/* Centralized screen-reader live status region */}
      <div role="status" aria-live="polite" className="visually-hidden">
        {statusAnnouncement}
      </div>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero intro + Location controls */}
        <section aria-labelledby="hero-title" className="surface-card p-5 sm:p-7">
          <div className="max-w-3xl">
            <h1 id="hero-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.heroTitle}
            </h1>
            <p className="mt-2 text-base text-muted">{t.heroSubtitle}</p>
          </div>

          {restoredBanner && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs font-semibold">
              <span>{t.savedBanner}</span>
              <button
                type="button"
                onClick={() => setRestoredBanner(false)}
                aria-label={t.errorDismiss}
                className="rounded p-1 hover:bg-[var(--bg-surface)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-400/60 bg-red-50 p-3.5 text-sm text-red-950 dark:bg-red-950/60 dark:text-red-100"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-xs font-bold underline"
              >
                {t.errorDismiss}
              </button>
            </div>
          )}

          <div className="mt-5">
            <LocationSearch
              t={t}
              onSelectLocation={handleSelectLocation}
              onUseMyLocation={handleUseMyLocation}
              isLocating={isLocating}
              isLoadingAq={isLoadingAq}
            />
          </div>

          <DemoScenarios
            t={t}
            locale={locale}
            activeScenarioId={activeScenarioId}
            onSelectScenario={handleSelectScenario}
          />
        </section>

        {/* Live AQI Gauge & Telemetry */}
        <AqiHero
          t={t}
          locale={locale}
          airQuality={airQuality}
          isLoading={isLoadingAq}
          effectiveTheme={effectiveTheme}
        />

        {/* Household Profile Form */}
        <ProfileForm
          t={t}
          profile={profile}
          onChange={setProfile}
          onSubmit={() => {
            if (airQuality) {
              setRestoredBanner(false);
              void runPlanGeneration(airQuality, { ...profile, locale });
            }
          }}
          isGenerating={isGeneratingPlan}
          disabled={!airQuality}
        />

        {/* Personalized Action Plan */}
        <PlanSection
          t={t}
          plan={plan}
          isLoading={isGeneratingPlan}
          adoptedIds={adoptedIdSet}
          onToggleAdopt={handleToggleAdopt}
        />

        {/* Impact Explainer Chart */}
        {plan && <ImpactSection t={t} locale={locale} impact={impactBreakdown} />}

        {/* Grounded Follow-up Chat */}
        {airQuality && (
          <ChatSection
            t={t}
            locale={locale}
            messages={chatMessages}
            suggestedQuestions={suggestedQuestions}
            isSending={isSendingChat}
            onSendMessage={handleSendChat}
          />
        )}
      </main>

      <footer className="mt-10 border-t border-[var(--border-color)] bg-[var(--bg-surface)] py-5 text-center text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4">
          <p>
            {t.appName} — {t.tagline} • Live air &amp; weather telemetry via Open-Meteo • {t.medicalGuardrail}
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;

