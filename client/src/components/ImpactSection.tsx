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
import { Award, BarChart3, ChevronDown } from 'lucide-react';

interface ImpactSectionProps {
  t: TranslationBundle;
  locale: Locale;
  airQuality: AirQualityData | null;
  profile: UserProfile;
  plan: AirWisePlan;
  adoptedIds: Set<string>;
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`${label}: ${score} out of 100`}
      >
        <title>{`${label}: ${score}/100`}</title>
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--border-color)"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums">{score}</span>
        <span className="text-[11px] font-bold text-muted">/ 100</span>
      </div>
    </div>
  );
}

function ComparisonBarPair({
  title,
  beforeLabel,
  afterLabel,
  beforeValue,
  afterValue,
  unit,
  savingsBadge,
}: {
  title: string;
  beforeLabel: string;
  afterLabel: string;
  beforeValue: number;
  afterValue: number;
  unit: string;
  savingsBadge: string;
}) {
  const maxVal = Math.max(1, beforeValue, afterValue);
  const beforePct = Math.round((beforeValue / maxVal) * 100);
  const afterPct = Math.round((afterValue / maxVal) * 100);

  return (
    <div className="surface-subtle space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="rounded-md bg-[var(--accent)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-contrast)] tabular-nums">
          {savingsBadge}
        </span>
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-muted">{beforeLabel}</span>
            <span className="font-bold tabular-nums">
              {beforeValue} {unit}
            </span>
          </div>
          <svg
            viewBox="0 0 300 12"
            className="h-3.5 w-full rounded-full bg-[var(--border-color)]/40"
            role="img"
            aria-label={`${beforeLabel}: ${beforeValue} ${unit}`}
          >
            <title>{`${beforeLabel}: ${beforeValue} ${unit}`}</title>
            <rect
              x="0"
              y="0"
              width={Math.max(4, Math.round((beforePct / 100) * 300))}
              height="12"
              rx="6"
              fill="#64748b"
            />
          </svg>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-semibold">{afterLabel}</span>
            <span className="font-extrabold text-[var(--accent)] tabular-nums">
              {afterValue} {unit}
            </span>
          </div>
          <svg
            viewBox="0 0 300 12"
            className="h-3.5 w-full rounded-full bg-[var(--border-color)]/40"
            role="img"
            aria-label={`${afterLabel}: ${afterValue} ${unit}`}
          >
            <title>{`${afterLabel}: ${afterValue} ${unit}`}</title>
            <rect
              x="0"
              y="0"
              width={Math.max(4, Math.round((afterPct / 100) * 300))}
              height="12"
              rx="6"
              fill="var(--accent)"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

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
        {/* Impact Score Card */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-5 text-center lg:col-span-4">
          <ScoreRing score={impact.impactScore} label={t.impactScoreLabel} />
          <p className="mt-2 flex items-center gap-1.5 text-sm font-extrabold">
            <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.impactScoreLabel}</span>
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {impact.adoptedCount} / {impact.totalActionCount} actions adopted
          </p>
          {impact.tailpipePollutantsAvoidedGramsDay > 0 && (
            <p className="mt-2 rounded-lg bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold tabular-nums">
              ~{impact.tailpipePollutantsAvoidedGramsDay} g tailpipe NOₓ / PM avoided (
              {t.estimateBadge})
            </p>
          )}
        </div>

        {/* Before vs After Charts */}
        <figure className="space-y-4 lg:col-span-8">
          <ComparisonBarPair
            title={t.exposureChartTitle}
            beforeLabel={t.beforeLabel}
            afterLabel={t.afterLabel}
            beforeValue={impact.baselineExposureUgDay}
            afterValue={impact.projectedExposureUgDay}
            unit="µg/day"
            savingsBadge={`−${impact.exposureReductionPct}% (${impact.exposureAvoidedUgDay} µg)`}
          />

          <ComparisonBarPair
            title={t.emissionsChartTitle}
            beforeLabel={t.beforeLabel}
            afterLabel={t.afterLabel}
            beforeValue={impact.baselineCo2GramsDay}
            afterValue={impact.projectedCo2GramsDay}
            unit="g CO₂e/day"
            savingsBadge={`−${impact.co2SavedGramsDay} g CO₂e/day`}
          />

          <figcaption className="text-xs text-muted">
            {t.estimateBadge}: Calculations compare your current household baseline against the
            actions you toggled above.
          </figcaption>
        </figure>
      </div>

      {/* Accessible Data Table Alternative + Assumptions */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <details className="rounded-xl border border-[var(--border-color)] p-3.5">
          <summary className="flex cursor-pointer items-center justify-between text-sm font-bold">
            <span>{t.dataTableSummary}</span>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="mb-2 font-semibold text-muted">
                Estimated Before-vs-After Impact Summary ({t.estimateBadge})
              </caption>
              <thead>
                <tr className="border-b border-[var(--border-color)]">
                  <th scope="col" className="py-1.5 pr-3 font-bold">
                    Metric
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-bold">
                    {t.beforeLabel}
                  </th>
                  <th scope="col" className="py-1.5 font-bold">
                    {t.afterLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-b border-[var(--border-color)]/50">
                  <th scope="row" className="py-1.5 pr-3 font-medium">
                    PM2.5 Inhaled
                  </th>
                  <td className="py-1.5 pr-3">{impact.baselineExposureUgDay} µg/day</td>
                  <td className="py-1.5">{impact.projectedExposureUgDay} µg/day</td>
                </tr>
                <tr className="border-b border-[var(--border-color)]/50">
                  <th scope="row" className="py-1.5 pr-3 font-medium">
                    Commute CO₂e
                  </th>
                  <td className="py-1.5 pr-3">{impact.baselineCo2GramsDay} g/day</td>
                  <td className="py-1.5">{impact.projectedCo2GramsDay} g/day</td>
                </tr>
                <tr>
                  <th scope="row" className="py-1.5 pr-3 font-medium">
                    Total CO₂e Saved
                  </th>
                  <td className="py-1.5 pr-3">0 g/day</td>
                  <td className="py-1.5">{impact.co2SavedGramsDay} g/day</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>

        <details className="rounded-xl border border-[var(--border-color)] p-3.5" open>
          <summary className="flex cursor-pointer items-center justify-between text-sm font-bold">
            <span>{t.assumptionsTitle}</span>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </summary>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-muted">
            {impact.assumptions[locale].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  );
}
