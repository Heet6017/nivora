import { useId, type ReactNode } from 'react';
import { MODES } from '../../shared/impact';
import {
  COMMUTE_MODES,
  type CookingFuel,
  type Household,
  type Location,
} from '../../shared/schemas';
import { CitySearch } from './CitySearch';

/** A household being filled in: location is chosen in the first step. */
export type Draft = Omit<Household, 'location'> & { location: Location | null };

export const EMPTY_DRAFT: Draft = {
  location: null,
  adults: 2,
  children: 0,
  elders: 0,
  conditions: { asthma: false, copd: false, heart: false, pregnancy: false, allergies: false },
  worksOutdoors: false,
  commuteMode: 'metro',
  commuteKm: 8,
  commuteDaysPerWeek: 5,
  outdoorExerciseMinutes: 30,
  exerciseTime: 'flexible',
  hasPurifier: false,
  cookingFuel: 'lpg',
  usesIncense: false,
  anyoneSmokes: false,
  language: 'en',
  alerts: { cleanWindow: true, poorAir: true, dailySummary: false },
};

export interface SectionProps {
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="counter">
      <span id={id}>{label}</span>
      <div className="stepper" role="group" aria-labelledby={id}>
        <button
          type="button"
          aria-label={`Fewer: ${label}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          -
        </button>
        <output aria-live="polite">{value}</output>
        <button
          type="button"
          aria-label={`More: ${label}`}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Choices<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choice-grid">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

const clamp = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;

export function PlaceSection({ draft, set }: SectionProps) {
  return (
    <fieldset>
      <legend>Where do you live?</legend>
      <CitySearch value={draft.location} onChange={(location) => set({ location })} />
    </fieldset>
  );
}

export function PeopleSection({ draft, set }: SectionProps) {
  const c = draft.conditions;
  const setCondition = (key: keyof Draft['conditions'], v: boolean) =>
    set({ conditions: { ...c, [key]: v } });
  return (
    <>
      <fieldset>
        <legend>Who lives with you?</legend>
        <div className="counter-row">
          <Stepper
            label="Adults"
            value={draft.adults}
            min={1}
            max={12}
            onChange={(adults) => set({ adults })}
          />
          <Stepper
            label="Children under 14"
            value={draft.children}
            min={0}
            max={10}
            onChange={(children) => set({ children })}
          />
          <Stepper
            label="People over 60"
            value={draft.elders}
            min={0}
            max={10}
            onChange={(elders) => set({ elders })}
          />
        </div>
      </fieldset>
      <fieldset>
        <legend>Does anyone at home have</legend>
        <Check checked={c.asthma} onChange={(v) => setCondition('asthma', v)}>
          Asthma
        </Check>
        <Check checked={c.copd} onChange={(v) => setCondition('copd', v)}>
          COPD or another long-term lung condition
        </Check>
        <Check checked={c.heart} onChange={(v) => setCondition('heart', v)}>
          A heart condition
        </Check>
        <Check checked={c.pregnancy} onChange={(v) => setCondition('pregnancy', v)}>
          A pregnancy
        </Check>
        <Check checked={c.allergies} onChange={(v) => setCondition('allergies', v)}>
          Allergies or a sensitive nose and eyes
        </Check>
      </fieldset>
      <fieldset>
        <legend>Work</legend>
        <Check checked={draft.worksOutdoors} onChange={(worksOutdoors) => set({ worksOutdoors })}>
          Someone works outdoors (delivery, construction, street vending, traffic)
        </Check>
      </fieldset>
    </>
  );
}

export function RoutineSection({ draft, set }: SectionProps) {
  const commutes = draft.commuteMode !== 'none';
  return (
    <>
      <Choices
        legend="How do you usually get to work or school?"
        name="commuteMode"
        value={draft.commuteMode}
        options={COMMUTE_MODES.map((m) => ({ value: m, label: MODES[m].label }))}
        onChange={(commuteMode) => set({ commuteMode })}
      />
      {commutes && (
        <div className="field-row">
          <label className="field">
            <span>One-way distance, km</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step={0.5}
              value={draft.commuteKm}
              onChange={(e) => set({ commuteKm: clamp(Number(e.target.value), 0, 100) })}
            />
          </label>
          <label className="field">
            <span>Days a week</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              value={draft.commuteDaysPerWeek}
              onChange={(e) =>
                set({ commuteDaysPerWeek: Math.round(clamp(Number(e.target.value), 0, 7)) })
              }
            />
          </label>
        </div>
      )}
      <div className="field-row">
        <label className="field">
          <span>Outdoor exercise a day, minutes</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={240}
            step={5}
            value={draft.outdoorExerciseMinutes}
            onChange={(e) =>
              set({ outdoorExerciseMinutes: Math.round(clamp(Number(e.target.value), 0, 240)) })
            }
          />
        </label>
      </div>
      <Choices
        legend="When do you like to exercise?"
        name="exerciseTime"
        value={draft.exerciseTime}
        options={[
          { value: 'morning', label: 'Morning' },
          { value: 'evening', label: 'Evening' },
          { value: 'flexible', label: 'Whenever the air is best' },
        ]}
        onChange={(exerciseTime) => set({ exerciseTime })}
      />
    </>
  );
}

const FUELS: { value: CookingFuel; label: string }[] = [
  { value: 'lpg', label: 'LPG gas' },
  { value: 'induction', label: 'Induction or electric' },
  { value: 'biomass', label: 'Wood, coal or chulha' },
];

export function HomeSection({ draft, set }: SectionProps) {
  return (
    <>
      <Choices
        legend="What do you cook on most days?"
        name="cookingFuel"
        value={draft.cookingFuel}
        options={FUELS}
        onChange={(cookingFuel) => set({ cookingFuel })}
      />
      <fieldset>
        <legend>At home</legend>
        <Check checked={draft.hasPurifier} onChange={(hasPurifier) => set({ hasPurifier })}>
          We have an air purifier
        </Check>
        <Check checked={draft.usesIncense} onChange={(usesIncense) => set({ usesIncense })}>
          We burn incense, dhoop or mosquito coils
        </Check>
        <Check checked={draft.anyoneSmokes} onChange={(anyoneSmokes) => set({ anyoneSmokes })}>
          Someone smokes
        </Check>
      </fieldset>
    </>
  );
}

export function PreferencesSection({ draft, set }: SectionProps) {
  const a = draft.alerts;
  return (
    <>
      <Choices
        legend="Language for the assistant"
        name="language"
        value={draft.language}
        options={[
          { value: 'en', label: 'English' },
          { value: 'hi', label: 'हिन्दी (Hindi)' },
        ]}
        onChange={(language) => set({ language })}
      />
      <fieldset>
        <legend>Notify me about</legend>
        <Check
          checked={a.cleanWindow}
          onChange={(cleanWindow) => set({ alerts: { ...a, cleanWindow } })}
        >
          The cleanest hours each day
        </Check>
        <Check checked={a.poorAir} onChange={(poorAir) => set({ alerts: { ...a, poorAir } })}>
          Poor, very poor or severe air in my city
        </Check>
        <Check
          checked={a.dailySummary}
          onChange={(dailySummary) => set({ alerts: { ...a, dailySummary } })}
        >
          A daily summary of my plan
        </Check>
      </fieldset>
    </>
  );
}
