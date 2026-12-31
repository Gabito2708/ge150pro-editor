// The player's tools added for the Android app: setlists, parameter help, favourites and notes, the preset library,
// A/B comparison, copying a module, levelling volumes, restoring a backup, and the log file.
import { expect, test, type Page } from '@playwright/test';
import { fakePedal, received } from './fake-pedal';
import { preset, returning, watchErrors, writeButton } from './helpers';

test.beforeEach(({ page }) => returning(page));

async function start(page: Page, current = 1) {
  const errors = watchErrors(page);
  page.on('dialog', (d) => d.accept());
  await fakePedal(page, { current });
  await page.goto('./');
  await expect(page.locator('.presets li')).toHaveCount(200);
  // (the browser's own favicon request can 404 in this test server; that is not the app's error)
  return { get list() { return errors.filter((e) => !e.includes('status of 404')); } };
}

test('a setlist plays its songs in order and switches the pedal', async ({ page }) => {
  const errors = await start(page);
  await page.getByRole('button', { name: 'Setlist' }).click();
  const sl = page.getByRole('dialog', { name: 'Setlist' });
  await sl.getByRole('button', { name: 'Nueva setlist' }).click();
  await sl.getByLabel('Preset').selectOption({ label: '02A Clean 2' });
  await sl.getByRole('button', { name: 'Añadir', exact: true }).click();
  await sl.getByLabel('Canción o parte 1').fill('Intro');
  await sl.getByLabel('Preset').selectOption({ label: '02C Drive 2' });
  await sl.getByRole('button', { name: 'Añadir', exact: true }).click();
  await sl.getByLabel('Canción o parte 2').fill('Coro');
  await sl.getByRole('button', { name: 'Guardar' }).click();
  await sl.getByRole('button', { name: /Ensayo 1/ }).click();
  await expect(sl.locator('.song')).toHaveText('Intro');
  await expect(page.locator('.pname')).toHaveText('Clean 2');
  const before = (await received(page)).length;
  await sl.getByRole('button', { name: /Siguiente/ }).click();
  await expect(sl.locator('.song')).toHaveText('Coro');
  await expect(page.locator('.pname')).toHaveText('Drive 2');
  await expect.poll(async () => (await received(page)).length).toBeGreaterThan(before);
  expect(errors.list).toEqual([]);
  // kept on the device
  await page.reload();
  await expect(page.locator('.presets li')).toHaveCount(200);
  await page.getByRole('button', { name: 'Setlist' }).click();
  await expect(page.getByRole('button', { name: /Ensayo 1\s*2 canciones/ })).toBeVisible();
});

test('touching a knob explains it in Spanish', async ({ page }) => {
  await start(page);
  await page.locator('.chain .mod').nth(2).click();
  await expect(page.locator('.help')).toContainText('Toca una perilla');
  await page.getByRole('button', { name: 'Increase TREBLE' }).click();
  await expect(page.locator('.help')).toContainText('TREBLE: Agudos');
});

test('a favourite gets a star, the list can show only favourites, and notes are kept', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: /Favorito/ }).click();
  await expect(preset(page, 'Clean 1').locator('.star')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar solo favoritos' }).click();
  await expect(page.locator('.presets li:not([hidden])')).toHaveCount(1);
  await page.getByRole('button', { name: 'Agregar notas' }).click();
  await page.getByLabel('Notas de Clean 1').fill('Intro de la canción, pastilla del cuello');
  await page.reload();
  await expect(page.locator('.presets li')).toHaveCount(200);
  await page.getByRole('button', { name: '📝 Notas' }).click();
  await expect(page.getByLabel('Notas de Clean 1')).toHaveValue('Intro de la canción, pastilla del cuello');
});

test('a library preset loads into the current preset as unsaved changes', async ({ page }) => {
  const errors = await start(page);
  await page.getByRole('button', { name: 'Biblioteca' }).click();
  const lib = page.getByRole('dialog', { name: 'Biblioteca de presets' });
  await lib.getByRole('button', { name: 'Worship' }).click();
  await expect(lib.locator('.items li')).toHaveCount(3);
  await lib.locator('li', { hasText: 'Worship Ambient' }).getByRole('button', { name: 'Cargar' }).click();
  await expect(lib.getByRole('status')).toContainText('"Worship Ambient" suena ahora');
  await expect(page.locator('.pname')).toHaveText('Worship Ambient *');
  expect(errors.list).toEqual([]);
});

