/** Public site settings. SITE_URL comes from the build so canonical links match the deployment. */
export const SITE = {
  name: 'Nivora',
  url: (import.meta.env.VITE_SITE_URL ?? 'https://nivora.pages.dev').replace(/\/$/, ''),
  tagline: 'Plan your family’s day around the smog',
  author: {
    name: 'The Nivora team',
    initials: 'NV',
    bio: 'Nivora is built by a small team of engineers in India who live through the smog season every winter. We write every guide from official CPCB data, WHO guidance and published exposure research, and we update them each season.',
  },
} as const;

export const PUBLIC_ROUTES = ['/', '/guide/winter-smog', '/how-it-works'] as const;
