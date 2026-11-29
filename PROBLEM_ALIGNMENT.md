# Problem statement alignment

**Challenge 6: Urban Air Quality Assistant.** Build a GenAI-powered assistant that helps families
and communities navigate severe winter smog and urban air pollution, suggesting low-emission daily
routines, indoor air quality hacks and sustainable alternatives tailored to their location and
lifestyle, while clearly explaining the direct impact of their choices.

## Requirements traceability

| ID  | Requirement from the brief          | Where it lives                                                                                                                                           | Verified by                                                                   |
| --- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| R1  | GenAI-powered assistant             | `src/server/ai.ts` (structured summary, streaming chat, model fallback), `src/client/pages/AskPage.tsx`                                                  | `ai.test.ts`, `app.test.ts` "assistant", `journey.test.tsx`                   |
| R2  | Families                            | Household profile with adults, children, elders and conditions: `HouseholdSchema` in `src/shared/schemas.ts`, `src/client/pages/Onboarding.tsx`          | `plan.test.ts` "household schema", `journey.test.tsx` onboarding              |
| R3  | Communities                         | City-level AQI and alerts for every household in a city: `buildNotifications` in `src/shared/personal.ts`; live city card on the landing page            | `personal.test.ts` "buildNotifications"                                       |
| R4  | Severe winter smog, urban pollution | CPCB station AQI with PM2.5 and PM10, 24-hour forecast calibrated to stations: `src/server/stations.ts`, `src/server/airQuality.ts`, `src/shared/aqi.ts` | `stations.test.ts`, `airQuality.test.ts` "station calibration", `aqi.test.ts` |
| R5  | Low-emission daily routines         | Daily plan with timed steps and check-offs: `src/shared/plan.ts`, `src/client/pages/PlanPage.tsx`                                                        | `plan.test.ts` "buildPlan", `app.test.ts` "saves plan check-offs"             |
| R6  | Indoor air quality hacks            | Ranked tips library and purifier calculator: `TIPS` in `src/shared/personal.ts`, `requiredCadrCfm` in `src/shared/impact.ts`                             | `personal.test.ts` "rankTips", `impact.test.ts` "purifier sizing"             |
| R7  | Sustainable alternatives            | Commute swaps with CO₂ and exposure change: `buildSwaps` in `src/shared/plan.ts`                                                                         | `plan.test.ts` "buildSwaps"                                                   |
| R8  | Tailored to location                | City search, device location, per-city stations: `src/client/components/CitySearch.tsx`, `src/server/stations.ts`                                        | `airQuality.test.ts` "asks stations by city name"                             |
| R9  | Tailored to lifestyle               | Commute, exercise time, cooking fuel, purifier, incense, smoking and outdoor work in `HouseholdSchema`; every plan rule reads them                       | `plan.test.ts`, `personal.test.ts`                                            |
| R10 | Clearly explain the direct impact   | Every step carries a figure (percent less PM2.5, kg CO₂ a month, minutes to clear a room); method page `src/client/pages/HowItWorks.tsx`                 | `plan.test.ts` impact strings, `impact.test.ts`                               |

## Beyond the brief

- Health guidance for each condition, with clear thresholds for getting help.
- Accounts with Google sign-in, so plans, chats and check-offs follow the family across devices.
- Assistant answers in English or Hindi.
- Help and support with a stored contact form.
