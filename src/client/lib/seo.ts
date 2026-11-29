import { useEffect } from 'react';
import { SITE } from '../site';

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}

function upsert(selector: string, create: () => HTMLElement, set: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  set(el);
}

/** Keeps title, description, canonical and robots in sync during client-side navigation. */
export function usePageMeta({ title, description, path, noindex }: PageMeta) {
  useEffect(() => {
    document.title = title;
    const meta = (name: string, content: string, attr = 'name') =>
      upsert(
        `meta[${attr}="${name}"]`,
        () =>
          Object.assign(document.createElement('meta'), { [attr === 'name' ? 'name' : '']: name }),
        (el) => {
          el.setAttribute(attr, name);
          el.setAttribute('content', content);
        },
      );
    meta('description', description);
    meta('robots', noindex ? 'noindex, nofollow' : 'index, follow');
    meta('og:title', title, 'property');
    meta('og:description', description, 'property');
    meta('og:url', `${SITE.url}${path}`, 'property');
    upsert(
      'link[rel="canonical"]',
      () => Object.assign(document.createElement('link'), { rel: 'canonical' }),
      (el) => el.setAttribute('href', `${SITE.url}${path}`),
    );
  }, [title, description, path, noindex]);
}
