import { useShell } from '../components/AppShell';
import {
  BreathingCoach,
  EmergencyCard,
  EmergencyNumbers,
  NearbyCare,
  SmogKit,
  SymptomChecker,
} from '../components/HealthTools';
import { usePageMeta } from '../lib/seo';

export function HealthPage() {
  usePageMeta({
    title: 'Health | Nivora',
    description: 'Emergency numbers, nearby care and health guidance for your household.',
    path: '/app/health',
    noindex: true,
  });
  const { data } = useShell();
  const { plan, household } = data;
  const c = household.conditions;
  const sensitive =
    c.asthma || c.copd || c.heart || c.pregnancy || household.children > 0 || household.elders > 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Health and safety</h1>
          <p>
            Help when you need it, and guidance for {plan.dayCategory.label.toLowerCase()} air in{' '}
            {household.location.name}.
          </p>
        </div>
      </div>

      <EmergencyNumbers />

      <div className="health">
        <div className="stack">
          <SymptomChecker sensitive={sensitive} />

          <section aria-labelledby="household-title">
            <div className="section-title">
              <h2 id="household-title">For your household today</h2>
            </div>
            <ul className="tip-list">
              {data.healthTips.map((t) => (
                <li key={t.id}>
                  <span className="who">{t.who}</span>
                  <h3>{t.title}</h3>
                  <p>{t.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <EmergencyCard household={household} name={data.name} />
        </div>

        <div className="stack">
          <NearbyCare household={household} />
          <BreathingCoach />
          <SmogKit />
        </div>
      </div>

      <p className="field-hint">
        Nivora gives general guidance and does not diagnose. Follow the advice of your own doctor.
      </p>
    </div>
  );
}
