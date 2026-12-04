import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle, compileCampaign, Progress, type CampaignDefinition } from '../src';
import { example } from '../example/campaign';

const smallCampaign = {
  id: 'test-campaign', width: 100, height: 100,
  rules: { startingGold: 50, baseHealth: 1, waveReward: 20 },
  towers: { arrow: { cost: 30, damage: 3, range: 100, interval: .5 } },
  enemies: { scout: { health: 3, speed: 100, reward: 5, breach: 1 } },
  maps: ['gate', 'pass'].map(id => ({
    id, name: id, sites: [[10, 20]],
    routes: [[[0, 10], [90, 10]], [[0, 40], [90, 10]]],
    waves: [{ name: 'Scouts', groups: [{ enemy: 'scout', lane: 1, count: 2, start: 0, interval: .6 }] }],
  })),
} satisfies CampaignDefinition;

test('the campaign compiler rejects broken lane and enemy references', () => {
  const source = structuredClone(smallCampaign);
  source.maps[0].waves[0].groups[0].lane = 2;
  assert.throws(() => compileCampaign(source), /groups\[0\]\.lane: Lane index is outside/);
  source.maps[0].waves[0].groups[0].lane = 1;
  source.maps[0].waves[0].groups[0].enemy = 'missing';
  assert.throws(() => compileCampaign(source), /groups\[0\]\.enemy: Unknown enemy ID/);
});

test('the same commands and ticks produce the same battle and one reward per kill', () => {
  const campaign = compileCampaign(smallCampaign);
  const first = new Battle(campaign, 'gate');
  const second = new Battle(campaign, 'gate');
  for (const battle of [first, second]) {
    assert.equal(battle.build(0, 'missing'), false);
    assert.equal(battle.build(0, 'arrow'), true);
    assert.equal(battle.build(0, 'arrow'), false);
    assert.equal(battle.snapshot().gold, 20);
    assert.equal(battle.sendWave(), true);
    assert.equal(battle.sendWave(), false);
  }
  for (let tick = 0; tick < 120; tick++) {
    first.tick();
    second.tick();
    assert.deepEqual(first.snapshot(), second.snapshot());
  }
  assert.equal(first.snapshot().gold, 50);
  assert.equal(first.result?.won, true);
  assert.equal(first.result?.wavesCleared, 1);
  assert.equal(first.result?.baseHealth, 1);
});

test('progress persists the best result and isolates campaigns', () => {
  const campaign = compileCampaign(smallCampaign);
  const progress = new Progress(campaign);
  const loss = new Battle(campaign, 'gate');
  loss.sendWave();
  for (let tick = 0; tick < 120; tick++) loss.tick();
  assert.equal(loss.result?.won, false);
  assert.equal(progress.record(loss.result!), true);
  assert.equal(progress.unlocked('pass'), false);
  const win = new Battle(campaign, 'gate');
  win.build(0, 'arrow');
  win.sendWave();
  for (let tick = 0; tick < 120; tick++) win.tick();
  assert.equal(progress.record(win.result!), true);
  assert.equal(progress.record(loss.result!), false);
  assert.equal(new Progress(campaign, progress.serialize()).unlocked('pass'), true);
  assert.equal(new Progress(compileCampaign({ ...smallCampaign, id: 'other' }), progress.serialize()).best('gate'), undefined);
});

test('both example maps can be won with the starter budget', () => {
  for (const map of example.maps) {
    const battle = new Battle(example, map.id);
    const sites = map.id === 'ford' ? [2, 4] : [2, 3];
    assert.equal(battle.build(sites[0], 'mortar'), true);
    assert.equal(battle.build(sites[1], 'bolt'), true);
    for (let wave = 0; wave < map.waves.length; wave++) {
      assert.equal(battle.sendWave(), true);
      for (let tick = 0; tick < 1800 && battle.snapshot().phase === 'combat'; tick++) battle.tick();
    }
    assert.equal(battle.result?.won, true, map.id);
  }
});
