import type { TranslationBundle } from '@airwise/shared';
import { AqiHero } from './components/AqiHero.js';
import { Header } from './components/Header.js';
import { HeroControlCard } from './containers/HeroControlCard.js';
import {
  LazyDashboardSections,
  LazyEmergencyAdvisory,
} from './containers/LazyDashboardSections.js';
import { useDashboardController } from './hooks/useDashboardController.js';

function AppFooter({ t }: { t: TranslationBundle }) {
  return (
    <footer className="mt-10 border-t border-[var(--border-color)] bg-[var(--bg-surface)] py-5 text-center text-xs text-muted">
      <div className="mx-auto max-w-6xl px-4">
        <p>
          {t.appName} — {t.tagline} • Open-Meteo • {t.medicalGuardrail}
        </p>
      </div>
    </footer>
  );
}

function DashboardMainContent({ ctrl }: { ctrl: ReturnType<typeof useDashboardController> }) {
  const { t, locale, profile, displayedAirQuality } = ctrl;
  return (
    <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <HeroControlCard
        t={t}
        locale={locale}
        activeScenarioId={ctrl.activeScenarioId}
        simulationMode={ctrl.simulationMode}
        isLocating={ctrl.isLocating}
        isLoadingAq={ctrl.isLoadingAq}
        restoredBanner={ctrl.restoredBanner}
        errorMsg={ctrl.errorMsg}
        errorBannerRef={ctrl.errorBannerRef}
        onDismissRestored={() => {
          ctrl.setRestoredBanner(false);
        }}
        onDismissError={() => {
          ctrl.setErrorMsg(null);
        }}
        onSelectLocation={(loc) => void ctrl.handleSelectFreshLocation(loc)}
        onUseMyLocation={() => {
          ctrl.detectGeolocation(ctrl.handleSelectFreshLocation, ctrl.showError);
        }}
        onSelectScenario={ctrl.handleSelectScenario}
        onChangeSimMode={ctrl.handleSimulationChange}
      />
      <LazyEmergencyAdvisory airQuality={displayedAirQuality} locale={locale} />
      <AqiHero
        t={t}
        locale={locale}
        airQuality={displayedAirQuality}
        isLoading={ctrl.isLoadingAq}
      />
      <LazyDashboardSections
        t={t}
        locale={locale}
        profile={profile}
        displayedAirQuality={displayedAirQuality}
        plan={ctrl.plan}
        adoptedIdSet={ctrl.adoptedIdSet}
        selectedPledges={ctrl.selectedPledges}
        chatMessages={ctrl.chatMessages}
        suggestedQuestions={ctrl.suggestedQuestions}
        isGeneratingPlan={ctrl.isGeneratingPlan}
        isSendingChat={ctrl.isSendingChat}
        onProfileChange={ctrl.setProfile}
        onSubmitProfile={ctrl.handleSubmitProfile}
        onToggleAdopt={ctrl.toggleAdoptTip}
        onTogglePledge={ctrl.handleTogglePledge}
        onSendMessage={ctrl.handleSendChat}
      />
    </main>
  );
}

/** Root AirWise application coordinating location telemetry, profile, plans, tools, and chat. */
export function App() {
  const ctrl = useDashboardController();
  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        t={ctrl.t}
        locale={ctrl.locale}
        onLocaleChange={ctrl.handleLocaleChange}
        effectiveTheme={ctrl.effectiveTheme}
        themePref={ctrl.themePref}
        onToggleTheme={ctrl.toggleTheme}
        hasSavedData={Boolean(ctrl.plan)}
        onResetSaved={ctrl.handleResetSaved}
      />
      <div role="status" aria-live="polite" className="visually-hidden">
        {ctrl.statusAnnouncement}
      </div>
      <DashboardMainContent ctrl={ctrl} />
      <AppFooter t={ctrl.t} />
    </div>
  );
}

export default App;
