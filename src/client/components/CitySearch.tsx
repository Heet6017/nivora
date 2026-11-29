import { useId, useState, type SubmitEvent } from 'react';
import type { Location } from '../../shared/schemas';
import { api, type Place } from '../lib/api';

const POPULAR: Location[] = [
  { name: 'Delhi', latitude: 28.6519, longitude: 77.2315 },
  { name: 'Mumbai', latitude: 19.0728, longitude: 72.8826 },
  { name: 'Kolkata', latitude: 22.5626, longitude: 88.363 },
  { name: 'Lucknow', latitude: 26.8393, longitude: 80.9231 },
  { name: 'Ahmedabad', latitude: 23.0258, longitude: 72.5873 },
  { name: 'Vadodara', latitude: 22.2994, longitude: 73.2081 },
];

interface Props {
  value: Location | null;
  onChange: (location: Location) => void;
}

/** Search by name, pick a popular city, or use the device location. */
export function CitySearch({ value, onChange }: Props) {
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(e: SubmitEvent) {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setStatus('Type at least 2 letters.');
      return;
    }
    setBusy(true);
    setStatus('Searching');
    try {
      const places = (await api.places(q)).filter((p) => p.region.includes('India'));
      setResults(places);
      setStatus(places.length ? `${places.length} places found.` : `No Indian city called "${q}".`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setBusy(false);
    }
  }

  function locate() {
    if (!('geolocation' in navigator)) {
      setStatus('This browser cannot share location. Search instead.');
      return;
    }
    setStatus('Asking for your location');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          name: 'Your location',
          latitude: Number(pos.coords.latitude.toFixed(3)),
          longitude: Number(pos.coords.longitude.toFixed(3)),
        });
        setStatus('Location set.');
      },
      () => setStatus('Location was not shared. Search for your city instead.'),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <div className="field">
      {value && (
        <p className="chosen" aria-live="polite">
          Selected: {value.name}
        </p>
      )}
      <form onSubmit={search} role="search" className="field">
        <label htmlFor={inputId} className="field-label">
          Search your city
        </label>
        <div className="place-row">
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Pune"
            maxLength={80}
            autoComplete="address-level2"
          />
          <button type="submit" className="button button--line" disabled={busy}>
            Search
          </button>
          <button type="button" className="button button--ghost" onClick={locate}>
            Use my location
          </button>
        </div>
      </form>
      <p className="status" role="status">
        {status}
      </p>
      <ul className="place-results" aria-label="Places">
        {(results.length ? results : POPULAR.map((p) => ({ ...p, region: 'Popular' }))).map((p) => (
          <li key={`${p.latitude},${p.longitude}`}>
            <button
              type="button"
              aria-pressed={value?.name === p.name && value.latitude === p.latitude}
              onClick={() =>
                onChange({ name: p.name, latitude: p.latitude, longitude: p.longitude })
              }
            >
              <strong>{p.name}</strong>
              <small>{p.region}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
