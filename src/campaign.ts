import { Route, type Waypoint } from './geometry';

export interface TowerDefinition {
  readonly cost: number;
  readonly damage: number;
  readonly range: number;
  readonly interval: number;
}

export interface EnemyDefinition {
  readonly health: number;
  readonly speed: number;
  readonly reward: number;
  readonly breach: number;
}

export interface SpawnGroup {
  readonly enemy: string;
  readonly lane: number;
  readonly count: number;
  readonly start: number;
  readonly interval: number;
}

export interface WaveDefinition {
  readonly name: string;
  readonly groups: readonly SpawnGroup[];
}

export interface MapDefinition {
  readonly id: string;
  readonly name: string;
  readonly routes: readonly (readonly Waypoint[])[];
  readonly sites: readonly Waypoint[];
  readonly waves: readonly WaveDefinition[];
}

export interface CampaignDefinition {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly rules: { readonly startingGold: number; readonly baseHealth: number; readonly waveReward: number };
  readonly towers: Readonly<Record<string, TowerDefinition>>;
  readonly enemies: Readonly<Record<string, EnemyDefinition>>;
  readonly maps: readonly MapDefinition[];
}

const positive = (n: number) => Number.isFinite(n) && n > 0;
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const validId = (id: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);

export function compileCampaign(source: CampaignDefinition) {
  const { id, width, height, rules, maps, towers, enemies } = structuredClone(source);
  if (!validId(id) || !positive(width) || !positive(height) || !maps.length)
    throw new Error('A campaign needs a stable ID, world dimensions and maps.');
  if (!count(rules.startingGold) || !count(rules.baseHealth) || !rules.baseHealth || !count(rules.waveReward))
    throw new Error(`${id}: invalid economy or base health.`);
  const towerCatalog = new Map(Object.entries(towers));
  const enemyCatalog = new Map(Object.entries(enemies));
  if (!towerCatalog.size || !enemyCatalog.size) throw new Error(`${id}: empty tower or enemy catalog.`);
  for (const [kind, tower] of towerCatalog) {
    if (!validId(kind) || !count(tower.cost) || !positive(tower.damage) || !positive(tower.range) || !positive(tower.interval))
      throw new Error(`${id}: invalid tower ${kind}.`);
  }
  for (const [kind, enemy] of enemyCatalog) {
    if (!validId(kind) || !positive(enemy.health) || !positive(enemy.speed) || !count(enemy.reward)
      || !count(enemy.breach) || !enemy.breach) throw new Error(`${id}: invalid enemy ${kind}.`);
  }

  const ids = new Set<string>();
  const inside = ([x, y]: Waypoint) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= width && y >= 0 && y <= height;
  const compiledMaps = maps.map(map => {
    const invalid = (part: string): never => { throw new Error(`${id}/${map.id}: invalid ${part}.`); };
    if (!validId(map.id) || ids.has(map.id) || !map.name.trim()) invalid('map ID or name');
    ids.add(map.id);
    if (!map.routes.length || map.routes.some(route => route.length < 2 || !route.every(inside)
      || route.some(([x, y], i) => i > 0 && x === route[i - 1][0] && y === route[i - 1][1]))) invalid('routes');
    const [baseX, baseY] = map.routes[0].at(-1)!;
    if (map.routes.some(route => {
      const [x, y] = route.at(-1)!;
      return x !== baseX || y !== baseY;
    })) invalid('route destinations');
    if (!map.sites.length || !map.sites.every(inside) || new Set(map.sites.map(site => site.join(','))).size !== map.sites.length)
      invalid('build sites');
    if (!map.waves.length) invalid('waves');
    for (const wave of map.waves) {
      if (!wave.name.trim() || !wave.groups.length || wave.groups.some(group =>
        !enemyCatalog.has(group.enemy) || !count(group.lane) || group.lane >= map.routes.length
        || !count(group.count) || !group.count || !Number.isFinite(group.start) || group.start < 0
        || !positive(group.interval) || !Number.isFinite(group.start + (group.count - 1) * group.interval))) invalid('wave spawn groups');
    }
    return { ...map, paths: map.routes.map(route => new Route(route)), base: { x: baseX, y: baseY } };
  });
  return { id, width, height, rules, towers: towerCatalog, enemies: enemyCatalog, maps: compiledMaps };
}

export type Campaign = ReturnType<typeof compileCampaign>;
