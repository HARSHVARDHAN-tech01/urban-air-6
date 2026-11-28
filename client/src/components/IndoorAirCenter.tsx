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

function DimensionInput({
  label,
  value,
  min,
  max,
  fallback,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  fallback: number;
  onChange: (next: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-bold">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          onChange(Number(e.target.value) || fallback);
        }}
        className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
      />
    </div>
  );
}

function CadrStatsBox({
  t,
  cadr,
}: {
  t: TranslationBundle;
  cadr: ReturnType<typeof calculateCadrNeeds>;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 tabular-nums">
      <div>
        <p className="text-xs text-muted">{t.cadrRequiredLabel}</p>
        <p className="text-xl font-extrabold text-[var(--accent)]">{cadr.requiredCadrCfm} CFM</p>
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
  );
}

function AchAndPurifierRow({
  t,
  targetAch,
  purifierCadrCfm,
  onAchChange,
  onPurifierChange,
}: {
  t: TranslationBundle;
  targetAch: number;
  purifierCadrCfm: number;
  onAchChange: (next: number) => void;
  onPurifierChange: (next: number) => void;
}) {
  const achId = useId();
  const purifierId = useId();
  return (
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
          aria-valuetext={`${String(targetAch)} air changes per hour`}
          onChange={(e) => {
            onAchChange(Number(e.target.value));
          }}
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
          onChange={(e) => {
            onPurifierChange(Number(e.target.value) || 150);
          }}
          className="min-h-[44px] w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums"
        />
      </div>
    </div>
  );
}

function CadrCalculatorPanel({ t }: { t: TranslationBundle }) {
  const [dims, setDims] = useState({ lengthFt: 14, widthFt: 12, heightFt: 9 });
  const [targetAch, setTargetAch] = useState(4);
  const [purifierCadrCfm, setPurifierCadrCfm] = useState(220);
  const cadr = useMemo(
    () => calculateCadrNeeds({ ...dims, targetAch, purifierCadrCfm }),
    [dims, targetAch, purifierCadrCfm],
  );
  const updateDim = (key: 'lengthFt' | 'widthFt' | 'heightFt') => (val: number) => {
    setDims((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="surface-subtle space-y-4 p-4 lg:col-span-6">
      <h3 className="text-base font-extrabold">{t.cadrCalcTitle}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <DimensionInput
          label={t.cadrLengthLabel}
          value={dims.lengthFt}
          min={6}
          max={60}
          fallback={6}
          onChange={updateDim('lengthFt')}
        />
        <DimensionInput
          label={t.cadrWidthLabel}
          value={dims.widthFt}
          min={6}
          max={60}
          fallback={6}
          onChange={updateDim('widthFt')}
        />
        <DimensionInput
          label={t.cadrHeightLabel}
          value={dims.heightFt}
          min={7}
          max={18}
          fallback={8}
          onChange={updateDim('heightFt')}
        />
      </div>
      <AchAndPurifierRow
        t={t}
        targetAch={targetAch}
        purifierCadrCfm={purifierCadrCfm}
        onAchChange={setTargetAch}
        onPurifierChange={setPurifierCadrCfm}
      />
      <CadrStatsBox t={t} cadr={cadr} />
      <p className="text-[11px] text-muted">
        Formula: CADR (CFM) = (Room Volume ft³ × Target ACH) / 60; 90% decay = (V / CADR) × ln(10).
      </p>
    </div>
  );
}

function CorsiRosenthalPanel({ t, locale }: IndoorAirCenterProps) {
  const diyTotalInr = CORSI_ROSENTHAL_MATERIALS.reduce((sum, m) => sum + m.approxCostInr, 0);
  return (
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
          High-airflow DIY cube delivering ~350–500 CFM at roughly one-third commercial HEPA cost.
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
  );
}

/**
 * Interactive room CADR & clearance time calculator paired with DIY Corsi-Rosenthal
 * materials and transparent cost comparison.
 */
export function IndoorAirCenter({ t, locale }: IndoorAirCenterProps) {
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
        <CadrCalculatorPanel t={t} />
        <CorsiRosenthalPanel t={t} locale={locale} />
      </div>
    </section>
  );
}
