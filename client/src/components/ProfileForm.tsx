import type { FormEvent } from 'react';
import type {
  BudgetLevel,
  CommuteMode,
  DwellingType,
  HealthSensitivity,
  HouseholdType,
  TranslationBundle,
  UserProfile,
  VentilationType,
} from '@airwise/shared';
import { Sparkles } from 'lucide-react';

interface ProfileFormProps {
  t: TranslationBundle;
  profile: UserProfile;
  onChange: (next: UserProfile) => void;
  onSubmit: () => void;
  isGenerating: boolean;
  disabled: boolean;
}

const HOUSEHOLD_KEYS: HouseholdType[] = [
  'family_with_kids',
  'elderly_members',
  'students',
  'working_professionals',
  'community_rwa',
];

const SENSITIVITY_KEYS: HealthSensitivity[] = ['asthma', 'allergies', 'respiratory_heart', 'none'];

const COMMUTE_KEYS: CommuteMode[] = ['walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler'];

const DWELLING_KEYS: DwellingType[] = ['apartment', 'independent_house'];

const VENTILATION_KEYS: VentilationType[] = [
  'well_ventilated',
  'cross_breeze',
  'drafty_gaps',
  'sealed_ac',
];

const BUDGET_KEYS: BudgetLevel[] = ['zero_cost', 'low', 'flexible'];

export function ProfileForm({
  t,
  profile,
  onChange,
  onSubmit,
  isGenerating,
  disabled,
}: ProfileFormProps) {
  function toggleSensitivity(item: HealthSensitivity) {
    if (item === 'none') {
      onChange({ ...profile, healthSensitivities: ['none'] });
      return;
    }
    const withoutNone = profile.healthSensitivities.filter((s) => s !== 'none');
    const exists = withoutNone.includes(item);
    const next = exists ? withoutNone.filter((s) => s !== item) : [...withoutNone, item];
    onChange({
      ...profile,
      healthSensitivities: next.length > 0 ? next : ['none'],
    });
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit();
  }

  return (
    <section aria-labelledby="profile-form-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div className="mb-5">
        <h2 id="profile-form-heading" className="text-xl font-extrabold">
          {t.profileHeading}
        </h2>
        <p className="mt-1 text-sm text-muted">{t.profileSubtitle}</p>
      </div>

      <form
        onSubmit={handleFormSubmit}
        aria-labelledby="profile-form-heading"
        className="space-y-6"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Household Type */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-bold">{t.householdLabel}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {HOUSEHOLD_KEYS.map((key) => (
                <label
                  key={key}
                  className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                    profile.householdType === key
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10 font-bold'
                      : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="householdType"
                    value={key}
                    checked={profile.householdType === key}
                    onChange={() => onChange({ ...profile, householdType: key })}
                    className="h-4 w-4 shrink-0"
                  />
                  <span>{t.householdOptions[key]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Health Sensitivities */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-bold">{t.sensitivitiesLabel}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SENSITIVITY_KEYS.map((key) => {
                const checked = profile.healthSensitivities.includes(key);
                return (
                  <label
                    key={key}
                    className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent)]/10 font-bold'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="healthSensitivities"
                      value={key}
                      checked={checked}
                      onChange={() => toggleSensitivity(key)}
                      className="h-4 w-4 shrink-0"
                    />
                    <span>{t.sensitivityOptions[key]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Commute Mode & Distance */}
          <div className="space-y-4">
            <div>
              <label htmlFor="commute-mode-select" className="mb-1.5 block text-sm font-bold">
                {t.commuteModeLabel}
              </label>
              <select
                id="commute-mode-select"
                name="commuteMode"
                value={profile.commuteMode}
                onChange={(e) =>
                  onChange({ ...profile, commuteMode: e.target.value as CommuteMode })
                }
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
                aria-valuetext={`${profile.commuteDistanceKm} kilometers`}
                onChange={(e) =>
                  onChange({ ...profile, commuteDistanceKm: Number(e.target.value) })
                }
                className="h-8 w-full cursor-pointer"
              />
            </div>
          </div>

          {/* Home Type & Ventilation */}
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-bold">{t.dwellingLabel}</legend>
              <div className="grid grid-cols-2 gap-2">
                {DWELLING_KEYS.map((key) => (
                  <label
                    key={key}
                    className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium ${
                      profile.homeType.dwelling === key
                        ? 'border-[var(--accent)] bg-[var(--accent)]/10 font-bold'
                        : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="dwelling"
                      value={key}
                      checked={profile.homeType.dwelling === key}
                      onChange={() =>
                        onChange({
                          ...profile,
                          homeType: { ...profile.homeType, dwelling: key },
                        })
                      }
                      className="h-4 w-4 shrink-0"
                    />
                    <span>{t.dwellingOptions[key]}</span>
                  </label>
                ))}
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
                onChange={(e) =>
                  onChange({
                    ...profile,
                    homeType: {
                      ...profile.homeType,
                      ventilation: e.target.value as VentilationType,
                    },
                  })
                }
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
        </div>

        {/* Purifier & Budget */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 px-4 py-3">
            <input
              type="checkbox"
              name="hasAirPurifier"
              checked={profile.homeType.hasAirPurifier}
              onChange={(e) =>
                onChange({
                  ...profile,
                  homeType: { ...profile.homeType, hasAirPurifier: e.target.checked },
                })
              }
              className="h-5 w-5 shrink-0"
            />
            <span className="text-sm font-semibold">{t.purifierLabel}</span>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">{t.budgetLabel}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {BUDGET_KEYS.map((key) => (
                <label
                  key={key}
                  className={`flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-sm ${
                    profile.budgetLevel === key
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10 font-bold'
                      : 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="budgetLevel"
                    value={key}
                    checked={profile.budgetLevel === key}
                    onChange={() => onChange({ ...profile, budgetLevel: key })}
                    className="h-4 w-4 shrink-0"
                  />
                  <span>{t.budgetOptions[key]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isGenerating || disabled}
            className="btn-primary inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-6 text-base shadow-sm disabled:opacity-60 sm:w-auto"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>{isGenerating ? t.generatingPlanBtn : t.generatePlanBtn}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
