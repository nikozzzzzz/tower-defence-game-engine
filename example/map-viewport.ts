import type { Waypoint } from '../src';

export function mapViewport(screen: Waypoint, world: Waypoint, zoom: number, pan: Waypoint) {
  const scale = Math.min((screen[0] - 64) / world[0], (screen[1] - 64) / world[1]) * zoom;
  const left = (screen[0] - world[0] * scale) / 2 + pan[0];
  const top = (screen[1] - world[1] * scale) / 2 + pan[1];
  return {
    left, top, scale,
    project: ([x, y]: Waypoint): Waypoint => [left + x * scale, top + y * scale],
    unproject: ([x, y]: Waypoint): Waypoint => [(x - left) / scale, (y - top) / scale],
  };
}

export function coveredSegment([ax, ay]: Waypoint, [bx, by]: Waypoint, [cx, cy]: Waypoint, range: number) {
  const length = Math.hypot(bx - ax, by - ay);
  if (!length) return;
  const dx = (bx - ax) / length;
  const dy = (by - ay) / length;
  const across = Math.abs((cx - ax) * dy - (cy - ay) * dx);
  if (across >= range) return;
  const along = (cx - ax) * dx + (cy - ay) * dy;
  const chord = Math.sqrt((range - across) * (range + across));
  const first = Math.max(0, along - chord);
  const last = Math.min(length, along + chord);
  if (first >= last) return;
  const at = (distance: number): Waypoint => [ax + distance * dx, ay + distance * dy];
  return [at(first), at(last)] as const;
}
