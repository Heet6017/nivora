import { z } from 'zod';

export const COMMUTE_MODES = [
  'none',
  'walk',
  'cycle',
  'two_wheeler',
  'auto',
  'car',
  'bus',
  'metro',
] as const;
export const COOKING_FUELS = ['lpg', 'induction', 'biomass'] as const;
export const LANGUAGES = ['en', 'hi'] as const;

export type CommuteMode = (typeof COMMUTE_MODES)[number];
export type CookingFuel = (typeof COOKING_FUELS)[number];
export type Language = (typeof LANGUAGES)[number];

export const ProfileSchema = z.object({
  commuteMode: z.enum(COMMUTE_MODES),
  /** One-way commute distance in km. */
  commuteKm: z.number().min(0).max(100),
  commuteDaysPerWeek: z.number().int().min(0).max(7),
  outdoorExerciseMinutes: z.number().int().min(0).max(240),
  hasChildren: z.boolean(),
  hasElderly: z.boolean(),
  hasRespiratoryCondition: z.boolean(),
  hasPurifier: z.boolean(),
  cookingFuel: z.enum(COOKING_FUELS),
  language: z.enum(LANGUAGES),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const LocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  name: z.string().trim().min(1).max(120),
});
export type Location = z.infer<typeof LocationSchema>;

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  text: z.string().trim().min(1).max(2000),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatPostSchema = z.object({ text: z.string().trim().min(1).max(1000) });

export const GeocodeQuerySchema = z.object({
  q: z.string().trim().min(2).max(80),
});

export const AirQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().trim().min(1).max(120),
});

export const EXERCISE_TIMES = ['morning', 'evening', 'flexible'] as const;

/** Everything onboarding asks. Stored per user and used to personalise every screen. */
export const HouseholdSchema = z.object({
  location: LocationSchema,
  adults: z.number().int().min(1).max(12),
  children: z.number().int().min(0).max(10),
  elders: z.number().int().min(0).max(10),
  conditions: z.object({
    asthma: z.boolean(),
    copd: z.boolean(),
    heart: z.boolean(),
    pregnancy: z.boolean(),
    allergies: z.boolean(),
  }),
  worksOutdoors: z.boolean(),
  commuteMode: z.enum(COMMUTE_MODES),
  commuteKm: z.number().min(0).max(100),
  commuteDaysPerWeek: z.number().int().min(0).max(7),
  outdoorExerciseMinutes: z.number().int().min(0).max(240),
  exerciseTime: z.enum(EXERCISE_TIMES),
  hasPurifier: z.boolean(),
  cookingFuel: z.enum(COOKING_FUELS),
  usesIncense: z.boolean(),
  anyoneSmokes: z.boolean(),
  language: z.enum(LANGUAGES),
  alerts: z.object({
    cleanWindow: z.boolean(),
    poorAir: z.boolean(),
    dailySummary: z.boolean(),
  }),
});
export type Household = z.infer<typeof HouseholdSchema>;

export const DEFAULT_PROFILE: Profile = {
  commuteMode: 'two_wheeler',
  commuteKm: 8,
  commuteDaysPerWeek: 5,
  outdoorExerciseMinutes: 30,
  hasChildren: true,
  hasElderly: false,
  hasRespiratoryCondition: false,
  hasPurifier: false,
  cookingFuel: 'lpg',
  language: 'en',
};

/** The subset the plan engine needs. */
export function toPlanProfile(h: Household): Profile {
  const c = h.conditions;
  return {
    commuteMode: h.commuteMode,
    commuteKm: h.commuteKm,
    commuteDaysPerWeek: h.commuteDaysPerWeek,
    outdoorExerciseMinutes: h.outdoorExerciseMinutes,
    hasChildren: h.children > 0,
    hasElderly: h.elders > 0,
    hasRespiratoryCondition: c.asthma || c.copd || c.heart,
    hasPurifier: h.hasPurifier,
    cookingFuel: h.cookingFuel,
    language: h.language,
  };
}

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const SignupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email,
  password: z.string().min(8).max(200),
});

export const LoginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const SUPPORT_TOPICS = ['account', 'air-data', 'assistant', 'bug', 'idea'] as const;

export const SupportSchema = z.object({
  topic: z.enum(SUPPORT_TOPICS),
  message: z.string().trim().min(10).max(2000),
});

export const CheckSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  actionId: z.string().min(1).max(60),
  done: z.boolean(),
});
