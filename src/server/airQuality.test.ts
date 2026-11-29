import { calibrate, createAirClient, parseModel, toSnapshot, UpstreamError } from './airQuality';
import { DELHI } from '../test/fixtures';

const NOW = new Date('2026-11-29T03:00:00Z');

function upstream(pm25: (number | null)[], currentPm: number | null = 150) {
  return {
    timezone: 'Asia/Kolkata',
    current: { time: '2026-11-29T02:30', pm2_5: currentPm, pm10: 200 },
    hourly: {
      time: pm25.map((_, i) => `2026-11-29T${String(i).padStart(2, '0')}:00`),
      pm2_5: pm25,
      pm10: pm25.map((v) => (v === null ? null : v * 1.3)),
    },
  };
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('toSnapshot', () => {
  it('starts at the current hour and fills gaps with the last value', () => {
    const snap = toSnapshot(upstream([100, 110, 120, null, 140]), DELHI, NOW);
    expect(snap.hours.map((h) => h.time.slice(11, 13))).toEqual(['02', '03', '04']);
    expect(snap.hours.map((h) => h.pm25)).toEqual([120, 120, 140]);
    expect(snap.current.pm25).toBe(150);
    expect(snap.timezone).toBe('Asia/Kolkata');
  });

  it('caps the forecast at 24 hours', () => {
    const many = Array.from({ length: 48 }, (_, i) => i);
    const raw = upstream(many);
    raw.hourly.time = many.map((i) =>
      new Date(Date.UTC(2026, 10, 29, i)).toISOString().slice(0, 16),
    );
    expect(toSnapshot(raw, DELHI, NOW).hours).toHaveLength(24);
  });

  it('falls back to the first hour when the current reading is missing', () => {
    const snap = toSnapshot(upstream([100, 110, 120], null), DELHI, NOW);
    expect(snap.current.pm25).toBe(120);
  });

  it('rejects malformed or empty data', () => {
    expect(() => toSnapshot({ nope: true }, DELHI, NOW)).toThrow(UpstreamError);
    expect(() => toSnapshot(upstream([null, null, null], null), DELHI, NOW)).toThrow(UpstreamError);
  });
});

describe('createAirClient', () => {
  it('caches air data for nearby requests', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(upstream([100, 110, 120, 130])));
    const client = createAirClient(fetchMock, () => NOW);
    await client.getAir(DELHI);
    const second = await client.getAir({ ...DELHI, name: 'Home', latitude: 28.6512 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.location.name).toBe('Home');
  });

  it('sends coordinates and asks for local time', async () => {
    const fetchMock = vi.fn(async (_url: string) => jsonResponse(upstream([100, 110, 120])));
    await createAirClient(fetchMock, () => NOW).getAir(DELHI);
    const url = new URL(fetchMock.mock.calls[0]?.[0] ?? '');
    expect(url.searchParams.get('latitude')).toBe('28.6500');
    expect(url.searchParams.get('timezone')).toBe('auto');
  });

  it('wraps network failures and bad statuses', async () => {
    const offline = createAirClient(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(offline.getAir(DELHI)).rejects.toBeInstanceOf(UpstreamError);

    const broken = createAirClient(async () => jsonResponse({}, 503));
    await expect(broken.getAir(DELHI)).rejects.toThrow(/503/);
  });

  it('maps and caches place search results', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        results: [
          { name: 'Delhi', latitude: 28.65, longitude: 77.23, admin1: 'Delhi', country: 'India' },
        ],
      }),
    );
    const client = createAirClient(fetchMock);
    const places = await client.searchPlaces('Delhi');
    await client.searchPlaces('delhi');
    expect(places).toEqual([
      { name: 'Delhi', region: 'Delhi, India', latitude: 28.65, longitude: 77.23 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns an empty list when nothing matches', async () => {
    const client = createAirClient(async () => jsonResponse({}));
    await expect(client.searchPlaces('Nowhere')).resolves.toEqual([]);
  });
});

describe('station calibration', () => {
  // Model hours 0..2 average 110; the current hour (02) is the last of them.
  const model = () => parseModel(upstream([100, 110, 120, 130, 140]), DELHI, NOW);
  const reading = {
    pm25: 220,
    pm10: null,
    stations: ['Anand Vihar', 'ITO'],
    updated: '29-11-2026 01:00:00',
  };

  it('uses the station value now and scales the forecast to match', () => {
    const snap = calibrate(model(), reading);
    expect(snap.current.pm25).toBe(220);
    // 220 / 110 = 2: the forecast keeps its shape at twice the level.
    expect(snap.hours.map((h) => h.pm25)).toEqual([240, 260, 280]);
    expect(snap.source).toEqual({
      kind: 'stations',
      stations: ['Anand Vihar', 'ITO'],
      updated: '29-11-2026 01:00:00',
      calibration: 2,
    });
  });

  it('caps implausible correction factors', () => {
    const snap = calibrate(model(), { ...reading, pm25: 5000 });
    expect(snap.source.kind === 'stations' && snap.source.calibration).toBe(5);
  });

  it('keeps the model when no station matched', () => {
    expect(calibrate(model(), null).source).toEqual({ kind: 'model' });
    expect(calibrate(model(), { ...reading, pm25: null }).source).toEqual({ kind: 'model' });
  });

  it('asks stations by city name but not for device location', async () => {
    const cityReading = vi.fn(async () => reading);
    const client = createAirClient(
      async () => jsonResponse(upstream([100, 110, 120])),
      () => NOW,
      { cityReading },
    );
    const named = await client.getAir(DELHI);
    const device = await client.getAir({ ...DELHI, name: 'Your location' });
    expect(cityReading).toHaveBeenCalledTimes(1);
    expect(cityReading).toHaveBeenCalledWith('Delhi');
    expect(named.source.kind).toBe('stations');
    expect(device.source.kind).toBe('model');
  });
});
