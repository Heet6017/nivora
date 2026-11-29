import { z } from 'zod';
import type { HourReading } from '../shared/aqi.js';
import type { AirSnapshot } from '../shared/plan.js';
import type { Location } from '../shared/schemas.js';
import { TtlCache } from './cache.js';
import type { StationReading, StationClient } from './stations.js';

const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 8000;

/** Raised when an upstream data source fails or returns unusable data. */
export class UpstreamError extends Error {}

export interface Place {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export interface AirClient {
  getAir(location: Location): Promise<AirSnapshot>;
  searchPlaces(query: string): Promise<Place[]>;
}

const nullableNumber = z.number().nullable();

// Upstream responses are a trust boundary: validate before use.
const AirResponse = z.object({
  timezone: z.string(),
  current: z.object({ time: z.string(), pm2_5: nullableNumber, pm10: nullableNumber }),
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: z.array(nullableNumber),
    pm10: z.array(nullableNumber),
  }),
});

const GeoResponse = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
});

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

async function getJson(fetchImpl: FetchLike, url: URL): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new UpstreamError(`Request to ${url.host} failed`, { cause: err });
  }
  if (!res.ok) throw new UpstreamError(`${url.host} responded ${res.status}`);
  return res.json();
}

/** A parsed model forecast plus its trailing 24-hour means, used to calibrate against stations. */
export interface ModelSnapshot {
  snapshot: AirSnapshot;
  daily: { pm25: number; pm10: number };
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Builds the next 24 hourly readings from the current hour, filling gaps with the last known value. */
export function toSnapshot(raw: unknown, location: Location, now: Date): AirSnapshot {
  return parseModel(raw, location, now).snapshot;
}

export function parseModel(raw: unknown, location: Location, now: Date): ModelSnapshot {
  const parsed = AirResponse.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Air quality data had an unexpected shape');
  const { timezone, current, hourly } = parsed.data;

  const currentHour = current.time.slice(0, 13);
  const start = hourly.time.findIndex((t) => t.slice(0, 13) >= currentHour);
  if (start < 0) throw new UpstreamError('No forecast hours available');

  const hours: HourReading[] = [];
  let lastPm25 = current.pm2_5 ?? hourly.pm2_5[start] ?? null;
  let lastPm10 = current.pm10 ?? hourly.pm10[start] ?? null;
  for (let i = start; i < hourly.time.length && hours.length < 24; i++) {
    lastPm25 = hourly.pm2_5[i] ?? lastPm25;
    lastPm10 = hourly.pm10[i] ?? lastPm10;
    if (lastPm25 === null) continue;
    hours.push({ time: hourly.time[i] as string, pm25: lastPm25, pm10: lastPm10 ?? 0 });
  }
  const first = hours[0];
  if (!first) throw new UpstreamError('Air quality data had no PM2.5 readings');

  // The 24 model hours ending now match the window of CPCB's 24-hour averages.
  const past = (series: (number | null)[]) =>
    series.slice(Math.max(0, start - 23), start + 1).filter((v): v is number => v !== null);
  const past25 = past(hourly.pm2_5);
  const past10 = past(hourly.pm10);

  return {
    snapshot: {
      location,
      timezone,
      current: {
        time: current.time,
        pm25: current.pm2_5 ?? first.pm25,
        pm10: current.pm10 ?? first.pm10,
      },
      hours,
      fetchedAt: now.toISOString(),
      source: { kind: 'model' },
    },
    daily: {
      pm25: past25.length ? mean(past25) : first.pm25,
      pm10: past10.length ? mean(past10) : first.pm10,
    },
  };
}

/**
 * Anchors the model to ground truth: the current reading becomes the CPCB station value, and
 * the hourly forecast is scaled by station ÷ model (24-hour means) so its shape is kept but its
 * level matches the stations. Without station data the model snapshot is returned unchanged.
 */
export function calibrate(model: ModelSnapshot, reading: StationReading | null): AirSnapshot {
  const { snapshot, daily } = model;
  if (!reading || (reading.pm25 === null && reading.pm10 === null)) return snapshot;
  const ratio = (observed: number | null, modelled: number) =>
    observed === null || modelled <= 0 ? null : clamp(observed / modelled, 0.25, 5);
  const k25 = ratio(reading.pm25, daily.pm25);
  const k10 = ratio(reading.pm10, daily.pm10);
  const f25 = k25 ?? k10 ?? 1;
  const f10 = k10 ?? k25 ?? 1;

  return {
    ...snapshot,
    current: {
      time: snapshot.current.time,
      pm25: reading.pm25 ?? snapshot.current.pm25 * f25,
      pm10: reading.pm10 ?? snapshot.current.pm10 * f10,
    },
    hours: snapshot.hours.map((h) => ({ ...h, pm25: h.pm25 * f25, pm10: h.pm10 * f10 })),
    source: {
      kind: 'stations',
      stations: reading.stations,
      updated: reading.updated,
      calibration: Math.round(f25 * 100) / 100,
    },
  };
}

/** Shared label for browser geolocation, which has no city name to match stations. */
export const DEVICE_LOCATION_NAME = 'Your location';

export function createAirClient(
  fetchImpl: FetchLike = fetch,
  now = () => new Date(),
  stations?: StationClient,
): AirClient {
  const airCache = new TtlCache<ModelSnapshot>(15 * 60_000);
  const placeCache = new TtlCache<Place[]>(24 * 3600_000);

  return {
    async getAir(location) {
      // ~1 km grid: nearby requests share one upstream call.
      const key = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
      let model = airCache.get(key);
      if (!model) {
        const url = new URL(AIR_URL);
        url.search = new URLSearchParams({
          latitude: location.latitude.toFixed(4),
          longitude: location.longitude.toFixed(4),
          current: 'pm2_5,pm10',
          hourly: 'pm2_5,pm10',
          timezone: 'auto',
          past_days: '1',
          forecast_days: '2',
        }).toString();
        model = parseModel(await getJson(fetchImpl, url), location, now());
        airCache.set(key, model);
      }

      const reading =
        stations && location.name !== DEVICE_LOCATION_NAME
          ? await stations.cityReading(location.name)
          : null;
      return calibrate({ ...model, snapshot: { ...model.snapshot, location } }, reading);
    },

    async searchPlaces(query) {
      const key = query.toLowerCase();
      const cached = placeCache.get(key);
      if (cached) return cached;

      const url = new URL(GEO_URL);
      url.search = new URLSearchParams({
        name: query,
        count: '6',
        language: 'en',
        format: 'json',
      }).toString();
      const parsed = GeoResponse.safeParse(await getJson(fetchImpl, url));
      if (!parsed.success) throw new UpstreamError('Place search returned an unexpected shape');
      const places = (parsed.data.results ?? []).map((r) => ({
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(', '),
        latitude: r.latitude,
        longitude: r.longitude,
      }));
      placeCache.set(key, places);
      return places;
    },
  };
}
