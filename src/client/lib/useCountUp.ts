import { useEffect, useState } from 'react';

/** Counts from 0 to `target` once, after `delayMs`. Jumps straight there with reduced motion. */
export function useCountUp(target: number, delayMs = 0, durationMs = 1100): number {
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [value, setValue] = useState(reduce ? target : 0);

  useEffect(() => {
    if (reduce) return;
    let frame = 0;
    const start = performance.now() + delayMs;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / durationMs));
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delayMs, durationMs, reduce]);

  return value;
}
