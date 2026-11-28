import { useMemo } from 'react';
import {
  compareCommuteModes,
  type CommuteComparisonRow,
  type CommuteMode,
  type TranslationBundle,
} from '@airwise/shared';
import { Route } from 'lucide-react';

interface CommuteComparisonProps {
  t: TranslationBundle;
  distanceKm: number;
  outdoorPm25: number | null;
  currentMode: CommuteMode;
}

function CommuteBarSvgRow({
  label,
  dose,
  maxDose,
  isCurrent,
  y,
}: {
  label: string;
  dose: number;
  maxDose: number;
  isCurrent: boolean;
  y: number;
}) {
  const barW = Math.max(12, Math.round((dose / maxDose) * 300));
  return (
    <g>
      <text x="4" y={y + 14} className="fill-current text-[11px] font-bold">
        {label} {isCurrent ? '•' : ''}
      </text>
      <rect
        x="130"
        y={y + 2}
        width={barW}
        height={16}
        rx={4}
        fill={isCurrent ? 'var(--accent)' : '#64748b'}
      />
      <text
        x={136 + barW}
        y={y + 14}
        className="fill-current text-[11px] font-semibold tabular-nums"
      >
        {dose} µg
      </text>
    </g>
  );
}

function CommuteBarsSvg({
  t,
  rows,
  distanceKm,
  currentMode,
}: {
  t: TranslationBundle;
  rows: CommuteComparisonRow[];
  distanceKm: number;
  currentMode: CommuteMode;
}) {
  const maxDose = Math.max(1, ...rows.map((r) => r.inhaledPm25Ug));
  const lowestDoseMode = rows.reduce((best, r) =>
    r.inhaledPm25Ug < best.inhaledPm25Ug ? r : best,
  );

  return (
    <figure className="mt-4">
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/35 p-4">
        <svg
          viewBox="0 0 540 185"
          className="w-full"
          role="img"
          aria-label={`Commute inhaled PM2.5 dose comparison across 6 modes for ${String(distanceKm * 2)} km round trip. Lowest inhaled dose: ${t.commuteOptions[lowestDoseMode.mode] ?? lowestDoseMode.mode} at ${String(lowestDoseMode.inhaledPm25Ug)} µg.`}
        >
          <title>{t.commuteCompareTitle}</title>
          {rows.map((row, idx) => (
            <CommuteBarSvgRow
              key={row.mode}
              label={t.commuteOptions[row.mode] ?? row.mode}
              dose={row.inhaledPm25Ug}
              maxDose={maxDose}
              isCurrent={row.mode === currentMode}
              y={idx * 29 + 10}
            />
          ))}
        </svg>
      </div>
      <figcaption className="mt-2 text-xs text-muted">
        {t.estimateBadge}: Dose = PM2.5 × roadside/cabin factor × exertion ventilation rate
        (0.65–2.0 m³/h) × travel time.
      </figcaption>
    </figure>
  );
}

function CommuteTable({
  t,
  rows,
  currentMode,
}: {
  t: TranslationBundle;
  rows: CommuteComparisonRow[];
  currentMode: CommuteMode;
}) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full border-collapse text-start text-xs">
        <caption className="visually-hidden">{t.commuteCompareTitle}</caption>
        <thead>
          <tr className="border-b border-[var(--border-color)]">
            <th scope="col" className="py-2 pe-3 font-bold">
              Mode
            </th>
            <th scope="col" className="py-2 pe-3 font-bold">
              Round-Trip Time
            </th>
            <th scope="col" className="py-2 pe-3 font-bold">
              Inhaled PM2.5 ({t.estimateBadge})
            </th>
            <th scope="col" className="py-2 font-bold">
              CO₂e ({t.estimateBadge})
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((row) => {
            const isCurrent = row.mode === currentMode;
            return (
              <tr
                key={row.mode}
                className={`border-b border-[var(--border-color)]/50 ${
                  isCurrent ? 'bg-[var(--accent)]/10 font-bold' : ''
                }`}
              >
                <th scope="row" className="py-2 pe-3">
                  {t.commuteOptions[row.mode]} {isCurrent ? '(Selected)' : ''}
                </th>
                <td className="py-2 pe-3">{row.tripMinutes} min</td>
                <td className="py-2 pe-3">{row.inhaledPm25Ug} µg</td>
                <td className="py-2">{row.co2Grams} g</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Compares all 6 transport options on travel duration, exertion-adjusted inhaled
 * PM2.5 dose, and daily CO₂e with native SVG bars + semantic table twin.
 */
export function CommuteComparison({
  t,
  distanceKm,
  outdoorPm25,
  currentMode,
}: CommuteComparisonProps) {
  const rows = useMemo(
    () => compareCommuteModes(distanceKm, outdoorPm25),
    [distanceKm, outdoorPm25],
  );

  return (
    <section aria-labelledby="commute-compare-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div>
        <h2 id="commute-compare-heading" className="flex items-center gap-2 text-xl font-extrabold">
          <Route className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.commuteCompareTitle}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t.commuteCompareSubtitle} ({distanceKm * 2} km round-trip • {t.estimateBadge})
        </p>
      </div>
      <CommuteBarsSvg t={t} rows={rows} distanceKm={distanceKm} currentMode={currentMode} />
      <CommuteTable t={t} rows={rows} currentMode={currentMode} />
    </section>
  );
}
