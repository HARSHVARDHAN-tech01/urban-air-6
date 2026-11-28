import { useCallback, useEffect, useRef } from 'react';
import {
  DEFAULT_AIR_QUALITY,
  type AirQualityData,
  type AirWisePlan,
  type DemoScenario,
  type Locale,
  type LocationResult,
  type SimulationMode,
  type UserProfile,
} from '@airwise/shared';
import {
  DEFAULT_PROFILE,
  clearPersistedState,
  savePersistedState,
  type PersistedState,
} from '../lib/storage.js';
import type { useAirQuality } from './useAirQuality.js';
import type { useChat } from './useChat.js';
import type { usePlan } from './usePlan.js';

/** Hydrates initial React dashboard state cleanly from persisted storage or defaults. */
export function resolveInitialDashboardState(saved: PersistedState | null) {
  if (!saved) {
    return {
      hasSavedAq: false,
      locale: 'en' as Locale,
      profile: DEFAULT_PROFILE,
      pledges: ['no_waste_burning', 'wet_sweeping'],
      scenarioId: 'delhi-family-asthma',
      restoredBanner: false,
      initialAq: DEFAULT_AIR_QUALITY,
      initialPlan: null,
      initialTipIds: [] as string[],
      initialChat: [],
    };
  }
  return {
    hasSavedAq: Boolean(saved.airQuality),
    locale: saved.locale,
    profile: saved.profile,
    pledges: saved.selectedPledges,
    scenarioId: null as string | null,
    restoredBanner: Boolean(saved.plan),
    initialAq: saved.airQuality ?? DEFAULT_AIR_QUALITY,
    initialPlan: saved.plan,
    initialTipIds: saved.adoptedTipIds,
    initialChat: saved.chatMessages,
  };
}

/** Synchronizes initial telemetry fetch on mount and persists state updates to localStorage. */
export function useDashboardEffects(params: {
  hasSavedAq: boolean;
  loadAq: ReturnType<typeof useAirQuality>['loadLocationAirQuality'];
  runPlan: ReturnType<typeof usePlan>['runPlanGeneration'];
  onError: (msg: string) => void;
  onStatus: (msg: string) => void;
  persistedPayload: PersistedState;
}) {
  const { hasSavedAq, loadAq, runPlan, onError, onStatus, persistedPayload } = params;
  const didAutoLoadRef = useRef(false);

  useEffect(() => {
    if (didAutoLoadRef.current || hasSavedAq) return;
    didAutoLoadRef.current = true;
    void loadAq(DEFAULT_AIR_QUALITY.location, DEFAULT_AIR_QUALITY, onError, onStatus).then((aq) => {
      if (aq) void runPlan(aq, DEFAULT_PROFILE, onError, onStatus);
    });
  }, [hasSavedAq, loadAq, runPlan, onError, onStatus]);

  useEffect(() => {
    savePersistedState(persistedPayload);
  }, [persistedPayload]);
}

/** Dependency bundle passed into `useDashboardActions` from `useDashboardController`. */
export interface ActionCtx {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  profile: UserProfile;
  setProfile: (p: UserProfile) => void;
  airQuality: AirQualityData | null;
  displayedAirQuality: AirQualityData | null;
  plan: AirWisePlan | null;
  setSimulationMode: (mode: SimulationMode) => void;
  loadLocationAirQuality: ReturnType<typeof useAirQuality>['loadLocationAirQuality'];
  runPlanGeneration: ReturnType<typeof usePlan>['runPlanGeneration'];
  submitQuestion: ReturnType<typeof useChat>['submitQuestion'];
  clearChat: () => void;
  setSelectedPledges: (updater: (prev: string[]) => string[]) => void;
  setActiveScenarioId: (id: string | null) => void;
  setRestoredBanner: (open: boolean) => void;
  showError: (msg: string) => void;
  setStatusAnnouncement: (msg: string) => void;
}

