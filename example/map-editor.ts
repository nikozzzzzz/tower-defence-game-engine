import { compileCampaign, type Campaign, type CampaignDefinition, type MapDefinition, type Waypoint } from '../src';
import './map-editor.css';

type Target = { kind: 'base' } | { kind: 'site'; index: number } | { kind: 'point'; lane: number; index: number };
type Tool = 'select' | 'entrance' | 'base' | 'waypoint' | 'site';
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
      </select></div>
      <div class="editor-field"><label for="map-editor-lane">Route</label><select id="map-editor-lane" data-lane></select></div>
      <button data-remove-route>Remove route</button>
      <div class="editor-field"><label for="map-editor-tower">Preview tower</label><select id="map-editor-tower" data-tower></select></div>
    </div>
    <canvas width="920" height="440" aria-label="Map layout"></canvas>
    <div class="editor-controls">
      <div class="editor-field"><label for="map-editor-point">Map point</label><select id="map-editor-point" data-point></select></div>
      <label>X <input data-x type="number" step="any"></label>
      <label>Y <input data-y type="number" step="any"></label>
      <button data-remove-point>Remove point</button>
    </div>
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
  const message = dialog.querySelector<HTMLElement>('[data-editor-message]')!;
  const canvas = dialog.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  let draft: CampaignDefinition;
  let mapIndex = 0;
  let lane = 0;
  let selected: Target | undefined;
  let drag: number | undefined;
  const map = () => draft.maps[mapIndex];
  const base = () => map().routes[0].at(-1)!;
  const edit = (patch: Partial<MapDefinition>) => {
    draft = { ...draft, maps: draft.maps.map((entry, i) => i === mapIndex ? { ...entry, ...patch } : entry) };
    message.textContent = '';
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
    const scale = Math.min((canvas.width - 64) / draft.width, (canvas.height - 64) / draft.height);
    const left = (canvas.width - draft.width * scale) / 2;
    const top = (canvas.height - draft.height * scale) / 2;
    return { left, top, scale, project: ([x, y]: Waypoint): Waypoint => [left + x * scale, top + y * scale] };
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
    if (selected?.kind === 'site') {
      const range = draft.towers[towerList.value].range;
      ring(project(map().sites[selected.index]), Math.min(range * scale, 2 * canvas.width), '#8cdbf6', '#8cdbf622');
    }
    for (const { target, at } of targets()) {
      const center = project(at);
      const active = selected && key(selected) === key(target);
      const color = target.kind === 'base' ? '#f2c77e' : target.kind === 'site' ? '#8cdbf6'
        : target.index === 0 ? '#8be1ac' : '#e3dfd3';
      ring(center, target.kind === 'base' ? 9 : 5, color, '#142521');
      if (active) ring(center, 13, '#fff5dc');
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
    if (target.kind === 'base') edit({ routes: map().routes.map(route => [...route.slice(0, -1), at]) });
    else if (target.kind === 'site') edit({ sites: map().sites.map((point, i) => i === target.index ? at : point) });
    else edit({ routes: map().routes.map((route, i) => i === target.lane
      ? route.map((point, j) => j === target.index ? at : point) : route) });
    selection();
  }

  function world(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const screen: Waypoint = [(event.clientX - rect.left) / rect.width * canvas.width, (event.clientY - rect.top) / rect.height * canvas.height];
    const { left, top, scale } = view();
    const coordinate = (pixel: number, origin: number, max: number) => {
      const value = (pixel - origin) / scale;
      const rounded = Math.round(value * 100) / 100;
      return bounded(rounded, max);
    };
    const at: Waypoint = [coordinate(screen[0], left, draft.width), coordinate(screen[1], top, draft.height)];
    return { screen, at };
  }

  canvas.onpointerdown = event => {
    if (event.button !== 0 || drag !== undefined) return;
    const { at, screen } = world(event);
    switch (tool.value as Tool) {
      case 'entrance':
        lane = map().routes.length;
        edit({ routes: [...map().routes, [at, base()]] });
        selected = { kind: 'point', lane, index: 0 };
        refreshLanes();
        break;
      case 'base':
        selected = { kind: 'base' };
        place(selected, at);
        break;
      case 'site':
        selected = { kind: 'site', index: map().sites.length };
        edit({ sites: [...map().sites, at] });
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
          drag = event.pointerId;
          canvas.setPointerCapture(drag);
        }
        selection();
        break;
      }
    }
  };
  canvas.onpointermove = event => {
    if (event.pointerId === drag && selected) place(selected, world(event).at);
  };
  canvas.onlostpointercapture = () => { drag = undefined; };

  mapList.onchange = () => { mapIndex = Number(mapList.value); lane = 0; selected = undefined; refreshMaps(); };
  laneList.onchange = () => { lane = Number(laneList.value); draw(); };
  towerList.onchange = draw;
  pointList.onchange = () => {
    selected = targets().find(({ target }) => key(target) === pointList.value)?.target;
    selection();
  };
  input('id').oninput = () => edit({ id: input('id').value });
  input('name').oninput = () => {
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
    message.textContent = '';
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
  button('apply').onclick = () => {
    try {
      apply(draft, compileCampaign(draft), map().id);
      dialog.close();
    } catch (error) {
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
      tool.value = 'select';
      message.textContent = '';
      towerList.replaceChildren(...Object.keys(draft.towers).map(id => new Option(id, id)));
      refreshMaps();
      dialog.showModal();
    },
  };
}
