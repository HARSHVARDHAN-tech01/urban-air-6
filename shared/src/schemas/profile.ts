import { z } from 'zod';

export const LocaleSchema = z.enum(['en', 'hi', 'es', 'ar']);

export const HouseholdTypeSchema = z.enum([
  'family_with_kids',
  'elderly_members',
  'students',
  'working_professionals',
  'community_rwa',
]);

export const HealthSensitivitySchema = z.enum(['asthma', 'allergies', 'respiratory_heart', 'none']);

export const CommuteModeSchema = z.enum(['walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler']);

export const DwellingTypeSchema = z.enum(['apartment', 'independent_house']);

export const VentilationTypeSchema = z.enum([
  'well_ventilated',
  'cross_breeze',
  'drafty_gaps',
  'sealed_ac',
]);

export const BudgetLevelSchema = z.enum(['zero_cost', 'low', 'flexible']);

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