test('A/B switches between the fixed version and the edits', async ({ page }) => {
  await start(page);
  await page.locator('.chain .mod').nth(2).click();
  const value = () => page.locator('.knob', { hasText: 'TREBLE' }).locator('output').textContent();
  const before = await value();
  await page.getByRole('button', { name: 'Comparar A/B' }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Increase TREBLE' }).click();
  const edited = await value();
  expect(edited).not.toBe(before);
  await page.getByRole('group', { name: 'Comparar A y B' }).getByRole('button', { name: 'A', exact: true }).click();
  await expect(page.locator('.ab-hint')).toContainText('Suena A');
  await expect.poll(value).toBe(before);
  await page.getByRole('group', { name: 'Comparar A y B' }).getByRole('button', { name: 'B', exact: true }).click();
  await expect.poll(value).toBe(edited);
});

test('a module copied to other presets opens as changes to write', async ({ page }) => {
  await start(page);
  await page.locator('.chain .mod').nth(8).click();
  await page.getByRole('button', { name: 'Copiar a otros presets…' }).click();
  const dlg = page.getByRole('dialog', { name: /Copiar REVERB/ });
  await dlg.getByLabel('Buscar preset').fill('Drive');
  await dlg.getByRole('button', { name: 'Marcar los mostrados' }).click();
  const n = await dlg.locator('input[type=checkbox]:checked').count();
  expect(n).toBeGreaterThan(0);
  await dlg.getByRole('button', { name: /^Preparar/ }).click();
  await expect(page.getByText(/Showing REVERB .* copiado a/)).toBeVisible();
  await expect(writeButton(page)).toBeVisible();
});

test('levelling measures each preset and prepares new MST values', async ({ page }) => {
  // a stand-in for the Android level meter: each preset plays 6 dB louder than the one before
  await page.addInitScript(() => {
    let k = 0;
    (window as unknown as { AndroidAudio: unknown }).AndroidAudio = {
      start: () => 'usb:GE150 Pro',
      stop: () => JSON.stringify(Array(40).fill(-30 + 6 * (k++ % 4))),
    };
  });
  await page.clock.install();
  await start(page);
  await page.getByRole('button', { name: 'Tools and USB log' }).click();
  await page.getByRole('button', { name: 'Nivelar volumen' }).click();
  const dlg = page.getByRole('dialog', { name: 'Nivelar volumen' });
  await dlg.getByLabel('Presets').selectOption({ label: 'Banco 2' });
  await dlg.getByRole('button', { name: 'Medir todos' }).click();
  for (let i = 0; i < 4; i++) await page.clock.runFor(6000);
  await expect(dlg.locator('tbody tr').nth(3)).toContainText('-12.0 dB');
  await dlg.getByRole('button', { name: 'Calcular ajustes' }).click();
  await expect(dlg.locator('output.changed')).not.toHaveCount(0);
  await dlg.getByRole('button', { name: /^Preparar/ }).click();
  await expect(page.getByText(/Showing el volumen nivelado/)).toBeVisible();
});

test('a backup restores from SYSTEM through Arrange, and the log file can be saved', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'System settings' }).click();
  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'BACKUP', exact: true }).click()]);
  const data = JSON.parse(await (await backup.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
  data.presets[0].mo.effectModule['8'].SWITCH = data.presets[0].mo.effectModule['8'].SWITCH ? 0 : 1;
  await page.locator('input[type=file]').last().setInputFiles({ name: 'respaldo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.getByRole('alertdialog', { name: 'Restaurar respaldo' })).toContainText('1 preset distinto');
  await page.getByRole('button', { name: 'Revisar y escribir…' }).click();
  await expect(writeButton(page)).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).last().click();
  await page.getByRole('button', { name: 'System settings' }).click();
  const [log] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'GUARDAR REGISTRO' }).click()]);
  const text = Buffer.concat(await (await log.createReadStream()).toArray()).toString();
  expect(log.suggestedFilename()).toMatch(/^ge150-registro-.*\.txt$/);
  expect(text).toContain('== USB messages');
  expect(text).toContain('global EQ (raw)');
});

test('CUSTOM EQ shows a curve whose points drag frequency and gain', async ({ page }) => {
  const errors = await start(page);
  await page.locator('.chain .mod').nth(5).click();
  await page.getByRole('button', { name: /CUSTOM EQ/ }).click();
  const graph = page.locator('.peq svg');
  await expect(graph).toBeVisible();
  const freq = page.locator('.knob', { hasText: 'FREQ3' }).locator('output');
  const gain = page.locator('.fader', { hasText: 'GAIN3' }).locator('output');
  // drag the top point (all three start together: the last one comes off first) to about 1 kHz and up
  const box = (await graph.boundingBox())!;
  const handle = (await page.locator('.peq .handle').nth(2).boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  const x = box.x + box.width * (Math.log10(1000 / 20) / Math.log10(1000));
  await page.mouse.move(x, box.y + box.height * 0.25, { steps: 8 });
  await page.mouse.up();
  const hz = Number((await freq.textContent())!.replace(/\D/g, ''));
  expect(hz).toBeGreaterThan(850);
  expect(hz).toBeLessThan(1150);
  expect(Number((await gain.textContent())!.replace(/[^\d-]/g, ''))).toBeGreaterThan(5);
  await expect(graph).toHaveAttribute('aria-label', /banda 3 \d+ Hz \+\d+ dB/);
  expect(errors.list).toEqual([]);
});
