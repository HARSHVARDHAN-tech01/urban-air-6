import { useMemo } from 'react';
import {
  calculateImpactMetrics,
  collectPlanTips,
  type AirQualityData,
  type AirWisePlan,
  type Locale,
  type TranslationBundle,
  type UserProfile,
} from '@airwise/shared';
import { BarChart3 } from 'lucide-react';
import { ImpactComparisonFigure, ImpactDataDetails } from './impact/ImpactDetails.js';
import { ImpactScoreSummaryCard } from './impact/ImpactVisuals.js';

interface ImpactSectionProps {
  t: TranslationBundle;
  locale: Locale;
  airQuality: AirQualityData | null;
  profile: UserProfile;
  plan: AirWisePlan;
  adoptedIds: Set<string>;
}

/** Impact dashboard visualizing modeled PM2.5 and CO2e savings alongside formula assumptions. */
export function ImpactSection({
  t,
  locale,
  airQuality,
  profile,
  plan,
  adoptedIds,
}: ImpactSectionProps) {
  const allTips = useMemo(() => collectPlanTips(plan), [plan]);
  const adoptedTips = useMemo(
    () => allTips.filter((tip) => adoptedIds.has(tip.id)),
    [allTips, adoptedIds],
  );
  const impact = useMemo(
    () => calculateImpactMetrics(airQuality, profile, adoptedTips, allTips.length),
    [airQuality, profile, adoptedTips, allTips.length],
  );

  return (
    <section aria-labelledby="impact-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 id="impact-heading" className="text-xl font-extrabold">
              {t.impactHeading}
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">{t.impactSubtitle}</p>
        </div>
        <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold">
          {t.estimateBadge}
        </span>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <ImpactScoreSummaryCard t={t} impact={impact} />
        <ImpactComparisonFigure t={t} impact={impact} />
      </div>
      <ImpactDataDetails t={t} locale={locale} impact={impact} />
    </section>
  );
}
