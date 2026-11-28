import type { AirWisePlan, OutdoorSafety, RoutinePeriod, TranslationBundle } from '@airwise/shared';
import { Clock, ShieldAlert, Sun, Sunset } from 'lucide-react';
import { TipCard } from '../TipCard.js';

const SAFETY_STYLES: Record<OutdoorSafety, string> = {
  safe: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  caution: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  limit: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  avoid: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
};

const SAFETY_SYMBOLS: Record<OutdoorSafety, string> = {
  safe: '✓',
  caution: '▲',
  limit: '◆',
  avoid: '✖',
};

const PERIOD_ICONS = {
  morning: Sun,
  afternoon: Clock,
  evening: Sunset,
} as const;

/** Summary card highlighting plain-language AQI meaning, at-risk groups, and medical guardrail. */
export function TodaySnapshotCard({
  t,
  snapshot,
}: {
  t: TranslationBundle;
  snapshot: AirWisePlan['today_snapshot'];
}) {
  return (
    <article className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-extrabold">{t.snapshotHeading}</h3>
        <span className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold">
          {snapshot.aqi_category}
        </span>
      </div>

      <p className="mt-3 text-base leading-relaxed">{snapshot.plain_language_meaning}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="surface-subtle p-3.5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">
            {t.mostAtRiskLabel}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
            {snapshot.who_is_most_at_risk.map((group) => (
              <li key={group}>{group}</li>
            ))}
          </ul>
        </div>
        <div className="surface-subtle p-3.5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t.keyDriverLabel}</p>
          <p className="mt-2 text-sm font-medium">{snapshot.key_pollutant_driver}</p>
        </div>
      </div>

      <p
        role="note"
        className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/50 p-3 text-xs text-muted"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <span>{snapshot.medical_disclaimer}</span>
      </p>
    </article>
  );
}

function RoutinePeriodColumn({
  periodKey,
  data,
  t,
  adoptedIds,
  onToggleAdopt,
}: {
  periodKey: 'morning' | 'afternoon' | 'evening';
  data: RoutinePeriod;
  t: TranslationBundle;
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}) {
  const Icon = PERIOD_ICONS[periodKey];
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/35 p-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span className="font-bold">{t.periodLabels[periodKey]}</span>
          </div>
          <span className="text-xs font-semibold text-muted tabular-nums">{data.time_window}</span>
        </div>

        <div className="mt-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${SAFETY_STYLES[data.outdoor_safety]}`}
          >
            <span aria-hidden="true">{SAFETY_SYMBOLS[data.outdoor_safety]}</span>
            <span>{t.safetyLabels[data.outdoor_safety]}</span>
          </span>
        </div>

        <div className="mt-3 space-y-2 text-xs">
          <p>
            <strong>Mask:</strong> {data.mask_guidance}
          </p>
          <p>
            <strong>Commute:</strong> {data.route_and_commute}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {data.tips.map((tip) => (
          <TipCard
            key={tip.id}
            tip={tip}
            t={t}
            isAdopted={adoptedIds.has(tip.id)}
            onToggleAdopt={onToggleAdopt}
          />
        ))}
      </div>
    </div>
  );
}

/** Three-period daily schedule card for morning, afternoon, and evening smog precautions. */
export function RoutineSectionCard({
  t,
  routine,
  adoptedIds,
  onToggleAdopt,
}: {
  t: TranslationBundle;
  routine: AirWisePlan['daily_routine'];
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}) {
  const keys: ('morning' | 'afternoon' | 'evening')[] = ['morning', 'afternoon', 'evening'];
  return (
    <article className="surface-card p-5 sm:p-6">
      <h3 className="text-lg font-extrabold">{t.routineHeading}</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {keys.map((key) => (
          <RoutinePeriodColumn
            key={key}
            periodKey={key}
            data={routine[key]}
            t={t}
            adoptedIds={adoptedIds}
            onToggleAdopt={onToggleAdopt}
          />
        ))}
      </div>
    </article>
  );
}
