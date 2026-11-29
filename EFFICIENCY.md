# Efficiency

- **Caching:** CAMS forecast for 15 minutes per ~1 km grid; CPCB stations for 20 minutes per city,
  including failures so a busy feed is not hammered; geocoding for 24 hours; AI summaries per
  household per hour; public air responses with `max-age=600`; hashed assets cached for a year.
  HTML always revalidates so new deploys show at once.
- **Database:** indexed lookups for sessions, chats, notifications and plan checks; idempotent
  `ON CONFLICT` inserts; pooled connections; expired sessions swept hourly.
- **Network:** one dashboard call returns air, plan, AI summary, health tips, checks and
  notifications; chat streams token by token; gzip compression.
- **Front end:** public pages are prerendered HTML; signed-in screens are code-split; fonts are
  self-hosted; about 92 KB of gzipped JavaScript on first load.
- **AI:** one Gemini call per household per hour for the summary. The plan never waits on it and
  falls back to rules if it fails.
