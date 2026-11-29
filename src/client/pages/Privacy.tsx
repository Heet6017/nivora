import { Link } from 'react-router';
import { Breadcrumbs, PublicLayout } from '../components/PublicLayout';
import { usePageMeta } from '../lib/seo';
import { META } from '../meta';

export function Privacy() {
  usePageMeta(META.privacy);

  return (
    <PublicLayout>
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Privacy', path: '/privacy' },
        ]}
      />
      <header className="article-head">
        <h1>Privacy at Nivora</h1>
        <p>What we keep, why we keep it, and how to remove it. Updated 29 November 2026.</p>
      </header>

      <article className="prose">
        <h2>What we store</h2>
        <ul>
          <li>
            <strong>Your account:</strong> name, email, and either a scrambled (hashed) password or
            your Google account ID if you sign in with Google. We never see your Google password.
          </li>
          <li>
            <strong>Your household answers:</strong> city, who lives with you, health conditions you
            choose to share, commute, home and alert settings. These personalise your plan.
          </li>
          <li>
            <strong>What you do in the app:</strong> steps you tick off, your conversations with the
            assistant, your notifications and any support messages you send.
          </li>
        </ul>

        <h2>What stays on your device only</h2>
        <p>
          Your family emergency card, smog-night kit checklist, sidebar preference and which
          sections you open most are saved in your browser and never sent to us.
        </p>

        <h2>Who else sees data</h2>
        <ul>
          <li>
            <strong>Google Gemini</strong> receives your household answers, your first name and
            today’s readings to write your summary and answer your questions. Your email is not
            sent.
          </li>
          <li>
            <strong>Open-Meteo and data.gov.in</strong> receive only the coordinates or name of your
            city, to look up air quality.
          </li>
          <li>
            <strong>Railway and Cloudflare</strong> host the app and database.
          </li>
        </ul>
        <p>We do not sell data, show ads, or use tracking or analytics cookies.</p>

        <h2>Cookies</h2>
        <p>
          One essential cookie keeps you signed in. A second, short-lived cookie protects Google
          sign-in while it completes. Neither is used for tracking.
        </p>

        <h2>Deleting your data</h2>
        <p>
          Open Settings and choose Delete account. Your account and everything linked to it is
          removed straight away. To clear what is stored on your device, clear this site’s data in
          your browser.
        </p>

        <h2>Questions</h2>
        <p>
          Signed in? Use the contact form on the Help and support page. You can also read{' '}
          <Link to="/how-it-works">how Nivora measures the air</Link>.
        </p>
      </article>
    </PublicLayout>
  );
}
