import { Link } from 'react-router';
import { AuthorBio, Breadcrumbs, JsonLd, PublicLayout } from '../components/PublicLayout';
import { usePageMeta } from '../lib/seo';
import { META } from '../meta';
import { SITE } from '../site';

const TITLE = 'Winter Smog Guide: Protect Your Family at Home';
const DESCRIPTION =
  'A practical guide for Indian families: when to go out during winter smog, how to clean the air at home cheaply, which masks work, and when symptoms need a doctor.';
const PUBLISHED = '2026-11-20';
const UPDATED = '2026-11-29';

export function Guide() {
  usePageMeta(META.guide);

  return (
    <PublicLayout>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: TITLE,
          description: DESCRIPTION,
          datePublished: PUBLISHED,
          dateModified: UPDATED,
          author: { '@type': 'Organization', name: SITE.author.name, url: SITE.url },
          publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
          mainEntityOfPage: `${SITE.url}/guide/winter-smog`,
          inLanguage: 'en-IN',
        }}
      />
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Winter smog guide', path: '/guide/winter-smog' },
        ]}
      />
      <header className="article-head">
        <h1>How to protect your family from winter smog</h1>
        <p>
          Every November, cities across North and East India spend weeks in the Very Poor and Severe
          bands. You cannot change the air outside, but you can change when your family meets it,
          and how much of it gets indoors.
        </p>
        <p className="byline">
          By {SITE.author.name}. Updated <time dateTime={UPDATED}>29 November 2026</time>.
        </p>
      </header>

      <article className="prose">
        <h2>Time your day around the cleanest hours</h2>
        <p>
          Smog is not constant. On a winter night, the ground cools fast and a layer of cold air
          settles over the city like a lid. Smoke from traffic, cooking and burning gets trapped
          under it, so readings often peak late at night and stay high into the morning. Once the
          sun warms the ground, that lid lifts and the smoke spreads upwards. For most Indian cities
          the cleanest stretch of a smog day falls somewhere between noon and late afternoon.
        </p>
        <p>
          That gap is large. On a typical Delhi winter day the afternoon low can be less than a
          third of the night-time peak. Moving a walk, a school pickup or a market trip into that
          window cuts what you breathe more than almost any gadget you can buy.
        </p>
        <ul>
          <li>Check the hourly forecast for your own city, not a national headline number.</li>
          <li>Move exercise, play and errands into the cleanest two hours.</li>
          <li>
            Treat early morning walks with suspicion in winter; they are often the worst time.
          </li>
        </ul>

        <h2>Make one room in your home properly clean</h2>
        <p>
          Outdoor smog leaks in through gaps around windows and doors, and Indian kitchens add their
          own smoke. Trying to clean every room usually means cleaning none of them well. Pick the
          room where people sleep, because that is where your family spends a third of the day.
        </p>
        <ul>
          <li>Keep its door and windows shut, and tape obvious gaps in the window frame.</li>
          <li>
            Run a purifier sized for the room. Its clean air delivery rate (CADR) should be roughly
            two thirds of the floor area in square feet.
          </li>
          <li>
            No purifier? Strap a MERV-13 filter to the back of a box or table fan. For a small
            bedroom it performs close to an entry-level purifier at a fraction of the cost.
          </li>
          <li>Air the room for ten minutes during the cleanest hours, then close it again.</li>
        </ul>

        <h2>Stop the smoke you make yourselves</h2>
        <p>
          Some of the worst indoor air in winter comes from inside the house. A burning mosquito
          coil or incense stick fills a closed room with fine particles. Frying without an exhaust
          does the same. A cigarette indoors can push a room above the level outside on a bad day.
        </p>
        <ul>
          <li>Switch the chimney or exhaust fan on before the pan goes on, not after.</li>
          <li>Swap coils for a plug-in repellent or a net; save incense for clean-air days.</li>
          <li>Anyone who smokes should do it outside, away from open windows.</li>
          <li>Mop with a damp cloth instead of sweeping; a broom throws dust back into the air.</li>
        </ul>

        <h2>Masks that actually work</h2>
        <p>
          Cloth and surgical masks do little against fine particles. A well-fitted N95 or FFP2
          respirator filters most of them, but only when it seals against the face. Press the metal
          strip around your nose, then breathe out hard: if you feel air escaping at the edges, it
          is leaking. Children need child-sized masks; an adult mask on a child leaks all the way
          round, so shortening their time outdoors helps more.
        </p>

        <h2>Who needs extra care</h2>
        <p>
          Children breathe faster than adults for their size and their lungs are still growing.
          Older people, anyone with asthma, COPD or a heart condition, and pregnant women feel smog
          sooner and harder. On Poor days and worse, keep their outdoor effort low, keep medicines
          within reach, and watch for a night-time cough, which is often the first sign.
        </p>
        <p>Breathlessness at rest, chest pain, or lips turning blue are emergencies. Dial 112.</p>

        <h2>Changing how you travel helps twice</h2>
        <p>
          A two-wheeler or auto puts you right in the exhaust of the vehicle ahead. A metro coach,
          with its sealed and filtered air, is one of the cleaner places in a smoggy city. Shifting
          an 8 km commute from a two-wheeler to the metro can cut the smog you breathe on the way by
          more than half and keep several kilograms of CO₂ out of the air each month.
        </p>

        <h2>Let Nivora do the daily maths</h2>
        <p>
          Everything above depends on today’s air in your city and on who lives in your home.{' '}
          <Link to="/signup">Create a free Nivora account</Link> and it will read your city’s
          stations every morning, find the cleanest hours, and give you a plan with a number on
          every step. You can also read <Link to="/how-it-works">how we measure the air</Link>.
        </p>
      </article>
      <AuthorBio />
    </PublicLayout>
  );
}
