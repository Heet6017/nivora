import { createStationClient, median } from './stations';

const silent = () => undefined;

const record = (station: string, pollutant: string, value: string) => ({
  country: 'India',
  state: 'Gujarat',
  city: 'Vadodara',
  station,
  last_update: '29-11-2026 01:00:00',
  pollutant_id: pollutant,
  avg_value: value,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function feed(pm25: string[], pm10: string[]) {
  return vi.fn(async (url: string) => {
    const pollutant = new URL(url).searchParams.get('filters[pollutant_id]');
    const values = pollutant === 'PM2.5' ? pm25 : pm10;
    return json({
      records: values.map((v, i) =>
        record(`Station ${i + 1}, Vadodara - GPCB`, pollutant ?? '', v),
      ),
    });
  });
}

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('createStationClient', () => {
  it('returns medians across stations and skips offline ones', async () => {
    const fetchMock = feed(['86', 'NA', '120', '90'], ['76']);
    const reading = await createStationClient('key', fetchMock, silent).cityReading('Vadodara');
    expect(reading).toEqual({
      pm25: 90,
      pm10: 76,
      stations: ['Station 1', 'Station 3', 'Station 4'],
      updated: '29-11-2026 01:00:00',
    });
  });

  it('filters by city and pollutant with the given key', async () => {
    const fetchMock = feed(['86'], ['76']);
    await createStationClient('my-key', fetchMock, silent).cityReading('Vadodara');
    const url = new URL(fetchMock.mock.calls[0]?.[0] ?? '');
    expect(url.searchParams.get('api-key')).toBe('my-key');
    expect(url.searchParams.get('filters[city]')).toBe('Vadodara');
  });

  it('caches by city, ignoring case', async () => {
    const fetchMock = feed(['86'], ['76']);
    const client = createStationClient('key', fetchMock, silent);
    await client.cityReading('Vadodara');
    await client.cityReading('vadodara');
    // One request per pollutant, made once.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns null for unknown cities and for feed errors', async () => {
    const empty = createStationClient('key', feed([], []), silent);
    await expect(empty.cityReading('Atlantis')).resolves.toBeNull();

    const limited = createStationClient(
      'key',
      async () => json({ error: 'Rate limit' }, 429),
      silent,
    );
    await expect(limited.cityReading('Delhi')).resolves.toBeNull();

    const odd = createStationClient(
      'key',
      async () => json({ error: 'Rate limit exceeded' }),
      silent,
    );
    await expect(odd.cityReading('Delhi')).resolves.toBeNull();
  });
});
