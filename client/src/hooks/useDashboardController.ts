import { useCallback, useMemo, useRef, useState } from 'react';
import type { UserProfile } from '@airwise/shared';
import { loadPersistedState } from '../lib/storage.js';
import { useAirQuality } from './useAirQuality.js';
import { useChat } from './useChat.js';
import {
  resolveInitialDashboardState,
  useDashboardActions,
  useDashboardEffects,
} from './useDashboardActions.js';
import { useLocale } from './useLocale.js';
import { usePlan } from './usePlan.js';
import { useSimulation } from './useSimulation.js';
import { useTheme } from './useTheme.js';

function useDashboardCoreState() {
  const initial = useMemo(() => resolveInitialDashboardState(loadPersistedState()), []);
  const { locale, setLocale, t } = useLocale(initial.locale);
  const theme = useTheme();
  const [profile, setProfile] = useState<UserProfile>(initial.profile);
  const [selectedPledges, setSelectedPledges] = useState<string[]>(initial.pledges);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(initial.scenarioId);
  const [restoredBanner, setRestoredBanner] = useState<boolean>(initial.restoredBanner);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const showError = useCallback((msg: string) => {
    setErrorMsg(msg);
    queueMicrotask(() => errorBannerRef.current?.focus());
  }, []);

  return {
    initial,
    locale,
    setLocale,
    t,
    theme,
    profile,
    setProfile,
    selectedPledges,
    setSelectedPledges,
    activeScenarioId,
    setActiveScenarioId,
    restoredBanner,
    setRestoredBanner,
    errorMsg,
    setErrorMsg,
    statusAnnouncement,
    setStatusAnnouncement,
    errorBannerRef,
    showError,
  };
}

/** Coordinates location telemetry, user profile, AI planning, simulation mode, persistence, and chat. */
export function useDashboardController() {
  const core = useDashboardCoreState();
  const aqHook = useAirQuality(core.initial.initialAq);
  const simHook = useSimulation(aqHook.airQuality);
  const planHook = usePlan(core.initial.initialPlan, core.initial.initialTipIds);
  const chatHook = useChat(core.initial.initialChat, core.locale);

  const persistedPayload = useMemo(
    () => ({
      profile: { ...core.profile, locale: core.locale },
      airQuality: aqHook.airQuality,
      plan: planHook.plan,
      adoptedTipIds: planHook.adoptedTipIds,
      selectedPledges: core.selectedPledges,
      chatMessages: chatHook.chatMessages,
      locale: core.locale,
    }),
    [
      core.profile,
      aqHook.airQuality,
      planHook.plan,
      planHook.adoptedTipIds,
      core.selectedPledges,
      chatHook.chatMessages,
      core.locale,
    ],
  );

  useDashboardEffects({
    hasSavedAq: core.initial.hasSavedAq,
    loadAq: aqHook.loadLocationAirQuality,
    runPlan: planHook.runPlanGeneration,
    onError: core.showError,
    onStatus: core.setStatusAnnouncement,
    persistedPayload,
  });

  const actions = useDashboardActions({
    ...core,
    airQuality: aqHook.airQuality,
    displayedAirQuality: simHook.displayedAirQuality,
    plan: planHook.plan,
    setSimulationMode: simHook.setSimulationMode,
    loadLocationAirQuality: aqHook.loadLocationAirQuality,
    runPlanGeneration: planHook.runPlanGeneration,
    submitQuestion: chatHook.submitQuestion,
    clearChat: chatHook.clearChat,
  });

  const adoptedIdSet = useMemo(() => new Set(planHook.adoptedTipIds), [planHook.adoptedTipIds]);
  return {
    ...core,
    ...core.theme,
    ...aqHook,
    ...simHook,
    ...planHook,
    ...chatHook,
    ...actions,
    adoptedIdSet,
  };
}
