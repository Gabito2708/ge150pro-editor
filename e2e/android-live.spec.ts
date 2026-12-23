// Live mode (src/components/LiveMode.svelte): big pads switch presets on the pedal; the arrows browse banks.
import { expect, test } from '@playwright/test';
import { fakePedal, received } from './fake-pedal';
import { returning } from './helpers';

test.beforeEach(({ page }) => returning(page));

test('a pad switches the pedal to that preset, and the arrows browse banks without switching', async ({ page }) => {
  await fakePedal(page, { current: 5 });
  await page.goto('./');
  await expect(page.locator('.pname')).toHaveText('Clean 2');
  await page.getByRole('button', { name: 'En vivo' }).click();
  const live = page.getByRole('dialog', { name: 'En vivo' });
  await expect(live.locator('.bank')).toHaveText('02');
  const before = (await received(page)).length;
  await live.getByRole('button', { name: /Drive 2/ }).click();
  await expect(live.getByText(/Sonando: 02C Drive 2/)).toBeVisible();
  expect((await received(page)).length).toBeGreaterThan(before); // the switch went to the pedal
  await live.getByRole('button', { name: 'Banco siguiente' }).click();
  await expect(live.locator('.bank')).toHaveText('03');
  await expect(live.getByText(/Sonando: 02C/)).toBeVisible(); // browsing does not change the sound
  await live.getByRole('button', { name: 'Salir de En vivo' }).click();
  await expect(live).toBeHidden();
  await expect(page.locator('.pname')).toHaveText('Drive 2');
});
