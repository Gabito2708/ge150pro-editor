// The Android app's Spanish interface (android/app/src/main/assets/es.js): every screen opened here must show no
// English left over, other than the pedal's own names (AMP, GAIN, model names…), presets, files and the USB log.
import { expect, test, type Page } from '@playwright/test';
import { fakePedal } from './fake-pedal';
import { preset, returning } from './helpers';

const ES = 'android/app/src/main/assets/es.js';
// Words that only appear in English sentences.
const ENGLISH = /\b(the|and|of|is|not|with|your|this|from|click|save|changes?|write|show|select|connect|device|before|after|backup|backups|mode|store|stored|unsaved|terms|use|open|disconnect|export|import|delete|cancel|close|rename|undo|empty|duplicate|leave|loading|running|stop|reading|writing|increase|decrease|next|previous|review|revert|try|bank|volume mode|switch|toe|position|drum|signal|chain|log|tools|system|about|factory|arrange|folder|files?|load|clear|self-test|playing|stopped|demo presets|made-up|pedal's|preset's|settings?|there|here|now|you)\b/;

async function leftovers(page: Page): Promise<string[]> {
  return page.evaluate((re) => {
    const english = new RegExp(re, 'i');
    // All-caps text is the pedal's own wording (AMP, VOLUME, CAB SIM THRU…), as on its screen.
    const isEnglish = (t: string) => t !== t.toUpperCase() && english.test(t);
    const out = new Set<string>();
    const skip = (el: Element | null) => !!el?.closest('code, pre, textarea, input, .log, .presets li button, .pname');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) {
        const t = (n.nodeValue ?? '').replace(/\s+/g, ' ').trim();
        if (t && isEnglish(t) && !skip(n.parentElement)) out.add(t);
      } else {
        const el = n as Element;
        if (skip(el)) continue;
        for (const a of ['title', 'aria-label', 'placeholder']) {
          const v = el.getAttribute(a);
          if (v && isEnglish(v)) out.add(`[${a}] ${v}`);
        }
      }
    }
    return [...out];
  }, ENGLISH.source);
}

test.beforeEach(async ({ page }) => {
  await returning(page);
  await page.addInitScript({ path: ES });
});

test('the main screen, its panels and dialogs are in Spanish', async ({ page }) => {
  const seen: string[] = [];
  const look = async (where: string) => (await leftovers(page)).forEach((t) => seen.push(`${where}: ${t}`));
  page.on('dialog', (d) => d.dismiss());
  await fakePedal(page, { current: 5 });
  await page.goto('./');
  await expect(page.locator('.pname')).toHaveText('Clean 2');
  await look('main');
  await page.getByRole('button', { name: 'Herramientas y registro USB' }).click();
  await look('tools');
  await page.getByRole('button', { name: /^AMP/ }).click();
  await page.getByRole('button', { name: /^Subir / }).first().click();
  await look('edited');
  await page.getByRole('button', { name: 'Ver diferencias' }).click();
  await look('differences');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Preset siguiente' }).click();
  await look('switch');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.locator('.box.exp').click();
  await look('exp');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ajustes del sistema' }).click();
  await look('system');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ordenar y respaldar presets' }).first().click();
  await look('arrange');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Acerca de, presets de fábrica y condiciones de uso' }).click();
  await look('about');
  expect(seen).toEqual([]);
});

test('without a pedal, the demo and the terms page are in Spanish', async ({ page }) => {
  const seen: string[] = [];
  const look = async (where: string) => (await leftovers(page)).forEach((t) => seen.push(`${where}: ${t}`));
  await page.goto('./');
  await look('no pedal');
  await page.goto('./?demo');
  await preset(page, '02A').click();
  await look('demo');
  await page.goto('./terms.html');
  await look('terms');
  expect(seen).toEqual([]);
});
