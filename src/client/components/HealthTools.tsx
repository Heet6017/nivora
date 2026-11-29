import { Ambulance, HeartPulse, Hospital, Phone, Pill, Stethoscope } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { Household } from '../../shared/schemas';
import { SYMPTOMS, triage } from '../../shared/triage';

/** Reads and writes a small JSON value kept only on this device. */
function useLocal<T>(key: string, initial: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  const save = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Private browsing: keep it for this visit only.
    }
  };
  return [value, save];
}

const PRIMARY = [
  { number: '112', label: 'Emergency', hint: 'Police, fire, ambulance', icon: Phone },
  { number: '108', label: 'Ambulance', hint: 'Free, most states', icon: Ambulance },
  {
    number: '102',
    label: 'Mother and child',
    hint: 'Pregnancy and infant transport',
    icon: HeartPulse,
  },
];

const MORE = [
  { number: '104', label: 'Health advice helpline (many states)' },
  { number: '14567', label: 'Elder Line, for senior citizens' },
  { number: '1098', label: 'Childline' },
  { number: '14416', label: 'Tele MANAS, mental health support' },
  { number: '1800112356', label: 'National Tobacco Quitline', display: '1800 11 2356' },
  { number: '101', label: 'Fire' },
];

export function EmergencyNumbers() {
  return (
    <section aria-labelledby="sos-title" className="sos">
      <h2 id="sos-title">Emergency and helplines</h2>
      <div className="sos__primary">
        {PRIMARY.map(({ number, label, hint, icon: Icon }) => (
          <a key={number} className="sos__call" href={`tel:${number}`}>
            <Icon size={26} aria-hidden="true" />
            <span className="sos__number">{number}</span>
            <span className="sos__label">{label}</span>
            <span className="sos__hint">{hint}</span>
          </a>
        ))}
      </div>
      <details className="sos__more">
        <summary>More helplines</summary>
        <ul>
          {MORE.map((m) => (
            <li key={m.number}>
              <span>{m.label}</span>
              <a href={`tel:${m.number}`}>{m.display ?? m.number}</a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

const PLACES = [
  { query: 'hospital', label: 'Hospitals', icon: Hospital },
  { query: 'pharmacy', label: 'Pharmacies', icon: Pill },
  { query: 'pulmonologist', label: 'Chest specialists', icon: Stethoscope },
  { query: 'pediatrician', label: 'Child doctors', icon: HeartPulse },
];

export function NearbyCare({ household }: { household: Household }) {
  const { name, latitude, longitude } = household.location;
  const near = name === 'Your location' ? `${latitude},${longitude}` : name;
  const conditions = Object.entries(household.conditions)
    .filter(([, v]) => v)
    .map(([k]) => k);

  return (
    <section aria-labelledby="near-title">
      <div className="section-title">
        <h2 id="near-title">Care near {name}</h2>
      </div>
      <div className="near">
        {PLACES.map(({ query, label, icon: Icon }) => (
          <a
            key={query}
            className="near__link"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} near ${near}`)}`}
          >
            <Icon size={22} aria-hidden="true" />
            <span>{label}</span>
            <span className="visually-hidden"> (opens Google Maps in a new tab)</span>
          </a>
        ))}
      </div>
      <div className="ready">
        <h3>When you call an ambulance, have ready</h3>
        <ol>
          <li>Your full address with a landmark and a phone number that will answer.</li>
          <li>The person’s age and what is happening now.</li>
          <li>
            Their conditions
            {conditions.length ? ` (in your household: ${conditions.join(', ')})` : ''} and the
            medicines they take.
          </li>
          <li>Which hospital you would prefer, if there is a choice.</li>
        </ol>
      </div>
    </section>
  );
}

export function SymptomChecker({ sensitive }: { sensitive: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const result = triage(picked, sensitive);
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <section aria-labelledby="check-title">
      <div className="section-title">
        <h2 id="check-title">How is everyone feeling?</h2>
        {picked.length > 0 && (
          <button type="button" className="button button--ghost" onClick={() => setPicked([])}>
            Clear
          </button>
        )}
      </div>
      <p className="field-hint">
        Tap every sign you notice. This sorts urgency; it does not diagnose.
      </p>
      <div className="symptoms" role="group" aria-label="Symptoms">
        {SYMPTOMS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="symptom"
            aria-pressed={picked.includes(s.id)}
            onClick={() => toggle(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {result && (
          <div className={`triage triage--${result.level}`} key={result.level}>
            <h3>{result.title}</h3>
            <ol>
              {result.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {result.level === 'emergency' && (
              <div className="triage__calls">
                <a className="button" href="tel:112">
                  <Phone size={18} aria-hidden="true" /> Call 112
                </a>
                <a className="button button--line" href="tel:108">
                  <Ambulance size={18} aria-hidden="true" /> Call 108
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const PHASES = [
  { label: 'Breathe in through your nose', seconds: 2 },
  { label: 'Breathe out slowly through pursed lips', seconds: 4 },
] as const;

/** Pursed-lip breathing: 2 counts in, 4 counts out. Eases breathlessness and slows breathing. */
export function BreathingCoach() {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<0 | 1>(0);
  const [rounds, setRounds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      if (phase === 1) setRounds((r) => r + 1);
      setPhase(phase === 0 ? 1 : 0);
    }, PHASES[phase].seconds * 1000);
    return () => clearTimeout(timer);
  }, [running, phase]);

  return (
    <section aria-labelledby="breathe-title" className="breathe">
      <div>
        <h2 id="breathe-title">Breathing coach</h2>
        <p>
          Pursed-lip breathing slows your breath and helps when the air leaves you short of breath.
          Sit upright, relax your shoulders and follow the circle.
        </p>
      </div>
      <div className="breathe__stage">
        <div
          className="breathe__orb"
          data-phase={running ? (phase === 0 ? 'in' : 'out') : 'rest'}
          aria-hidden="true"
        />
        <p className="breathe__cue" aria-live="polite">
          {running ? PHASES[phase].label : 'Ready when you are'}
        </p>
        <p className="field-hint">
          {rounds > 0 ? `${rounds} breaths done` : 'Aim for ten slow breaths'}
        </p>
        <button
          type="button"
          className="button"
          onClick={() => {
            if (!running) setRounds(0);
            setPhase(0);
            setRunning(!running);
          }}
        >
          {running ? 'Stop' : 'Start breathing'}
        </button>
      </div>
    </section>
  );
}

const KIT = [
  'A well-fitted N95 for every person who goes out',
  'Reliever inhalers checked and in date',
  'Saline drops or spray for eyes and nose',
  'A pulse oximeter, if anyone has a lung or heart condition',
  'A spare purifier or fan filter',
  'Phone charged, with doctor and family numbers saved',
];

export function SmogKit() {
  const [done, setDone] = useLocal<string[]>('nivora.kit', []);
  return (
    <section aria-labelledby="kit-title">
      <div className="section-title">
        <h2 id="kit-title">Smog-night kit</h2>
        <span className="kicker">
          {done.length} of {KIT.length} ready
        </span>
      </div>
      <ul className="kit">
        {KIT.map((item) => (
          <li key={item}>
            <label className="check">
              <input
                type="checkbox"
                checked={done.includes(item)}
                onChange={(e) =>
                  setDone(e.target.checked ? [...done, item] : done.filter((d) => d !== item))
                }
              />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface CardFields {
  contactName: string;
  contactPhone: string;
  doctorPhone: string;
  bloodGroups: string;
  medicines: string;
}

const CARD_FIELDS: { key: keyof CardFields; label: string; tel?: boolean; hint?: string }[] = [
  { key: 'contactName', label: 'Emergency contact' },
  { key: 'contactPhone', label: 'Their phone', tel: true },
  { key: 'doctorPhone', label: 'Family doctor’s phone', tel: true },
  { key: 'bloodGroups', label: 'Blood groups', hint: 'e.g. Asha B+, Ravi O+' },
];

/** A printable card for the fridge or wallet. Saved only in this browser. */
export function EmergencyCard({ household, name }: { household: Household; name: string }) {
  const baseId = useId();
  const [card, setCard] = useLocal<CardFields>('nivora.card', {
    contactName: '',
    contactPhone: '',
    doctorPhone: '',
    bloodGroups: '',
    medicines: '',
  });
  const set = (key: keyof CardFields, value: string) => setCard({ ...card, [key]: value });
  const conditions = Object.entries(household.conditions)
    .filter(([, v]) => v)
    .map(([k]) => k);

  return (
    <section aria-labelledby="card-title" className="ecard">
      <div className="section-title">
        <h2 id="card-title">Family emergency card</h2>
        <button type="button" className="button button--line" onClick={() => window.print()}>
          Print card
        </button>
      </div>
      <p className="field-hint">
        Kept only on this device and never sent to Nivora. Print it for the fridge or a wallet.
      </p>
      <div className="ecard__grid">
        <div className="ecard__fields">
          {CARD_FIELDS.map((f) => (
            <label key={f.key} className="field" htmlFor={`${baseId}-${f.key}`}>
              <span>{f.label}</span>
              <input
                id={`${baseId}-${f.key}`}
                type="text"
                inputMode={f.tel ? 'tel' : undefined}
                placeholder={f.hint}
                autoComplete="off"
                value={card[f.key]}
                onChange={(e) => set(f.key, e.target.value)}
              />
            </label>
          ))}
          <label className="field" htmlFor={`${baseId}-medicines`}>
            <span>Medicines and allergies</span>
            <textarea
              id={`${baseId}-medicines`}
              rows={3}
              value={card.medicines}
              onChange={(e) => set('medicines', e.target.value)}
            />
          </label>
        </div>
        <article className="ecard__print" aria-label="Card preview">
          <h3>Emergency card</h3>
          <dl>
            <div>
              <dt>Household</dt>
              <dd>
                {name}, {household.location.name}. {household.adults} adults, {household.children}{' '}
                children, {household.elders} over 60
              </dd>
            </div>
            <div>
              <dt>Conditions</dt>
              <dd>{conditions.length ? conditions.join(', ') : 'None listed'}</dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {card.contactName || '-'} {card.contactPhone}
              </dd>
            </div>
            <div>
              <dt>Doctor</dt>
              <dd>{card.doctorPhone || '-'}</dd>
            </div>
            <div>
              <dt>Blood groups</dt>
              <dd>{card.bloodGroups || '-'}</dd>
            </div>
            <div>
              <dt>Medicines</dt>
              <dd>{card.medicines || '-'}</dd>
            </div>
            <div>
              <dt>Emergency</dt>
              <dd>112, ambulance 108</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
  );
}
