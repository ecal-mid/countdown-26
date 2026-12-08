export type Vec2 = { x: number; y: number };

/** Cubic bezier segment: start, control 1, control 2, end. */
export type CubicSegment = { p0: Vec2; c0: Vec2; c1: Vec2; p1: Vec2 };

/** Quadratic bezier segment: start, control, end. */
export type QuadSegment = { p0: Vec2; c: Vec2; p1: Vec2 };

/** Point on a cubic bezier at t in [0, 1]. */
export function cubicPoint(s: CubicSegment, t: number, out: Vec2 = { x: 0, y: 0 }): Vec2 {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  out.x = a * s.p0.x + b * s.c0.x + c * s.c1.x + d * s.p1.x;
  out.y = a * s.p0.y + b * s.c0.y + c * s.c1.y + d * s.p1.y;
  return out;
}

/** Tangent (first derivative) of a cubic bezier at t. Not normalized. */
export function cubicTangent(s: CubicSegment, t: number, out: Vec2 = { x: 0, y: 0 }): Vec2 {
  const u = 1 - t;
  const a = 3 * u * u;
  const b = 6 * u * t;
  const c = 3 * t * t;
  out.x = a * (s.c0.x - s.p0.x) + b * (s.c1.x - s.c0.x) + c * (s.p1.x - s.c1.x);
  out.y = a * (s.c0.y - s.p0.y) + b * (s.c1.y - s.c0.y) + c * (s.p1.y - s.c1.y);
  return out;
}

/** Point on a quadratic bezier at t in [0, 1]. */
export function quadPoint(s: QuadSegment, t: number, out: Vec2 = { x: 0, y: 0 }): Vec2 {
  const u = 1 - t;
  const a = u * u;
  const b = 2 * u * t;
  const c = t * t;
  out.x = a * s.p0.x + b * s.c.x + c * s.p1.x;
  out.y = a * s.p0.y + b * s.c.y + c * s.p1.y;
  return out;
}

/** Point on a bezier of any degree (de Casteljau). points = [start, ...controls, end]. */
export function bezierPoint(points: readonly Vec2[], t: number): Vec2 {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  for (let n = points.length - 1; n > 0; n--) {
    for (let i = 0; i < n; i++) {
      xs[i] += (xs[i + 1] - xs[i]) * t;
      ys[i] += (ys[i + 1] - ys[i]) * t;
    }
  }
  return { x: xs[0], y: ys[0] };
}

/**
 * Point at a fraction of arc length along a cubic (constant speed),
 * using a sampled length table. Higher `samples` = more accurate.
 */
export function cubicPointAtLength(s: CubicSegment, fraction: number, samples = 32): Vec2 {
  const lengths = [0];
  const prev = cubicPoint(s, 0);
  const cur = { x: 0, y: 0 };
  for (let i = 1; i <= samples; i++) {
    cubicPoint(s, i / samples, cur);
    lengths.push(lengths[i - 1] + Math.hypot(cur.x - prev.x, cur.y - prev.y));
    prev.x = cur.x;
    prev.y = cur.y;
  }
  const target = Math.min(Math.max(fraction, 0), 1) * lengths[samples];
  let i = 1;
  while (i < samples && lengths[i] < target) i++;
  const segLen = lengths[i] - lengths[i - 1];
  const local = segLen > 0 ? (target - lengths[i - 1]) / segLen : 0;
  return cubicPoint(s, (i - 1 + local) / samples);
}
