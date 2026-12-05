import type { MapDefinition, Waypoint } from '../src';
import { coveredSegment, type mapViewport } from './map-viewport';

export type Target = { kind: 'base' } | { kind: 'site'; index: number } | { kind: 'point'; lane: number; index: number };
export const key = (target: Target) => target.kind === 'base' ? 'base'
  : target.kind === 'site' ? `site:${target.index}` : `point:${target.lane}:${target.index}`;

export interface MapHandle { target: Target; label: string; at: Waypoint }

interface MapDrawing {
  viewport: ReturnType<typeof mapViewport>;
  width: number;
  height: number;
  gridSpacing?: number;
  map: MapDefinition;
  lane: number;
  selected?: Target;
  issue?: Target;
  towerRange: number;
  handles: readonly MapHandle[];
}

export function drawMapEditor(ctx: CanvasRenderingContext2D, drawing: MapDrawing) {
  const { canvas } = ctx;
  const { viewport, width, height, gridSpacing, map, lane, selected, issue, towerRange, handles } = drawing;
  function ring([x, y]: Waypoint, radius: number, color: string, fill?: string) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  const { left, top, scale, project } = viewport;
  ctx.fillStyle = '#101817';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1b312d';
  ctx.fillRect(left, top, width * scale, height * scale);
  ctx.strokeStyle = '#456259';
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, width * scale, height * scale);
  if (gridSpacing !== undefined) {
    const step = gridSpacing * scale;
    if (step >= 8 && Number.isFinite(step)) {
      const right = Math.min(canvas.width, left + width * scale);
      const bottom = Math.min(canvas.height, top + height * scale);
      const start = (offset: number) => offset + Math.max(1, Math.ceil(-offset / step)) * step;
      ctx.beginPath();
      for (let x = start(left); x < right; x += step) {
        ctx.moveTo(x, Math.max(top, 0));
        ctx.lineTo(x, bottom);
      }
      for (let y = start(top); y < bottom; y += step) {
        ctx.moveTo(Math.max(left, 0), y);
        ctx.lineTo(right, y);
      }
      ctx.strokeStyle = '#ffffff14';
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [i, route] of map.routes.entries()) {
    const [first, ...rest] = route.map(project);
    ctx.beginPath();
    ctx.moveTo(...first);
    for (const at of rest) ctx.lineTo(...at);
    ctx.strokeStyle = i === lane ? '#e1ab71' : '#7c9390';
    ctx.lineWidth = i === lane ? 4 : 2;
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  let coverageText = '';
  if (selected?.kind === 'site') {
    const range = towerRange;
    const at = map.sites[selected.index];
    ring(project(at), Math.min(range * scale, 2 * canvas.width), '#8cdbf6', '#8cdbf622');
    ctx.beginPath();
    let covered = 0;
    for (const route of map.routes) {
      let reached = false;
      for (let i = 1; i < route.length; i++) {
        const segment = coveredSegment(route[i - 1], route[i], at, range);
        if (!segment) continue;
        reached = true;
        ctx.moveTo(...project(segment[0]));
        ctx.lineTo(...project(segment[1]));
      }
      if (reached) covered++;
    }
    ctx.strokeStyle = '#75e6e3';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.lineWidth = 2;
    coverageText = `${covered} of ${map.routes.length} routes in range`;
  }

  for (const { target, at } of handles) {
    const center = project(at);
    const active = selected && key(selected) === key(target);
    const color = target.kind === 'base' ? '#f2c77e' : target.kind === 'site' ? '#8cdbf6'
      : target.index === 0 ? '#8be1ac' : '#e3dfd3';
    ring(center, target.kind === 'base' ? 9 : 5, color, '#142521');
    if (issue && key(issue) === key(target)) ring(center, 14, '#ff9e84');
    else if (active) ring(center, 13, '#fff5dc');
  }
  return coverageText;
}
