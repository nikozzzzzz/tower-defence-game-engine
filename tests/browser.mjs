import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 630 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173');
  await page.locator('#field canvas').waitFor();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Gold 150'));
  assert.equal(await page.locator('#map option[value="bridge"]').isDisabled(), true);
  await page.getByLabel('Build site', { exact: true }).selectOption('2');
  await page.getByLabel('Tower', { exact: true }).selectOption('mortar');
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Gold 60'));
  await page.getByLabel('Build site', { exact: true }).selectOption('4');
  await page.getByLabel('Tower', { exact: true }).selectOption('bolt');
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  const send = page.getByRole('button', { name: 'Send wave' });
  await send.click();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Waves 1/2'));
  await send.click();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Victory'));
  assert.equal(await page.locator('#map option[value="bridge"]').isDisabled(), false);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#map option[value="bridge"]')?.disabled === false);
  const exportButton = page.getByRole('button', { name: 'Export campaign JSON' });
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), exportButton.click()]);
    return { name: file.suggestedFilename(), content: JSON.parse(await readFile(await file.path(), 'utf8')) };
  };
  const original = await download();
  assert.equal(original.name, 'river-crossing.json');
  assert.equal(original.content.version, 1);
  const imported = structuredClone(original.content);
  imported.campaign.id = 'browser-import';
  imported.campaign.width += 100;
  imported.campaign.maps[0].name = 'Imported ford';
  imported.campaign.rules.startingGold = 300;
  const upload = value => page.locator('#campaign-file').setInputFiles({
    name: 'campaign.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
  });
  await upload(imported);
  await page.waitForFunction(() => document.querySelector('#campaign-message').textContent === 'Loaded browser-import.');
  await page.waitForFunction(() => document.querySelector('output').value.includes('Gold 300'));
  assert.equal(await page.locator('#map option[value="ford"]').textContent(), 'Imported ford');
  assert.equal(await page.locator('#map option[value="bridge"]').isDisabled(), true);
  assert.deepEqual(await download(), { name: 'browser-import.json', content: imported });
  await upload({ ...imported, version: 2 });
  await page.waitForFunction(() => document.querySelector('#campaign-message').textContent.startsWith('$.version'));
  assert.equal(await page.locator('#map option[value="ford"]').textContent(), 'Imported ford');

  const openEditor = page.getByRole('button', { name: 'Edit maps' });
  const editor = page.getByRole('dialog', { name: 'Map editor' });
  await openEditor.click();
  await editor.getByLabel('Map name').fill('Discarded name');
  await editor.getByRole('button', { name: 'Cancel' }).click();
  assert.equal(await page.locator('#map option[value="ford"]').textContent(), 'Imported ford');

  await openEditor.click();
  const canvas = editor.locator('canvas');
  const clickMap = async (x, y) => {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const { width, height } = imported.campaign;
    const scale = Math.min(856 / width, 376 / height);
    await page.mouse.click(box.x + ((920 - width * scale) / 2 + x * scale) * box.width / 920,
      box.y + ((440 - height * scale) / 2 + y * scale) * box.height / 440);
  };
  await editor.getByLabel('Map tool').selectOption('entrance');
  await clickMap(80, 310);
  await editor.getByLabel('Map tool').selectOption('waypoint');
  await clickMap(380, 260);
  await editor.getByLabel('Map tool').selectOption('base');
  await clickMap(710, 185);
  await editor.getByLabel('Map point').selectOption('base');
  const xField = editor.getByRole('spinbutton', { name: 'X', exact: true });
  const yField = editor.getByRole('spinbutton', { name: 'Y', exact: true });
  await xField.fill('700');
  await xField.press('Tab');
  await yField.fill('185');
  await yField.press('Tab');
  await editor.getByLabel('Map tool').selectOption('site');
  await clickMap(260, 300);
  assert.equal(await editor.getByLabel('Map point').inputValue(), 'site:6');
  const sampleRange = () => canvas.evaluate((canvas, { width, height }) => {
    const scale = Math.min(856 / width, 376 / height);
    const x = (920 - width * scale) / 2 + 390 * scale;
    const y = (440 - height * scale) / 2 + 300 * scale;
    return Array.from(canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data);
  }, imported.campaign);
  const boltPreview = await sampleRange();
  await editor.getByLabel('Preview tower').selectOption('mortar');
  assert.notDeepEqual(await sampleRange(), boltPreview);
  const save = editor.getByRole('button', { name: 'Apply changes' });
  await editor.getByLabel('Map ID').fill('bridge');
  await save.click();
  assert.match(await editor.getByRole('status').textContent(), /maps\[1\]\.id: Duplicate map ID/);
  await editor.getByLabel('Map ID').fill('ford');
  await editor.getByLabel('Map name').fill('Edited ford');
  await save.click();
  await editor.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#map option[value="ford"]').textContent(), 'Edited ford');
  const result = (await download()).content.campaign.maps[0];
  assert.equal(result.routes.length, 2);
  assert.equal(result.routes[1].length, 3);
  assert.deepEqual(result.routes.map(route => route.at(-1)), [[700, 185], [700, 185]]);
  assert.equal(result.sites.length, 7);
  await page.getByLabel('Build site', { exact: true }).selectOption('6');
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Gold 240'));

  await openEditor.click();
  await editor.getByRole('button', { name: 'New map' }).click();
  await editor.getByLabel('Map name').fill('Harbor approach');
  await save.click();
  await editor.waitFor({ state: 'hidden' });
  const created = (await download()).content.campaign.maps[2];
  assert.equal(created.name, 'Harbor approach');
  assert.equal(created.routes.length, 1);
  assert.equal(created.waves[0].groups[0].lane, 0);
  assert.deepEqual(errors, []);
  console.log('Phaser example won a battle, round-tripped a campaign file, and applied edited map geometry.');
} finally {
  await browser.close();
}
