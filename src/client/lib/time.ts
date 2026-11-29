/** Current wall-clock time in a timezone, as "YYYY-MM-DDTHH:MM". */
export function nowIn(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** Minutes from now until a local "YYYY-MM-DDTHH:MM" time in the given timezone. */
export function minutesUntil(localTime: string, timeZone: string, now = new Date()): number {
  const asUtc = (t: string) => Date.parse(`${t}:00Z`);
  return Math.round((asUtc(localTime) - asUtc(nowIn(timeZone, now))) / 60_000);
}

export function greeting(timeZone: string, now = new Date()): string {
  const hour = Number(nowIn(timeZone, now).slice(11, 13));
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}
