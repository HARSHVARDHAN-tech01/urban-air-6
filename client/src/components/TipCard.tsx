import type { ActionTip, TranslationBundle } from '@airwise/shared';
import { CheckCircle2, Circle, Info, TrendingDown } from 'lucide-react';

interface TipCardProps {
  tip: ActionTip;
  t: TranslationBundle;
  isAdopted: boolean;
  onToggleAdopt: (tipId: string) => void;
}

const EFFORT_STYLES: Record<ActionTip['effort_level'], string> = {
  low: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  medium: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  high: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
};

const COST_STYLES: Record<ActionTip['cost_level'], string> = {
  free: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200',
  under_500_inr: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  purifier_level: 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200',
};

function TipBadges({ tip, t }: { tip: ActionTip; t: TranslationBundle }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${COST_STYLES[tip.cost_level]}`}
      >
        {t.costLabels[tip.cost_level]}
      </span>
      <span
        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${EFFORT_STYLES[tip.effort_level]}`}
      >
        {t.effortLabels[tip.effort_level]}
      </span>
    </div>
  );
}

function AdoptToggleButton({
  t,
  isAdopted,
  onClick,
}: {
  t: TranslationBundle;
  isAdopted: boolean;
  onClick: () => void;
}) {
  const Icon = isAdopted ? CheckCircle2 : Circle;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isAdopted}
      className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-bold transition-colors ${
        isAdopted
          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
          : 'border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{isAdopted ? t.adoptedActionLabel : t.adoptActionLabel}</span>
    </button>
  );
}

/** Actionable intervention card displaying cost/effort badges, rationale, and adoption toggle. */
export function TipCard({ tip, t, isAdopted, onToggleAdopt }: TipCardProps) {
  const cardSurface = isAdopted
    ? 'border-[var(--accent)] bg-[var(--accent)]/8 shadow-sm'
    : 'border-[var(--border-color)] bg-[var(--bg-surface)]';

  return (
    <article
      className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${cardSurface}`}
    >
      <div>
        <TipBadges tip={tip} t={t} />
        <h4 className="mt-2.5 text-base font-bold leading-snug">{tip.title}</h4>
        <p className="mt-1.5 text-sm leading-relaxed">{tip.action}</p>

        <div className="mt-3 space-y-2 rounded-lg bg-[var(--bg-subtle)]/70 p-3 text-xs">
          <p className="flex items-start gap-1.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>
              <strong className="font-bold">{t.whyItMattersLabel}:</strong> {tip.why_it_matters}
            </span>
          </p>
          <p className="flex items-start gap-1.5">
            <TrendingDown
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
              aria-hidden="true"
            />
            <span>
              <strong className="font-bold">{t.estimatedImpactLabel}:</strong>{' '}
              {tip.estimated_impact}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-3 pt-1">
        <AdoptToggleButton
          t={t}
          isAdopted={isAdopted}
          onClick={() => {
            onToggleAdopt(tip.id);
          }}
        />
      </div>
    </article>
  );
}
