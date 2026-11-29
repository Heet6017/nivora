import { NBSP } from './aqi';
import { buildPlan, buildSwaps, type Plan } from './plan';
import { HouseholdSchema, toPlanProfile } from './schemas';
import { household, profile, snapshot } from '../test/fixtures';

const ids = (p: Plan) => p.actions.map((a) => a.id);

describe('buildPlan', () => {
  it('builds a smog-day plan around the afternoon window', () => {
    const plan = buildPlan(profile(), snapshot());
    expect(plan.category.key).toBe('very_poor');
    expect(plan.cleanestWindow?.start).toBe('2026-11-29T14:00');
    expect(ids(plan)).toEqual(
      expect.arrayContaining(['clean-window', 'exercise-window', 'commute-mask', 'kids-window']),
    );
    const window = plan.actions.find((a) => a.id === 'clean-window');
    // Worst hour 256 µg/m³ at 11 PM vs. a 2–4 PM average of 71: 72% less.
    expect(window?.impact).toBe(`72% less PM2.5 than at 11${NBSP}PM`);
  });

  it('moves exercise and play indoors when even the best hours are poor', () => {
    const plan = buildPlan(profile(), snapshot(Array<number>(24).fill(300)));
    expect(ids(plan)).toEqual(
      expect.arrayContaining(['exercise-indoors', 'kids-indoors', 'keep-shut']),
    );
    expect(ids(plan)).not.toContain('ventilate');
  });

  it('keeps people with asthma indoors on moderate days', () => {
    const plan = buildPlan(
      profile({ hasRespiratoryCondition: true }),
      snapshot(Array<number>(24).fill(75)),
    );
    expect(ids(plan)).toEqual(expect.arrayContaining(['exercise-indoors', 'health-medicines']));
  });

  it('adds an elder check on poor days', () => {
    expect(ids(buildPlan(profile({ hasElderly: true }), snapshot()))).toContain('health-elders');
  });

  it('skips commute and outdoor advice that does not apply', () => {
    const plan = buildPlan(
      profile({ commuteMode: 'none', outdoorExerciseMinutes: 0, hasChildren: false }),
      snapshot(),
    );
    const outdoor = ids(plan).filter((id) => id.startsWith('commute') || id.startsWith('exercise'));
    expect(outdoor).toEqual([]);
    expect(plan.swaps).toEqual([]);
  });

  it('tailors home advice to fuel and purifier', () => {
    const biomass = buildPlan(profile({ cookingFuel: 'biomass' }), snapshot());
    expect(ids(biomass)).toEqual(expect.arrayContaining(['cooking-biomass', 'diy-filter']));
    const purifier = buildPlan(profile({ hasPurifier: true }), snapshot());
    expect(ids(purifier)).toContain('purifier-bedroom');
  });

  it('advises car drivers to recirculate cabin air', () => {
    expect(ids(buildPlan(profile({ commuteMode: 'car' }), snapshot()))).toContain(
      'commute-recirculate',
    );
  });
});

describe('buildSwaps', () => {
  it('suggests metro over a two-wheeler with less smog and CO2', () => {
    const [best] = buildSwaps(profile({ commuteMode: 'two_wheeler', commuteKm: 8 }), 180);
    expect(best?.to).toBe('metro');
    expect(best?.exposureCutPct).toBeGreaterThan(0);
    expect(best?.co2SavedKgPerMonth).toBeGreaterThan(0);
  });

  it('offers walking only for short trips', () => {
    const long = buildSwaps(profile({ commuteMode: 'car', commuteKm: 10 }), 100);
    expect(long.map((s) => s.to)).not.toContain('walk');
  });

  it('returns at most two swaps', () => {
    const swaps = buildSwaps(profile({ commuteMode: 'car', commuteKm: 2 }), 100);
    expect(swaps.length).toBeLessThanOrEqual(2);
  });
});

describe('household schema', () => {
  it('rejects out-of-range input', () => {
    expect(HouseholdSchema.safeParse(household({ adults: 0 })).success).toBe(false);
    expect(
      HouseholdSchema.safeParse(household({ location: { name: 'X', latitude: 200, longitude: 0 } }))
        .success,
    ).toBe(false);
  });

  it('maps a household onto the plan engine profile', () => {
    const p = toPlanProfile(
      household({
        children: 0,
        elders: 2,
        conditions: { asthma: false, copd: false, heart: true, pregnancy: false, allergies: false },
      }),
    );
    expect(p).toMatchObject({
      hasChildren: false,
      hasElderly: true,
      hasRespiratoryCondition: true,
    });
  });
});
