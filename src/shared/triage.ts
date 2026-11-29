/**
 * Rule-based symptom triage for smog days. It sorts symptoms into "get help now", "call a doctor
 * today" or "care at home" using widely published red-flag signs. It does not diagnose.
 */

export type TriageLevel = 'emergency' | 'doctor' | 'home';

export interface Symptom {
  id: string;
  label: string;
  level: TriageLevel;
}

export const SYMPTOMS: readonly Symptom[] = [
  { id: 'breathless-rest', label: 'Breathless while resting or talking', level: 'emergency' },
  { id: 'chest-pain', label: 'Chest pain, pressure or tightness', level: 'emergency' },
  { id: 'blue-lips', label: 'Blue or grey lips or fingertips', level: 'emergency' },
  { id: 'confused', label: 'Confused, very drowsy or hard to wake', level: 'emergency' },
  { id: 'child-struggle', label: 'A child pulling in at the ribs to breathe', level: 'emergency' },
  { id: 'inhaler-more', label: 'Needing the reliever inhaler more than usual', level: 'doctor' },
  { id: 'wheeze', label: 'Wheezing that does not settle indoors', level: 'doctor' },
  { id: 'night-cough', label: 'A cough that wakes someone at night', level: 'doctor' },
  { id: 'fever-cough', label: 'Fever with a cough for over three days', level: 'doctor' },
  { id: 'palpitations', label: 'A racing or uneven heartbeat', level: 'doctor' },
  { id: 'eyes', label: 'Burning or watery eyes', level: 'home' },
  { id: 'throat', label: 'Scratchy throat or a mild cough', level: 'home' },
  { id: 'nose', label: 'Runny or blocked nose', level: 'home' },
  { id: 'headache', label: 'Headache or tiredness', level: 'home' },
];

export interface TriageResult {
  level: TriageLevel;
  title: string;
  steps: string[];
}

const RANK: Record<TriageLevel, number> = { home: 0, doctor: 1, emergency: 2 };

/**
 * The most serious level among the chosen symptoms decides the advice. `sensitive` is true when
 * someone at home has a lung or heart condition, is pregnant, very young or older.
 */
export function triage(symptomIds: string[], sensitive: boolean): TriageResult | null {
  const chosen = SYMPTOMS.filter((s) => symptomIds.includes(s.id));
  if (chosen.length === 0) return null;
  const level = chosen.reduce<TriageLevel>(
    (worst, s) => (RANK[s.level] > RANK[worst] ? s.level : worst),
    'home',
  );

  if (level === 'emergency') {
    return {
      level,
      title: 'Get help now: dial 112 or 108',
      steps: [
        'Call 112 or 108 for an ambulance. Stay on the line.',
        'Sit the person upright, loosen tight clothing and keep them calm.',
        'If they have a reliever inhaler, help them use it while you wait.',
        'Move them to the cleanest room and shut the windows.',
      ],
    };
  }
  if (level === 'doctor') {
    return {
      level,
      title: 'Call a doctor today',
      steps: [
        'Phone your doctor or a teleconsultation service and describe the symptoms.',
        'Follow any asthma or COPD action plan you already have.',
        'Keep the person indoors in a filtered room and avoid exertion.',
        'If it gets worse, or any emergency sign appears, dial 112.',
      ],
    };
  }
  return {
    level,
    title: sensitive ? 'Care at home, and watch closely' : 'Care at home',
    steps: [
      'Rinse eyes with clean water and gargle with warm salt water.',
      'Drink water often and rest in the cleanest room.',
      'Wear a well-fitted N95 if you must go out.',
      sensitive
        ? 'Because someone at home is more vulnerable, call a doctor if this lasts beyond a day.'
        : 'If symptoms last more than two days or get worse, call a doctor.',
    ],
  };
}
