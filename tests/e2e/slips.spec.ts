// Things that once went wrong on the screens. Each test is the slip a player ran into.
import { expect, test, type Page } from '@playwright/test';

const U = '/games/spellinfinity/';
type Si = { app: { save: any; view: any; start: (id: string) => void; go: (s: string) => void; render: () => void } };
const open = async (page: Page): Promise<void> => {
  await page.goto(U);
  await page.evaluate(() => {
    (window as unknown as { __si: Si }).__si.app.save.seenHelp = true;
  });
};
const start = (page: Page, id = 'mossback'): Promise<void> => page.evaluate((x) => (window as unknown as { __si: Si }).__si.app.start(x), id);
const battle = <T>(page: Page, fn: (b: any) => T): Promise<T> => page.evaluate(`(${fn.toString()})(__si.app.view.b)`) as Promise<T>;

test('slow clicks count while things are still playing', async ({ page }) => {
  await open(page);
  await start(page);
  await battle(page, (b) => ((b.mana = 999), (b.units[1].hp = b.units[1].max = 9e4), 0));
  for (let i = 0; i < 6; i++) {
    await page.locator('.spellcard').first().click({ delay: 90 });
    await page.waitForTimeout(60);
  }
  expect(await battle(page, (b) => b.casts[0])).toBe(6);
});

test('a double click on Skip does not end the next turn, nor does holding E', async ({ page }) => {
  await open(page);
  await start(page);
  await page.click('.end');
  await page.waitForTimeout(600);
  await page.locator('.end').dblclick();
  await page.waitForTimeout(100);
  expect(await battle(page, (b) => b.round)).toBe(2);
  await page.waitForTimeout(500);
  for (let i = 0; i < 12; i++) await page.keyboard.down('e');
  await page.keyboard.up('e');
  expect(await battle(page, (b) => b.round)).toBe(3);
});

test('leaving right after the winning blow still pays, and nothing stacks up', async ({ page }) => {
  await open(page);
  await start(page);
  await battle(page, (b) => ((b.units[1].hp = 1), 0));
  await page.keyboard.press('1');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(1);
  await expect(page.locator('dialog h2')).toContainText('is beaten');
  // eager Space and Escape must not answer for you
  for (const k of ['Space', 'Space', 'Escape', 'Escape', 'Escape']) await page.keyboard.press(k);
  await expect(page.locator('dialog h2')).toContainText('is beaten');
  await page.click('dialog >> text=Choose a boss');
  expect(await page.evaluate('__si.app.save.wins.mossback.n')).toBe(1);
  expect(await page.evaluate('__si.app.save.bag.draught')).toBe(1);
});

test('the menu pauses the fight', async ({ page }) => {
  await open(page);
  await start(page);
  await page.keyboard.press('e');
  await page.keyboard.press('Escape');
  const lines = await page.locator('.log-lines p').count();
  await page.waitForTimeout(700);
  expect(await page.locator('.log-lines p').count()).toBe(lines);
  await page.click('dialog >> text=Keep fighting');
  await expect(page.locator('.end')).toContainText('End turn', { timeout: 9000 });
});

test('supplies are only gone once used, and stay packed', async ({ page }) => {
  await open(page);
  await start(page);
  await page.keyboard.press('Escape');
  await page.click('dialog >> text=Start over');
  expect(await battle(page, (b) => b.items.length)).toBe(1);
  await page.reload();
  expect(await page.evaluate('[__si.app.save.bag.draught, __si.app.save.packed.length]')).toEqual([1, 1]);
  await start(page);
  await page.keyboard.press('4');
  expect(await battle(page, (b) => b.items.length)).toBe(0);
  await page.keyboard.press('Escape');
  await page.click('dialog >> text=Leave the fight');
  expect(await page.evaluate('[__si.app.save.bag.draught, __si.app.save.packed.length]')).toEqual([0, 0]);
});

test('plus adds to the section it belongs to', async ({ page }) => {
  await open(page);
  await page.click('.tab:has-text("Spells")');
  await page.click('text=Chain another section');
  await page.locator('.section').first().getByLabel('Add one Damage').click();
  expect(await page.evaluate('__si.app.save.spells[0].sections.map((s) => s.cards.damage ?? 0)')).toEqual([2, 0]);
});

test('an idle second tab does not put its old save back', async ({ context }) => {
  const a = await context.newPage(), b = await context.newPage();
  await a.goto(U), await b.goto(U);
  await b.evaluate('__si.app.save.gold = 777; __si.app.flush()');
  await expect(a.locator('.topbar .gold')).toHaveText('777 gold');
  await a.close();
  await b.reload();
  await expect(b.locator('.topbar .gold')).toHaveText('777 gold');
});

test('a mouse resting on a spell shows what it would do', async ({ page }) => {
  await open(page);
  await start(page);
  await page.locator('.spellcard').first().hover();
  await expect(page.locator('.tip')).toContainText('Right now: about');
  await page.locator('.spellcard').first().click();
  await page.mouse.move(400, 300);
  await page.locator('.spellcard').first().hover();
  const text = (await page.locator('.tip').textContent())!;
  expect(text.split('Right now').length).toBe(2);
});

test('the keyboard can reach everything in a fight', async ({ page }) => {
  await open(page);
  await start(page);
  await page.locator('.spellcard').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  expect(await page.evaluate('document.activeElement?.dataset.k')).toBe('0');
  await page.keyboard.press('Tab');
  expect(await page.evaluate('document.activeElement?.dataset.k')).toBe('1');
});

test('reused pictures never go missing or blank', async ({ page }) => {
  await open(page);
  const seen = (sel: string): Promise<{ n: number; blank: number }> => page.evaluate((sel) => {
    const all = [...document.querySelectorAll<HTMLCanvasElement>(`${sel} canvas`)];
    return { n: all.length, blank: all.filter((c) => !c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0)).length };
  }, sel);
  for (const tab of ['Spells', 'Town', 'Codex', 'Fight', 'Spells']) {
    await page.getByRole('navigation').getByRole('button', { name: tab }).click();
    const first = await seen('.screen');
    // redraw a few times, one task each, the way clicks do
    for (let i = 0; i < 4; i++) await page.evaluate(() => (window as never as { __si: { app: { render(): void } } }).__si.app.render());
    expect(await seen('.screen'), tab).toEqual({ n: first.n, blank: 0 });
  }
  const under = await seen('.screen');
  await page.getByRole('button', { name: 'Ready-made sets' }).click();
  expect((await seen('dialog')).n).toBeGreaterThan(10);
  expect((await seen('dialog')).blank).toBe(0);
  expect(await seen('.screen')).toEqual(under);
});
