import type { CommuteMode } from './schemas.js';

/**
 * Planning estimates, not measurements. Values sit inside ranges commonly
 * reported in commuter-exposure and transport-emission studies; the README
 * lists them. They are used to compare options, never as medical figures.
 */
export interface ModeProfile {
  label: string;
  speedKmh: number;
  /** PM2.5 the traveller meets, relative to the ambient reading. */
  exposureFactor: number;
  /** Breathing rate relative to sitting still. */
  breathingFactor: number;
  /** Tailpipe + grid CO₂ per passenger-km, grams. */
  co2GramsPerKm: number;
}

export const MODES: Record<CommuteMode, ModeProfile> = {
  none: {
    label: 'Work from home',
    speedKmh: 1,
    exposureFactor: 0,
    breathingFactor: 0,
    co2GramsPerKm: 0,
  },
  walk: { label: 'Walk', speedKmh: 5, exposureFactor: 1, breathingFactor: 2, co2GramsPerKm: 0 },
  cycle: { label: 'Cycle', speedKmh: 14, exposureFactor: 1, breathingFactor: 3, co2GramsPerKm: 0 },
  two_wheeler: {
    label: 'Two-wheeler',
    speedKmh: 28,
    exposureFactor: 1.2,
    breathingFactor: 1.2,
    co2GramsPerKm: 45,
  },
  auto: {
    label: 'Auto-rickshaw',
    speedKmh: 22,
    exposureFactor: 1.2,
    breathingFactor: 1,
    co2GramsPerKm: 60,
  },
  car: { label: 'Car', speedKmh: 24, exposureFactor: 0.6, breathingFactor: 1, co2GramsPerKm: 150 },
  bus: { label: 'Bus', speedKmh: 16, exposureFactor: 0.9, breathingFactor: 1, co2GramsPerKm: 30 },
  metro: {
    label: 'Metro',
    speedKmh: 32,
    exposureFactor: 0.6,
    breathingFactor: 1,
    co2GramsPerKm: 25,
  },
};

/** Modes where the traveller breathes street air directly. */
export const OPEN_AIR_MODES: readonly CommuteMode[] = ['walk', 'cycle', 'two_wheeler', 'auto'];

/** A well-fitted N95 cuts inhaled PM2.5 by roughly 70% in real use. */
export const N95_FACTOR = 0.3;
/** Indoor PM2.5 relative to outdoors in a closed home. */
export const INDOOR_CLOSED_FACTOR = 0.7;
/** Indoor PM2.5 relative to outdoors in a closed room with a running purifier. */
export const INDOOR_PURIFIER_FACTOR = 0.3;

export const WEEKS_PER_MONTH = 52 / 12;

export function tripMinutes(mode: CommuteMode, km: number): number {
  if (mode === 'none') return 0;
  return Math.round((km / MODES[mode].speedKmh) * 60);
}

/** Relative inhaled dose for one one-way trip: concentration × exposure × breathing × hours. */
export function commuteDose(mode: CommuteMode, km: number, pm25: number): number {
  const m = MODES[mode];
  if (mode === 'none' || km <= 0) return 0;
  return pm25 * m.exposureFactor * m.breathingFactor * (km / m.speedKmh);
}

/** Percentage drop from `before` to `after`. Negative means an increase. */
export function percentChange(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round((1 - after / before) * 100);
}

/** Round-trip commute CO₂ per month, kg, one decimal. */
export function monthlyCo2Kg(mode: CommuteMode, km: number, daysPerWeek: number): number {
  const grams = MODES[mode].co2GramsPerKm * km * 2 * daysPerWeek * WEEKS_PER_MONTH;
  return Math.round(grams / 100) / 10;
}

/** Air changes per hour a bedroom purifier should deliver on smog days. */
export const TARGET_ACH = 5;
export const CFM_TO_M3H = 1.699;

/** Room volume in cubic feet. */
const volume = (lengthFt: number, widthFt: number, heightFt: number) =>
  lengthFt * widthFt * heightFt;

/** Clean air delivery rate needed for TARGET_ACH, rounded up to the next 10 CFM. */
export function requiredCadrCfm(lengthFt: number, widthFt: number, heightFt = 10): number {
  return Math.ceil((volume(lengthFt, widthFt, heightFt) * TARGET_ACH) / 60 / 10) * 10;
}

/**
 * Minutes for a purifier to remove a share of the particles in a closed, well-mixed room
 * (exponential decay at the purifier's air-change rate).
 */
export function minutesToClear(
  cadrCfm: number,
  lengthFt: number,
  widthFt: number,
  heightFt = 10,
  share = 0.9,
): number {
  const airChangesPerHour = (cadrCfm * 60) / volume(lengthFt, widthFt, heightFt);
  return Math.round((-Math.log(1 - share) / airChangesPerHour) * 60);
}
