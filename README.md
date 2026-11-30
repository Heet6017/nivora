<div align="center">

<img src="public/favicon.svg" width="88" alt="Nivora logo">

# Nivora

**A GenAI assistant that helps Indian families plan their day around winter smog.**

[![Live site](https://img.shields.io/badge/Live%20site-nivora--8aj.pages.dev-2F6B4A?logo=cloudflare&logoColor=white)](https://nivora-8aj.pages.dev)
[![CI](https://github.com/Heet6017/nivora/actions/workflows/ci.yml/badge.svg)](https://github.com/Heet6017/nivora/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Railway-4169E1?logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-GenAI-8E75B2?logo=googlegemini&logoColor=white)
![Tests](https://img.shields.io/badge/tests-112-2EA44F)
![WCAG 2.2 AA](https://img.shields.io/badge/WCAG-2.2%20AA-0A7D3B)
![License](https://img.shields.io/badge/license-MIT-green)

<img src="docs/images/landing.png" alt="Nivora landing page: 'Plan your family's day around the smog', with Delhi's live AQI of 387 (Very poor) and the cleanest hours of the day" width="90%">

**[▶ Open Nivora](https://nivora-8aj.pages.dev)**

</div>

---

Nivora reads the official air quality for your city from CPCB monitoring stations, finds the
cleanest hours of the day, and turns them into a plan for your commute, your children, your
health and your home. Every step carries a number, and a Gemini-powered assistant answers
questions using your live readings and your household.

> Built for PromptWars Virtual, Challenge 6: Urban Air Quality Assistant.

## For judges

| Criterion                   | Evidence                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| Problem statement alignment | [PROBLEM_ALIGNMENT.md](PROBLEM_ALIGNMENT.md): every requirement mapped to code and tests |
| Security                    | [SECURITY.md](SECURITY.md): threats, mitigations, code and the tests that prove them     |
| Accessibility               | [ACCESSIBILITY.md](ACCESSIBILITY.md): WCAG 2.2 AA checklist, axe scans in the test suite |
| Testing                     | [TESTING.md](TESTING.md): 112 tests across logic, API and full UI journeys               |
| Efficiency                  | [EFFICIENCY.md](EFFICIENCY.md): caching, database indexes and bundle size                |
| Code quality                | TypeScript strict, ESLint and Prettier with zero warnings, CI on every push              |

## What it does

| The brief asks for                        | Nivora delivers                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Help families navigate severe winter smog | Official CPCB AQI for your city, a 24-hour forecast, and the cleanest two-hour window shown first      |
| Low-emission daily routines               | A daily plan with check-offs: errands, exercise, children's play, ventilation, commute                 |
| Indoor air quality hacks                  | A ranked library of home-air, kitchen and mask hacks, ordered by how well each fits your home          |
| Sustainable alternatives                  | Commute swaps (for example two-wheeler to metro) with the smog and CO₂ change per month                |
| Tailored to location and lifestyle        | Five-step account setup: city, who lives with you and their health, routine, home, language and alerts |
| Clearly explain the direct impact         | "72% less PM2.5 than at 11 PM", "8.7 kg CO₂ saved a month", "6x the WHO limit"                         |

Product features:

- **Accounts**: email and password, or Google sign-in. Sessions are httpOnly cookies.
- **Personal dashboard**: AQI with a counting reveal, the smog ribbon chart, an AI summary, steps done,
  health guidance and hacks for your household.
- **Daily plan**: every step grouped by outside, health and home, ticked off and saved per day.
- **Ask Nivora**: a streaming assistant in English or Hindi with saved conversation history.
- **Health**: guidance per condition (asthma, COPD, heart, pregnancy, allergies, children, elders,
  outdoor work, smokers) plus when to get help.
- **Notifications**: an in-app bell for the cleanest window, poor-air days and a daily summary, plus
  an optional device notification when the cleanest window starts.
- **Help and support**: getting started, common questions, the AQI scale, emergency numbers and a
  contact form stored for follow-up.
- **Purifier calculator**: the CADR a room needs and how fast a purifier clears it.
- **Responsive**: an expandable sidebar on desktop, a bottom tab bar on phones.

## How Gen AI is used

Nivora uses **Google Gemini** (`@google/genai`) only to explain facts the code has already computed:

1. **Daily summary** (`GET /api/dashboard`): the server builds the plan deterministically and sends
   Gemini a facts JSON (readings, cleanest window, household, each step and its impact). Gemini
   returns structured JSON enforced by a response schema: a short summary and a personal reason per
   step. Output is validated with zod; reasons for unknown steps are dropped. Results are cached per
   household per hour.
2. **Ask Nivora** (`POST /api/chat`): streamed answers with the same facts as context and the last 20
   turns of history from the database.

Guardrails: never invent numbers, stay on topic, no diagnosis, user text is wrapped in
`<user_message>` tags that users cannot break out of. Models fall back in order
(`GEMINI_MODELS`), and if Gemini is unavailable the full plan still loads from rules.

## Architecture

```mermaid
flowchart LR
  B[Browser] --> CF[Cloudflare Pages: prerendered pages + SPA]
  CF -->|/api/* via Pages Function| API[Railway: Express API]
  API --> PG[(Railway Postgres)]
  API --> CPCB[CPCB stations via data.gov.in]
  API --> OM[Open-Meteo CAMS forecast + geocoding]
  API --> G[Gemini]
```

The browser only ever talks to one origin. A Cloudflare Pages Function proxies `/api/*` to the
Railway API, so session cookies stay first-party and no CORS is needed.

```
src/
  shared/   Pure logic used by both sides, 100% line coverage
    aqi.ts        National AQI bands for PM2.5 and PM10, cleanest window, time helpers
    impact.ts     Exposure and CO₂ model for commute modes
    plan.ts       Daily plan and commute swaps
    personal.ts   Health tips, tips library ranking, notification rules
    schemas.ts    zod schemas for every request and the household profile
  server/
    app.ts        Routes, auth, CSRF, rate limits, caching, error mapping
    auth.ts       scrypt passwords, sessions, Google OAuth with PKCE
    store.ts      Postgres schema, migrations and queries
    airQuality.ts Open-Meteo client, station calibration
    stations.ts   CPCB station client
    ai.ts         Gemini prompts, structured output, streaming, model fallback
  client/
    pages/        Landing, guide, how-it-works, auth, onboarding, dashboard, plan, ask, tips, health, settings
    components/   App shell, smog ribbon, household fields, city search
scripts/prerender.mjs    Static HTML, sitemap, robots, llms.txt, Cloudflare routing
functions/api/[[path]].js Cloudflare Pages proxy to the API
```

## Quality checklist

**Security**

- Passwords hashed with scrypt; constant-time checks; the same error for unknown email and wrong
  password.
- Sessions: 256-bit random tokens, only their SHA-256 hash is stored; httpOnly, SameSite=Lax, Secure in
  production; expired sessions swept hourly.
- CSRF: SameSite cookies plus an Origin check on every write.
- Google sign-in uses the authorisation code flow with PKCE and a state cookie; only verified emails
  are accepted.
- zod validation on every body, query and stored profile; 16 KB body limit; validated upstream data.
- Strict CSP with no inline scripts or styles and no `data:` fonts; HSTS, nosniff, frame-ancestors none.
- Rate limits per client IP (trusted from the edge only with the proxy secret): 10 auth attempts per
  15 minutes, 20 AI calls and 60 data calls per minute.
- Account deletion removes every row for the user (foreign keys cascade).

**Efficiency and database**

- Indexed lookups for sessions, chats, notifications and checks; idempotent inserts with
  `ON CONFLICT`; a pooled `pg` connection.
- Caches: CAMS forecast 15 minutes per ~1 km grid, CPCB stations 20 minutes per city, geocoding 24 hours,
  AI summaries per household per hour.
- Public pages are prerendered HTML; signed-in screens are code-split; hashed assets are cached for a
  year; fonts are self-hosted; about 92 KB of gzipped JS on first load.

**Accessibility**: semantic landmarks, skip links, one h1 per page, labelled fields, keyboard and
focus states, colour never used alone, text alternatives for the chart, `aria-live` for chat and
status, reduced motion respected, axe checks in the test suite.

**SEO and GEO**: prerendered landing, guide and methodology pages with unique titles under 60
characters and unique descriptions; canonical URLs; Organization, WebApplication, FAQPage, Article,
TechArticle and BreadcrumbList structured data; `sitemap.xml`, `robots.txt`, `llms.txt`; a real 404;
app screens are `noindex`.

**Testing**: 112 tests (Vitest, Testing Library, supertest, axe, pg-mem). They cover AQI maths,
plans, personalisation, the station client, auth and Google OAuth, every API route, and a full UI
journey from signup through onboarding to the dashboard, plan, assistant and tips.

```bash
npm run check      # typecheck + lint + format check + tests
npm run coverage
```

## Run it locally

Requires Node 22+. No database needed locally: without `DATABASE_URL` the API uses an in-memory
Postgres.

```bash
npm install
cp .env.example .env    # add keys you have; all are optional locally
npm run dev             # API on :8080, app on http://localhost:5173
```

Production-style single server: `npm run build && npm start` (http://localhost:8080).

## Deploy

**Backend on Railway**

1. Create a project with a **PostgreSQL** database and a service from this repository. The Dockerfile
   builds and runs the API.
2. Set variables on the service: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `APP_ORIGIN` (your Pages
   URL), `GEMINI_API_KEY`, `DATA_GOV_IN_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `PROXY_SECRET`, `SERVE_CLIENT=false`.
3. Tables are created on start.

**Frontend on Cloudflare Pages**

1. Build command `npm ci && npm run build`, output directory `dist/client`. The `functions/` folder is
   picked up automatically.
2. Set `BACKEND_URL` (the Railway URL), `PROXY_SECRET` (same value as the API), and
   `VITE_SITE_URL` (the Pages URL).
3. In Google Cloud, add `<Pages URL>/api/auth/google/callback` as an authorised redirect URI.

## Data and assumptions

- **Current AQI**: CPCB continuous monitoring stations via the
  [data.gov.in real-time AQI feed](https://www.data.gov.in/resource/real-time-air-quality-index-various-locations),
  median of 24-hour averages across a city's stations.
- **Forecast**: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (Copernicus
  CAMS), scaled by station ÷ model over the same 24 hours, capped between 0.25 and 5.
- **AQI**: India National AQI, the higher of the PM2.5 and PM10 sub-indices.
- **Impact figures** are planning estimates for comparing options, not measurements. All assumptions
  are listed on the in-app "How it works" page and in `src/shared/impact.ts`.

Nivora gives general guidance, not medical advice.

## License

MIT
