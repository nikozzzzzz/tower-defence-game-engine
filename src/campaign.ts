import { validateCampaignDefinition } from './campaign-validation';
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

export function compileCampaign(source: CampaignDefinition) {
  validateCampaignDefinition(source);
  const { id, width, height, rules, maps, towers, enemies } = structuredClone(source);
  const compiledMaps = maps.map(map => {
    const [x, y] = map.routes[0].at(-1)!;
    return { ...map, paths: map.routes.map(route => new Route(route)), base: { x, y } };
  });
  return { id, width, height, rules, towers: new Map(Object.entries(towers)),
    enemies: new Map(Object.entries(enemies)), maps: compiledMaps };
}

export type Campaign = ReturnType<typeof compileCampaign>;
