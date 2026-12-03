import assert from 'node:assert/strict';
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
  assert.deepEqual(errors, []);
  console.log('Phaser example built towers, completed two waves and restored the map unlock.');
} finally {
  await browser.close();
}
