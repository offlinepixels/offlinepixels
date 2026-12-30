// Draws a pass as an SVG: each dot is the pitch heard at one moment, the line is the curve of a car at the speed shown.
import { pitchShift } from './passCurve.js';

const W = 340, H = 210, LEFT = 8, RIGHT = 332, TOP = 26, BOTTOM = 172;

export function curvePicture({ speed, side, c, points, drop }) {
  const reach = Math.min(5, Math.max(2, Math.ceil(4 * side / speed))), tall = pitchShift(-60, speed, side, c) * 1.45;
  const x = t => LEFT + (t + reach) / (2 * reach) * (RIGHT - LEFT), y = v => (TOP + BOTTOM) / 2 - v / tall * (BOTTOM - TOP) / 2;
  const line = Array.from({ length: 121 }, (_, i) => { const t = -reach + i * reach / 60; return `${x(t).toFixed(1)} ${y(pitchShift(t, speed, side, c)).toFixed(1)}`; }).join('L');
  const dots = points.filter(([t, v]) => Math.abs(t) < reach && Math.abs(v) < tall).map(([t, v]) => `<circle cx="${x(t).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.6"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The pitch stays high while the car comes, slides down as it goes by, and stays low as it leaves: a drop of about ${Math.round(drop * 100)} percent.">` +
    `<path class="spd-axis" d="M${LEFT} ${y(0)}H${RIGHT}M${x(0)} ${TOP}V${BOTTOM}"/><g class="spd-dots">${dots}</g><path class="spd-line" d="M${line}"/>` +
    `<text x="${LEFT}" y="16">Higher: coming</text><text x="${RIGHT}" y="16" text-anchor="end">Lower: leaving</text>` +
    `<text x="${LEFT}" y="${BOTTOM + 18}">${reach} s before</text><text x="${x(0)}" y="${BOTTOM + 18}" text-anchor="middle">goes by</text><text x="${RIGHT}" y="${BOTTOM + 18}" text-anchor="end">${reach} s after</text></svg>`;
}
