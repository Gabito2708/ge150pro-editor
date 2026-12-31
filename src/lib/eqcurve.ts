// Frequency response of a parametric EQ, for drawing its curve. The pedal does not publish its filter design:
// each band is drawn as a standard peaking filter (RBJ cookbook) with a typical width, so the curve is a picture of
// the settings, not a measurement.

export const EQ_Q = 1.0;
const FS = 48000;

export interface Band {
  hz: number;
  db: number;
}

/** Gain in dB of one peaking band at frequency f. */
export function peakingDb(b: Band, f: number, q = EQ_Q): number {
  if (b.db === 0) return 0;
  const A = 10 ** (b.db / 40);
  const w0 = (2 * Math.PI * Math.min(b.hz, FS / 2.2)) / FS;
  const alpha = Math.sin(w0) / (2 * q);
  const cw = Math.cos(w0);
  const b0 = 1 + alpha * A, b1 = -2 * cw, b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A, a1 = -2 * cw, a2 = 1 - alpha / A;
  const w = (2 * Math.PI * f) / FS;
  const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2);
  const dr = a0 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
}

/** Total gain of all bands at f. */
export const responseDb = (bands: Band[], f: number) => bands.reduce((s, b) => s + peakingDb(b, f), 0);

export const F_MIN = 20;
export const F_MAX = 20000;
/** 0..1 across the graph, on a log scale. */
export const fToX = (f: number) => Math.log10(Math.max(F_MIN, Math.min(F_MAX, f)) / F_MIN) / Math.log10(F_MAX / F_MIN);
export const xToF = (x: number) => F_MIN * (F_MAX / F_MIN) ** Math.max(0, Math.min(1, x));
