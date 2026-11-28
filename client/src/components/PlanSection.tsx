import { useState } from 'react';
import type { AirWisePlan, CostLevel, TranslationBundle } from '@airwise/shared';
import { AlertTriangle } from 'lucide-react';
import {
  IndoorHacksSection,
  PlanActionColumns,
  PlanLoadingSkeleton,
} from './plan/IndoorAndActionCards.js';
import { RoutineSectionCard, TodaySnapshotCard } from './plan/PlanSnapshotAndRoutine.js';

interface PlanSectionProps {
  t: TranslationBundle;
  plan: AirWisePlan | null;
  isLoading: boolean;
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}

/** Personalized daily routine, filterable indoor hacks, sustainable swaps, and RWA actions section. */
export function PlanSection({ t, plan, isLoading, adoptedIds, onToggleAdopt }: PlanSectionProps) {
  const [costFilter, setCostFilter] = useState<'all' | CostLevel>('all');

  if (isLoading) return <PlanLoadingSkeleton />;
  if (!plan) return null;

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

      <TodaySnapshotCard t={t} snapshot={plan.today_snapshot} />
      <RoutineSectionCard
        t={t}
        routine={plan.daily_routine}
        adoptedIds={adoptedIds}
        onToggleAdopt={onToggleAdopt}
      />
      <IndoorHacksSection
        t={t}
        hacks={plan.indoor_hacks}
        costFilter={costFilter}
        onFilterChange={setCostFilter}
        adoptedIds={adoptedIds}
        onToggleAdopt={onToggleAdopt}
      />
      <PlanActionColumns
        t={t}
        sustainable={plan.sustainable_alternatives}
        community={plan.community_actions}
        adoptedIds={adoptedIds}
        onToggleAdopt={onToggleAdopt}
      />
    </section>
  );
}
