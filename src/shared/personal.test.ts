import { CATEGORIES } from './aqi';
import { buildPlan } from './plan';
import { buildHealthTips, buildNotifications, rankTips, TIPS } from './personal';
import { toPlanProfile } from './schemas';
import { household, snapshot } from '../test/fixtures';

const poor = CATEGORIES[3]!;
const good = CATEGORIES[0]!;
const ids = (tips: { id: string }[]) => tips.map((t) => t.id);

describe('buildHealthTips', () => {
  it('covers each condition in the household', () => {
    const tips = buildHealthTips(
      household({
        children: 2,
        elders: 1,
        worksOutdoors: true,
        anyoneSmokes: true,
        conditions: { asthma: true, copd: false, heart: true, pregnancy: true, allergies: true },
      }),
      poor,
    );
    expect(ids(tips)).toEqual([
      'lungs-plan',
      'heart-effort',
      'pregnancy-exposure',
      'allergy-rinse',
      'kids-lungs',
      'elders-watch',
      'outdoor-work',
      'smoke-outside',
      'symptoms',
    ]);
  });

  it('always includes when to get help, and scales advice to the day', () => {
    const none = household({ children: 0 });
    expect(ids(buildHealthTips(none, good))).toEqual(['symptoms']);
    const asthma = household({
      conditions: { asthma: true, copd: false, heart: false, pregnancy: false, allergies: false },
    });
    const onPoor = buildHealthTips(asthma, poor).find((t) => t.id === 'lungs-plan');
    const onGood = buildHealthTips(asthma, good).find((t) => t.id === 'lungs-plan');
    expect(onPoor?.body).not.toBe(onGood?.body);
  });
});

describe('rankTips', () => {
  it('puts the most relevant tips first', () => {
    expect(rankTips(household({ cookingFuel: 'biomass' }))[0]?.id).toBe('clean-fuel');
    expect(rankTips(household({ usesIncense: true, exerciseTime: 'flexible' }))[0]?.id).toBe(
      'incense',
    );
  });

  it('keeps every tip and unique ids', () => {
    expect(rankTips(household())).toHaveLength(TIPS.length);
    expect(new Set(ids([...TIPS])).size).toBe(TIPS.length);
  });
});

describe('buildNotifications', () => {
  const plan = buildPlan(toPlanProfile(household()), snapshot());

  it('follows the alert settings', () => {
    const all = buildNotifications(
      household({ alerts: { cleanWindow: true, poorAir: true, dailySummary: true } }),
      plan,
    );
    expect(all.map((n) => n.kind)).toEqual(['clean-window', 'poor-air', 'daily-summary']);
    const none = buildNotifications(
      household({ alerts: { cleanWindow: false, poorAir: false, dailySummary: false } }),
      plan,
    );
    expect(none).toEqual([]);
  });

  it('names the city and window', () => {
    const [first] = buildNotifications(household(), plan);
    expect(first?.title).toContain('Cleanest air today');
    expect(first?.body).toContain('Delhi');
  });
});
