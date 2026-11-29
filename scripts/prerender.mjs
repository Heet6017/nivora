// Build step: turns public routes into static HTML, writes the app shell copies, sitemap and
// Cloudflare Pages routing files. Runs after `vite build` and the SSR build.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve('dist/client');
const { render, META, SITE } = await import(
  pathToFileURL(path.resolve('dist/ssr/entry-server.js')).href
);
const template = await readFile(path.join(root, 'index.html'), 'utf8');
const today = new Date().toISOString().slice(0, 10);

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function page({ title, description, path: p, noindex }, body = '') {
  const url = `${SITE.url}${p === '/404' ? '/' : p}`;
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE.name}" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ].join('\n    ');
  return template
    .replace(/<title>.*?<\/title>/s, head)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

async function write(rel, html) {
  const file = path.join(root, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

const publicPages = [
  ['index.html', META.home],
  ['guide/winter-smog/index.html', META.guide],
  ['how-it-works/index.html', META.howItWorks],
];
for (const [file, meta] of publicPages) await write(file, page(meta, render(meta.path)));
await write('404.html', page(META.notFound, render('/this-page-does-not-exist')));

// Signed-in and auth screens render in the browser; they get an empty, noindex shell.
const shell = page({
  title: 'Nivora',
  description: 'Your household air plan.',
  path: '/app',
  noindex: true,
});
for (const p of ['app', 'login', 'signup', 'onboarding']) await write(`${p}/index.html`, shell);

await write(
  '_redirects',
  ['/app/*  /app/index.html  200', '/guide  /guide/winter-smog  301', ''].join('\n'),
);
await write(
  '_headers',
  [
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/*',
    "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com",
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: geolocation=(self), camera=(), microphone=()',
    '',
  ].join('\n'),
);

const urls = publicPages.map(([, m]) => m.path);
await write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE.url}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);
await write(
  'robots.txt',
  `User-agent: *
Allow: /
Disallow: /app
Disallow: /api/
Disallow: /onboarding

Sitemap: ${SITE.url}/sitemap.xml
`,
);
// llms.txt: a plain summary for AI answer engines (generative engine optimisation).
await write(
  'llms.txt',
  `# ${SITE.name}

> ${SITE.name} gives Indian families a daily plan for winter smog: the official CPCB air quality for their city, the cleanest hours of the day, and steps for commuting, children, health and home air, each with its measured or estimated impact.

## Key pages
- [Home](${SITE.url}/): live AQI for major Indian cities and what the app does.
- [Winter smog guide for families](${SITE.url}/guide/winter-smog): when to go out, cleaning indoor air, masks, who needs extra care.
- [How Nivora measures the air](${SITE.url}/how-it-works): data sources, India National AQI bands for PM2.5 and PM10, calibration and impact assumptions.

## Facts
- AQI source: CPCB continuous monitoring stations via data.gov.in, median of 24-hour averages per city.
- Forecast: Copernicus CAMS hourly PM2.5 and PM10, scaled to match station readings.
- AQI scale: India National AQI; reported value is the higher of the PM2.5 and PM10 sub-indices.
- The AI (Google Gemini) only explains computed facts; it does not produce readings.
`,
);
console.log(
  `Prerendered ${publicPages.length + 1} pages, ${4} app shells, sitemap and routing files.`,
);
