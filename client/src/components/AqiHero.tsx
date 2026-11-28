import {
  getAqiCategory,
  resolveEffectiveAqi,
  type AirQualityData,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { MapPin, Radio } from 'lucide-react';
import { AqiGaugeSvg, AqiScaleLegend } from './hero/AqiGaugeSvg.js';
import { BestWindowCallout, PollutantMetricsGrid, TrendSparkline } from './hero/TelemetryPanel.js';

interface AqiHeroProps {
  t: TranslationBundle;
  locale: Locale;
  airQuality: AirQualityData | null;
  isLoading: boolean;
}

function AqiHeroSkeleton() {
  return (
    <div className="surface-card mt-5 animate-pulse p-6" aria-busy="true">
      <div className="h-6 w-48 rounded bg-[var(--bg-subtle)]" />
      <div className="mt-4 grid gap-6 lg:grid-cols-12">
        <div className="h-44 rounded-xl bg-[var(--bg-subtle)] lg:col-span-5" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-20 rounded-xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({
  t,
  isLive,
  isSimulated,
}: {
  t: TranslationBundle;
  isLive: boolean;
  isSimulated?: boolean;
}) {
  let badgeClass = 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200';
  let label = t.fallbackBadge;
  if (isSimulated) {
    badgeClass = 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100';
    label = t.simulatedBadge;
  } else if (isLive) {
    badgeClass = 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200';
    label = t.liveBadge;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${badgeClass}`}
    >
      <Radio className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/** Hero section displaying current AQI gauge, non-color tier pill, trend, and meteorological cards. */
export function AqiHero({ t, locale, airQuality, isLoading }: AqiHeroProps) {
  if (isLoading && !airQuality) return <AqiHeroSkeleton />;
  if (!airQuality) return null;

  const { current, location, bestOutdoorWindow, hourly, isLive, isSimulated, sourceNote } =
    airQuality;
  const effectiveAqi = resolveEffectiveAqi(current.usAqi, current.pm25);
  const category = getAqiCategory(effectiveAqi, current.pm25);

  return (
    <section aria-labelledby="aqi-hero-heading" className="surface-card mt-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="aqi-hero-heading" className="text-xl font-extrabold">
              {location.name}
              {location.admin1 ? `, ${location.admin1}` : ''}, {location.country}
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted">{sourceNote}</p>
        </div>
        <StatusBadge t={t} isLive={isLive} isSimulated={isSimulated} />
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/55 p-4 text-center lg:col-span-5">
          <AqiGaugeSvg
            aqi={effectiveAqi}
            categoryLabel={category.label[locale]}
            symbol={category.symbol}
          />
          <div className="mt-2 w-full">
            <div
              className={`aqi-badge-${category.band} inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-extrabold`}
            >
              <span aria-hidden="true">{category.symbol}</span>
              <span>
                Tier {category.levelNumber}/6 • {category.label[locale]}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">{category.summary[locale]}</p>
          </div>
          <AqiScaleLegend activeBand={category.band} />
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <PollutantMetricsGrid t={t} current={current} />
          {bestOutdoorWindow && <BestWindowCallout t={t} windowData={bestOutdoorWindow} />}
          {hourly.length > 0 && <TrendSparkline hourly={hourly} />}
        </div>
      </div>
    </section>
  );
}
