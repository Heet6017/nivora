import {
  commuteDose,
  minutesToClear,
  monthlyCo2Kg,
  percentChange,
  requiredCadrCfm,
  tripMinutes,
} from './impact';

describe('impact model', () => {
  it('gives no dose or trip time without a commute', () => {
    expect(commuteDose('none', 10, 200)).toBe(0);
    expect(commuteDose('metro', 0, 200)).toBe(0);
    expect(tripMinutes('none', 10)).toBe(0);
  });

  it('scales dose with concentration', () => {
    expect(commuteDose('cycle', 7, 200)).toBeCloseTo(2 * commuteDose('cycle', 7, 100));
  });

  it('rates an enclosed metro below an open two-wheeler', () => {
    expect(commuteDose('metro', 8, 200)).toBeLessThan(commuteDose('two_wheeler', 8, 200));
  });

  it('computes signed percentage change', () => {
    expect(percentChange(100, 30)).toBe(70);
    expect(percentChange(100, 120)).toBe(-20);
    expect(percentChange(0, 10)).toBe(0);
  });

  it('computes monthly round-trip CO2', () => {
    // 150 g/km × 10 km × 2 × 5 days × 52/12 weeks = 65 kg
    expect(monthlyCo2Kg('car', 10, 5)).toBe(65);
    expect(monthlyCo2Kg('walk', 10, 5)).toBe(0);
  });
});

describe('purifier sizing', () => {
  it('sizes CADR for five air changes an hour', () => {
    // 12 x 10 x 10 ft = 1200 cubic feet; x 5 / 60 = 100 CFM.
    expect(requiredCadrCfm(12, 10)).toBe(100);
    expect(requiredCadrCfm(14, 12, 9)).toBe(130);
  });

  it('estimates time to clear 90% of particles', () => {
    // 100 CFM in 1200 cubic feet is 5 air changes an hour: ln(10) / 5 h = 27.6 min.
    expect(minutesToClear(100, 12, 10)).toBe(28);
    expect(minutesToClear(200, 12, 10)).toBe(14);
  });
});
