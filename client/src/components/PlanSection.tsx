import { useState } from 'react';
import type { AirWisePlan, CostLevel, OutdoorSafety, TranslationBundle } from '@airwise/shared';
import {
  AlertTriangle,
  Building2,
  Clock,
  Home,
  Leaf,
  ShieldAlert,
  Sun,
  Sunset,
} from 'lucide-react';
import { TipCard } from './TipCard.js';

interface PlanSectionProps {
  t: TranslationBundle;
  plan: AirWisePlan | null;
  isLoading: boolean;
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}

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

export function PlanSection({ t, plan, isLoading, adoptedIds, onToggleAdopt }: PlanSectionProps) {
  const [costFilter, setCostFilter] = useState<'all' | CostLevel>('all');

  if (isLoading) {
    return (
      <section aria-busy="true" className="surface-card mt-6 animate-pulse space-y-4 p-6">
        <div className="h-7 w-64 rounded bg-[var(--bg-subtle)]" />
        <div className="h-24 rounded-xl bg-[var(--bg-subtle)]" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
        </div>
      </section>
    );
  }

  if (!plan) return null;

  const routineSlots = [
    { key: 'morning' as const, icon: Sun, data: plan.daily_routine.morning },
    { key: 'afternoon' as const, icon: Clock, data: plan.daily_routine.afternoon },
    { key: 'evening' as const, icon: Sunset, data: plan.daily_routine.evening },
  ];

  const filteredIndoorHacks =
    costFilter === 'all'
      ? plan.indoor_hacks
      : plan.indoor_hacks.filter((tip) => tip.cost_level === costFilter);

  return (
    <section aria-labelledby="plan-heading" className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="plan-heading" className="text-2xl font-extrabold">
          {t.planHeading}
        </h2>
        <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-muted">
          {plan.source === 'gemini' ? `${t.geminiBadge} (${plan.model})` : t.offlineBadge}
        </span>
      </div>

      {plan.notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-400/60 bg-amber-50 p-3.5 text-sm text-amber-950 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{plan.notice}</p>
        </div>
      )}

      {/* Today's Air Snapshot */}
      <article className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">{t.snapshotHeading}</h3>
          <span className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold">
            {plan.today_snapshot.aqi_category}
          </span>
        </div>

        <p className="mt-3 text-base leading-relaxed">
          {plan.today_snapshot.plain_language_meaning}
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="surface-subtle p-3.5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              {t.mostAtRiskLabel}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
              {plan.today_snapshot.who_is_most_at_risk.map((group) => (
                <li key={group}>{group}</li>
              ))}
            </ul>
          </div>

          <div className="surface-subtle p-3.5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              {t.keyDriverLabel}
            </p>
            <p className="mt-2 text-sm font-medium">{plan.today_snapshot.key_pollutant_driver}</p>
          </div>
        </div>

        <p
          role="note"
          className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/50 p-3 text-xs text-muted"
        >
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
            aria-hidden="true"
          />
          <span>{plan.today_snapshot.medical_disclaimer}</span>
        </p>
      </article>

      {/* Low-Emission Daily Routine */}
      <article className="surface-card p-5 sm:p-6">
        <h3 className="text-lg font-extrabold">{t.routineHeading}</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {routineSlots.map(({ key, icon: Icon, data }) => (
            <div
              key={key}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/35 p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span className="font-bold">{t.periodLabels[key]}</span>
                  </div>
                  <span className="text-xs font-semibold text-muted tabular-nums">
                    {data.time_window}
                  </span>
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
          ))}
        </div>
      </article>

      {/* Indoor Air Quality Hacks with Cost Filter */}
      <article className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <Home className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.indoorHeading}</span>
          </h3>

          <div
            role="group"
            aria-label="Filter indoor hacks by cost"
            className="flex flex-wrap gap-1.5"
          >
            {(['all', 'free', 'under_500_inr', 'purifier_level'] as const).map((filterVal) => (
              <button
                key={filterVal}
                type="button"
                aria-pressed={costFilter === filterVal}
                onClick={() => setCostFilter(filterVal)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  costFilter === filterVal
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                    : 'border border-[var(--border-color)] bg-[var(--bg-subtle)]'
                }`}
              >
                {filterVal === 'all' ? t.costFilterAll : t.costLabels[filterVal]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {filteredIndoorHacks.length > 0 ? (
            filteredIndoorHacks.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                t={t}
                isAdopted={adoptedIds.has(tip.id)}
                onToggleAdopt={onToggleAdopt}
              />
            ))
          ) : (
            <p className="text-sm text-muted">No indoor tips in this cost tier — try All Costs.</p>
          )}
        </div>
      </article>

      {/* Sustainable Alternatives & Community Actions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <article className="surface-card p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <Leaf className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.sustainableHeading}</span>
          </h3>
          <div className="mt-4 space-y-4">
            {plan.sustainable_alternatives.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                t={t}
                isAdopted={adoptedIds.has(tip.id)}
                onToggleAdopt={onToggleAdopt}
              />
            ))}
          </div>
        </article>

        <article className="surface-card p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <Building2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.communityHeading}</span>
          </h3>
          <div className="mt-4 space-y-4">
            {plan.community_actions.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                t={t}
                isAdopted={adoptedIds.has(tip.id)}
                onToggleAdopt={onToggleAdopt}
              />
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
