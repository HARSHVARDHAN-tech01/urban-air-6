import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_SCENARIOS,
  calculateImpactMetrics,
  collectPlanTips,
  type DemoScenario,
  type Locale,
  type LocationResult,
  type SimulationMode,
  type UserProfile,
} from '@airwise/shared';
import { AlertCircle, X } from 'lucide-react';
import { AqiHero } from './components/AqiHero.js';
import { DemoScenarios } from './components/DemoScenarios.js';
import { EmergencyAdvisory } from './components/EmergencyAdvisory.js';
import { Header } from './components/Header.js';
import { LocationSearch } from './components/LocationSearch.js';
import { ProfileForm } from './components/ProfileForm.js';
import { SimulatorControls } from './components/SimulatorControls.js';
import { useAirQuality } from './hooks/useAirQuality.js';
import { useChat } from './hooks/useChat.js';
import { useLocale } from './hooks/useLocale.js';
import { usePlan } from './hooks/usePlan.js';
import { useSimulation } from './hooks/useSimulation.js';
import { useTheme } from './hooks/useTheme.js';
import { DEFAULT_PROFILE, clearPersistedState, loadPersistedState, savePersistedState } from './lib/storage.js';

const PlanSection = lazy(() => import('./components/PlanSection.js').then((m) => ({ default: m.PlanSection })));
const HourlySchedule = lazy(() => import('./components/HourlySchedule.js').then((m) => ({ default: m.HourlySchedule })));
const IndoorAirCenter = lazy(() => import('./components/IndoorAirCenter.js').then((m) => ({ default: m.IndoorAirCenter })));
const CommuteComparison = lazy(() => import('./components/CommuteComparison.js').then((m) => ({ default: m.CommuteComparison })));
const CommunityHub = lazy(() => import('./components/CommunityHub.js').then((m) => ({ default: m.CommunityHub })));
const ImpactSection = lazy(() => import('./components/ImpactSection.js').then((m) => ({ default: m.ImpactSection })));
const ChatSection = lazy(() => import('./components/ChatSection.js').then((m) => ({ default: m.ChatSection })));

function SectionFallback() {
  return <div className="surface-card mt-6 h-36 animate-pulse p-6" aria-busy="true" />;
}

