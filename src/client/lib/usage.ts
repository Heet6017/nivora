/** Frequency of use: counts visits per app section on this device to surface favourites first. */
const KEY = 'nivora.usage';

export type Usage = Record<string, number>;

export function readUsage(): Usage {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Usage) : {};
  } catch {
    return {};
  }
}

export function recordVisit(path: string): void {
  try {
    const usage = readUsage();
    usage[path] = (usage[path] ?? 0) + 1;
    localStorage.setItem(KEY, JSON.stringify(usage));
  } catch {
    // Private browsing: favourites simply stay in default order.
  }
}

/** Paths ordered by visits, most used first; ties keep their original order. */
export function byFrequency<T extends { to: string }>(items: readonly T[], usage: Usage): T[] {
  return items
    .map((item, index) => ({ item, index, count: usage[item.to] ?? 0 }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map((x) => x.item);
}
