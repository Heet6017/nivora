import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { HouseholdSchema } from '../../shared/schemas';
import {
  EMPTY_DRAFT,
  HomeSection,
  PeopleSection,
  PlaceSection,
  PreferencesSection,
  RoutineSection,
  type Draft,
  type SectionProps,
} from '../components/HouseholdFields';
import { Loading } from '../components/Loading';
import { Logo } from '../components/Logo';
import { api } from '../lib/api';
import { usePageMeta } from '../lib/seo';
import { useSession } from '../lib/session';

const STEPS: { title: string; lede: string; Section: (p: SectionProps) => React.ReactNode }[] = [
  {
    title: 'Where is home?',
    lede: 'We read the air for your city from government stations and a 24-hour forecast.',
    Section: PlaceSection,
  },
  {
    title: 'Who lives with you?',
    lede: 'Children, elders and anyone with a lung or heart condition change what a safe day looks like.',
    Section: PeopleSection,
  },
  {
    title: 'Your daily routine',
    lede: 'Your commute and exercise decide how much street air you breathe.',
    Section: RoutineSection,
  },
  {
    title: 'Your home',
    lede: 'Cooking, incense and smoking can make indoor air worse than outside.',
    Section: HomeSection,
  },
  {
    title: 'Language and alerts',
    lede: 'Choose how Nivora talks to you and what it tells you about.',
    Section: PreferencesSection,
  },
];

export function Onboarding() {
  usePageMeta({
    title: 'Set up your household | Nivora',
    description: 'Tell Nivora about your home so every plan fits your family.',
    path: '/onboarding',
    noindex: true,
  });
  const { me, refresh } = useSession();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Returning users editing from scratch start from their saved answers.
  useEffect(() => {
    if (!me?.hasProfile) return;
    api
      .profile()
      .then((p) => p.household && setDraft(p.household))
      .catch(() => undefined);
  }, [me]);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  if (me === undefined) return <Loading label="Opening Nivora" />;
  if (me === null) return <Navigate to="/login" replace />;

  const current = STEPS[Math.min(step, STEPS.length - 1)] as (typeof STEPS)[number];
  const last = step === STEPS.length - 1;
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  async function next() {
    setError('');
    if (step === 0 && !draft.location) {
      setError('Choose your city to continue.');
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    const parsed = HouseholdSchema.safeParse(draft);
    if (!parsed.success) {
      setError('Some answers are missing. Go back and check each step.');
      return;
    }
    setSaving(true);
    try {
      await api.saveProfile(parsed.data);
      await refresh();
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.');
      setSaving(false);
    }
  }

  return (
    <div className="onboard">
      <Logo />
      <ol className="onboard__progress" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            data-state={i < step ? 'done' : i === step ? 'current' : 'todo'}
            aria-current={i === step ? 'step' : undefined}
          >
            <span>{s.title}</span>
          </li>
        ))}
      </ol>

      <div className="onboard__step" key={step}>
        <div>
          <p className="kicker">
            Step {step + 1} of {STEPS.length}
          </p>
          <h1 ref={headingRef} tabIndex={-1}>
            {current.title}
          </h1>
          <p className="field-hint">{current.lede}</p>
        </div>
        <current.Section draft={draft} set={set} />
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="onboard__nav">
        <button
          type="button"
          className="button button--line"
          onClick={() => setStep(step - 1)}
          disabled={step === 0 || saving}
        >
          Back
        </button>
        <button type="button" className="button" onClick={() => void next()} disabled={saving}>
          {last ? (saving ? 'Building your plan' : 'Build my plan') : 'Continue'}
        </button>
      </div>
    </div>
  );
}
