# Testing

`npm run check` runs typecheck, lint, format check and the full suite. CI runs the same on every
push, then builds and audits dependencies.

| Suite                           | What it proves                                                                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shared/aqi.test.ts`        | National AQI bands for PM2.5 and PM10, cleanest-window search, time formatting                                                                            |
| `src/shared/impact.test.ts`     | Commute dose, CO₂ per month, purifier CADR and time to clear a room                                                                                       |
| `src/shared/plan.test.ts`       | Plan rules for smog days, sensitive groups, fuels, purifiers, commute swaps                                                                               |
| `src/shared/personal.test.ts`   | Health tips per condition, tip ranking, notification rules                                                                                                |
| `src/server/stations.test.ts`   | CPCB parsing, medians, offline stations, caching, rate-limit fallback                                                                                     |
| `src/server/airQuality.test.ts` | Open-Meteo parsing, caching, station calibration                                                                                                          |
| `src/server/ai.test.ts`         | Prompt guardrails, grounded facts, output validation, model fallback                                                                                      |
| `src/server/app.test.ts`        | Every API route on an in-memory Postgres: auth, Google OAuth, CSRF, profile, dashboard, checks, notifications, support, chat                              |
| `src/client/journey.test.tsx`   | Full UI journeys with axe scans: signup, five-step onboarding, dashboard, plan, notifications, assistant, tips, purifier calculator, Help, sidebar toggle |
| `src/client/lib/time.test.ts`   | Timezone-aware greetings and reminders                                                                                                                    |
