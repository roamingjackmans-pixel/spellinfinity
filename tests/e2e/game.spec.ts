import { expect, test, type Page } from '@playwright/test';

type Dev = { app: any; PRESETS: any[] };
const dev = <T>(p: Page, fn: (d: Dev, arg: any) => T, arg?: unknown): Promise<T> => p.evaluate(`(${fn.toString()})(window.__si, ${JSON.stringify(arg ?? null)})`) as Promise<T>;
const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('');
  await expect(page.locator('.boss')).toHaveCount(5);
});
test.afterEach(() => expect(errors).toEqual([]));

/** Every visible button is big enough and nothing sticks out sideways. */
async function tidy(page: Page): Promise<void> {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const b of document.querySelectorAll<HTMLElement>('button')) {
      const r = b.getBoundingClientRect();
      if (r.width && (r.height < 43.5 || r.width < 40)) out.push(`${b.textContent} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`page is ${document.documentElement.scrollWidth} wide`);
    return out;
  });
  expect(bad).toEqual([]);
}

test('fight a boss with the mouse, win, get paid once', async ({ page }) => {
  await page.click('[data-gear=hammer]');
  await tidy(page);
  await page.click('text=Fight Mossback');
  await expect(page.locator('.bossplate')).toContainText('Mossback');
  await tidy(page);
  const mana = await page.locator('.casts .manabar').getAttribute('aria-valuenow');
  await page.click('[data-slot="0"]');
  await expect(page.locator('.casts .manabar')).not.toHaveAttribute('aria-valuenow', mana!);
  await expect(page.locator('.log-lines')).toContainText('You cast Fire Bolt');
  await page.click('.strike');
  await expect(page.locator('.strike')).toBeDisabled();
  await page.click('.end');
  await expect(page.locator('.meplate')).toContainText('Round 2', { timeout: 15_000 });
  await expect(page.locator('.end')).toContainText('End turn', { timeout: 15_000 });
  await dev(page, (d) => (d.app.view.b.units[1].hp = 5));
  await page.click('[data-slot="0"]');
  await expect(page.locator('dialog')).toContainText('Mossback is beaten');
  await expect(page.locator('dialog')).toContainText('60 gold');
  await page.click('text=Choose a boss');
  await expect(page.locator('.topbar .gold')).toHaveText('100 gold');
  await expect(page.locator('[data-boss=mossback]')).toContainText('Beaten');
  await page.reload();
  await expect(page.locator('.topbar .gold')).toHaveText('100 gold');
});

test('fight with the keyboard, skip ahead, lose, try again', async ({ page }) => {
  await page.click('text=Fight Mossback');
  for (const k of ['1', '2', 's', 'e']) await page.keyboard.press(k);
  await expect(page.locator('.end')).toContainText('Skip');
  await page.keyboard.press('Space');
  await expect(page.locator('.meplate')).toContainText('Round 2');
  await dev(page, (d) => (d.app.view.b.units[0].hp = 1));
  await dev(page, (d) => (d.app.view.b.units[0].shield = 0));
  for (let i = 0; i < 12 && !(await page.locator('dialog').count()); i++) {
    // End turn is deaf for a moment after the foes finish
    await page.waitForTimeout(400);
    await page.keyboard.press('e');
    await page.keyboard.press('Space');
    await dev(page, (d) => { const h = d.app.view.b.units[0]; if (!d.app.view.b.over) (h.hp = 1), (h.shield = 0); });
  }
  await expect(page.locator('dialog')).toContainText('wins this one');
  await page.click('text=Fight again');
  await expect(page.locator('.meplate')).toContainText('Round 1');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toContainText('Paused');
  await page.click('text=Leave the fight');
  await expect(page.locator('.boss')).toHaveCount(5);
});

test('build a spell from nothing and try it on the dummy', async ({ page }) => {
  await page.click('.tab:has-text("Spells")');
  await page.click('text=Clear');
  await expect(page.locator('.problems')).toBeVisible();
  await page.click('[data-card=missile]');
  await page.click('[data-card=damage]');
  await page.click('[data-card=damage]');
  await page.click('[data-card=spray]');
  await expect(page.locator('.problems')).toHaveCount(0);
  for (const e of ['water', 'void', 'air']) await page.click(`[data-el=${e}]`);
  await expect(page.locator('.wheel-mid')).toContainText('Siren');
  await tidy(page);
  await page.click('text=Chain another section');
  await expect(page.locator('.section')).toHaveCount(2);
  await page.click('[data-card=touch]');
  await page.click('[data-card=armor]');
  await page.click('[data-card=damage]');
  await page.locator('.section .btn:has-text("Remove")').last().click();
  await expect(page.locator('.section')).toHaveCount(1);
  await page.fill('.r-name', 'Loud Bees');
  // straight from typing to a button: the first click must count
  await page.click('text=Save a copy');
  await page.click('text=Try it on the dummy');
  await expect(page.locator('.bossplate')).toContainText('Padded Percival');
  await page.keyboard.press('1');
  await expect(page.locator('.log-lines')).toContainText('You cast Loud Bees');
  await page.reload();
  await page.click('.tab:has-text("Spells")');
  await expect(page.locator('.b-top')).toContainText('Loud Bees');
  await page.click('text=Saved spells');
  await expect(page.locator('dialog')).toContainText('Loud Bees');
});

test('ready-made sets, gear and every boss start without trouble', async ({ page }) => {
  for (const [i, boss] of ['mossback', 'skitter', 'hollowplate', 'vesper', 'kilnheart'].entries()) {
    await dev(page, (d, a) => { const q = d.PRESETS[a.i + 1] ?? d.PRESETS[0]; d.app.save.spells = structuredClone(q.spells); d.app.save.gear = { ...q.gear }; d.app.start(a.boss); }, { i, boss });
    for (let r = 0; r < 4 && !(await page.locator('dialog').count()); r++) {
      for (const k of ['1', '2', '3', '1', 's', 'e']) await page.keyboard.press(k);
      await page.keyboard.press('Space');
    }
    await tidy(page);
    if (await page.locator('dialog').count()) await page.click('text=Choose a boss');
    else await dev(page, (d) => d.app.leaveFight());
  }
});

test('town: cast, haggle, pick a lock, sleep', async ({ page }) => {
  await page.click('.tab:has-text("Town")');
  await page.click('[data-place=market]');
  const price = async (): Promise<number> => Number((await page.locator('.ware .btn').first().textContent())!.match(/(\d+) gold/)![1]);
  const before = await price();
  await page.click('.ts-row .btn:has-text("Cast") >> nth=0');
  expect(await price()).toBeLessThan(before);
  await tidy(page);
  await dev(page, (d) => { d.app.save.gold = 500; d.app.render(); });
  const p = await price();
  await page.locator('.ware .btn').first().click();
  await expect(page.locator('.topbar .gold')).toHaveText(`${500 - p} gold`);
  await page.click('[data-place=inn]');
  await page.click('text=Sleep until tomorrow');
  await expect(page.locator('.town-spells')).toContainText('Day 2');
  await page.click('.ts-row:has-text("Clever Fingers") .btn:has-text("Cast")');
  await page.click('[data-place=tower]');
  await page.locator('.rival .btn').first().click();
  await expect(page.locator('.outcome')).toContainText('gold');
  await expect(page.locator('[data-place=tower]')).toContainText('done today');
  for (const place of ['road', 'docks']) {
    await page.click(`[data-place=${place}]`);
    await page.locator('.rival .btn').first().click();
    await expect(page.locator('.outcome')).toBeVisible();
  }
  for (const place of ['library', 'tavern']) {
    await page.click(`[data-place=${place}]`);
    await page.locator('.answers .btn:enabled').first().click();
    await expect(page.locator('.outcome')).toBeVisible();
  }
  await page.click('[data-place=yard]');
  await page.click('text=Start practicing');
  await expect(page.locator('.bossplate')).toContainText('Padded Percival');
});

test('one use per spell: the workshop, the infirmary and saved spells', async ({ page }) => {
  const card = (id: string) => page.locator(`.palette [data-card=${id}]`);
  await page.click('.tab:has-text("Spells")');
  await expect(card('craft')).toHaveCount(0);
  await expect(card('reinforce')).toHaveCount(1);
  await page.click('.seg button:has-text("Town")');
  await expect(card('reinforce')).toHaveCount(0);
  await expect(card('damage')).toHaveCount(0);
  // a second everyday skill takes the place of the first
  await page.click('.spellcard:has-text("Long Stride")');
  await card('craft').click();
  expect(await dev(page, (d) => Object.keys(d.app.save.town[2].sections[0].cards))).toEqual(['self', 'craft']);
  await page.click('text=Ready-made spells');
  await page.locator('.preset', { hasText: 'Kind Hands' }).click();
  await expect(page.locator('.tells .where')).toHaveText('Fights and town');
  await page.click('.tab:has-text("Town")');
  await page.click('.ts-row .btn:has-text("Heal")');
  const gold = await dev(page, (d) => d.app.save.gold);
  await page.locator('.patient').first().locator('.btn').click();
  await expect(page.locator('.outcome')).toContainText('well again');
  expect(await dev(page, (d) => d.app.save.gold)).toBe(gold + 20);
  await page.reload();
  await page.click('.tab:has-text("Town")');
  await page.click('[data-place=infirmary]');
  await expect(page.locator('.patient').first()).toContainText('well again');
});

test('codex, settings and a broken save', async ({ page }) => {
  await page.click('.tab:has-text("Codex")');
  await page.click('text=41 elements');
  await expect(page.locator('.entry')).toHaveCount(41);
  await page.fill('input[type=search]', 'siren');
  expect(await page.locator('.entry').count()).toBeLessThan(5);
  await tidy(page);
  await page.click('text=Settings');
  await page.click('text=Calm picture');
  await page.selectOption('dialog select', '4');
  await page.click('dialog >> text=Close');
  await page.waitForTimeout(300);
  await page.reload();
  expect(await dev(page, (d) => d.app.save.settings)).toMatchObject({ speed: 4, calm: true });
  await page.evaluate(() => { (window as any).__si.app.flush = () => {}; localStorage.setItem('spellinfinity.save', '{oops'); });
  await page.reload();
  await expect(page.locator('.toast')).toContainText('could not be read');
  expect(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('unreadable')))).toBe(true);
});
