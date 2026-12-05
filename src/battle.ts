import type { Campaign, EnemyDefinition, SpawnGroup, TowerDefinition } from './campaign';
import { STEP } from './clock';
import { distance, point, type Point } from './geometry';

const MAX_SPAWNS_PER_TICK = 256;

export type Phase = 'prepare' | 'combat' | 'victory' | 'defeat';
export interface BattleResult {
  readonly campaignId: string;
  readonly mapId: string;
  readonly wavesCleared: number;
  readonly baseHealth: number;
  readonly won: boolean;
}

interface Enemy {
  id: number;
  kind: string;
  lane: number;
  at: Point;
  distance: number;
  health: number;
  spec: EnemyDefinition;
}

interface Tower {
  kind: string;
  at: Point;
  spec: TowerDefinition;
  readyAt: number;
}

export class Battle {
  readonly map: Campaign['maps'][number];
  private phase: Phase = 'prepare';
  private gold: number;
  private baseHealth: number;
  private wavesCleared = 0;
  private waveTicks = 0;
  private timeTicks = 0;
  private enemyId = 0;
  private pending: { group: SpawnGroup; spawned: number }[] = [];
  private enemies: Enemy[] = [];
  private readonly towers = new Map<number, Tower>();

  constructor(private readonly campaign: Campaign, mapId: string) {
    const map = campaign.maps.find(candidate => candidate.id === mapId);
    if (!map) throw new Error(`Unknown map ${mapId} in ${campaign.id}.`);
    this.map = map;
    this.gold = campaign.rules.startingGold;
    this.baseHealth = campaign.rules.baseHealth;
  }

  build(site: number, kind: string) {
    const at = this.map.sites[site];
    const spec = this.campaign.towers.get(kind);
    if (this.result || !Number.isInteger(site) || !at || !spec || this.towers.has(site) || this.gold < spec.cost) return false;
    this.towers.set(site, { kind, at: point(at), spec, readyAt: this.timeTicks });
    this.gold -= spec.cost;
    return true;
  }

  sendWave() {
    if (this.phase !== 'prepare') return false;
    this.pending = this.map.waves[this.wavesCleared].groups.map(group => ({ group, spawned: 0 }));
    this.waveTicks = 0;
    this.phase = 'combat';
    return true;
  }

  get result(): BattleResult | undefined {
    if (this.phase !== 'victory' && this.phase !== 'defeat') return;
    return {
      campaignId: this.campaign.id, mapId: this.map.id, wavesCleared: this.wavesCleared,
      baseHealth: this.baseHealth, won: this.phase === 'victory',
    };
  }

  snapshot() {
    return {
      phase: this.phase,
      gold: this.gold,
      baseHealth: this.baseHealth,
      wavesCleared: this.wavesCleared,
      towers: Array.from(this.towers, ([site, { kind, at }]) => ({ site, kind, ...at })),
      enemies: this.enemies.map(({ id, kind, health, at }) => ({ id, kind, health, ...at })),
    };
  }

  tick() {
    if (this.phase !== 'combat') return;
    this.spawn();
    this.fire();
    for (const enemy of this.enemies) {
      if (enemy.health <= 0) continue;
      const route = this.map.paths[enemy.lane];
      enemy.distance += enemy.spec.speed * STEP;
      if (enemy.distance >= route.length) {
        enemy.health = 0;
        this.baseHealth = Math.max(0, this.baseHealth - enemy.spec.breach);
        if (this.baseHealth === 0) { this.phase = 'defeat'; break; }
      } else {
        enemy.at = route.at(enemy.distance);
      }
    }
    this.enemies = this.enemies.filter(enemy => enemy.health > 0);
    if (this.phase !== 'defeat' && !this.pending.length && !this.enemies.length) {
      this.gold += this.campaign.rules.waveReward;
      this.wavesCleared++;
      this.phase = this.wavesCleared === this.map.waves.length ? 'victory' : 'prepare';
    }
    this.timeTicks++;
    this.waveTicks++;
  }

  private spawn() {
    const now = this.waveTicks * STEP;
    for (let i = 0; i < MAX_SPAWNS_PER_TICK; i++) {
      let groupIndex = -1;
      let earliest = Infinity;
      for (const [i, { group, spawned }] of this.pending.entries()) {
        const starts = group.start + spawned * group.interval;
        if (starts <= now && starts < earliest) { groupIndex = i; earliest = starts; }
      }
      if (groupIndex < 0) return;
      const cursor = this.pending[groupIndex];
      const { enemy: kind, lane, count } = cursor.group;
      const spec = this.campaign.enemies.get(kind)!;
      this.enemies.push({ id: this.enemyId++, kind, lane, spec, at: this.map.paths[lane].at(0), distance: 0, health: spec.health });
      if (++cursor.spawned === count) this.pending.splice(groupIndex, 1);
    }
  }

  private fire() {
    for (const tower of this.towers.values()) {
      if (tower.readyAt > this.timeTicks) continue;
      let target: Enemy | undefined;
      let remaining = Infinity;
      for (const enemy of this.enemies) {
        if (enemy.health <= 0 || distance(tower.at, enemy.at) > tower.spec.range) continue;
        const left = this.map.paths[enemy.lane].length - enemy.distance;
        if (left < remaining) { target = enemy; remaining = left; }
      }
      if (!target) continue;
      tower.readyAt = this.timeTicks + Math.ceil(tower.spec.interval / STEP);
      target.health -= tower.spec.damage;
      if (target.health <= 0) this.gold += target.spec.reward;
    }
  }
}
