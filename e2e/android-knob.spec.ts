// Knobs (src/components/Knob.svelte): dragging up turns a knob up and the change goes to the pedal.
import { expect, test } from '@playwright/test';
import { fakePedal, received } from './fake-pedal';
import { returning } from './helpers';

test.beforeEach(({ page }) => returning(page));

test('dragging a knob up raises its value and sends it to the pedal', async ({ page }) => {
  await fakePedal(page, { current: 5 });
  await page.goto('./');
  await expect(page.locator('.pname')).toHaveText('Clean 2');
  await page.getByRole('button', { name: /^AMP/ }).click();
  const gain = page.locator('.params input[type=range]').first();
  const before = Number(await gain.inputValue());
  const dial = page.locator('.params .dial').first();
  const box = (await dial.boundingBox())!;
  const before_sent = (await received(page)).length;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await gain.inputValue())).toBeGreaterThan(before);
  await expect(page.locator('.pname')).toHaveText('Clean 2 *');
  expect((await received(page)).length).toBeGreaterThan(before_sent);
});
