import Phaser from 'phaser';
import { Battle, FixedClock, Progress } from '../src';
import { example } from './campaign';
import './style.css';

const storageKey = `td-engine-example:${example.id}`;
const mapSelect = document.querySelector<HTMLSelectElement>('#map')!;
const siteSelect = document.querySelector<HTMLSelectElement>('#site')!;
const towerSelect = document.querySelector<HTMLSelectElement>('#tower')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const build = document.querySelector<HTMLButtonElement>('#build')!;
const wave = document.querySelector<HTMLButtonElement>('#wave')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const clock = new FixedClock();
const saved = () => { try { return localStorage.getItem(storageKey); } catch { return null; } };
const progress = new Progress(example, saved());
let battle = new Battle(example, example.maps[0].id);
let recorded = false;

for (const map of example.maps) mapSelect.add(new Option(map.name, map.id));
for (const [id, tower] of example.towers) towerSelect.add(new Option(`${id} (${tower.cost})`, id));

function updateMaps() {
  for (const option of mapSelect.options) option.disabled = !progress.unlocked(option.value);
}

function reset(mapId: string) {
  battle = new Battle(example, mapId);
  recorded = false;
  clock.reset();
  siteSelect.replaceChildren(...battle.map.sites.map((_, i) => new Option(`Site ${i + 1}`, String(i))));
}

mapSelect.onchange = () => reset(mapSelect.value);
retry.onclick = () => reset(mapSelect.value);
build.onclick = () => battle.build(Number(siteSelect.value), towerSelect.value);
wave.onclick = () => battle.sendWave();
document.addEventListener('visibilitychange', () => clock.reset());
updateMaps();
reset(mapSelect.value);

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
        const index = battle.map.sites.findIndex(([x, y]) => Math.hypot(x - pointer.x, y - pointer.y) < 19);
        if (index >= 0) siteSelect.value = String(index);
      });
    },
    update(_time: number, elapsed: number) {
      clock.advance(elapsed / 1000, 1, () => battle.tick());
      const state = battle.snapshot();
      drawing.clear();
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
        try { localStorage.setItem(storageKey, progress.serialize()); } catch { /* Continue in memory. */ }
        updateMaps();
      }
      const info = result ? (result.won ? 'Victory' : 'Defeat') : battle.map.waves[state.wavesCleared].name;
      const hud = `Gold ${state.gold} · Base ${state.baseHealth} · Waves ${state.wavesCleared}/${battle.map.waves.length} · ${info}`;
      if (status.value !== hud) status.value = hud;
      build.disabled = !!result || state.gold < example.towers.get(towerSelect.value)!.cost
        || state.towers.some(tower => tower.site === Number(siteSelect.value));
      wave.disabled = state.phase !== 'prepare';
    },
  },
});
