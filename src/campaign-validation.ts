import type { CampaignDefinition } from './campaign';
import type { Waypoint } from './geometry';

export class CampaignFormatError extends Error {
  constructor(readonly path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = 'CampaignFormatError';
  }
}

function check(condition: unknown, path: string, message: string): asserts condition {
  if (!condition) throw new CampaignFormatError(path, message);
}

export function object(value: unknown, path: string, keys?: readonly string[]) {
  check(value !== null && typeof value === 'object' && !Array.isArray(value), path, 'Expected an object.');
  const record = value as Record<string, unknown>;
  if (keys) {
    for (const key of Object.keys(record)) {
      check(keys.includes(key), `${path}.${key}`, 'Unknown field.');
    }
  }
  return record;
}

function list(value: unknown, path: string, minimum = 1): unknown[] {
  check(Array.isArray(value) && value.length >= minimum, path, `Expected an array with at least ${minimum} item(s).`);
  return value;
}

function number(value: unknown, path: string, kind: 'positive' | 'natural' | 'positive integer' | 'nonnegative') {
  check(typeof value === 'number' && Number.isFinite(value), path, 'Expected a finite number.');
  const integer = kind === 'natural' || kind === 'positive integer';
  const positive = kind === 'positive' || kind === 'positive integer';
  check((!integer || Number.isSafeInteger(value)) && (positive ? value > 0 : value >= 0), path,
    `Expected a ${kind === 'natural' ? 'nonnegative safe integer' : kind + (integer ? '' : ' number')}.`);
  return value;
}

function id(value: unknown, path: string) {
  check(typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), path,
    'Expected a lowercase identifier with optional hyphens.');
  return value;
}

function name(value: unknown, path: string) {
  check(typeof value === 'string' && value.trim().length > 0, path, 'Expected a nonempty name.');
}

export function validateCampaignDefinition(value: unknown, path = '$', strict = false): asserts value is CampaignDefinition {
  const fields = (data: unknown, at: string, keys: readonly string[]) => object(data, at, strict ? keys : undefined);
  const campaign = fields(value, path, ['id', 'width', 'height', 'rules', 'towers', 'enemies', 'maps']);
  id(campaign.id, `${path}.id`);
  const width = number(campaign.width, `${path}.width`, 'positive');
  const height = number(campaign.height, `${path}.height`, 'positive');
  const rules = fields(campaign.rules, `${path}.rules`, ['startingGold', 'baseHealth', 'waveReward']);
  number(rules.startingGold, `${path}.rules.startingGold`, 'natural');
  number(rules.baseHealth, `${path}.rules.baseHealth`, 'positive integer');
  number(rules.waveReward, `${path}.rules.waveReward`, 'natural');

  const towers = Object.entries(object(campaign.towers, `${path}.towers`));
  const enemies = Object.entries(object(campaign.enemies, `${path}.enemies`));
  check(towers.length, `${path}.towers`, 'Expected at least one tower.');
  check(enemies.length, `${path}.enemies`, 'Expected at least one enemy.');
  for (const [kind, entry] of towers) {
    const at = `${path}.towers[${JSON.stringify(kind)}]`;
    id(kind, at);
    const tower = fields(entry, at, ['cost', 'damage', 'range', 'interval']);
    number(tower.cost, `${at}.cost`, 'natural');
    for (const key of ['damage', 'range', 'interval']) number(tower[key], `${at}.${key}`, 'positive');
  }
  const enemyKinds = new Set<string>();
  for (const [kind, entry] of enemies) {
    const at = `${path}.enemies[${JSON.stringify(kind)}]`;
    enemyKinds.add(id(kind, at));
    const enemy = fields(entry, at, ['health', 'speed', 'reward', 'breach']);
    number(enemy.health, `${at}.health`, 'positive');
    number(enemy.speed, `${at}.speed`, 'positive');
    number(enemy.reward, `${at}.reward`, 'natural');
    number(enemy.breach, `${at}.breach`, 'positive integer');
  }

  const point = (value: unknown, at: string): Waypoint => {
    check(Array.isArray(value) && value.length === 2, at, 'Expected an [x, y] coordinate.');
    const x = number(value[0], `${at}[0]`, 'nonnegative');
    const y = number(value[1], `${at}[1]`, 'nonnegative');
    check(x <= width, `${at}[0]`, 'Coordinate exceeds world width.');
    check(y <= height, `${at}[1]`, 'Coordinate exceeds world height.');
    return [x, y];
  };
  const mapIds = new Set<string>();
  for (const [index, entry] of list(campaign.maps, `${path}.maps`).entries()) {
    const at = `${path}.maps[${index}]`;
    const map = fields(entry, at, ['id', 'name', 'routes', 'sites', 'waves']);
    const mapId = id(map.id, `${at}.id`);
    check(!mapIds.has(mapId), `${at}.id`, 'Duplicate map ID.');
    mapIds.add(mapId);
    name(map.name, `${at}.name`);

    const routes = list(map.routes, `${at}.routes`);
    let base: Waypoint | undefined;
    for (const [lane, route] of routes.entries()) {
      const routePath = `${at}.routes[${lane}]`;
      const points = list(route, routePath, 2);
      let previous: Waypoint | undefined;
      let length = 0;
      for (const [i, value] of points.entries()) {
        const pointPath = `${routePath}[${i}]`;
        const next = point(value, pointPath);
        if (previous) {
          const distance = Math.hypot(next[0] - previous[0], next[1] - previous[1]);
          check(distance > 0, pointPath, 'Consecutive route points must differ.');
          length += distance;
          check(Number.isFinite(length), pointPath, 'Route length exceeds the numeric range.');
        }
        previous = next;
      }
      const end = previous!;
      base ??= end;
      check(end[0] === base[0] && end[1] === base[1], `${routePath}[${points.length - 1}]`,
        'Every route on the map must end at the same base.');
    }

    const sites = new Set<string>();
    for (const [i, value] of list(map.sites, `${at}.sites`).entries()) {
      const sitePath = `${at}.sites[${i}]`;
      const site = point(value, sitePath).join(',');
      check(!sites.has(site), sitePath, 'Duplicate build site.');
      sites.add(site);
    }
    for (const [i, value] of list(map.waves, `${at}.waves`).entries()) {
      const wavePath = `${at}.waves[${i}]`;
      const wave = fields(value, wavePath, ['name', 'groups']);
      name(wave.name, `${wavePath}.name`);
      for (const [j, entry] of list(wave.groups, `${wavePath}.groups`).entries()) {
        const groupPath = `${wavePath}.groups[${j}]`;
        const group = fields(entry, groupPath, ['enemy', 'lane', 'count', 'start', 'interval']);
        check(typeof group.enemy === 'string' && enemyKinds.has(group.enemy), `${groupPath}.enemy`, 'Unknown enemy ID.');
        const lane = number(group.lane, `${groupPath}.lane`, 'natural');
        check(lane < routes.length, `${groupPath}.lane`, 'Lane index is outside this map.');
        const count = number(group.count, `${groupPath}.count`, 'positive integer');
        const start = number(group.start, `${groupPath}.start`, 'nonnegative');
        const interval = number(group.interval, `${groupPath}.interval`, 'positive');
        check(Number.isFinite(start + (count - 1) * interval), `${groupPath}.interval`, 'Spawn time exceeds the numeric range.');
      }
    }
  }
}
