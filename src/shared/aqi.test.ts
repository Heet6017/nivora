import {
  addHour,
  NBSP,
  categorize,
  findCleanestWindow,
  findWorstHour,
  formatHour,
  formatWindow,
  pm25ToAqi,
  pm10ToAqi,
  nationalAqi,
  categoryForAqi,
} from './aqi';
import { makeHours } from '../test/fixtures';

describe('categorize', () => {
  it.each([
    [0, 'good'],
    [30, 'good'],
    [30.1, 'satisfactory'],
    [60, 'satisfactory'],
    [75, 'moderate'],
    [91, 'poor'],
    [121, 'very_poor'],
    [250, 'very_poor'],
    [251, 'severe'],
    [999, 'severe'],
    [-5, 'good'],
  ])('puts %s µg/m³ in %s', (pm, key) => {
    expect(categorize(pm).key).toBe(key);
  });
});

describe('pm25ToAqi', () => {
  it('matches band edges', () => {
    expect(pm25ToAqi(0)).toBe(0);
    expect(pm25ToAqi(30)).toBe(50);
    expect(pm25ToAqi(60)).toBe(100);
    expect(pm25ToAqi(250)).toBe(400);
  });

  it('interpolates inside a band and caps at 500', () => {
    // Very poor band: 120–250 µg/m³ maps to 301–400.
    expect(pm25ToAqi(185)).toBe(351);
    expect(pm25ToAqi(2000)).toBe(500);
  });
});

describe('findCleanestWindow', () => {
  it('finds the lowest-average run inside waking hours', () => {
    const hours = makeHours([10, 10, 10, 10, 10, 10, 90, 80, 40, 30, 70, 90]);
    expect(findCleanestWindow(hours, 2)).toMatchObject({
      start: '2026-11-29T08:00',
      end: '2026-11-29T10:00',
      avgPm25: 35,
    });
  });

  it('ignores clean hours at night', () => {
    // Midnight to 5 AM is cleanest but falls outside 6 AM to 10 PM.
    const hours = makeHours([5, 5, 5, 5, 5, 5, 100, 120]);
    expect(findCleanestWindow(hours, 2)?.start).toBe('2026-11-29T06:00');
  });

  it('returns null when no waking run fits', () => {
    expect(findCleanestWindow(makeHours([50, 50, 50]), 2)).toBeNull();
    expect(findCleanestWindow(makeHours([50, 50]), 0)).toBeNull();
  });
});

describe('findWorstHour', () => {
  it('returns the highest reading, or null for no data', () => {
    expect(findWorstHour(makeHours([10, 300, 20]))?.pm25).toBe(300);
    expect(findWorstHour([])).toBeNull();
  });
});

describe('time helpers', () => {
  it('rolls over midnight and month ends', () => {
    expect(addHour('2026-11-29T23:00')).toBe('2026-11-30T00:00');
    expect(addHour('2026-11-30T23:00')).toBe('2026-12-01T00:00');
  });

  it('formats 12-hour times with a non-breaking space', () => {
    expect(formatHour('2026-11-29T00:00')).toBe(`12${NBSP}AM`);
    expect(formatHour('2026-11-29T12:00')).toBe(`12${NBSP}PM`);
    expect(formatHour('2026-11-29T16:00')).toBe(`4${NBSP}PM`);
    expect(formatWindow({ start: '2026-11-29T14:00', end: '2026-11-29T16:00' })).toBe(
      `2${NBSP}PM–4${NBSP}PM`,
    );
  });
});

describe('national AQI with PM10', () => {
  it('maps PM10 band edges', () => {
    expect(pm10ToAqi(50)).toBe(50);
    expect(pm10ToAqi(100)).toBe(100);
    expect(pm10ToAqi(250)).toBe(200);
    expect(pm10ToAqi(430)).toBe(400);
    expect(pm10ToAqi(5000)).toBe(500);
  });

  it('takes the higher sub-index and names the pollutant', () => {
    expect(nationalAqi(40, 300)).toMatchObject({ aqi: 251, dominant: 'PM10' });
    expect(nationalAqi(86, 76).category.key).toBe('moderate');
    expect(nationalAqi(86, 76).dominant).toBe('PM2.5');
  });

  it('categorises by AQI value', () => {
    expect(categoryForAqi(187).key).toBe('moderate');
    expect(categoryForAqi(401).key).toBe('severe');
  });
});
