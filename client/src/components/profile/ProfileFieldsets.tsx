import type {
  HealthSensitivity,
  HouseholdType,
  TranslationBundle,
  UserProfile,
} from '@airwise/shared';

const HOUSEHOLD_KEYS: HouseholdType[] = [
  'family_with_kids',
  'elderly_members',
  'students',
  'working_professionals',
  'community_rwa',
];
const SENSITIVITY_KEYS: HealthSensitivity[] = ['asthma', 'allergies', 'respiratory_heart', 'none'];

/** Shared highlighted pill styling class for selected profile radio and checkbox options. */
export const OPTION_ACTIVE = 'border-[var(--accent)] bg-[var(--accent)]/10 font-bold';
/** Shared default border styling class for unselected profile options. */
export const OPTION_IDLE = 'border-[var(--border-color)] hover:bg-[var(--bg-subtle)]/50';

/** Shared props interface passed to profile fieldset subcomponents. */
export interface SubFieldProps {
  t: TranslationBundle;
  profile: UserProfile;
  onChange: (next: UserProfile) => void;
}

/** Accessible radio fieldset for selecting household archetype. */
export function HouseholdRadioFieldset({ t, profile, onChange }: SubFieldProps) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="text-sm font-bold">{t.householdLabel}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {HOUSEHOLD_KEYS.map((key) => {
          const active = profile.householdType === key;
          return (
            <label
              key={key}
              className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                active ? OPTION_ACTIVE : OPTION_IDLE
              }`}
            >
              <input
                type="radio"
                name="householdType"
                value={key}
                checked={active}
                onChange={() => {
                  onChange({ ...profile, householdType: key });
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{t.householdOptions[key]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Multi-select checkbox fieldset for respiratory and cardiovascular sensitivities. */
export function SensitivityCheckboxFieldset({
  t,
  selected,
  onToggle,
}: {
  t: TranslationBundle;
  selected: HealthSensitivity[];
  onToggle: (item: HealthSensitivity) => void;
}) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="text-sm font-bold">{t.sensitivitiesLabel}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SENSITIVITY_KEYS.map((key) => {
          const checked = selected.includes(key);
          return (
            <label
              key={key}
              className={`flex min-h-[46px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                checked ? OPTION_ACTIVE : OPTION_IDLE
              }`}
            >
              <input
                type="checkbox"
                name="healthSensitivities"
                value={key}
                checked={checked}
                onChange={() => {
                  onToggle(key);
                }}
                className="h-4 w-4 shrink-0"
              />
              <span>{t.sensitivityOptions[key]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
