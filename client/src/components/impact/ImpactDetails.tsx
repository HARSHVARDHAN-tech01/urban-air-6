import type { ImpactBreakdown, Locale, TranslationBundle } from '@airwise/shared';
import { ChevronDown } from 'lucide-react';
import { ComparisonBarPair } from './ImpactVisuals.js';

function ImpactTableDetails({ t, impact }: { t: TranslationBundle; impact: ImpactBreakdown }) {
  return (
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
  );
}

/** Figure rendering side-by-side before/after SVG progress charts for PM2.5 and CO2e. */
export function ImpactComparisonFigure({
  t,
  impact,
}: {
  t: TranslationBundle;
  impact: ImpactBreakdown;
}) {
  return (
    <figure className="space-y-4 lg:col-span-8">
      <ComparisonBarPair
        title={t.exposureChartTitle}
        beforeLabel={t.beforeLabel}
        afterLabel={t.afterLabel}
        beforeValue={impact.baselineExposureUgDay}
        afterValue={impact.projectedExposureUgDay}
        unit="µg/day"
        savingsBadge={`−${String(impact.exposureReductionPct)}% (${String(impact.exposureAvoidedUgDay)} µg)`}
      />
      <ComparisonBarPair
        title={t.emissionsChartTitle}
        beforeLabel={t.beforeLabel}
        afterLabel={t.afterLabel}
        beforeValue={impact.baselineCo2GramsDay}
        afterValue={impact.projectedCo2GramsDay}
        unit="g CO₂e/day"
        savingsBadge={`−${String(impact.co2SavedGramsDay)} g CO₂e/day`}
      />
      <figcaption className="text-xs text-muted">
        {t.estimateBadge}: Calculations compare your current household baseline against the actions
        you toggled above.
      </figcaption>
    </figure>
  );
}

/** Expandable table twin and localized modeling assumption list for transparency and WCAG compliance. */
export function ImpactDataDetails({
  t,
  locale,
  impact,
}: {
  t: TranslationBundle;
  locale: Locale;
  impact: ImpactBreakdown;
}) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <ImpactTableDetails t={t} impact={impact} />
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
  );
}
