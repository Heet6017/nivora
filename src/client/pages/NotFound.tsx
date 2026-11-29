import { Link } from 'react-router';
import { PublicLayout } from '../components/PublicLayout';
import { usePageMeta } from '../lib/seo';
import { META } from '../meta';

export function NotFound() {
  usePageMeta(META.notFound);
  return (
    <PublicLayout>
      <section className="notfound">
        <h1>This page does not exist.</h1>
        <p>
          The link may be old or mistyped. Go to the <Link to="/">home page</Link>, read the{' '}
          <Link to="/guide/winter-smog">winter smog guide</Link>, or{' '}
          <Link to="/login">sign in</Link> to see today’s plan.
        </p>
      </section>
    </PublicLayout>
  );
}
