import { greeting, minutesUntil, nowIn } from './time';

const NOW = new Date('2026-11-29T03:30:00Z'); // 09:00 in India

describe('timezone helpers', () => {
  it('reads wall-clock time in a timezone', () => {
    expect(nowIn('Asia/Kolkata', NOW)).toBe('2026-11-29T09:00');
    expect(nowIn('UTC', NOW)).toBe('2026-11-29T03:30');
  });

  it('counts minutes until a local time', () => {
    expect(minutesUntil('2026-11-29T14:00', 'Asia/Kolkata', NOW)).toBe(300);
    expect(minutesUntil('2026-11-29T08:00', 'Asia/Kolkata', NOW)).toBe(-60);
  });

  it('greets by local time of day', () => {
    expect(greeting('Asia/Kolkata', NOW)).toBe('Good morning');
    expect(greeting('Asia/Kolkata', new Date('2026-11-29T09:30:00Z'))).toBe('Good afternoon');
    expect(greeting('Asia/Kolkata', new Date('2026-11-29T13:30:00Z'))).toBe('Good evening');
  });
});
