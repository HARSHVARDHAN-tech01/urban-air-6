import type { ActionTip, CostLevel, TranslationBundle } from '@airwise/shared';
import { Building2, Home, Leaf } from 'lucide-react';
import { TipCard } from '../TipCard.js';

const COST_FILTERS = ['all', 'free', 'under_500_inr', 'purifier_level'] as const;

/** Animated placeholder skeleton rendered while the personalized AI action plan loads. */
export function PlanLoadingSkeleton() {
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

function CostFilterGroup({
  t,
  costFilter,
  onFilterChange,
}: {
  t: TranslationBundle;
  costFilter: 'all' | CostLevel;
  onFilterChange: (next: 'all' | CostLevel) => void;
}) {
  return (
    <div role="group" aria-label="Filter indoor hacks by cost" className="flex flex-wrap gap-1.5">
      {COST_FILTERS.map((filterVal) => {
        const active = costFilter === filterVal;
        return (
          <button
            key={filterVal}
            type="button"
            aria-pressed={active}
            onClick={() => {
              onFilterChange(filterVal);
            }}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
              active
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'border border-[var(--border-color)] bg-[var(--bg-subtle)]'
            }`}
          >
            {filterVal === 'all' ? t.costFilterAll : t.costLabels[filterVal]}
          </button>
        );
      })}
    </div>
  );
}

/** Filterable grid of indoor air-quality protection cards grouped by cost tier. */
export function IndoorHacksSection({
  t,
  hacks,
  costFilter,
  onFilterChange,
  adoptedIds,
  onToggleAdopt,
}: {
  t: TranslationBundle;
  hacks: ActionTip[];
  costFilter: 'all' | CostLevel;
  onFilterChange: (next: 'all' | CostLevel) => void;
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}) {
  const filtered =
    costFilter === 'all' ? hacks : hacks.filter((tip) => tip.cost_level === costFilter);
  return (
    <article className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-extrabold">
          <Home className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.indoorHeading}</span>
        </h3>
        <CostFilterGroup t={t} costFilter={costFilter} onFilterChange={onFilterChange} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {filtered.length > 0 ? (
          filtered.map((tip) => (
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
  );
}

/** Two-column layout pairing household sustainable swaps with RWA/community actions. */
export function PlanActionColumns({
  t,
  sustainable,
  community,
  adoptedIds,
  onToggleAdopt,
}: {
  t: TranslationBundle;
  sustainable: ActionTip[];
  community: ActionTip[];
  adoptedIds: Set<string>;
  onToggleAdopt: (tipId: string) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <article className="surface-card p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-lg font-extrabold">
          <Leaf className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.sustainableHeading}</span>
        </h3>
        <div className="mt-4 space-y-4">
          {sustainable.map((tip) => (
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
          {community.map((tip) => (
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
  );
}
