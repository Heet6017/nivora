import type { CSSProperties } from 'react';
import type { PlanAction } from '../../shared/plan';
import { ActionList } from '../components/ActionList';
import { useShell } from '../components/AppShell';
import { SmogRibbon } from '../components/SmogRibbon';
import { usePageMeta } from '../lib/seo';

const GROUPS: { kind: PlanAction['kind']; title: string }[] = [
  { kind: 'routine', title: 'Out and about' },
  { kind: 'health', title: 'Health' },
  { kind: 'indoor', title: 'Inside your home' },
];

export function PlanPage() {
  usePageMeta({
    title: 'Daily plan | Nivora',
    description: 'Your step-by-step plan for today’s air.',
    path: '/app/plan',
    noindex: true,
  });
  const { data, setChecks } = useShell();
  const { plan, air, household, narrative } = data;
  const done = data.checks.filter((id) => plan.actions.some((a) => a.id === id)).length;
  const total = plan.actions.length;
  const share = total ? done / total : 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Today’s plan</h1>
          <p>
            {plan.dayCategory.label} air in {household.location.name} over the next 24 hours. Tick
            steps off as you go; they reset each day.
          </p>
        </div>
      </div>

      {done === total && total > 0 && (
        <div className="burst" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} style={{ '--n': i } as CSSProperties} />
          ))}
        </div>
      )}

      <div className="progress">
        <span className="progress__num">
          {done}/{total}
        </span>
        <p>
          {done === total && total > 0
            ? 'Every step done. Your household breathed far less smog today.'
            : 'steps done today'}
        </p>
        <div
          className="progress__bar"
          role="progressbar"
          aria-label="Steps done"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <div style={{ '--p': share } as CSSProperties} />
        </div>
      </div>

      <SmogRibbon light hours={air.hours} cleanest={plan.cleanestWindow} worst={plan.worstHour} />

      {GROUPS.map(({ kind, title }) => {
        const actions = plan.actions.filter((a) => a.kind === kind);
        if (actions.length === 0) return null;
        return (
          <section key={kind} aria-labelledby={`group-${kind}`} className="section">
            <div className="section-title">
              <h2 id={`group-${kind}`}>{title}</h2>
            </div>
            <ActionList
              actions={actions}
              day={data.day}
              checks={data.checks}
              reasons={narrative?.reasons}
              language={household.language}
              onChecks={setChecks}
            />
          </section>
        );
      })}

      {plan.swaps.length > 0 && (
        <section aria-labelledby="swaps-title" className="section">
          <div className="section-title">
            <h2 id="swaps-title">Cleaner ways to commute</h2>
          </div>
          <p className="field-hint">Compared with your usual commute at today’s average air.</p>
          <ul className="swaps">
            {plan.swaps.map((s) => (
              <li key={s.id} className="swap">
                <h3>
                  {s.fromLabel} to {s.toLabel.toLowerCase()}
                </h3>
                <dl>
                  {s.exposureCutPct !== 0 && (
                    <div>
                      <dt>Smog breathed per trip</dt>
                      <dd>
                        {s.exposureCutPct > 0
                          ? `${s.exposureCutPct}% less`
                          : `${-s.exposureCutPct}% more`}
                      </dd>
                    </div>
                  )}
                  {s.co2SavedKgPerMonth > 0 && (
                    <div>
                      <dt>CO₂ saved a month</dt>
                      <dd>{s.co2SavedKgPerMonth} kg</dd>
                    </div>
                  )}
                  {s.minutesChange !== 0 && (
                    <div>
                      <dt>Trip time</dt>
                      <dd>
                        {Math.abs(s.minutesChange)} min {s.minutesChange < 0 ? 'faster' : 'slower'}
                      </dd>
                    </div>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="field-hint">
        Percentages are planning estimates from typical exposure and emission figures, not
        measurements. This is general guidance, not medical advice.
      </p>
    </div>
  );
}
