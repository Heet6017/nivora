import { z } from 'zod';
import { TtlCache } from './cache.js';

/** CPCB "Real time Air Quality Index from various locations" on data.gov.in. */
const CPCB_URL = 'https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69';
/**
 * data.gov.in's published sample key: shared and rate-limited, so results are best-effort.
 * Set DATA_GOV_IN_API_KEY to a free personal key for reliable station data.
 */
export const SAMPLE_KEY = '579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b';
const TIMEOUT_MS = 8000;

/** Median of CPCB 24-hour averages across a city's stations. */
export interface StationReading {
  pm25: number | null;
  pm10: number | null;
  stations: string[];
  updated: string;
}

export interface StationClient {
  /** Null when the city has no reporting station or the feed is unavailable. */
  cityReading(city: string): Promise<StationReading | null>;
}

const Records = z.object({
  records: z.array(
    z.object({
      station: z.string(),
      pollutant_id: z.string(),
      avg_value: z.union([z.string(), z.number()]),
      last_update: z.string(),
    }),
  ),
});

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
type Pollutant = 'PM2.5' | 'PM10';

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export function createStationClient(
  apiKey: string = SAMPLE_KEY,
  fetchImpl: FetchLike = fetch,
  log: (message: string, err?: unknown) => void = console.error,
): StationClient {
  // Stations publish hourly; failures are cached too so a flaky feed is not hammered.
  const cache = new TtlCache<StationReading | null>(20 * 60_000);

  async function pollutant(city: string, id: Pollutant) {
    const url = new URL(CPCB_URL);
    url.search = new URLSearchParams({
      'api-key': apiKey,
      format: 'json',
      limit: '50',
      'filters[city]': city,
      'filters[pollutant_id]': id,
    }).toString();
    const res = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`data.gov.in responded ${res.status}`);
    const parsed = Records.safeParse(await res.json());
    if (!parsed.success) throw new Error('data.gov.in returned an unexpected shape');
    // Offline stations report "NA".
    return parsed.data.records
      .filter((r) => r.pollutant_id === id)
      .map((r) => ({ ...r, value: Number(r.avg_value) }))
      .filter((r) => Number.isFinite(r.value) && r.value > 0);
  }

  return {
    async cityReading(city) {
      const key = city.trim().toLowerCase();
      const cached = cache.get(key);
      if (cached !== undefined) return cached;

      let reading: StationReading | null = null;
      try {
        const [pm25, pm10] = await Promise.all([pollutant(city, 'PM2.5'), pollutant(city, 'PM10')]);
        const all = [...pm25, ...pm10];
        if (all.length > 0) {
          reading = {
            pm25: median(pm25.map((r) => r.value)),
            pm10: median(pm10.map((r) => r.value)),
            stations: [...new Set(all.map((r) => r.station.split(',')[0]?.trim() || r.station))],
            updated: all[0]?.last_update ?? '',
          };
        }
      } catch (err) {
        log(`CPCB station data unavailable for ${city}`, err);
      }
      cache.set(key, reading);
      return reading;
    },
  };
}
