// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled into a
// dense centerline. Every car measures its progress as distance along that line,
// so laps, positions and the AI's racing line all share one definition.

import { TRACK_POINTS, HALF_WIDTH } from './config.js';

/** Distance between samples along the centerline, in pixels. */
const SAMPLE_STEP = 4;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(8, Math.round(segLen / SAMPLE_STEP));
    for (let k = 0; k < steps; k++) raw.push(catmullRom(p0, p1, p2, p3, k / steps));
  }
  // Resample to even spacing so "distance along track" is uniform.
  const samples = [];
  let acc = 0;
  let prev = raw[0];
  samples.push({ x: prev[0], y: prev[1], s: 0 });
  for (let i = 1; i <= raw.length; i++) {
    const p = raw[i % raw.length];
    const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    acc += d;
    prev = p;
    if (acc >= SAMPLE_STEP) {
      samples.push({ x: p[0], y: p[1], s: samples.length * SAMPLE_STEP });
      acc = 0;
    }
  }
  const length = samples.length * SAMPLE_STEP;
  for (const s of samples) {
    const next = samples[(samples.indexOf(s) + 1) % samples.length];
    s.angle = Math.atan2(next.y - s.y, next.x - s.x);
  }
  return { samples, length };
}

const { samples, length } = buildSamples();

export const TRACK_LENGTH = length;
export const SAMPLES = samples;

/** Wrap a distance into [0, TRACK_LENGTH). */
export function wrapS(s) {
  let v = s % TRACK_LENGTH;
  if (v < 0) v += TRACK_LENGTH;
  return v;
}

/** Distance forward from a to b along the track (0..length). */
export function forwardDist(a, b) {
  return wrapS(b - a);
}

/**
 * Nearest centerline sample to (x, y), searching around a hint index first and
 * falling back to a full scan. Returns { index, s, x, y, angle, lateral } where
 * lateral is signed distance from the centerline (positive = left of travel).
 */
export function nearestOnTrack(x, y, hint = 0) {
  const n = samples.length;
  let best = -1;
  let bestD = Infinity;
  const scan = (i) => {
    const s = samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  };
  // Local window around the hint: cars move a few samples per frame.
  for (let k = -24; k <= 24; k++) scan((hint + k + n) % n);
  // If the local best is far away the car may have cut or respawned: scan all.
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i++) scan(i);
  }
  const s = samples[best];
  const nx = Math.cos(s.angle);
  const ny = Math.sin(s.angle);
  const lateral = (x - s.x) * -ny + (y - s.y) * nx;
  return { index: best, s: s.s, x: s.x, y: s.y, angle: s.angle, lateral };
}

/** Point on the centerline at distance s, with its heading. */
export function pointAt(s) {
  const i = Math.floor(wrapS(s) / SAMPLE_STEP) % samples.length;
  return samples[i];
}

/** Point offset laterally from the centerline at distance s. */
export function pointAtOffset(s, lateral) {
  const p = pointAt(s);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return { x: p.x + nx * lateral, y: p.y + ny * lateral, angle: p.angle };
}

/** Average signed turn rate (radians per pixel) over the stretch ahead of s. */
export function curvatureAhead(s, lookAhead) {
  const a0 = pointAt(s).angle;
  const a1 = pointAt(s + lookAhead).angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / lookAhead;
}

/** Worst signed turn rate just ahead, sampled in three windows: the far one
 *  counts at 75%, so a car brakes early for a corner complex (a flick one
 *  way then hard the other) without crawling on every straight — braking
 *  from top speed takes ~110 px, so 300 px of foresight is enough. */
export function maxCurvatureAhead(s) {
  let worst = 0;
  for (const [from, to, weight] of [[20, 70, 1], [70, 160, 1], [160, 300, 0.75]]) {
    const c = Math.abs(curvatureAhead(s + from, to - from)) * weight;
    if (c > worst) worst = c;
  }
  return worst;
}

/** True when (x, y) is on the asphalt (inside the track edges). */
export function onTrack(x, y, hint) {
  return Math.abs(nearestOnTrack(x, y, hint).lateral) <= HALF_WIDTH;
}

/** The four lap gates: a lap only counts after the car passed each quarter. */
export function gateIndex(s) {
  return Math.floor(wrapS(s) / (TRACK_LENGTH / 4));
}
