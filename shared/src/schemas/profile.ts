import { z } from 'zod';

/** Zod validator for supported UI locale codes. */
export const LocaleSchema = z.enum(['en', 'hi', 'es', 'ar']);

/** Zod validator for household composition categories. */
export const HouseholdTypeSchema = z.enum([
  'family_with_kids',
  'elderly_members',
  'students',
  'working_professionals',
  'community_rwa',
]);

/** Zod validator for respiratory/cardiovascular household sensitivity flags. */
export const HealthSensitivitySchema = z.enum(['asthma', 'allergies', 'respiratory_heart', 'none']);

/** Zod validator for primary commute transport mode. */
export const CommuteModeSchema = z.enum(['walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler']);

/** Zod validator for residential dwelling type. */
export const DwellingTypeSchema = z.enum(['apartment', 'independent_house']);

/** Zod validator for home window and draft ventilation profile. */
export const VentilationTypeSchema = z.enum([
  'well_ventilated',
  'cross_breeze',
  'drafty_gaps',
  'sealed_ac',
]);

/** Zod validator for household intervention budget preference. */
export const BudgetLevelSchema = z.enum(['zero_cost', 'low', 'flexible']);

/** Strict Zod validator for persisted and submitted household profile settings. */
export const UserProfileSchema = z
  .object({
    householdType: HouseholdTypeSchema,
    healthSensitivities: z.array(HealthSensitivitySchema).min(1).max(4),
    commuteMode: CommuteModeSchema,
    commuteDistanceKm: z.number().min(0).max(150).default(8),
    homeType: z
      .object({
        dwelling: DwellingTypeSchema,
        ventilation: VentilationTypeSchema,
        hasAirPurifier: z.boolean(),
      })
      .strict(),
    budgetLevel: BudgetLevelSchema,
    locale: LocaleSchema.default('en'),
  })
  .strict();
