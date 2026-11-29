/**
 * Air quality categories follow India's National AQI (CPCB) breakpoints for
 * 24-hour PM2.5, the pollutant that drives winter smog in North Indian cities.
 */

export type CategoryKey = 'good' | 'satisfactory' | 'moderate' | 'poor' | 'very_poor' | 'severe';

export interface Category {
  key: CategoryKey;
  label: string;
  /** Inclusive PM2.5 range in µg/m³. */
  pmLow: number;
  pmHigh: number;
  aqiLow: number;
  aqiHigh: number;
  /** Severity rank, 0 (good) to 5 (severe). */
  rank: number;
  advice: string;
}

export const CATEGORIES: readonly Category[] = [
  {
    key: 'good',
    label: 'Good',
    pmLow: 0,
    pmHigh: 30,
    aqiLow: 0,
    aqiHigh: 50,
    rank: 0,
    advice: 'Air is clean. A good time to air out the house.',
  },
  {
    key: 'satisfactory',
    label: 'Satisfactory',
    pmLow: 30,
    pmHigh: 60,
    aqiLow: 51,
    aqiHigh: 100,
    rank: 1,
    advice: 'Fine for most people. Sensitive groups can stay active outdoors.',
  },
  {
    key: 'moderate',
    label: 'Moderate',
    pmLow: 60,
    pmHigh: 90,
    aqiLow: 101,
    aqiHigh: 200,
    rank: 2,
    advice: 'Children, elders and people with asthma should cut long outdoor effort.',
  },
  {
    key: 'poor',
    label: 'Poor',
    pmLow: 90,
    pmHigh: 120,
    aqiLow: 201,
    aqiHigh: 300,
    rank: 3,
    advice: 'Most people feel it on long exposure. Move exercise indoors.',
  },
  {
    key: 'very_poor',
    label: 'Very poor',
    pmLow: 120,
    pmHigh: 250,
    aqiLow: 301,
    aqiHigh: 400,
    rank: 4,
    advice: 'Breathing problems on long exposure. Wear an N95 outdoors.',
  },
  {
    key: 'severe',
    label: 'Severe',
    pmLow: 250,
    pmHigh: 500,
    aqiLow: 401,
    aqiHigh: 500,
    rank: 5,
    advice: 'Affects healthy people too. Stay indoors with windows shut.',
  },
];

export function categorize(pm25: number): Category {
  const value = Math.max(0, pm25);
  // Ranges share edges; a value on an edge belongs to the lower category.
  const match = CATEGORIES.find((c) => value <= c.pmHigh);
  return match ?? (CATEGORIES[CATEGORIES.length - 1] as Category);
}

/** Linear interpolation of the PM2.5 sub-index, capped at 500. */
export function pm25ToAqi(pm25: number): number {
  const c = categorize(pm25);
  const value = Math.min(Math.max(0, pm25), c.pmHigh);
  const ratio = c.pmHigh === c.pmLow ? 0 : (value - c.pmLow) / (c.pmHigh - c.pmLow);
  return Math.round(c.aqiLow + ratio * (c.aqiHigh - c.aqiLow));
}

/** Upper PM10 bound (µg/m³, 24-hour) of each category, same order as CATEGORIES. */
const PM10_HIGHS = [50, 100, 250, 350, 430, 600] as const;

export function pm10ToAqi(pm10: number): number {
  const value = Math.max(0, pm10);
  const found = PM10_HIGHS.findIndex((high) => value <= high);
  const i = found < 0 ? PM10_HIGHS.length - 1 : found;
  const c = CATEGORIES[i] as Category;
  const low = i === 0 ? 0 : (PM10_HIGHS[i - 1] as number);
  const high = PM10_HIGHS[i] as number;
  const ratio = (Math.min(value, high) - low) / (high - low);
  return Math.round(c.aqiLow + ratio * (c.aqiHigh - c.aqiLow));
}

export function categoryForAqi(aqi: number): Category {
  return (
    CATEGORIES.find((c) => aqi <= c.aqiHigh) ?? (CATEGORIES[CATEGORIES.length - 1] as Category)
  );
}

export interface AqiResult {
  aqi: number;
  category: Category;
  dominant: 'PM2.5' | 'PM10';
}

/** National AQI from particulates: the higher of the PM2.5 and PM10 sub-indices, as CPCB reports it. */
export function nationalAqi(pm25: number, pm10: number): AqiResult {
  const fromPm25 = pm25ToAqi(pm25);
  const fromPm10 = pm10ToAqi(pm10);
  const aqi = Math.max(fromPm25, fromPm10);
  return { aqi, category: categoryForAqi(aqi), dominant: fromPm10 > fromPm25 ? 'PM10' : 'PM2.5' };
}

export interface HourReading {
  /** Local ISO time without zone, e.g. "2026-11-29T06:00". */
  time: string;
  pm25: number;
  pm10: number;
}

export interface TimeWindow {
  startIndex: number;
  /** Exclusive. */
  endIndex: number;
  start: string;
  end: string;
  avgPm25: number;
}

/** Keeps "4 PM" on one line. */
export const NBSP = String.fromCharCode(160);

export function hourOf(time: string): number {
  return Number(time.slice(11, 13));
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Finds the run of `length` consecutive waking hours (fromHour to toHour local)
 * with the lowest mean PM2.5. Returns null when no such run exists.
 */
export function findCleanestWindow(
  hours: readonly HourReading[],
  length: number,
  fromHour = 6,
  toHour = 22,
): TimeWindow | null {
  if (length < 1) return null;
  let best: TimeWindow | null = null;
  for (let i = 0; i + length <= hours.length; i++) {
    const run = hours.slice(i, i + length);
    const awake = run.every((h) => hourOf(h.time) >= fromHour && hourOf(h.time) < toHour);
    if (!awake) continue;
    const avgPm25 = average(run.map((h) => h.pm25));
    if (!best || avgPm25 < best.avgPm25) {
      const last = run[run.length - 1] as HourReading;
      best = {
        startIndex: i,
        endIndex: i + length,
        start: run[0]?.time ?? last.time,
        end: addHour(last.time),
        avgPm25,
      };
    }
  }
  return best;
}

export function findWorstHour(hours: readonly HourReading[]): HourReading | null {
  return hours.reduce<HourReading | null>((w, h) => (!w || h.pm25 > w.pm25 ? h : w), null);
}

/** "2026-11-29T23:00" -> "2026-11-30T00:00" (UTC math is safe: no zone in the string). */
export function addHour(time: string): string {
  const d = new Date(`${time}:00Z`);
  d.setUTCHours(d.getUTCHours() + 1);
  return d.toISOString().slice(0, 16);
}

/** "2026-11-29T16:00" -> "4 PM" */
export function formatHour(time: string): string {
  const h = hourOf(time);
  const suffix = h < 12 ? 'AM' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${NBSP}${suffix}`;
}

export function formatWindow(w: Pick<TimeWindow, 'start' | 'end'>): string {
  return `${formatHour(w.start)}–${formatHour(w.end)}`;
}
