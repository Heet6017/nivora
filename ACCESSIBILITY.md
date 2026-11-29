# Accessibility

Target: WCAG 2.2 AA.

- **Structure:** one `h1` per page, ordered headings, landmarks (`header`, `nav`, `main`, `aside`,
  `footer`), skip links, breadcrumbs on articles.
- **Forms:** every field has a visible label; hints are linked with `aria-describedby`; errors use
  `role="alert"`; groups use `fieldset` and `legend`.
- **Colour:** AQI categories are always written in words as well as colour, and text meets AA
  contrast on every surface (checked by axe in the tests).
- **Charts:** the 24-hour chart is an SVG with a title and description, plus a full data table under
  "See every hour".
- **Live updates:** chat uses `role="log"` with `aria-live`; saving and search results use
  `role="status"`.
- **Keyboard:** everything works without a mouse, with visible focus rings; the sidebar toggle
  reports `aria-expanded`; Escape closes the notification and account menus.
- **Motion:** every animation stops under `prefers-reduced-motion`, and hover lifts are disabled on
  touch devices.
- **Reading:** body text uses Atkinson Hyperlegible, a typeface designed for low-vision readers;
  line length stays near 66 characters; touch targets are at least 44 px.
- **Language:** `lang="en-IN"` on the page and `lang="hi"` on Hindi answers.

Automated checks: `vitest-axe` runs on the landing page, signup, the plan page and Help in
`src/client/journey.test.tsx`.
