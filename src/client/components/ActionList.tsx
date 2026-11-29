import { Check } from 'lucide-react';
import { useState } from 'react';
import type { PlanAction } from '../../shared/plan';
import type { Language } from '../../shared/schemas';
import { api } from '../lib/api';

interface Props {
  actions: PlanAction[];
  day: string;
  checks: string[];
  reasons?: Record<string, string>;
  language: Language;
  onChecks: (checks: string[]) => void;
}

/** Plan steps with done toggles saved to the account. Optimistic, rolled back on failure. */
export function ActionList({ actions, day, checks, reasons = {}, language, onChecks }: Props) {
  const [error, setError] = useState('');
  // Secondary action: a small "+1" floats up from the step that was just completed.
  const [celebrate, setCelebrate] = useState<string | null>(null);

  async function toggle(id: string) {
    const done = !checks.includes(id);
    const before = checks;
    setCelebrate(done ? id : null);
    onChecks(done ? [...checks, id] : checks.filter((c) => c !== id));
    try {
      onChecks((await api.setCheck(day, id, done)).checks);
      setError('');
    } catch {
      onChecks(before);
      setError('Could not save that step. Check your connection and try again.');
    }
  }

  return (
    <>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="actions">
        {actions.map((a) => {
          const done = checks.includes(a.id);
          return (
            <li key={a.id} className="action" data-done={done}>
              <button
                type="button"
                className="action__toggle"
                aria-pressed={done}
                aria-label={`Mark done: ${a.title}`}
                onClick={() => void toggle(a.id)}
              >
                {done && <Check size={20} aria-hidden="true" className="action__tick" />}
                {celebrate === a.id && done && (
                  <span className="plus-one" aria-hidden="true">
                    +1
                  </span>
                )}
              </button>
              <p className="action__when">{a.when ?? 'Any time'}</p>
              <div className="action__body">
                <h3 className="action__title">{a.title}</h3>
                <p>{a.detail}</p>
                {a.impact && <p className="action__impact">{a.impact}</p>}
                {reasons[a.id] && (
                  <p className="action__why" lang={language}>
                    {reasons[a.id]}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
