import { useMemo, useState } from 'react';
import { rankTips, type Tip } from '../../shared/personal';
import { useShell } from '../components/AppShell';
import { PurifierCalculator } from '../components/PurifierCalculator';
import { usePageMeta } from '../lib/seo';

const TOPICS: (Tip['topic'] | 'All')[] = [
  'All',
  'Home air',
  'Kitchen',
  'Masks',
  'Getting around',
  'Children',
  'Myths',
];

export function TipsPage() {
  usePageMeta({
    title: 'Tips and hacks | Nivora',
    description: 'Practical ways to cut smog at home and on the road.',
    path: '/app/tips',
    noindex: true,
  });
  const { data } = useShell();
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('All');
  const ranked = useMemo(() => rankTips(data.household), [data.household]);
  const shown = topic === 'All' ? ranked : ranked.filter((t) => t.topic === topic);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Tips and hacks</h1>
          <p>Ordered by how well they fit your home and routine.</p>
        </div>
      </div>

      <PurifierCalculator />

      <div className="filter-row" role="group" aria-label="Filter by topic">
        {TOPICS.map((t) => (
          <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="tips-columns" aria-live="polite">
        {shown.map((t) => {
          const fits = t.relevance(data.household) >= 5;
          return (
            <article key={t.id}>
              <p className="topic">
                {t.topic}
                {fits && <span className="fit">, fits your home</span>}
              </p>
              <h2>{t.title}</h2>
              <p>{t.body}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
