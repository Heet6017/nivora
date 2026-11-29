import { addHour, type HourReading } from '../shared/aqi';
import type { AirSnapshot } from '../shared/plan';
import { DEFAULT_PROFILE, type Household, type Location, type Profile } from '../shared/schemas';

export const DELHI: Location = { name: 'Delhi', latitude: 28.65, longitude: 77.23 };

/** Hourly readings starting at `start`, one per value. */
export function makeHours(values: number[], start = '2026-11-29T00:00'): HourReading[] {
  let time = start;
  return values.map((pm25) => {
    const reading = { time, pm25, pm10: pm25 * 1.3 };
    time = addHour(time);
    return reading;
  });
}

/** A typical smog day: dirty night, a cleaner afternoon dip at 2–4 PM. */
export const SMOG_DAY = [
  220, 215, 210, 205, 200, 198, 190, 185, 170, 150, 130, 110, 95, 85, 70, 72, 90, 140, 180, 210,
  230, 245, 250, 256,
];

export function snapshot(values = SMOG_DAY, location = DELHI): AirSnapshot {
  const hours = makeHours(values);
  return {
    location,
    timezone: 'Asia/Kolkata',
    current: hours[0] as HourReading,
    hours,
    fetchedAt: '2026-11-29T00:30:00.000Z',
    source: { kind: 'model' },
  };
}

export const profile = (overrides: Partial<Profile> = {}): Profile => ({
  ...DEFAULT_PROFILE,
  ...overrides,
});

export const household = (overrides: Partial<Household> = {}): Household => ({
  location: DELHI,
  adults: 2,
  children: 1,
  elders: 0,
  conditions: { asthma: false, copd: false, heart: false, pregnancy: false, allergies: false },
  worksOutdoors: false,
  commuteMode: 'two_wheeler',
  commuteKm: 8,
  commuteDaysPerWeek: 5,
  outdoorExerciseMinutes: 30,
  exerciseTime: 'morning',
  hasPurifier: false,
  cookingFuel: 'lpg',
  usesIncense: false,
  anyoneSmokes: false,
  language: 'en',
  alerts: { cleanWindow: true, poorAir: true, dailySummary: false },
  ...overrides,
});
