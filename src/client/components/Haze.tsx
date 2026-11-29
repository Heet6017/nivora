/** Slow-drifting smog texture for the dark panels. Decorative only. */
export function Haze() {
  return (
    <svg className="haze" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
      <filter id="haze-noise" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.04" numOctaves="3" seed="7">
          <animate
            attributeName="baseFrequency"
            dur="24s"
            values="0.012 0.04;0.016 0.05;0.012 0.04"
            repeatCount="indefinite"
          />
        </feTurbulence>
        <feColorMatrix
          type="matrix"
          values="0 0 0 0 0.56  0 0 0 0 0.66  0 0 0 0 0.58  0 0 0 0.9 -0.2"
        />
      </filter>
      <rect width="400" height="200" filter="url(#haze-noise)" />
    </svg>
  );
}
