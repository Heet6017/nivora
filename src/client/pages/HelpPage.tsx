import { useId, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { CATEGORIES } from '../../shared/aqi';
import { SUPPORT_TOPICS } from '../../shared/schemas';
import { api } from '../lib/api';
import { usePageMeta } from '../lib/seo';

const TOPIC_LABELS: Record<(typeof SUPPORT_TOPICS)[number], string> = {
  account: 'My account or sign-in',
  'air-data': 'Air quality readings',
  assistant: 'The assistant',
  bug: 'Something is broken',
  idea: 'An idea or request',
};

const FAQ = [
  {
    q: 'Why is my AQI different from another app?',
    a: 'Nivora uses the official CPCB stations and their 24-hour averages, the same basis as the National AQI. Apps that show a one-hour reading, a single station, or the US AQI scale will show different numbers. Small differences of a few points are normal.',
  },
  {
    q: 'What does "estimated" mean on my dashboard?',
    a: 'No CPCB station matched your city name, or you set your location from your device. Nivora then shows the CAMS forecast model, which often reads lower than the stations. Choosing your city by name in Settings usually fixes it.',
  },
  {
    q: 'How are the percentages worked out?',
    a: 'From the forecast and a simple exposure model: how polluted the air is, how much reaches you, how hard you breathe and for how long. They compare options; they are not measurements. The How it works page lists every assumption.',
  },
  {
    q: 'How do notifications work?',
    a: 'Each day Nivora adds alerts to the bell for the alerts you chose in Settings. If you allow notifications on this device, it also tells you when the cleanest hours begin while Nivora is open.',
  },
  {
    q: 'The assistant did not answer. What now?',
    a: 'It can be busy for a moment. Wait a few seconds and ask again. Your plan, tips and health guidance keep working without it.',
  },
  {
    q: 'How do I delete my account and data?',
    a: 'Open Settings and choose Delete account. It removes your account, household answers, plan history, chats, notifications and support messages at once.',
  },
];

function ContactForm() {
  const ids = { topic: useId(), message: useId() };
  const [topic, setTopic] = useState<(typeof SUPPORT_TOPICS)[number]>('bug');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setError('');
    if (message.trim().length < 10) {
      setError('Tell us a little more: at least 10 characters.');
      return;
    }
    setBusy(true);
    try {
      const { id } = await api.support(topic, message.trim());
      setStatus(`Sent. Your reference is #${id}. We read every message.`);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact" onSubmit={submit}>
      <label className="field" htmlFor={ids.topic}>
        <span>What is it about?</span>
        <select
          id={ids.topic}
          value={topic}
          onChange={(e) => setTopic(e.target.value as typeof topic)}
        >
          {SUPPORT_TOPICS.map((t) => (
            <option key={t} value={t}>
              {TOPIC_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="field" htmlFor={ids.message}>
        <span>Your message</span>
        <textarea
          id={ids.message}
          rows={5}
          maxLength={2000}
          value={message}
          placeholder="What happened, and what did you expect?"
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="status" role="status">
        {status}
      </p>
      <div>
        <button type="submit" className="button" disabled={busy}>
          {busy ? 'Sending' : 'Send message'}
        </button>
      </div>
    </form>
  );
}

export function HelpPage() {
  usePageMeta({
    title: 'Help and support | Nivora',
    description: 'Answers to common questions and a way to reach the Nivora team.',
    path: '/app/help',
    noindex: true,
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Help and support</h1>
          <p>Quick answers first. If they do not help, send us a message below.</p>
        </div>
      </div>

      <div className="help">
        <div className="stack">
          <section aria-labelledby="start-title">
            <div className="section-title">
              <h2 id="start-title">Getting the most from Nivora</h2>
            </div>
            <ol className="steps">
              <li>
                <strong>Check Today each morning.</strong> The big number is your city’s AQI and the
                bars show the next 24 hours.
              </li>
              <li>
                <strong>Work through your Plan.</strong> Tick steps off as you go; they reset each
                day.
              </li>
              <li>
                <strong>Ask when unsure.</strong> <Link to="/app/ask">Ask Nivora</Link> about a
                walk, a school run or a symptom to watch.
              </li>
              <li>
                <strong>Keep your household current.</strong> Update{' '}
                <Link to="/app/settings">Settings</Link> when someone moves in, gets ill or changes
                their commute.
              </li>
            </ol>
          </section>

          <section aria-labelledby="faq-title">
            <div className="section-title">
              <h2 id="faq-title">Common questions</h2>
            </div>
            <div className="accordion">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section aria-labelledby="contact-title">
            <div className="section-title">
              <h2 id="contact-title">Contact us</h2>
            </div>
            <ContactForm />
          </section>
        </div>

        <div className="stack">
          <section aria-labelledby="emergency-title" className="callout">
            <h2 id="emergency-title">In an emergency</h2>
            <p>
              Dial <strong>112</strong> for any emergency, or <strong>108</strong> for an ambulance.
              Breathlessness at rest, chest pain or blue lips cannot wait for an app.
            </p>
          </section>

          <section aria-labelledby="scale-title">
            <div className="section-title">
              <h2 id="scale-title">Reading the AQI</h2>
            </div>
            <ul className="scale">
              {CATEGORIES.map((c) => (
                <li key={c.key}>
                  <span className={`badge cat-${c.key}`}>
                    {c.aqiLow} to {c.aqiHigh}
                  </span>
                  <div>
                    <strong>{c.label}</strong>
                    <p>{c.advice}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="field-hint">
              More detail on <a href="/how-it-works">how Nivora measures the air</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