function useLocationPlanActions(ctx: ActionCtx) {
  const {
    loadLocationAirQuality,
    runPlanGeneration,
    setSimulationMode,
    showError,
    setStatusAnnouncement,
  } = ctx;
  const refreshLocationAndPlan = useCallback(
    async (loc: LocationResult, nextProfile: UserProfile, fallback?: AirQualityData | null) => {
      setSimulationMode('live');
      const aq = await loadLocationAirQuality(
        loc,
        fallback ?? undefined,
        showError,
        setStatusAnnouncement,
      );
      if (aq) await runPlanGeneration(aq, nextProfile, showError, setStatusAnnouncement);
    },
    [
      setSimulationMode,
      loadLocationAirQuality,
      runPlanGeneration,
      showError,
      setStatusAnnouncement,
    ],
  );
  const handleSelectFreshLocation = useCallback(
    (loc: LocationResult) => {
      ctx.setActiveScenarioId(null);
      ctx.setRestoredBanner(false);
      ctx.clearChat();
      return refreshLocationAndPlan(loc, { ...ctx.profile, locale: ctx.locale });
    },
    [ctx, refreshLocationAndPlan],
  );
  const handleSelectScenario = (scenario: DemoScenario) => {
    ctx.setActiveScenarioId(scenario.id);
    ctx.setRestoredBanner(false);
    const nextProfile: UserProfile = { ...scenario.profile, locale: ctx.locale };
    ctx.setProfile(nextProfile);
    ctx.clearChat();
    void refreshLocationAndPlan(
      scenario.fallbackAirQuality.location,
      nextProfile,
      scenario.fallbackAirQuality,
    );
  };
  return { refreshLocationAndPlan, handleSelectFreshLocation, handleSelectScenario };
}

function buildSimulationAndChatHandlers(ctx: ActionCtx) {
  const { runPlanGeneration, showError, setStatusAnnouncement } = ctx;
  return {
    handleSimulationChange: (mode: SimulationMode) => {
      ctx.setSimulationMode(mode);
      if (!ctx.airQuality) return;
      void import('@airwise/shared').then(({ applySimulationMode }) => {
        if (!ctx.airQuality) return;
        const simAq = applySimulationMode(ctx.airQuality, mode);
        void runPlanGeneration(
          simAq,
          { ...ctx.profile, locale: ctx.locale },
          showError,
          setStatusAnnouncement,
        );
      });
    },
    handleSendChat: async (question: string) => {
      if (!ctx.displayedAirQuality) return;
      await ctx.submitQuestion({
        question,
        airQuality: ctx.displayedAirQuality,
        profile: ctx.profile,
        plan: ctx.plan,
        onError: showError,
      });
    },
  };
}

/** Builds memoized dashboard action handlers for locale, simulation, pledges, profile, and chat. */
export function useDashboardActions(ctx: ActionCtx) {
  const locActions = useLocationPlanActions(ctx);
  const { runPlanGeneration, showError, setStatusAnnouncement } = ctx;
  return {
    ...locActions,
    ...buildSimulationAndChatHandlers(ctx),
    handleLocaleChange: (nextLocale: Locale) => {
      ctx.setLocale(nextLocale);
      const updated = { ...ctx.profile, locale: nextLocale };
      ctx.setProfile(updated);
      if (ctx.displayedAirQuality)
        void runPlanGeneration(ctx.displayedAirQuality, updated, showError, setStatusAnnouncement);
    },
    handleTogglePledge: (id: string) => {
      ctx.setSelectedPledges((prev) =>
        prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
      );
    },
    handleResetSaved: () => {
      clearPersistedState();
      ctx.setRestoredBanner(false);
      ctx.clearChat();
      void import('@airwise/shared').then(({ DEMO_SCENARIOS }) => {
        if (DEMO_SCENARIOS[0]) locActions.handleSelectScenario(DEMO_SCENARIOS[0]);
      });
    },
    handleSubmitProfile: () => {
      if (!ctx.displayedAirQuality) return;
      ctx.setRestoredBanner(false);
      void runPlanGeneration(
        ctx.displayedAirQuality,
        { ...ctx.profile, locale: ctx.locale },
        showError,
        setStatusAnnouncement,
      );
    },
  };
}
