import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exampleDefinition } from '../example/campaign';
import { Battle, CampaignFormatError, compileCampaign, exportCampaignJson, importCampaignJson } from '../src';

test('campaign JSON preserves authored data and battle behavior', () => {
  const json = exportCampaignJson(exampleDefinition);
  assert.equal(JSON.parse(json).version, 1);
  const restored = importCampaignJson('\uFEFF' + json);
  assert.deepEqual(restored, exampleDefinition);
  assert.equal(exportCampaignJson(restored), json);
  const original = new Battle(compileCampaign(exampleDefinition), 'bridge');
  const roundTrip = new Battle(compileCampaign(restored), 'bridge');
  for (const battle of [original, roundTrip]) {
    assert.equal(battle.build(2, 'mortar'), true);
    assert.equal(battle.sendWave(), true);
  }
  for (let tick = 0; tick < 1000; tick++) {
    original.tick();
    roundTrip.tick();
    assert.deepEqual(roundTrip.snapshot(), original.snapshot());
  }
});

test('JSON diagnostics identify syntax, version, fields, and array items', () => {
  const document = () => ({ version: 1, campaign: structuredClone(exampleDefinition) });
  const invalid = (value: unknown, path: string) => assert.throws(
    () => importCampaignJson(JSON.stringify(value)),
    (error): boolean => error instanceof CampaignFormatError && error.path === path,
  );
  assert.throws(() => importCampaignJson('{'), { name: 'CampaignFormatError', path: '$' });
  invalid(null, '$');
  invalid({ ...document(), version: 2 }, '$.version');
  invalid({ campaign: exampleDefinition }, '$.version');
  invalid({ ...document(), campaign: [] }, '$.campaign');
  const lane = document();
  lane.campaign.maps[0].waves[0].groups[0].lane = 8;
  invalid(lane, '$.campaign.maps[0].waves[0].groups[0].lane');
  const enemy = document();
  enemy.campaign.maps[0].waves[0].groups[0].enemy = 'missing';
  invalid(enemy, '$.campaign.maps[0].waves[0].groups[0].enemy');
  const duplicate = document();
  duplicate.campaign.maps[1].id = duplicate.campaign.maps[0].id;
  invalid(duplicate, '$.campaign.maps[1].id');
  const coordinate = document();
  coordinate.campaign.maps[0].sites[0][0] = 1000;
  invalid(coordinate, '$.campaign.maps[0].sites[0][0]');
  const typo = document();
  Object.assign(typo.campaign.rules, { waveRewad: 10 });
  invalid(typo, '$.campaign.rules.waveRewad');
  assert.throws(() => exportCampaignJson(coordinate.campaign), {
    name: 'CampaignFormatError', path: '$.campaign.maps[0].sites[0][0]',
  });
});
