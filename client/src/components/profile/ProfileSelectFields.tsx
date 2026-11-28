import type { BudgetLevel, CommuteMode, DwellingType, VentilationType } from '@airwise/shared';
import { OPTION_ACTIVE, OPTION_IDLE, type SubFieldProps } from './ProfileFieldsets.js';

const COMMUTE_KEYS: CommuteMode[] = ['walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler'];
const DWELLING_KEYS: DwellingType[] = ['apartment', 'independent_house'];
const VENTILATION_KEYS: VentilationType[] = [
  'well_ventilated',
  'cross_breeze',
  'drafty_gaps',
  'sealed_ac',
];
const BUDGET_KEYS: BudgetLevel[] = ['zero_cost', 'low', 'flexible'];

/** Form controls for primary commute transport mode and one-way distance in kilometers. */
export function CommuteFields({ t, profile, onChange }: SubFieldProps) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="commute-mode-select" className="mb-1.5 block text-sm font-bold">
          {t.commuteModeLabel}
        </label>
        <select
          id="commute-mode-select"
          name="commuteMode"
          value={profile.commuteMode}
          onChange={(e) => {
            const matched = COMMUTE_KEYS.find((k) => k === e.target.value);
            if (matched) onChange({ ...profile, commuteMode: matched });
          }}
          className="min-h-[48px] w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-primary)]"
        >
          {COMMUTE_KEYS.map((key) => (
            <option key={key} value={key}>
              {t.commuteOptions[key]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="commute-distance" className="text-sm font-bold">
            {t.commuteDistanceLabel}
          </label>
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-sm font-bold tabular-nums">
            {profile.commuteDistanceKm} km
          </span>
        </div>
        <input
          id="commute-distance"
          name="commuteDistanceKm"
          type="range"
          min={0}
          max={40}
          step={1}
          value={profile.commuteDistanceKm}
          aria-valuetext={`${String(profile.commuteDistanceKm)} kilometers`}
          onChange={(e) => {
            onChange({ ...profile, commuteDistanceKm: Number(e.target.value) });
          }}
          className="h-8 w-full cursor-pointer"
        />
      </div>
    </div>
  );
}

/** Form controls for residential dwelling type and window draft ventilation posture. */
export function HomeVentilationFields({ t, profile, onChange }: SubFieldProps) {
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-bold">{t.dwellingLabel}</legend>
        <div className="grid grid-cols-2 gap-2">
          {DWELLING_KEYS.map((key) => {
            const active = profile.homeType.dwelling === key;
            return (
              <label
                key={key}
                className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium ${
                  active ? OPTION_ACTIVE : OPTION_IDLE
                }`}
              >
                <input
                  type="radio"
                  name="dwelling"
                  value={key}
                  checked={active}
                  onChange={() => {
                    onChange({ ...profile, homeType: { ...profile.homeType, dwelling: key } });
                  }}
                  className="h-4 w-4 shrink-0"
                />
                <span>{t.dwellingOptions[key]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="ventilation-select" className="mb-1.5 block text-sm font-bold">
          {t.ventilationLabel}
        </label>
        <select
          id="ventilation-select"
          name="ventilation"
          value={profile.homeType.ventilation}
          onChange={(e) => {
            const matched = VENTILATION_KEYS.find((k) => k === e.target.value);
            if (matched)
              onChange({ ...profile, homeType: { ...profile.homeType, ventilation: matched } });
          }}
          className="min-h-[48px] w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 text-base text-[var(--text-primary)]"
        >
          {VENTILATION_KEYS.map((key) => (
            <option key={key} value={key}>
              {t.ventilationOptions[key]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** Form row combining HEPA air purifier ownership toggle and intervention budget radios. */
export function PurifierAndBudgetRow({ t, profile, onChange }: SubFieldProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
      <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 px-4 py-3">
        <input
          type="checkbox"
          name="hasAirPurifier"
          checked={profile.homeType.hasAirPurifier}
          onChange={(e) => {
            onChange({
              ...profile,
              homeType: { ...profile.homeType, hasAirPurifier: e.target.checked },
            });
          }}
          className="h-5 w-5 shrink-0"
        />
        <span className="text-sm font-semibold">{t.purifierLabel}</span>
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm font-bold">{t.budgetLabel}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {BUDGET_KEYS.map((key) => {
            const active = profile.budgetLevel === key;
            return (
              <label
                key={key}
                className={`flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm ${
                  active ? OPTION_ACTIVE : OPTION_IDLE
                }`}
              >
                <input
                  type="radio"
                  name="budgetLevel"
                  value={key}
                  checked={active}
                  onChange={() => {
                    onChange({ ...profile, budgetLevel: key });
                  }}
                  className="h-4 w-4 shrink-0"
                />
                <span>{t.budgetOptions[key]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
