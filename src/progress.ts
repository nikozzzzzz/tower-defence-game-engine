import type { BattleResult } from './battle';
import type { Campaign } from './campaign';

export interface ProgressSave {
  readonly version: 1;
  readonly campaignId: string;
  readonly maps: readonly BattleResult[];
}

export class Progress {
  private readonly records = new Map<string, BattleResult>();

  constructor(private readonly campaign: Campaign, saved?: string | null) {
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as Partial<ProgressSave> | null;
      if (parsed?.version !== 1 || parsed.campaignId !== campaign.id || !Array.isArray(parsed.maps)) return;
      for (const record of parsed.maps) if (record && typeof record === 'object') this.record(record);
    } catch { /* A damaged save starts with an empty record. */ }
  }

  unlocked(mapId: string) {
    const index = this.campaign.maps.findIndex(map => map.id === mapId);
    return index === 0 || (index > 0 && this.records.get(this.campaign.maps[index - 1].id)?.won === true);
  }

  best(mapId: string) {
    const result = this.records.get(mapId);
    return result ? { ...result } : undefined;
  }

  record(result: BattleResult) {
    const map = this.campaign.maps.find(candidate => candidate.id === result.mapId);
    if (!map || result.campaignId !== this.campaign.id || typeof result.won !== 'boolean'
      || !Number.isSafeInteger(result.wavesCleared) || result.wavesCleared < 0 || result.wavesCleared > map.waves.length
      || !Number.isSafeInteger(result.baseHealth) || result.baseHealth < 0 || result.baseHealth > this.campaign.rules.baseHealth
      || result.won !== (result.wavesCleared === map.waves.length && result.baseHealth > 0)) return false;
    const previous = this.records.get(result.mapId);
    if (previous && (Number(previous.won) > Number(result.won)
      || previous.wavesCleared > result.wavesCleared
      || (previous.wavesCleared === result.wavesCleared && previous.baseHealth >= result.baseHealth))) return false;
    this.records.set(map.id, { ...result });
    return true;
  }

  serialize() {
    const saved: ProgressSave = { version: 1, campaignId: this.campaign.id, maps: [...this.records.values()] };
    return JSON.stringify(saved);
  }
}
