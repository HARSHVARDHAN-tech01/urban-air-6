import type { SyntheticEvent } from 'react';
import type { HealthSensitivity, TranslationBundle, UserProfile } from '@airwise/shared';
import { Sparkles } from 'lucide-react';
import { HouseholdRadioFieldset, SensitivityCheckboxFieldset } from './profile/ProfileFieldsets.js';
import {
  CommuteFields,
  HomeVentilationFields,
  PurifierAndBudgetRow,
} from './profile/ProfileSelectFields.js';

interface ProfileFormProps {
  t: TranslationBundle;
  profile: UserProfile;
  onChange: (next: UserProfile) => void;
  onSubmit: () => void;
  isGenerating: boolean;
  disabled: boolean;
}

function toggleSensitivitySelection(
  current: HealthSensitivity[],
  item: HealthSensitivity,
): HealthSensitivity[] {
  if (item === 'none') return ['none'];
  const withoutNone = current.filter((s) => s !== 'none');
  const next = withoutNone.includes(item)
    ? withoutNone.filter((s) => s !== item)
    : [...withoutNone, item];
  return next.length > 0 ? next : ['none'];
}

/** Household composition, sensitivity, commute, ventilation, and budget personalization form. */
export function ProfileForm({
  t,
  profile,
  onChange,
  onSubmit,
  isGenerating,
  disabled,
}: ProfileFormProps) {
  const handleFormSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };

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
          <HouseholdRadioFieldset t={t} profile={profile} onChange={onChange} />
          <SensitivityCheckboxFieldset
            t={t}
            selected={profile.healthSensitivities}
            onToggle={(item) => {
              onChange({
                ...profile,
                healthSensitivities: toggleSensitivitySelection(profile.healthSensitivities, item),
              });
            }}
          />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <CommuteFields t={t} profile={profile} onChange={onChange} />
          <HomeVentilationFields t={t} profile={profile} onChange={onChange} />
        </div>
        <PurifierAndBudgetRow t={t} profile={profile} onChange={onChange} />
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
