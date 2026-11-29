import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { SITE } from '../site';
import { Logo } from './Logo';

/** Structured data for search engines and AI answer engines. Never executed by the browser. */
export function JsonLd({ data }: { data: object }) {
  // Escaping "<" keeps the JSON from closing the script tag early.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header__inner">
          <Logo draw />
          <nav className="site-nav" aria-label="Main">
            <NavLink to="/guide/winter-smog" className="hide-sm">
              Smog guide
            </NavLink>
            <NavLink to="/how-it-works" className="hide-sm">
              How it works
            </NavLink>
            <Link to="/login">Sign in</Link>
            <Link to="/signup" className="button">
              Get my plan
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="site-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer__inner">
          <div>
            <Logo dark />
            <p>
              Live air from CPCB monitoring stations and the Copernicus CAMS forecast, turned into a
              daily plan for Indian families. General guidance, not medical advice.
            </p>
          </div>
          <div>
            <h2>Read</h2>
            <ul>
              <li>
                <Link to="/guide/winter-smog">Winter smog guide for families</Link>
              </li>
              <li>
                <Link to="/how-it-works">How Nivora measures the air</Link>
              </li>
              <li>
                <Link to="/privacy">Privacy</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Use</h2>
            <ul>
              <li>
                <Link to="/signup">Create a free account</Link>
              </li>
              <li>
                <Link to="/login">Sign in</Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}

export function AuthorBio() {
  return (
    <aside className="author" aria-labelledby="author-name">
      <span className="author__mark" aria-hidden="true">
        {SITE.author.initials}
      </span>
      <div>
        <h2 id="author-name">Written by {SITE.author.name}</h2>
        <p>{SITE.author.bio}</p>
      </div>
    </aside>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <ol>
          {items.map((item, i) =>
            i === items.length - 1 ? (
              <li key={item.path} aria-current="page">
                {item.name}
              </li>
            ) : (
              <li key={item.path}>
                <Link to={item.path}>{item.name}</Link>
              </li>
            ),
          )}
        </ol>
      </nav>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: items.map((item, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: item.name,
            item: `${SITE.url}${item.path}`,
          })),
        }}
      />
    </>
  );
}
