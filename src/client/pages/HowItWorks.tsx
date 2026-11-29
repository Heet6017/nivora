import { Link } from 'react-router';
import { CATEGORIES } from '../../shared/aqi';
import { MODES } from '../../shared/impact';
import { AuthorBio, Breadcrumbs, JsonLd, PublicLayout } from '../components/PublicLayout';
import { usePageMeta } from '../lib/seo';
import { META } from '../meta';
import { SITE } from '../site';

const TITLE = 'How India’s AQI Is Calculated from PM2.5 and PM10';
const DESCRIPTION =
  'How Nivora reads CPCB stations, converts PM2.5 and PM10 into India’s National AQI, finds the cleanest hours, and estimates the smog and CO₂ each choice saves.';
const UPDATED = '2026-11-29';

const PM10_HIGHS = [50, 100, 250, 350, 430, 600];

export function HowItWorks() {
  usePageMeta(META.howItWorks);

  return (
    <PublicLayout>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          headline: TITLE,
          description: DESCRIPTION,
          dateModified: UPDATED,
          author: { '@type': 'Organization', name: SITE.author.name, url: SITE.url },
          publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
          mainEntityOfPage: `${SITE.url}/how-it-works`,
          inLanguage: 'en-IN',
        }}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'How it works', path: '/how-it-works' },
        ]}
      />
      <header className="article-head">
        <h1>How Nivora measures the air</h1>
        <p>
          Every number in Nivora comes from code you can check, not from the AI. Here is where the
          data comes from and what we do with it.
        </p>
        <p className="byline">
          By {SITE.author.name}. Updated <time dateTime={UPDATED}>29 November 2026</time>.
        </p>
      </header>

      <article className="prose">
        <h2>Where the readings come from</h2>
        <p>
          The current air quality comes from the Central Pollution Control Board’s continuous
          monitoring stations, published through the government’s open data portal. For your city we
          take the median of the 24-hour average PM2.5 and PM10 across its reporting stations.
          Offline stations, which report NA, are skipped.
        </p>
        <p>
          Stations measure the past, so for the next 24 hours we use the Copernicus Atmosphere
          Monitoring Service (CAMS) forecast. On its own, that model reads 1.2 to 3.5 times lower
          than the stations in most Indian cities. We compare the model’s last 24 hours with the
          station average and scale the forecast by that ratio, capped between 0.25 and 5. The shape
          of the day comes from the model; its level comes from the ground.
        </p>
        <p>
          When no station matches your city, or you share your device location, you see the model
          value with a clear note that it is an estimate.
        </p>

        <h2>How India’s AQI is calculated</h2>
        <p>
          India’s National AQI turns each pollutant into a sub-index between 0 and 500 by linear
          interpolation inside its band, then reports the highest sub-index. Nivora uses the two
          particulate pollutants that drive winter smog, PM2.5 and PM10, and tells you which one
          sets the number.
        </p>
        <table className="data">
          <caption className="visually-hidden">India National AQI bands for particulates</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">AQI</th>
              <th scope="col">PM2.5, µg/m³</th>
              <th scope="col">PM10, µg/m³</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map((c, i) => (
              <tr key={c.key}>
                <th scope="row">{c.label}</th>
                <td>
                  {c.aqiLow} to {c.aqiHigh}
                </td>
                <td>
                  {c.pmLow} to {c.pmHigh}
                </td>
                <td>
                  {i === 0 ? 0 : PM10_HIGHS[i - 1]} to {PM10_HIGHS[i]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>Finding the cleanest hours</h2>
        <p>
          We slide a two-hour window across the waking hours of the forecast, 6 AM to 10 PM, and
          pick the one with the lowest average PM2.5. The plan compares it with the worst hour of
          the next 24, which gives figures such as 72% less PM2.5 than at 11 PM.
        </p>

        <h2>Estimating what each choice saves</h2>
        <p>
          The smog you breathe on a trip depends on how polluted the air is, how much of it reaches
          you inside the vehicle, how hard you are breathing and how long the trip lasts. We
          multiply those four. These are planning estimates for comparing options, not measurements
          of any one journey.
        </p>
        <table className="data">
          <caption className="visually-hidden">Commute assumptions</caption>
          <thead>
            <tr>
              <th scope="col">Mode</th>
              <th scope="col">Speed, km/h</th>
              <th scope="col">Exposure vs street</th>
              <th scope="col">Breathing vs rest</th>
              <th scope="col">CO₂, g per km</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(MODES)
              .filter(([key]) => key !== 'none')
              .map(([key, m]) => (
                <tr key={key}>
                  <th scope="row">{m.label}</th>
                  <td>{m.speedKmh}</td>
                  <td>{m.exposureFactor}</td>
                  <td>{m.breathingFactor}</td>
                  <td>{m.co2GramsPerKm}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p>
          Indoors, we assume a closed home holds about 70% of the outdoor level and a closed room
          with a running purifier about 30%. A well-fitted N95 lets through roughly 30%.
        </p>

        <h2>What the AI does, and does not do</h2>
        <p>
          Google’s Gemini writes the short summary on your dashboard, a one-line reason for each
          step, and answers to your questions. It receives the computed readings and plan as facts
          and is instructed never to invent numbers. If Gemini is unavailable, the full plan still
          loads from these rules.
        </p>
        <p>
          Ready to try it? <Link to="/signup">Create your free account</Link> or read the{' '}
          <Link to="/guide/winter-smog">winter smog guide for families</Link>.
        </p>
      </article>
      <AuthorBio />
    </PublicLayout>
  );
}
