import type { PageMeta } from './lib/seo';

/** Head tags for crawlable pages. Shared by the pages and the build-time prerenderer. */
export const META = {
  home: {
    title: 'Nivora: Smog Plan for Indian Families | Live AQI',
    description:
      'Live CPCB air quality for your city, the cleanest hours of the day, and a daily plan for your commute, children and home. Free for Indian families.',
    path: '/',
  },
  guide: {
    title: 'Winter Smog Guide: Protect Your Family | Nivora',
    description:
      'A practical guide for Indian families: when to go out during winter smog, how to clean the air at home cheaply, which masks work, and when to see a doctor.',
    path: '/guide/winter-smog',
  },
  howItWorks: {
    title: 'How India’s AQI Is Calculated | Nivora',
    description:
      'How Nivora reads CPCB stations, converts PM2.5 and PM10 into India’s National AQI, finds the cleanest hours, and estimates what each choice saves.',
    path: '/how-it-works',
  },
  privacy: {
    title: 'Privacy | Nivora',
    description:
      'What Nivora stores, what stays on your device, who else sees data, and how to delete your account.',
    path: '/privacy',
  },
  notFound: {
    title: 'Page not found | Nivora',
    description: 'This page does not exist.',
    path: '/404',
    noindex: true,
  },
} satisfies Record<string, PageMeta>;