/** Root AirWise application coordinating location telemetry, profile, plans, tools, and chat. */
export function App() {
  const saved = useMemo(() => loadPersistedState(), []);
  const { locale, setLocale, t } = useLocale(saved?.locale ?? 'en');
  const { themePref, effectiveTheme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState<UserProfile>(saved?.profile ?? DEFAULT_PROFILE);
  const [selectedPledges, setSelectedPledges] = useState<string[]>(
    saved?.selectedPledges ?? ['no_waste_burning', 'wet_sweeping'],
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    saved ? null : DEMO_SCENARIOS[0]?.id ?? null,
  );
  const [restoredBanner, setRestoredBanner] = useState<boolean>(Boolean(saved?.plan));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const { airQuality, setAirQuality, isLoadingAq, isLocating, loadLocationAirQuality, detectGeolocation } =
    useAirQuality(saved?.airQuality ?? DEMO_SCENARIOS[0]?.fallbackAirQuality ?? null);
  const { simulationMode, setSimulationMode, displayedAirQuality } = useSimulation(airQuality);
  const { plan, adoptedTipIds, isGeneratingPlan, runPlanGeneration, toggleAdoptTip } = usePlan(
    saved?.plan ?? null,
    saved?.adoptedTipIds ?? [],
  );
  const { chatMessages, isSendingChat, suggestedQuestions, submitQuestion, clearChat } = useChat(
    saved?.chatMessages ?? [],
    locale,
  );

  function showError(msg: string) {
    setErrorMsg(msg);
    queueMicrotask(() => errorBannerRef.current?.focus());
  }

  useEffect(() => {
    if (saved?.airQuality || !DEMO_SCENARIOS[0]) return;
    const scenario = DEMO_SCENARIOS[0];
    void (async () => {
      const aq = await loadLocationAirQuality(
        scenario.fallbackAirQuality.location,
        scenario.fallbackAirQuality,
        showError,
        setStatusAnnouncement,
      );
      if (aq) {
        await runPlanGeneration(aq, DEFAULT_PROFILE, showError, setStatusAnnouncement);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    savePersistedState({
      profile: { ...profile, locale },
      airQuality,
      plan,
      adoptedTipIds,
      selectedPledges,
      chatMessages,
      locale,
    });
  }, [profile, airQuality, plan, adoptedTipIds, selectedPledges, chatMessages, locale]);

  async function refreshLocationAndPlan(
    loc: LocationResult,
    nextProfile: UserProfile,
    fallback?: typeof airQuality,
  ) {
    setSimulationMode('live');
    const aq = await loadLocationAirQuality(loc, fallback ?? undefined, showError, setStatusAnnouncement);
    if (aq) {
      await runPlanGeneration(aq, nextProfile, showError, setStatusAnnouncement);
    }
  }

  function handleLocaleChange(nextLocale: Locale) {
    setLocale(nextLocale);
    const updated = { ...profile, locale: nextLocale };
    setProfile(updated);
    if (displayedAirQuality) {
      void runPlanGeneration(displayedAirQuality, updated, showError, setStatusAnnouncement);
    }
  }

  function handleSimulationChange(mode: SimulationMode) {
    setSimulationMode(mode);
    if (airQuality) {
      import('@airwise/shared').then(({ applySimulationMode }) => {
        const simAq = applySimulationMode(airQuality, mode);
        void runPlanGeneration(simAq, { ...profile, locale }, showError, setStatusAnnouncement);
      });
    }
  }

  function handleSelectScenario(scenario: DemoScenario) {
    setActiveScenarioId(scenario.id);
    setRestoredBanner(false);
    const nextProfile: UserProfile = { ...scenario.profile, locale };
    setProfile(nextProfile);
    clearChat();
    void refreshLocationAndPlan(
      scenario.fallbackAirQuality.location,
      nextProfile,
      scenario.fallbackAirQuality,
    );
  }

  function handleTogglePledge(id: string) {
    setSelectedPledges((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  function handleResetSaved() {
    clearPersistedState();
    setRestoredBanner(false);
    clearChat();
    if (DEMO_SCENARIOS[0]) handleSelectScenario(DEMO_SCENARIOS[0]);
  }

  const allTips = useMemo(() => collectPlanTips(plan), [plan]);
  const adoptedIdSet = useMemo(() => new Set(adoptedTipIds), [adoptedTipIds]);
  const adoptedTips = useMemo(
    () => allTips.filter((tip) => adoptedIdSet.has(tip.id)),
    [allTips, adoptedIdSet],
  );
  const impactBreakdown = useMemo(
    () => calculateImpactMetrics(displayedAirQuality, profile, adoptedTips, allTips.length),
    [displayedAirQuality, profile, adoptedTips, allTips.length],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        t={t}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        effectiveTheme={effectiveTheme}
        themePref={themePref}
        onToggleTheme={toggleTheme}
        hasSavedData={Boolean(plan)}
        onResetSaved={handleResetSaved}
      />
      <div role="status" aria-live="polite" className="visually-hidden">
        {statusAnnouncement}
      </div>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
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
              <button type="button" onClick={() => setRestoredBanner(false)} aria-label={t.errorDismiss} className="rounded p-1">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              ref={errorBannerRef}
              tabIndex={-1}
              role="alert"
              className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-400/60 bg-red-50 p-3.5 text-sm text-red-950 dark:bg-red-950/60 dark:text-red-100"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-xs font-bold underline">
                {t.errorDismiss}
              </button>
            </div>
          )}

          <div className="mt-5">
            <LocationSearch
              t={t}
              onSelectLocation={(loc) => {
                setActiveScenarioId(null);
                setRestoredBanner(false);
                clearChat();
                void refreshLocationAndPlan(loc, { ...profile, locale });
              }}
              onUseMyLocation={() =>
                detectGeolocation(async (loc) => {
                  setActiveScenarioId(null);
                  setRestoredBanner(false);
                  clearChat();
                  await refreshLocationAndPlan(loc, { ...profile, locale });
                }, showError)
              }
              isLocating={isLocating}
              isLoadingAq={isLoadingAq}
            />
          </div>

          <DemoScenarios t={t} locale={locale} activeScenarioId={activeScenarioId} onSelectScenario={handleSelectScenario} />
          <SimulatorControls t={t} mode={simulationMode} onChangeMode={handleSimulationChange} />
        </section>

        <EmergencyAdvisory airQuality={displayedAirQuality} locale={locale} />
        <AqiHero t={t} locale={locale} airQuality={displayedAirQuality} isLoading={isLoadingAq} />

        <ProfileForm
          t={t}
          profile={profile}
          onChange={setProfile}
          onSubmit={() => {
            if (displayedAirQuality) {
              setRestoredBanner(false);
              setAirQuality(airQuality);
              void runPlanGeneration(displayedAirQuality, { ...profile, locale }, showError, setStatusAnnouncement);
            }
          }}
          isGenerating={isGeneratingPlan}
          disabled={!displayedAirQuality}
        />

        <Suspense fallback={<SectionFallback />}>
          <PlanSection t={t} plan={plan} isLoading={isGeneratingPlan} adoptedIds={adoptedIdSet} onToggleAdopt={toggleAdoptTip} />
          {displayedAirQuality && <HourlySchedule t={t} locale={locale} airQuality={displayedAirQuality} profile={profile} />}
          <IndoorAirCenter t={t} locale={locale} />
          {displayedAirQuality && (
            <CommuteComparison t={t} distanceKm={profile.commuteDistanceKm} outdoorPm25={displayedAirQuality.current.pm25} currentMode={profile.commuteMode} />
          )}
          <CommunityHub t={t} locale={locale} selectedPledges={selectedPledges} onTogglePledge={handleTogglePledge} />
          {plan && <ImpactSection t={t} locale={locale} impact={impactBreakdown} />}
          {displayedAirQuality && (
            <ChatSection
              t={t}
              locale={locale}
              messages={chatMessages}
              suggestedQuestions={suggestedQuestions}
              isSending={isSendingChat}
              onSendMessage={(q) => submitQuestion({ question: q, airQuality: displayedAirQuality, profile, plan, onError: showError })}
            />
          )}
        </Suspense>
      </main>

      <footer className="mt-10 border-t border-[var(--border-color)] bg-[var(--bg-surface)] py-5 text-center text-xs text-muted">
        <div className="mx-auto max-w-6xl px-4">
          <p>{t.appName} — {t.tagline} • Open-Meteo • {t.medicalGuardrail}</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
