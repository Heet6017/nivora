import { useId, type CSSProperties } from 'react';
import {
  categorize,
  formatHour,
  formatWindow,
  hourOf,
  type HourReading,
  type TimeWindow,
} from '../../shared/aqi';

interface Props {
  hours: HourReading[];
  cleanest: TimeWindow | null;
  worst: HourReading | null;
  /** Light background variant. */
  light?: boolean;
}

const WIDTH = 960;
const HEIGHT = 190;
const TOP = 34;
const BOTTOM = 28;
const GAP = 4;

/** 24-hour PM2.5 forecast drawn as bars, with the cleanest window bracketed. */
export function SmogRibbon({ hours, cleanest, worst, light = false }: Props) {
  const titleId = useId();
  const descId = useId();
  if (hours.length === 0) return null;

  const max = Math.max(300, ...hours.map((h) => h.pm25));
  const slot = WIDTH / hours.length;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const barHeight = (pm: number) => Math.max(3, (pm / max) * plotHeight);

  const summary = [
    cleanest
      ? `Cleanest: ${formatWindow(cleanest)}, about ${Math.round(cleanest.avgPm25)} µg/m³.`
      : 'No clean window in waking hours.',
    worst ? `Worst: ${formatHour(worst.time)}, ${Math.round(worst.pm25)} µg/m³.` : '',
  ].join(' ');

  return (
    <figure className={light ? 'ribbon ribbon--light' : 'ribbon'}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="ribbon__svg"
      >
        <title id={titleId}>PM2.5 forecast for the next 24 hours</title>
        <desc id={descId}>{summary}</desc>

        {cleanest && (
          <g className="ribbon__window">
            <rect
              x={cleanest.startIndex * slot}
              y={TOP - 8}
              width={(cleanest.endIndex - cleanest.startIndex) * slot}
              height={plotHeight + 8}
              rx={8}
            />
            <text x={cleanest.startIndex * slot + 6} y={TOP - 14}>
              Cleanest {formatWindow(cleanest)}
            </text>
          </g>
        )}

        {hours.map((h, i) => {
          const height = barHeight(h.pm25);
          return (
            <rect
              key={h.time}
              className={`ribbon__bar cat-${categorize(h.pm25).key}`}
              x={i * slot + GAP / 2}
              y={TOP + plotHeight - height}
              width={slot - GAP}
              height={height}
              rx={3}
              // Stagger index for the rise animation (CSSOM, so it is CSP-safe).
              style={{ '--i': i } as CSSProperties}
            />
          );
        })}

        {hours.map((h, i) =>
          i === 0 || (i > 1 && hourOf(h.time) % 3 === 0) ? (
            <text
              key={`label-${h.time}`}
              className="ribbon__tick"
              x={i * slot + slot / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
            >
              {i === 0 ? 'Now' : formatHour(h.time)}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption className="ribbon__caption">{summary}</figcaption>

      <details className="ribbon__table">
        <summary>See every hour</summary>
        <table>
          <caption className="visually-hidden">Hourly PM2.5 and PM10, µg/m³</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">PM2.5</th>
              <th scope="col">PM10</th>
              <th scope="col">Level</th>
            </tr>
          </thead>
          <tbody>
            {hours.map((h) => (
              <tr key={h.time}>
                <th scope="row">{formatHour(h.time)}</th>
                <td>{Math.round(h.pm25)}</td>
                <td>{Math.round(h.pm10)}</td>
                <td>{categorize(h.pm25).label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
