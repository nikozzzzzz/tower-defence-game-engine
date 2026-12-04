import Phaser from 'phaser';
import { Battle, compileCampaign, exportCampaignJson, FixedClock, importCampaignJson, Progress, type Campaign, type CampaignDefinition } from '../src';
import { example, exampleDefinition } from './campaign';
import { createMapEditor } from './map-editor';
import './style.css';

const storageKey = (id: string) => `td-engine-example:${id}`;
const mapSelect = document.querySelector<HTMLSelectElement>('#map')!;
const siteSelect = document.querySelector<HTMLSelectElement>('#site')!;
const towerSelect = document.querySelector<HTMLSelectElement>('#tower')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const build = document.querySelector<HTMLButtonElement>('#build')!;
const wave = document.querySelector<HTMLButtonElement>('#wave')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const importButton = document.querySelector<HTMLButtonElement>('#import')!;
const exportButton = document.querySelector<HTMLButtonElement>('#export')!;
const fileInput = document.querySelector<HTMLInputElement>('#campaign-file')!;
const message = document.querySelector<HTMLElement>('#campaign-message')!;
const clock = new FixedClock();
const saved = (id: string) => { try { return localStorage.getItem(storageKey(id)); } catch { return null; } };
let definition: CampaignDefinition = exampleDefinition;
let campaign = example;
let progress = new Progress(campaign, saved(campaign.id));
let battle = new Battle(example, example.maps[0].id);
let recorded = false;

function showCampaign(mapId?: string) {
  mapSelect.replaceChildren(...campaign.maps.map(map => new Option(map.name, map.id)));
  towerSelect.replaceChildren(...Array.from(campaign.towers, ([id, tower]) => new Option(`${id} (${tower.cost})`, id)));
  updateMaps();
  if (mapId && progress.unlocked(mapId)) mapSelect.value = mapId;
  reset(mapSelect.value);
}

function activateCampaign(incoming: CampaignDefinition, compiled: Campaign, mapId?: string) {
  definition = incoming;
  campaign = compiled;
  progress = new Progress(campaign, saved(campaign.id));
  showCampaign(mapId);
}

const editor = createMapEditor((incoming, compiled, mapId) => {
  activateCampaign(incoming, compiled, mapId);
  const edited = compiled.maps.find(map => map.id === mapId)!;
  message.textContent = mapSelect.value === mapId
    ? `Applied changes to ${edited.name}.`
    : `Applied changes to ${edited.name}. Win the preceding map to play it.`;
}, () => clock.reset());
document.querySelector<HTMLButtonElement>('#edit-maps')!.onclick = () => editor.open(definition, mapSelect.value);

function updateMaps() {
  for (const option of mapSelect.options) option.disabled = !progress.unlocked(option.value);
}

function reset(mapId: string) {
  battle = new Battle(campaign, mapId);
  recorded = false;
  clock.reset();
  siteSelect.replaceChildren(...battle.map.sites.map((_, i) => new Option(`Site ${i + 1}`, String(i))));
}

mapSelect.onchange = () => reset(mapSelect.value);
retry.onclick = () => reset(mapSelect.value);
build.onclick = () => battle.build(Number(siteSelect.value), towerSelect.value);
wave.onclick = () => battle.sendWave();
document.addEventListener('visibilitychange', () => clock.reset());
showCampaign();

let drawing: Phaser.GameObjects.Graphics;
new Phaser.Game({
  type: Phaser.AUTO,
  width: example.width,
  height: example.height,
  parent: 'field',
  backgroundColor: '#142e28',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: {
    create(this: Phaser.Scene) {
      drawing = this.add.graphics();
      this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        const index = battle.map.sites.findIndex(([x, y]) =>
          Math.hypot(drawing.x + x * drawing.scaleX - pointer.x, drawing.y + y * drawing.scaleY - pointer.y) < 19);
        if (index >= 0) siteSelect.value = String(index);
      });
    },
    update(_time: number, elapsed: number) {
      if (!editor.active) clock.advance(elapsed / 1000, 1, () => battle.tick());
      const state = battle.snapshot();
      drawing.clear();
      const fit = Math.min(example.width / campaign.width, example.height / campaign.height);
      drawing.setScale(fit).setPosition((example.width - campaign.width * fit) / 2, (example.height - campaign.height * fit) / 2);
      drawing.lineStyle(24, 0x83917c);
      for (const path of battle.map.paths) {
        const [start, ...rest] = path.points;
        drawing.beginPath();
        drawing.moveTo(start.x, start.y);
        for (const { x, y } of rest) drawing.lineTo(x, y);
        drawing.strokePath();
      }
      drawing.fillStyle(0xf7d881).fillCircle(battle.map.base.x, battle.map.base.y, 15);
      for (const [i, [x, y]] of battle.map.sites.entries()) {
        const selected = i === Number(siteSelect.value);
        drawing.lineStyle(selected ? 3 : 1, selected ? 0xf7d881 : 0x9cbda8).strokeCircle(x, y, 12);
      }
      for (const tower of state.towers) drawing.fillStyle(tower.kind === 'mortar' ? 0x7fc5f0 : 0x7eddb1)
        .fillRect(tower.x - 8, tower.y - 8, 16, 16);
      for (const enemy of state.enemies) drawing.fillStyle(enemy.kind === 'carrier' ? 0xff9b78 : 0xefa2b1)
        .fillCircle(enemy.x, enemy.y, enemy.kind === 'carrier' ? 9 : 5);
      const result = battle.result;
      if (result && !recorded) {
        recorded = true;
        progress.record(result);
        try { localStorage.setItem(storageKey(campaign.id), progress.serialize()); } catch { /* Continue in memory. */ }
        updateMaps();
      }
      const info = result ? (result.won ? 'Victory' : 'Defeat') : battle.map.waves[state.wavesCleared].name;
      const hud = `Gold ${state.gold} · Base ${state.baseHealth} · Waves ${state.wavesCleared}/${battle.map.waves.length} · ${info}`;
      if (status.value !== hud) status.value = hud;
      build.disabled = !!result || state.gold < campaign.towers.get(towerSelect.value)!.cost
        || state.towers.some(tower => tower.site === Number(siteSelect.value));
      wave.disabled = state.phase !== 'prepare';
    },
  },
});

importButton.onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  importButton.disabled = true;
  try {
    const incoming = importCampaignJson(await file.text());
    const compiled = compileCampaign(incoming);
    activateCampaign(incoming, compiled);
    message.textContent = `Loaded ${campaign.id}.`;
  } catch (error) {
    message.textContent = error instanceof Error ? error.message : 'Could not load this campaign.';
  } finally {
    fileInput.value = '';
    importButton.disabled = false;
  }
};

exportButton.onclick = () => {
  const blob = new Blob([exportCampaignJson(definition)], { type: 'application/json' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = `${campaign.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
