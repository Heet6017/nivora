import { CalendarCheck, CircleHelp, HeartPulse, Lightbulb, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatHour, formatWindow } from '../../shared/aqi';
import { rankTips } from '../../shared/personal';
import type { AirSnapshot, Plan } from '../../shared/plan';
import { ActionList } from '../components/ActionList';
import { AqiBadge } from '../components/AqiBadge';
import { useShell } from '../components/AppShell';
import { SmogRibbon } from '../components/SmogRibbon';
import { usePageMeta } from '../lib/seo';
import { greeting } from '../lib/time';
import { useCountUp } from '../lib/useCountUp';
import { byFrequency, readUsage } from '../lib/usage';

const SHORTCUTS = [
  { to: '/app/plan', label: 'Daily plan', icon: CalendarCheck },
  { to: '/app/ask', label: 'Ask Nivora', icon: MessageSquareText },
  { to: '/app/health', label: 'Health and safety', icon: HeartPulse },
  { to: '/app/tips', label: 'Tips and hacks', icon: Lightbulb },
  { to: '/app/help', label: 'Help', icon: CircleHelp },
];

/** Frequency of use: the sections this person opens most come first (Hick: only three shown). */
function JumpBackIn() {
  const [usage] = useState(readUsage);
  return (
    <nav className="jump" aria-label="Jump back in">
      {byFrequency(SHORTCUTS, usage)
        .slice(0, 3)
        .map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="jump__link">
            <Icon size={20} aria-hidden="true" />
            {label}
          </Link>
        ))}
    </nav>
  );
}

function headline(plan: Plan, air: AirSnapshot): string {
  const w = plan.cleanestWindow;
  if (!w) return 'Stay in today. The air does not clear during waking hours.';
  const day = w.start.slice(0, 10) === air.current.time.slice(0, 10) ? 'today' : 'tomorrow';
  return `Breathe easiest ${formatWindow(w).replace('–', ' to ')} ${day}.`;
}

function SourceLine({ air }: { air: AirSnapshot }) {
  const s = air.source;
  if (s.kind === 'stations') {
    const n = s.stations.length;
    return (
      <p className="hero-air__meta">
        Measured at {n} CPCB station{n === 1 ? '' : 's'} ({s.stations.slice(0, 2).join(', ')}
        {n > 2 ? ' and more' : ''}), 24-hour average, updated {s.updated}. Hourly bars use the CAMS
        forecast scaled to these stations.
      </p>
    );
  }
  return (
    <p className="hero-air__meta">
      Estimated from the CAMS forecast model for {formatHour(air.current.time)}. No CPCB station
      matched {air.location.name}, so this can read lower than the official AQI.
    </p>
  );
}

export function Dashboard() {
  usePageMeta({
    title: 'Today | Nivora',
    description: 'Your household’s air plan for today.',
    path: '/app',
    noindex: true,
  });
  const { data, setChecks } = useShell();
  const { plan, air, household, narrative } = data;
  const aqi = useCountUp(plan.currentAqi, 350);
  const routine = plan.actions.filter((a) => a.kind === 'routine').slice(0, 4);
  const done = data.checks.length;
  const total = plan.actions.length;
  const bestSwap = plan.swaps[0];
  const whoTimes = Math.max(1, Math.round(plan.currentPm25 / 15));
  const firstName = data.name.split(' ')[0];

  return (
    <div className="page">
      <section className="hero-air" aria-labelledby="hero-title">
        <div>
          <p className="hero-air__label">
            <span>
              {greeting(air.timezone)}, {firstName}. Air in {household.location.name}
            </span>
          </p>
          <p className="hero-air__aqi" aria-hidden="true">
            {aqi}
          </p>
          <p className="visually-hidden">Air quality index {plan.currentAqi}</p>
          <p className="hero-air__label">
            <AqiBadge category={plan.category} aqi={plan.currentAqi} />
            <span>{plan.dominant} leads</span>
          </p>
          <SourceLine air={air} />
        </div>
        <div>
          <h1 id="hero-title" className="hero-air__headline">
            {headline(plan, air)}
          </h1>
          <SmogRibbon hours={air.hours} cleanest={plan.cleanestWindow} worst={plan.worstHour} />
        </div>
      </section>

      <JumpBackIn />

      <div className="dash">
        <div className="stack">
          <section aria-labelledby="summary-title">
            <div className="section-title">
              <h2 id="summary-title">Your day, in short</h2>
            </div>
            <p className="summary-quote" lang={household.language}>
              {narrative?.summary ??
                `${plan.dayCategory.label} air over the next 24 hours. ${plan.dayCategory.advice}`}
              <small>
                {narrative
                  ? 'Written by Gemini from your readings and household.'
                  : data.narrativePending
                    ? 'Gemini is writing your personal summary.'
                    : data.aiAvailable
                      ? 'The AI summary did not load this time; the plan below is complete.'
                      : 'Built from live data and Nivora’s rules.'}
              </small>
            </p>
            <dl className="stat-row">
              <div className="stat">
                <dt>Steps done today</dt>
                <dd>
                  {done} of {total}
                </dd>
              </div>
              <div className="stat">
                <dt>PM2.5 against the WHO limit</dt>
                <dd>{whoTimes}x</dd>
              </div>
              <div className="stat">
                <dt>{bestSwap ? `CO₂ saved by ${bestSwap.toLabel.toLowerCase()}` : 'Commute'}</dt>
                <dd>{bestSwap ? `${bestSwap.co2SavedKgPerMonth} kg/mo` : 'None'}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="next-title">
            <div className="section-title">
              <h2 id="next-title">Next steps</h2>
              <Link to="/app/plan">Full plan</Link>
            </div>
            <ActionList
              actions={routine}
              day={data.day}
              checks={data.checks}
              reasons={narrative?.reasons}
              language={household.language}
              onChecks={setChecks}
            />
          </section>
        </div>

        <div className="stack">
          <section aria-labelledby="health-title">
            <div className="section-title">
              <h2 id="health-title">For your household</h2>
              <Link to="/app/health">Health</Link>
            </div>
            <ul className="tip-list">
              {data.healthTips.slice(0, 2).map((t) => (
                <li key={t.id}>
                  <span className="who">{t.who}</span>
                  <h3>{t.title}</h3>
                  <p>{t.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="hacks-title">
            <div className="section-title">
              <h2 id="hacks-title">Hacks that fit your home</h2>
              <Link to="/app/tips">All tips</Link>
            </div>
            <ul className="tip-list">
              {rankTips(household)
                .slice(0, 3)
                .map((t) => (
                  <li key={t.id}>
                    <span className="who">{t.topic}</span>
                    <h3>{t.title}</h3>
                  </li>
                ))}
            </ul>
          </section>

          <section aria-labelledby="ask-title" className="note">
            <h2 id="ask-title" className="visually-hidden">
              Ask the assistant
            </h2>
            <p>
              Not sure about something today? <Link to="/app/ask">Ask Nivora</Link> about your
              commute, your children or your home.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
