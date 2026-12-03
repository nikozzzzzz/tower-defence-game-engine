export interface Point { x: number; y: number }
export type Waypoint = readonly [number, number];
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const point = ([x, y]: Waypoint): Point => ({ x, y });

const between = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

function roundCorners(points: Point[], radius: number): Point[] {
  if (radius <= 0 || points.length < 3) return points;
  const road = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1];
    const bend = points[i];
    const b = points[i + 1];
    const before = distance(a, bend);
    const after = distance(bend, b);
    const inset = Math.min(radius, before * .46, after * .46);
    if (inset <= 0) { road.push(bend); continue; }
    const entry = between(bend, a, inset / before);
    const exit = between(bend, b, inset / after);
    for (let sample = 0; sample <= 12; sample++) {
      const t = sample / 12;
      road.push(between(between(entry, bend, t), between(bend, exit, t), t));
    }
  }
  road.push(points[points.length - 1]);
  return road;
}

export class Route {
  readonly points: Point[];
  readonly stops = [0];
  readonly length: number;

  constructor(waypoints: readonly Waypoint[], rounding = 0) {
    this.points = roundCorners(waypoints.map(point), rounding);
    for (let i = 1; i < this.points.length; i++) {
      this.stops.push(this.stops[i - 1] + distance(this.points[i - 1], this.points[i]));
    }
    this.length = this.stops[this.stops.length - 1];
  }

  at(progress: number): Point {
    const offset = clamp(progress, 0, this.length);
    let end = this.stops.length - 1;
    let first = 1;
    while (first < end) {
      const middle = (end + first) >>> 1;
      if (this.stops[middle] >= offset) end = middle;
      else first = middle + 1;
    }
    if (end < 1) return this.points[0];
    const start = this.points[end - 1];
    const next = this.points[end];
    const span = this.stops[end] - this.stops[end - 1];
    const t = span ? (offset - this.stops[end - 1]) / span : 0;
    return between(start, next, t);
  }

  closest(to: Point): Point {
    let best = this.points[0];
    let nearest = distance(to, best);
    for (let i = 1; i < this.points.length; i++) {
      const from = this.points[i - 1];
      const next = this.points[i];
      const dx = next.x - from.x;
      const dy = next.y - from.y;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = clamp(((to.x - from.x) * dx + (to.y - from.y) * dy) / len2, 0, 1);
      const p = between(from, next, t);
      const gap = distance(to, p);
      if (gap < nearest) { best = p; nearest = gap; }
    }
    return best;
  }
}
