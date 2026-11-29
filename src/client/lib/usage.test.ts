// @vitest-environment jsdom
import { byFrequency, readUsage, recordVisit } from './usage';

beforeEach(() => localStorage.clear());

describe('frequency of use', () => {
  it('counts visits per path', () => {
    recordVisit('/app/plan');
    recordVisit('/app/plan');
    recordVisit('/app/ask');
    expect(readUsage()).toEqual({ '/app/plan': 2, '/app/ask': 1 });
  });

  it('orders by visits and keeps ties stable', () => {
    const items = [{ to: '/a' }, { to: '/b' }, { to: '/c' }];
    expect(byFrequency(items, { '/c': 3, '/b': 1 }).map((i) => i.to)).toEqual(['/c', '/b', '/a']);
    expect(byFrequency(items, {}).map((i) => i.to)).toEqual(['/a', '/b', '/c']);
  });

  it('survives corrupted storage', () => {
    localStorage.setItem('nivora.usage', 'not json');
    expect(readUsage()).toEqual({});
  });
});
