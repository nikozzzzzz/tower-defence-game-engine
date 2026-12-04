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
  await page.getByLabel('Build site').selectOption('2');
  await page.getByLabel('Tower', { exact: true }).selectOption('mortar');
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('output').value.includes('Gold 60'));
  await page.getByLabel('Build site').selectOption('4');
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
  assert.deepEqual(errors, []);
  console.log('Phaser example won a battle, restored progression, and round-tripped a campaign file.');
} finally {
  await browser.close();
}
