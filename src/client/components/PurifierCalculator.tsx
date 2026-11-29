import { useId, useState } from 'react';
import { CFM_TO_M3H, minutesToClear, requiredCadrCfm } from '../../shared/impact';

const num = (v: string, min: number, max: number) => {
  // Postel: accept "12", "12.5", "12 ft" or "12ft".
  const n = Number.parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

/** Sizes a purifier for one room and shows how fast it clears the air. */
export function PurifierCalculator() {
  const ids = { length: useId(), width: useId(), height: useId(), cadr: useId() };
  // Inputs keep what the person types; numbers are clamped only for the maths.
  const [lengthText, setLength] = useState('12');
  const [widthText, setWidth] = useState('10');
  const [heightText, setHeight] = useState('10');
  const [cadrText, setCadr] = useState('');
  const length = num(lengthText, 4, 60);
  const width = num(widthText, 4, 60);
  const height = num(heightText, 7, 20);
  const cadr = cadrText.trim() ? num(cadrText, 0, 1000) : 0;

  const needed = requiredCadrCfm(length, width, height);
  const owned = cadr > 0 ? cadr : needed;
  const minutes = minutesToClear(owned, length, width, height);

  return (
    <section className="calc" aria-labelledby="calc-title">
      <div>
        <h2 id="calc-title">Size a purifier for your room</h2>
        <p className="field-hint">
          Enter the room in feet. Most Indian bedrooms are between 10 by 10 and 14 by 12.
        </p>
      </div>
      <div className="calc__inputs">
        <label className="field" htmlFor={ids.length}>
          <span>Length, ft</span>
          <input
            id={ids.length}
            type="number"
            inputMode="decimal"
            min={4}
            max={60}
            value={lengthText}
            onChange={(e) => setLength(e.target.value)}
          />
        </label>
        <label className="field" htmlFor={ids.width}>
          <span>Width, ft</span>
          <input
            id={ids.width}
            type="number"
            inputMode="decimal"
            min={4}
            max={60}
            value={widthText}
            onChange={(e) => setWidth(e.target.value)}
          />
        </label>
        <label className="field" htmlFor={ids.height}>
          <span>Ceiling, ft</span>
          <input
            id={ids.height}
            type="number"
            inputMode="decimal"
            min={7}
            max={20}
            value={heightText}
            onChange={(e) => setHeight(e.target.value)}
          />
        </label>
        <label className="field" htmlFor={ids.cadr}>
          <span>Your purifier’s CADR, CFM (optional)</span>
          <input
            id={ids.cadr}
            type="number"
            inputMode="numeric"
            min={0}
            max={1000}
            value={cadrText}
            placeholder="On the box"
            onChange={(e) => setCadr(e.target.value)}
          />
        </label>
      </div>
      <dl className="calc__result" aria-live="polite">
        <div>
          <dt>Look for a CADR of at least</dt>
          <dd>
            {needed} CFM
            <small>{Math.round(needed * CFM_TO_M3H)} m³/h</small>
          </dd>
        </div>
        <div>
          <dt>
            {cadr > 0 ? 'Your purifier clears 90% of smoke in' : 'That clears 90% of smoke in'}
          </dt>
          <dd>
            {minutes} min
            <small>with the door and windows shut</small>
          </dd>
        </div>
      </dl>
    </section>
  );
}
