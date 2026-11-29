import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { findCleanestWindow, formatWindow } from '../../shared/aqi';
import { AqiBadge } from '../components/AqiBadge';
import { JsonLd, PublicLayout } from '../components/PublicLayout';
import { api, type PublicAir } from '../lib/api';
import { usePageMeta } from '../lib/seo';
import { META } from '../meta';
import { SITE } from '../site';

const DEFAULT_CITY = { name: 'Delhi', latitude: 28.6519, longitude: 77.2315 };
const CITIES = [
  DEFAULT_CITY,
  { name: 'Mumbai', latitude: 19.0728, longitude: 72.8826 },
  { name: 'Kolkata', latitude: 22.5626, longitude: 88.363 },
  { name: 'Lucknow', latitude: 26.8393, longitude: 80.9231 },
  { name: 'Ahmedabad', latitude: 23.0258, longitude: 72.5873 },
  { name: 'Vadodara', latitude: 22.2994, longitude: 73.2081 },
  { name: 'Bengaluru', latitude: 12.9716, longitude: 77.5946 },
];

const FAQ = [
  {
    q: 'What AQI is safe for children to play outside?',
    a: 'On India’s scale, up to 100 (Satisfactory) is fine for outdoor play. Between 101 and 200, keep play shorter and away from roads. Above 200, move play indoors or into the cleanest hours Nivora finds for your city.',
  },
  {
    q: 'When is the air cleanest during winter smog?',
    a: 'Usually in the early afternoon. Cold nights trap smoke near the ground, so mornings are often the dirtiest. Nivora reads the hourly forecast for your city and shows the cleanest two-hour window each day.',
  },
  {
    q: 'Where does Nivora get its AQI?',
    a: 'From the Central Pollution Control Board’s live monitoring stations, published on data.gov.in, using the same 24-hour averages as the official National AQI. The hourly forecast comes from the Copernicus CAMS model, scaled to match the stations.',
  },
  {
    q: 'Is Nivora free?',
    a: 'Yes. Create an account, answer a few questions about your home, and your daily plan, tips and assistant are free to use.',
  },
];

function LiveCard() {
  const selectId = useId();
  const [city, setCity] = useState(DEFAULT_CITY);
  const [result, setResult] = useState<{ city: string; data: PublicAir } | null>(null);
  // Data for a different city than the one selected counts as still loading.
  const data = result?.city === city.name ? result.data : null;
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    api
      .air(city.latitude, city.longitude, city.name)
      .then((d) => live && (setResult({ city: city.name, data: d }), setError('')))
      .catch(() => live && setError('Live data is busy. Try another city.'));
    return () => {
      live = false;
    };
  }, [city]);

  const w = data ? findCleanestWindow(data.air.hours, 2) : null;

  return (
    <section className="live-card" aria-labelledby="live-title" aria-live="polite">
      <h2 id="live-title">Air right now in {city.name}</h2>
      <p className="live-card__aqi num">{data ? data.aqi : '...'}</p>
      {data && <AqiBadge category={data.category} aqi={data.aqi} />}
      {error && <p className="live-card__meta">{error}</p>}
      {w && <p className="live-card__meta">Cleanest hours today: {formatWindow(w)}.</p>}
      <label htmlFor={selectId}>
        City
        <select
          id={selectId}
          value={city.name}
          onChange={(e) => setCity(CITIES.find((c) => c.name === e.target.value) ?? DEFAULT_CITY)}
        >
          {CITIES.map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </select>
      </label>
      <p className="live-card__meta">
        {data?.air.source.kind === 'stations'
          ? 'From CPCB monitoring stations, 24-hour average.'
          : 'From the CAMS forecast model.'}
      </p>
    </section>
  );
}

export function Landing() {
  usePageMeta(META.home);

  return (
    <PublicLayout>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              '@id': `${SITE.url}/#org`,
              name: SITE.name,
              url: SITE.url,
              logo: `${SITE.url}/favicon.svg`,
            },
            {
              '@type': 'WebApplication',
              name: SITE.name,
              url: SITE.url,
              applicationCategory: 'HealthApplication',
              operatingSystem: 'Web',
              description:
                'Daily smog plan for Indian families using live CPCB air quality data and an AI assistant.',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
              publisher: { '@id': `${SITE.url}/#org` },
            },
            {
              '@type': 'FAQPage',
              mainEntity: FAQ.map((f) => ({
                '@type': 'Question',
                name: f.q,
                acceptedAnswer: { '@type': 'Answer', text: f.a },
              })),
            },
          ],
        }}
      />

      <section className="landing-hero" aria-labelledby="landing-title">
        <div>
          <h1 id="landing-title">
            <span className="line">
              <span>Plan your family’s</span>
            </span>{' '}
            <span className="line">
              <span>day around</span>
            </span>{' '}
            <span className="line">
              <span>the smog.</span>
            </span>
          </h1>
          <p className="landing-hero__lede">
            Nivora reads the official air quality for your city, finds the cleanest hours of the
            day, and turns them into a plan for your commute, your children and your home.
          </p>
          <div className="landing-hero__actions">
            <Link to="/signup" className="button">
              Get my family’s plan
            </Link>
            <Link to="/guide/winter-smog" className="button button--line">
              Read the smog guide
            </Link>
          </div>
        </div>
        <LiveCard />
      </section>

      <section className="section" aria-labelledby="what-title">
        <h2 id="what-title">What you get each morning</h2>
        <ul className="feature-list">
          <li>
            <h3>The cleanest hours</h3>
            <p>
              A 24-hour forecast for your city, matched to CPCB stations, with the best two-hour
              window for walks, errands and school runs marked out.
            </p>
          </li>
          <li>
            <h3>A plan that knows your household</h3>
            <p>
              Children, elders, asthma, a pregnancy, someone who works outdoors: each changes the
              advice. Steps carry a number, such as 72% less PM2.5 than at 11 PM.
            </p>
          </li>
          <li>
            <h3>Cleaner air at home</h3>
            <p>
              Purifier placement, a box-fan filter you can build for the price of a takeaway, and
              what your cooking fuel, incense and smoking add indoors.
            </p>
          </li>
          <li>
            <h3>An assistant that has the facts</h3>
            <p>
              Ask in English or Hindi. Answers use your live readings and your household, never
              invented numbers.
            </p>
          </li>
        </ul>
      </section>

      <section className="section" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions families ask</h2>
        <dl className="faq">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt>{f.q}</dt>
              <dd>{f.a}</dd>
            </div>
          ))}
        </dl>
        <p>
          Want the reasoning behind the numbers? Read{' '}
          <Link to="/how-it-works">how Nivora measures the air</Link>.
        </p>
      </section>
    </PublicLayout>
  );
}
