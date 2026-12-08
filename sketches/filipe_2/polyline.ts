export type Vec2 = { x: number; y: number };

/** Cumulative distance from the first point to each point. distances[0] = 0, last = total length. */
export function computeDistances(points: readonly Vec2[]): number[] {
  const d = new Array<number>(points.length);
  if (points.length === 0) return d;
  d[0] = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    d[i] = d[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  return d;
}

export function closestPointOnLine(line: Vec2[], x: number, y: number) {
  let best = { x: line[0].x, y: line[0].y, dist: Infinity, index: 0, t: 0 };

  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lenSq)) : 0;
    const px = a.x + t * dx, py = a.y + t * dy;
    const d = (x - px) ** 2 + (y - py) ** 2;
    if (d < best.dist) best = { x: px, y: py, dist: d, index: i, t };
  }

  best.dist = Math.sqrt(best.dist);
  return best;
}

/** Point at `dist` along the polyline. Clamped to the ends. `distances` from computeDistances(). */
export function pointAtDistance(
  points: readonly Vec2[],
  distances: readonly number[],
  dist: number,
  out: Vec2 = { x: 0, y: 0 }
): Vec2 {
  const n = points.length;
  if (n === 0) return out;
  if (n === 1 || dist <= 0) {
    out.x = points[0].x;
    out.y = points[0].y;
    return out;
  }
  if (dist >= distances[n - 1]) {
    out.x = points[n - 1].x;
    out.y = points[n - 1].y;
    return out;
  }

  // Binary search for the segment [lo, lo + 1] containing dist
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (distances[mid] <= dist) lo = mid;
    else hi = mid;
  }

  const a = points[lo];
  const b = points[hi];
  const segLen = distances[hi] - distances[lo];
  const t = segLen > 0 ? (dist - distances[lo]) / segLen : 0;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  return out;
}
