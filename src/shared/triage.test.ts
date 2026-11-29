import { SYMPTOMS, triage } from './triage';

describe('triage', () => {
  it('returns nothing until a symptom is chosen', () => {
    expect(triage([], false)).toBeNull();
    expect(triage(['not-a-symptom'], false)).toBeNull();
  });

  it('lets the most serious symptom decide', () => {
    expect(triage(['eyes', 'throat'], false)?.level).toBe('home');
    expect(triage(['eyes', 'wheeze'], false)?.level).toBe('doctor');
    expect(triage(['eyes', 'wheeze', 'blue-lips'], false)?.level).toBe('emergency');
  });

  it('points emergencies to 112 and 108', () => {
    const result = triage(['chest-pain'], false);
    expect(result?.title).toContain('112');
    expect(result?.steps[0]).toContain('108');
  });

  it('watches more closely when someone at home is vulnerable', () => {
    expect(triage(['headache'], true)?.title).toBe('Care at home, and watch closely');
    expect(triage(['headache'], true)?.steps.at(-1)).toContain('beyond a day');
  });

  it('has unique symptom ids across all three levels', () => {
    expect(new Set(SYMPTOMS.map((s) => s.id)).size).toBe(SYMPTOMS.length);
    expect(new Set(SYMPTOMS.map((s) => s.level))).toEqual(new Set(['emergency', 'doctor', 'home']));
  });
});
