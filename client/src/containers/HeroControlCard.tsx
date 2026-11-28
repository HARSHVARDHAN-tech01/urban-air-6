import { Suspense, lazy, type RefObject } from 'react';
import type {
  DemoScenario,
  Locale,
  LocationResult,
  SimulationMode,
  TranslationBundle,
} from '@airwise/shared';
import { AlertCircle, X } from 'lucide-react';
import { LocationSearch } from '../components/LocationSearch.js';
import { SimulatorControls } from '../components/SimulatorControls.js';

const DemoScenarios = lazy(() =>
  import('../components/DemoScenarios.js').then((m) => ({ default: m.DemoScenarios })),
);

function AlertStatusBanners({
  t,
  restoredBanner,
  onDismissRestored,
  errorMsg,
  onDismissError,
  errorBannerRef,
}: {
  t: TranslationBundle;
  restoredBanner: boolean;
  onDismissRestored: () => void;
  errorMsg: string | null;
  onDismissError: () => void;
  errorBannerRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
      {restoredBanner && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs font-semibold">
          <span>{t.savedBanner}</span>
          <button
            type="button"
            onClick={onDismissRestored}
            aria-label={t.errorDismiss}
            className="rounded p-1"
          >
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
          <button type="button" onClick={onDismissError} className="text-xs font-bold underline">
            {t.errorDismiss}
          </button>
        </div>
      )}
    </>
  );
}

interface HeroControlCardProps {
  t: TranslationBundle;
  locale: Locale;
  activeScenarioId: string | null;
  simulationMode: SimulationMode;
  isLocating: boolean;
  isLoadingAq: boolean;
  restoredBanner: boolean;
  errorMsg: string | null;
  errorBannerRef: RefObject<HTMLDivElement | null>;
  onDismissRestored: () => void;
  onDismissError: () => void;
  onSelectLocation: (loc: LocationResult) => void;
  onUseMyLocation: () => void;
  onSelectScenario: (scenario: DemoScenario) => void;
  onChangeSimMode: (mode: SimulationMode) => void;
}

/** Top landing control panel orchestrating search, GPS lookup, demo scenarios, and alerts. */
export function HeroControlCard(props: HeroControlCardProps) {
  const { t, locale, activeScenarioId, simulationMode, isLocating, isLoadingAq } = props;
  return (
    <section aria-labelledby="hero-title" className="surface-card p-5 sm:p-7">
      <div className="max-w-3xl">
        <h1 id="hero-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {t.heroTitle}
        </h1>
        <p className="mt-2 text-base text-muted">{t.heroSubtitle}</p>
      </div>

      <AlertStatusBanners
        t={t}
        restoredBanner={props.restoredBanner}
        onDismissRestored={props.onDismissRestored}
        errorMsg={props.errorMsg}
        onDismissError={props.onDismissError}
        errorBannerRef={props.errorBannerRef}
      />

      <div className="mt-5">
        <LocationSearch
          t={t}
          onSelectLocation={props.onSelectLocation}
          onUseMyLocation={props.onUseMyLocation}
          isLocating={isLocating}
          isLoadingAq={isLoadingAq}
        />
      </div>

      <Suspense
        fallback={
          <div
            className="mt-4 h-[304px] animate-pulse rounded-xl bg-[var(--bg-subtle)] sm:h-[116px]"
            aria-hidden="true"
          />
        }
      >
        <DemoScenarios
          t={t}
          locale={locale}
          activeScenarioId={activeScenarioId}
          onSelectScenario={props.onSelectScenario}
        />
      </Suspense>
      <SimulatorControls t={t} mode={simulationMode} onChangeMode={props.onChangeSimMode} />
    </section>
  );
}
