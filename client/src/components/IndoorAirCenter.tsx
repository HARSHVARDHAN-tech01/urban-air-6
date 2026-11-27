import { useId, useMemo, useState } from 'react';
import {
  CORSI_ROSENTHAL_MATERIALS,
  calculateCadrNeeds,
  type Locale,
  type TranslationBundle,
} from '@airwise/shared';
import { Fan, Wrench } from 'lucide-react';

interface IndoorAirCenterProps {
  t: TranslationBundle;
  locale: Locale;
}

/**
 * Interactive room CADR & clearance time calculator paired with DIY Corsi-Rosenthal
 * materials and transparent cost comparison.
 */
export function IndoorAirCenter({ t, locale }: IndoorAirCenterProps) {
  const lenId = useId();
  const widId = useId();
  const hgtId = useId();
  const achId = useId();
  const purifierId = useId();

  const [lengthFt, setLengthFt] = useState(14);
  const [widthFt, setWidthFt] = useState(12);
  const [heightFt, setHeightFt] = useState(9);
  const [targetAch, setTargetAch] = useState(4);
  const [purifierCadrCfm, setPurifierCadrCfm] = useState(220);

  const cadr = useMemo(
    () =>
      calculateCadrNeeds({
        lengthFt,
        widthFt,
        heightFt,
        targetAch,
        purifierCadrCfm,
      }),
    [lengthFt, widthFt, heightFt, targetAch, purifierCadrCfm],
  );

  const diyTotalInr = CORSI_ROSENTHAL_MATERIALS.reduce((sum, m) => sum + m.approxCostInr, 0);

  return (
    <section aria-labelledby="indoor-center-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div>
        <h2 id="indoor-center-heading" className="flex items-center gap-2 text-xl font-extrabold">
          <Fan className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.indoorCenterTitle}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">{t.indoorCenterSubtitle}</p>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* CADR Calculator */}
        <div className="surface-subtle space-y-4 p-4 lg:col-span-6">
          <h3 className="text-base font-extrabold">{t.cadrCalcTitle}</h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor={lenId} className="mb-1 block text-xs font-bold">
                {t.cadrLengthLabel}
              </label>
              <input
                id={lenId}
                type="number"
                min={6}
                max={60}
                value={lengthFt}
                onChange={(e) => setLengthFt(Number(e.target.value) || 6)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor={widId} className="mb-1 block text-xs font-bold">
                {t.cadrWidthLabel}
              </label>
              <input
                id={widId}
                type="number"
                min={6}
                max={60}
                value={widthFt}
                onChange={(e) => setWidthFt(Number(e.target.value) || 6)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
              />
            </div>

            <div>
              <label htmlFor={hgtId} className="mb-1 block text-xs font-bold">
                {t.cadrHeightLabel}
              </label>
              <input
                id={hgtId}
                type="number"
                min={7}
                max={18}
                value={heightFt}
                onChange={(e) => setHeightFt(Number(e.target.value) || 8)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={achId} className="mb-1 block text-xs font-bold">
                {t.cadrAchLabel} ({targetAch}×)
              </label>
              <input
                id={achId}
                type="range"
                min={2}
                max={6}
                step={1}
                value={targetAch}
                aria-valuetext={`${targetAch} air changes per hour`}
                onChange={(e) => setTargetAch(Number(e.target.value))}
                className="h-8 w-full cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor={purifierId} className="mb-1 block text-xs font-bold">
                Unit CADR (CFM)
              </label>
              <input
                id={purifierId}
                type="number"
                min={50}
                max={800}
                step={10}
                value={purifierCadrCfm}
                onChange={(e) => setPurifierCadrCfm(Number(e.target.value) || 150)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 tabular-nums">
            <div>
              <p className="text-xs text-muted">{t.cadrRequiredLabel}</p>
              <p className="text-xl font-extrabold text-[var(--accent)]">
                {cadr.requiredCadrCfm} CFM
              </p>
              <p className="text-[11px] text-muted">
                {cadr.requiredCadrM3h} m³/h • {cadr.volumeFt3} ft³ ({cadr.volumeM3} m³)
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">{t.cadrClearanceLabel}</p>
              <p className="text-xl font-extrabold">{cadr.minutesToClear90Pct} min</p>
              <p className="text-[11px] text-muted">
                95% clear: ~{cadr.minutesToClear95Pct} min ({t.estimateBadge})
              </p>
            </div>
          </div>

          <p className="text-[11px] text-muted">
            Formula: CADR (CFM) = (Room Volume ft³ × Target ACH) / 60; 90% decay = (V / CADR) ×
            ln(10).
          </p>
        </div>

        {/* DIY Corsi-Rosenthal Guide */}
        <div className="surface-subtle space-y-3 p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <Wrench className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{t.corsiTitle}</span>
            </h3>
            <span className="rounded-md bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-extrabold tabular-nums">
              ~₹{diyTotalInr} ({t.estimateBadge})
            </span>
          </div>

          <table className="w-full border-collapse text-start text-xs">
            <caption className="mb-2 text-start text-muted">
              High-airflow DIY cube delivering ~350–500 CFM at roughly one-third commercial HEPA
              cost.
            </caption>
            <thead>
              <tr className="border-b border-[var(--border-color)]">
                <th scope="col" className="py-1.5 pe-3 font-bold">
                  Component
                </th>
                <th scope="col" className="py-1.5 font-bold">
                  Est. Cost
                </th>
              </tr>
            </thead>
            <tbody>
              {CORSI_ROSENTHAL_MATERIALS.map((mat) => (
                <tr key={mat.name.en} className="border-b border-[var(--border-color)]/50">
                  <th scope="row" className="py-2 pe-3 font-semibold">
                    <div>{mat.name[locale]}</div>
                    <div className="text-[11px] font-normal text-muted">{mat.note[locale]}</div>
                  </th>
                  <td className="py-2 align-top font-bold tabular-nums">₹{mat.approxCostInr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
