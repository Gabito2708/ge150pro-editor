// Local check of the Android-only paths (run with ANDROID_BRIDGE=1): the USB permission prompt and saving downloads.
import { expect, test } from '@playwright/test';
import { fakePedal, received } from './fake-pedal';
import { returning, watchErrors } from './helpers';

test.beforeEach(({ page }) => returning(page));

test('without permission yet, Connect device asks Android for it and then loads the pedal', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => ((window as unknown as Record<string, unknown>).__grantAtStart = false));
  await fakePedal(page, { current: 5 });
  await page.goto('./');
  await expect(page.locator('.presets li')).toHaveCount(200); // the list exists before connecting
  expect(await received(page)).toEqual([]); // nothing sent before permission
  // Before the first connection the app shows its connect screen.
  await page.getByRole('button', { name: 'Conectar pedal' }).click();
  await expect(page.locator('.pname')).toHaveText('Clean 2');
  expect(await page.evaluate('window.__javaLog')).toContain('requestPermission');
  expect((await received(page)).slice(0, 5).map((m) => m.cmd)).toEqual([0x31, 0xa0, 0xc1, 0x8c, 0xb0]);
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]); // Chrome's favicon request; the WebView makes none
});

test('an exported preset goes to the app to be saved, not to a browser download', async ({ page }) => {
  await fakePedal(page, { current: 1 });
  await page.goto('./');
  await expect(page.locator('.pname')).toHaveText('Clean 1');
  let downloaded = false;
  page.on('download', () => (downloaded = true));
  await page.getByRole('button', { name: 'Tools and USB log' }).click();
  await page.getByRole('button', { name: 'Export .mo' }).click();
  await expect.poll(() => page.evaluate('window.__javaLog.join("|")')).toMatch(/saveFile .+\.mo \S+ \d+/);
  expect(downloaded).toBe(false);
});

test('unplugging and plugging back in reconnects', async ({ page }) => {
  await fakePedal(page, { current: 1 });
  await page.goto('./');
  await expect(page.locator('.pname')).toHaveText('Clean 1');
  await page.evaluate('window.__pedal.unplug()');
  await expect(page.getByText('The pedal is not connected.')).toBeVisible();
  await page.evaluate('window.__pedal.plug()');
  await page.getByRole('button', { name: 'Connect device' }).first().click();
  await expect(page.getByText('The pedal is not connected.')).toBeHidden();
});
