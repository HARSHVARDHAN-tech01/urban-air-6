import type { ImpactBreakdown, TranslationBundle } from '@airwise/shared';
import { Award } from 'lucide-react';

/** Circular SVG progress gauge visualizing the 0–100 household Impact Score. */
export function ScoreRing({ score, label }: { score: number; label: string }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`${label}: ${String(score)} out of 100`}
      >
        <title>{`${label}: ${String(score)}/100`}</title>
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

function MetricProgressRow({
  label,
  value,
  maxVal,
  unit,
  isAfter,
}: {
  label: string;
  value: number;
  maxVal: number;
  unit: string;
  isAfter: boolean;
}) {
  const pct = Math.round((value / maxVal) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className={isAfter ? 'font-semibold' : 'text-muted'}>{label}</span>
        <span
          className={`tabular-nums ${isAfter ? 'font-extrabold text-[var(--accent)]' : 'font-bold'}`}
        >
          {value} {unit}
        </span>
      </div>
      <svg
        viewBox="0 0 300 12"
        className="h-3.5 w-full rounded-full bg-[var(--border-color)]/40"
        role="img"
        aria-label={`${label}: ${String(value)} ${unit}`}
      >
        <title>{`${label}: ${String(value)} ${unit}`}</title>
        <rect
          x="0"
          y="0"
          width={Math.max(4, Math.round((pct / 100) * 300))}
          height="12"
          rx="6"
          fill={isAfter ? 'var(--accent)' : '#64748b'}
        />
      </svg>
    </div>
  );
}

/** Accessible before-and-after SVG horizontal bar pair with numeric reduction badge. */
export function ComparisonBarPair(props: {
  title: string;
  beforeLabel: string;
  afterLabel: string;
  beforeValue: number;
  afterValue: number;
  unit: string;
  savingsBadge: string;
}) {
  const maxVal = Math.max(1, props.beforeValue, props.afterValue);
  return (
    <div className="surface-subtle space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{props.title}</h3>
        <span className="rounded-md bg-[var(--accent)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-contrast)] tabular-nums">
          {props.savingsBadge}
        </span>
      </div>
      <div className="space-y-2.5">
        <MetricProgressRow
          label={props.beforeLabel}
          value={props.beforeValue}
          maxVal={maxVal}
          unit={props.unit}
          isAfter={false}
        />
        <MetricProgressRow
          label={props.afterLabel}
          value={props.afterValue}
          maxVal={maxVal}
          unit={props.unit}
          isAfter={true}
        />
      </div>
    </div>
  );
}

/** Summary card showing Impact Score ring, adopted action ratio, and tailpipe pollutants avoided. */
export function ImpactScoreSummaryCard({
  t,
  impact,
}: {
  t: TranslationBundle;
  impact: ImpactBreakdown;
}) {
  return (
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
          ~{impact.tailpipePollutantsAvoidedGramsDay} g tailpipe NOₓ / PM avoided ({t.estimateBadge}
          )
        </p>
      )}
    </div>
  );
}
