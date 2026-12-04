import { CampaignFormatError, compileCampaign, type Campaign, type CampaignDefinition, type MapDefinition, type Waypoint } from '../src';
import { coveredSegment, mapViewport } from './map-viewport';
import './map-editor.css';

type Target = { kind: 'base' } | { kind: 'site'; index: number } | { kind: 'point'; lane: number; index: number };
type Tool = 'select' | 'entrance' | 'base' | 'waypoint' | 'site' | 'pan';
type DraftState = { definition: CampaignDefinition; mapIndex: number; lane: number; selected?: Target };
const key = (target: Target) => target.kind === 'base' ? 'base'
  : target.kind === 'site' ? `site:${target.index}` : `point:${target.lane}:${target.index}`;
const bounded = (value: number, max: number) => Math.max(0, Math.min(value, max));

function gap([x, y]: Waypoint, [ax, ay]: Waypoint, [bx, by]: Waypoint) {
  const dx = bx - ax;
  const dy = by - ay;
  const span = Math.hypot(dx, dy);
  if (!span) return Math.hypot(x - ax, y - ay);
  const along = bounded((x - ax) * (dx / span) + (y - ay) * (dy / span), span);
  return Math.hypot(x - ax - dx / span * along, y - ay - dy / span * along);
}

export function createMapEditor(apply: (definition: CampaignDefinition, compiled: Campaign, mapId: string) => void, closed: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'map-editor';
  dialog.setAttribute('aria-labelledby', 'editor-title');
  dialog.innerHTML = `
    <h2 id="editor-title">Map editor</h2>
    <div class="editor-controls">
      <div class="editor-field"><label for="map-editor-map">Edit map</label><select id="map-editor-map" data-map></select></div>
      <button data-new>New map</button>
      <label>Map ID <input data-id></label>
      <label>Map name <input data-name></label>
    </div>
    <div class="editor-controls">
      <div class="editor-field"><label for="map-editor-tool">Map tool</label><select id="map-editor-tool" data-tool>
        <option value="select">Select and move</option>
        <option value="entrance">Add entrance</option>
        <option value="base">Move base</option>
        <option value="waypoint">Insert waypoint</option>
        <option value="site">Add build site</option>
        <option value="pan">Pan view</option>
      </select></div>
      <div class="editor-field"><label for="map-editor-lane">Route</label><select id="map-editor-lane" data-lane></select></div>
      <button data-remove-route>Remove route</button>
      <div class="editor-field"><label for="map-editor-tower">Preview tower</label><select id="map-editor-tower" data-tower></select></div>
    </div>
    <div class="editor-controls editor-viewport">
      <button data-undo aria-keyshortcuts="Control+Z Meta+Z">Undo</button>
      <button data-redo aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Redo</button>
      <button data-zoom-out aria-label="Zoom out">−</button>
      <output data-zoom aria-label="Zoom level">100%</output>
      <button data-zoom-in aria-label="Zoom in">+</button>
      <button data-fit>Fit map</button>
      <label class="editor-check"><input data-grid type="checkbox" checked> Grid</label>
      <div class="editor-field"><label for="map-editor-grid-size">Grid spacing</label><select id="map-editor-grid-size" data-grid-size>
        <option value="10">10 units</option><option value="25" selected>25 units</option>
        <option value="50">50 units</option><option value="100">100 units</option>
      </select></div>
      <label class="editor-check"><input data-snap type="checkbox"> Snap to grid</label>
    </div>
    <canvas width="920" height="440" aria-label="Map layout"></canvas>
    <div class="editor-controls">
      <div class="editor-field"><label for="map-editor-point">Map point</label><select id="map-editor-point" data-point></select></div>
      <label>X <input data-x type="number" step="any"></label>
      <label>Y <input data-y type="number" step="any"></label>
      <button data-remove-point>Remove point</button>
    </div>
    <p data-coverage></p>
    <p data-editor-message role="status" aria-live="polite"></p>
    <div class="editor-actions">
      <button data-cancel>Cancel</button>
      <button data-apply>Apply changes</button>
    </div>`;
  document.body.append(dialog);
  const select = (field: string) => dialog.querySelector<HTMLSelectElement>(`[data-${field}]`)!;
  const input = (field: string) => dialog.querySelector<HTMLInputElement>(`[data-${field}]`)!;
  const button = (field: string) => dialog.querySelector<HTMLButtonElement>(`[data-${field}]`)!;
  const mapList = select('map');
  const laneList = select('lane');
  const pointList = select('point');
  const towerList = select('tower');
  const tool = select('tool');
  const xInput = input('x');
  const yInput = input('y');
  const grid = input('grid');
  const snap = input('snap');
  const gridSize = select('grid-size');
  const zoomLabel = dialog.querySelector<HTMLOutputElement>('[data-zoom]')!;
  const coverage = dialog.querySelector<HTMLElement>('[data-coverage]')!;
  const message = dialog.querySelector<HTMLElement>('[data-editor-message]')!;
  const canvas = dialog.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  let draft: CampaignDefinition;
  let mapIndex = 0;
  let lane = 0;
  let selected: Target | undefined;
  let zoom = 1;
  let pan: Waypoint = [0, 0];
  let drag: { kind: 'point'; id: number; original: DraftState } | { kind: 'pan'; id: number; last: Waypoint } | undefined;
  let issue: Target | undefined;
  const past: DraftState[] = [];
  const future: DraftState[] = [];
  const map = () => draft.maps[mapIndex];
  const base = () => map().routes[0].at(-1)!;
  const capture = (): DraftState => ({ definition: draft, mapIndex, lane, selected });
  const historyButtons = () => {
    button('undo').disabled = !past.length;
    button('redo').disabled = !future.length;
  };
  function remember(state = capture()) {
    past.push(state);
    future.length = 0;
    historyButtons();
  }
  function clearIssue() {
    issue = undefined;
    message.textContent = '';
    for (const field of dialog.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
  }
  const edit = (patch: Partial<MapDefinition>) => {
    if (drag?.kind !== 'point' || draft === drag.original.definition) remember(drag?.kind === 'point' ? drag.original : undefined);
    draft = { ...draft, maps: draft.maps.map((entry, i) => i === mapIndex ? { ...entry, ...patch } : entry) };
    clearIssue();
  };

  function targets() {
    const result: { target: Target; label: string; at: Waypoint }[] = [{ target: { kind: 'base' }, label: 'Base', at: base() }];
    for (const [lane, route] of map().routes.entries()) {
      for (const [index, at] of route.slice(0, -1).entries()) {
        const label = index === 0 ? `Entrance ${lane + 1}` : `Route ${lane + 1}, waypoint ${index}`;
        result.push({ target: { kind: 'point', lane, index }, label, at });
      }
    }
    for (const [index, at] of map().sites.entries()) {
      result.push({ target: { kind: 'site', index }, label: `Build site ${index + 1}`, at });
    }
    return result;
  }

  function view() {
    return mapViewport([canvas.width, canvas.height], [draft.width, draft.height], zoom, pan);
  }

  function ring([x, y]: Waypoint, radius: number, color: string, fill?: string) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function draw() {
    const { left, top, scale, project } = view();
    ctx.fillStyle = '#101817';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1b312d';
    ctx.fillRect(left, top, draft.width * scale, draft.height * scale);
    ctx.strokeStyle = '#456259';
    ctx.lineWidth = 1;
    ctx.strokeRect(left, top, draft.width * scale, draft.height * scale);
    if (grid.checked) {
      const step = Number(gridSize.value) * scale;
      if (step >= 8 && Number.isFinite(step)) {
        const right = Math.min(canvas.width, left + draft.width * scale);
        const bottom = Math.min(canvas.height, top + draft.height * scale);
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
    for (const [i, route] of map().routes.entries()) {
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
      const range = draft.towers[towerList.value].range;
      const at = map().sites[selected.index];
      ring(project(at), Math.min(range * scale, 2 * canvas.width), '#8cdbf6', '#8cdbf622');
      ctx.beginPath();
      let covered = 0;
      for (const route of map().routes) {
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
      coverageText = `${covered} of ${map().routes.length} routes in range`;
    }
    if (coverage.textContent !== coverageText) coverage.textContent = coverageText;
    for (const { target, at } of targets()) {
      const center = project(at);
      const active = selected && key(selected) === key(target);
      const color = target.kind === 'base' ? '#f2c77e' : target.kind === 'site' ? '#8cdbf6'
        : target.index === 0 ? '#8be1ac' : '#e3dfd3';
      ring(center, target.kind === 'base' ? 9 : 5, color, '#142521');
      if (issue && key(issue) === key(target)) ring(center, 14, '#ff9e84');
      else if (active) ring(center, 13, '#fff5dc');
    }
  }

  function selection() {
    const target = targets().find(item => selected && key(item.target) === key(selected));
    pointList.value = target ? key(target.target) : '';
    xInput.disabled = yInput.disabled = !target;
    xInput.value = target ? String(target.at[0]) : '';
    yInput.value = target ? String(target.at[1]) : '';
    button('remove-point').disabled = !selected || selected.kind === 'base' || (selected.kind === 'point' && selected.index === 0);
    draw();
  }

  function refreshPoints() {
    pointList.replaceChildren(new Option('Select a point', ''), ...targets().map(({ target, label }) => new Option(label, key(target))));
    selection();
  }

  function refreshLanes() {
    laneList.replaceChildren(...map().routes.map((_, i) => new Option(`Route ${i + 1}`, String(i))));
    laneList.value = String(lane);
    button('remove-route').disabled = map().routes.length === 1;
    refreshPoints();
  }

  function refreshMaps() {
    mapList.replaceChildren(...draft.maps.map((entry, i) => new Option(entry.name || `Map ${i + 1}`, String(i))));
    mapList.value = String(mapIndex);
    input('id').value = map().id;
    input('name').value = map().name;
    refreshLanes();
  }

  function place(target: Target, at: Waypoint) {
    const before = target.kind === 'base' ? base()
      : target.kind === 'site' ? map().sites[target.index] : map().routes[target.lane][target.index];
    if (before[0] === at[0] && before[1] === at[1]) return;
    if (target.kind === 'base') edit({ routes: map().routes.map(route => [...route.slice(0, -1), at]) });
    else if (target.kind === 'site') edit({ sites: map().sites.map((point, i) => i === target.index ? at : point) });
    else edit({ routes: map().routes.map((route, i) => i === target.lane
      ? route.map((point, j) => j === target.index ? at : point) : route) });
    selection();
  }

  function screenPoint(event: MouseEvent): Waypoint {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width * canvas.width, (event.clientY - rect.top) / rect.height * canvas.height];
  }

  function world(screen: Waypoint): Waypoint {
    const coordinate = (value: number, max: number) => {
      const spacing = Number(gridSize.value);
      if (snap.checked) return bounded(Math.round(value / spacing), Math.floor(max / spacing)) * spacing;
      return bounded(Math.round(value * 100) / 100, max);
    };
    const [x, y] = view().unproject(screen);
    return [coordinate(x, draft.width), coordinate(y, draft.height)];
  }

  function fit() {
    zoom = 1;
    pan = [0, 0];
    zoomLabel.value = '100%';
    draw();
  }

  function zoomAt(factor: number, anchor: Waypoint = [canvas.width / 2, canvas.height / 2]) {
    const point = view().unproject(anchor);
    zoom = Math.max(1, Math.min(8, zoom * factor));
    const [x, y] = view().project(point);
    pan = [pan[0] + anchor[0] - x, pan[1] + anchor[1] - y];
    zoomLabel.value = `${Math.round(zoom * 100)}%`;
    draw();
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoomAt(event.deltaY < 0 ? 1.25 : .8, screenPoint(event));
  }, { passive: false });
  canvas.onpointerdown = event => {
    if (drag || (event.button !== 0 && event.button !== 1)) return;
    const screen = screenPoint(event);
    if (event.button === 1 || tool.value === 'pan') {
      event.preventDefault();
      drag = { kind: 'pan', id: event.pointerId, last: screen };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    const at = world(screen);
    switch (tool.value as Tool) {
      case 'entrance':
        const newLane = map().routes.length;
        edit({ routes: [...map().routes, [at, base()]] });
        lane = newLane;
        selected = { kind: 'point', lane, index: 0 };
        refreshLanes();
        break;
      case 'base':
        selected = { kind: 'base' };
        place(selected, at);
        break;
      case 'site':
        const index = map().sites.length;
        edit({ sites: [...map().sites, at] });
        selected = { kind: 'site', index };
        refreshPoints();
        break;
      case 'waypoint': {
        const route = map().routes[lane];
        let index = 1;
        let nearest = Infinity;
        for (let i = 1; i < route.length; i++) {
          const distance = gap(at, route[i - 1], route[i]);
          if (distance < nearest) { nearest = distance; index = i; }
        }
        edit({ routes: map().routes.map((path, i) => i === lane ? [...path.slice(0, index), at, ...path.slice(index)] : path) });
        selected = { kind: 'point', lane, index };
        refreshPoints();
        break;
      }
      case 'select': {
        const { project } = view();
        let nearest = 15;
        selected = undefined;
        for (const { target, at } of targets()) {
          const [x, y] = project(at);
          const distance = Math.hypot(x - screen[0], y - screen[1]);
          if (distance < nearest) { selected = target; nearest = distance; }
        }
        if (selected) {
          drag = { kind: 'point', id: event.pointerId, original: capture() };
          canvas.setPointerCapture(event.pointerId);
        }
        selection();
        break;
      }
    }
  };
  canvas.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const screen = screenPoint(event);
    if (drag.kind === 'pan') {
      pan = [pan[0] + screen[0] - drag.last[0], pan[1] + screen[1] - drag.last[1]];
      drag.last = screen;
      draw();
    } else if (selected) place(selected, world(screen));
  };
  canvas.onlostpointercapture = () => { drag = undefined; };

  function restore(from: DraftState[], to: DraftState[]) {
    const state = from.pop();
    if (!state) return;
    to.push(capture());
    if (mapIndex !== state.mapIndex) { zoom = 1; pan = [0, 0]; zoomLabel.value = '100%'; }
    draft = state.definition;
    mapIndex = state.mapIndex;
    lane = state.lane;
    selected = state.selected;
    clearIssue();
    refreshMaps();
    historyButtons();
  }

  button('undo').onclick = () => restore(past, future);
  button('redo').onclick = () => restore(future, past);
  button('fit').onclick = fit;
  button('zoom-in').onclick = () => zoomAt(1.25);
  button('zoom-out').onclick = () => zoomAt(.8);
  grid.onchange = gridSize.onchange = draw;
  dialog.onkeydown = event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || drag || event.target instanceof HTMLInputElement) return;
    const command = event.key.toLowerCase();
    if (command === 'z' && !event.shiftKey) restore(past, future);
    else if (command === 'y' || (command === 'z' && event.shiftKey)) restore(future, past);
    else return;
    event.preventDefault();
  };

  mapList.onchange = () => {
    mapIndex = Number(mapList.value);
    lane = 0;
    selected = undefined;
    clearIssue();
    fit();
    refreshMaps();
  };
  laneList.onchange = () => { lane = Number(laneList.value); draw(); };
  towerList.onchange = draw;
  pointList.onchange = () => {
    selected = targets().find(({ target }) => key(target) === pointList.value)?.target;
    selection();
  };
  input('id').onchange = () => {
    if (input('id').value !== map().id) edit({ id: input('id').value });
  };
  input('name').onchange = () => {
    if (input('name').value === map().name) return;
    edit({ name: input('name').value });
    mapList.options[mapIndex].text = map().name || `Map ${mapIndex + 1}`;
  };
  function editCoordinates() {
    const x = xInput.valueAsNumber;
    const y = yInput.valueAsNumber;
    if (!selected || !Number.isFinite(x) || !Number.isFinite(y)) { selection(); return; }
    place(selected, [bounded(x, draft.width), bounded(y, draft.height)]);
  }
  xInput.onchange = yInput.onchange = editCoordinates;

  button('new').onclick = () => {
    remember();
    const used = new Set(draft.maps.map(entry => entry.id));
    let i = draft.maps.length + 1;
    while (used.has(`map-${i}`)) i++;
    const { width, height } = draft;
    draft = { ...draft, maps: [...draft.maps, {
      id: `map-${i}`, name: `Map ${i}`, routes: [[[width * .12, height * .5], [width * .88, height * .5]]],
      sites: [[width * .5, height * .33]],
      waves: [{ name: 'First wave', groups: [{ enemy: Object.keys(draft.enemies)[0], lane: 0, count: 4, start: 0, interval: 1 }] }],
    }] };
    mapIndex = draft.maps.length - 1;
    lane = 0;
    selected = undefined;
    clearIssue();
    fit();
    refreshMaps();
    input('name').focus();
    input('name').select();
  };
  button('remove-route').onclick = () => {
    if (map().waves.some(wave => wave.groups.some(group => group.lane === lane))) {
      message.textContent = 'This route is used by a wave.';
      return;
    }
    edit({
      routes: map().routes.filter((_, i) => i !== lane),
      waves: map().waves.map(wave => ({ ...wave, groups: wave.groups.map(group =>
        group.lane > lane ? { ...group, lane: group.lane - 1 } : group) })),
    });
    lane = Math.min(lane, map().routes.length - 1);
    selected = undefined;
    refreshLanes();
  };
  button('remove-point').onclick = () => {
    if (selected?.kind === 'site') {
      const { index } = selected;
      edit({ sites: map().sites.filter((_, i) => i !== index) });
    } else if (selected?.kind === 'point' && selected.index > 0) {
      const { lane, index } = selected;
      edit({ routes: map().routes.map((route, i) => i === lane ? route.filter((_, j) => j !== index) : route) });
    }
    selected = undefined;
    refreshPoints();
  };
  button('cancel').onclick = () => dialog.close();

  function locate(path: string) {
    const match = /^\$\.maps\[(\d+)\](.*)$/.exec(path);
    if (!match) return;
    mapIndex = Number(match[1]);
    lane = 0;
    selected = undefined;
    const field = match[2];
    const site = /^\.sites\[(\d+)\]/.exec(field);
    const route = /^\.routes\[(\d+)\](?:\[(\d+)\])?/.exec(field);
    if (site) selected = { kind: 'site', index: Number(site[1]) };
    if (route) {
      lane = Number(route[1]);
      if (route[2] !== undefined) {
        const index = Number(route[2]);
        selected = index === map().routes[lane].length - 1 ? { kind: 'base' } : { kind: 'point', lane, index };
      }
    }
    issue = selected;
    fit();
    refreshMaps();
    const control = field === '.id' ? input('id') : field === '.name' ? input('name')
      : selected ? pointList : route ? laneList : mapList;
    control.setAttribute('aria-invalid', 'true');
    control.focus();
  }

  button('apply').onclick = () => {
    clearIssue();
    try {
      apply(draft, compileCampaign(draft), map().id);
      dialog.close();
    } catch (error) {
      if (error instanceof CampaignFormatError) locate(error.path);
      message.textContent = error instanceof Error ? error.message : 'The map could not be applied.';
    }
  };
  dialog.addEventListener('close', () => { drag = undefined; closed(); });

  return {
    get active() { return dialog.open; },
    open(definition: CampaignDefinition, mapId: string) {
      draft = structuredClone(definition);
      mapIndex = Math.max(0, draft.maps.findIndex(entry => entry.id === mapId));
      lane = 0;
      selected = undefined;
      past.length = future.length = 0;
      historyButtons();
      tool.value = 'select';
      clearIssue();
      towerList.replaceChildren(...Object.keys(draft.towers).map(id => new Option(id, id)));
      fit();
      refreshMaps();
      dialog.showModal();
    },
  };
}
