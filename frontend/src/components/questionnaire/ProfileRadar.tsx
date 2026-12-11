/**
 * PROFILE RADAR — the live construct profile on the questionnaire page.
 *
 * One axis per instrument section (4 TAM constructs or 9 ISO/IEC 25010
 * characteristics). The polygon is drawn only once every axis has at
 * least one rating, so a partly-filled form cannot look like a low
 * score on an unanswered characteristic; dots keep the answered axes
 * visible in the meantime.
 */

import { round2 } from "../../utils/questionnaire.ts";

export interface RadarAxis {
  label: string;
  /** Mean of the answered items in the section, or null. */
  value: number | null;
}

const W = 400;
const H = 340;
const CX = 200;
const CY = 168;
const R = 104;
const LABEL_R = 118;
const MAX = 10;

function point(value: number, index: number, count: number): [number, number] {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
  const radius = (Math.max(0, Math.min(MAX, value)) / MAX) * R;

  return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius];
}

function ringPoints(fraction: number, count: number): string {
  return Array.from({ length: count }, (_, index) => {
    const [x, y] = point(MAX * fraction, index, count);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");
}

export default function ProfileRadar({ axes }: { axes: RadarAxis[] }) {
  const count = axes.length;
  const answered = axes.filter((axis) => axis.value !== null);

  if (count < 3) return null;

  const summary = axes
    .map((axis) =>
      axis.value === null
        ? `${axis.label}: unanswered`
        : `${axis.label}: ${round2(axis.value).toFixed(2)} out of 10`
    )
    .join("; ");

  const dataPoints =
    answered.length === count
      ? axes
          .map((axis, index) => {
            const [x, y] = point(axis.value ?? 0, index, count);
            return `${x.toFixed(2)},${y.toFixed(2)}`;
          })
          .join(" ")
      : null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Construct profile. ${summary}`}
      className="q-radar"
    >
      {[0.25, 0.5, 0.75, 1].map((fraction) => (
        <polygon
          key={fraction}
          points={ringPoints(fraction, count)}
          className={`q-radar-grid${fraction === 1 ? " is-outer" : ""}`}
        />
      ))}

      {axes.map((axis, index) => {
        const [x, y] = point(MAX, index, count);

        return (
          <line
            key={axis.label}
            x1={CX}
            y1={CY}
            x2={x}
            y2={y}
            className="q-radar-axis"
          />
        );
      })}

      {dataPoints && (
        <polygon points={dataPoints} className="q-radar-area" />
      )}

      {axes.map((axis, index) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
        const [x, y] = point(axis.value ?? 0, index, count);
        const labelX = CX + Math.cos(angle) * LABEL_R;
        const labelY = CY + Math.sin(angle) * LABEL_R;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const anchor =
          cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle";
        const dy = sin > 0.5 ? "0.7em" : sin < -0.5 ? "-0.15em" : "0.35em";

        return (
          <g key={axis.label}>
            {axis.value !== null && (
              <circle cx={x} cy={y} r={3.6} className="q-radar-dot">
                <title>
                  {axis.label}: {round2(axis.value).toFixed(2)} / 10
                </title>
              </circle>
            )}
            <text
              x={labelX}
              y={labelY}
              textAnchor={anchor}
              dy={dy}
              className={`q-radar-label${
                axis.value !== null ? " is-answered" : ""
              }`}
            >
              {axis.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
