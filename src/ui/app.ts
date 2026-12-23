// The app shell: which screen is up, the save, and moving between the lab, the town and a fight.
import { BOSS } from '../data/bosses';
import { problems, type Spell } from '../core/spell';
import type { Setup } from '../core/battle';
import type { Battle } from '../core/types';
import { freshSave, loadSave, readSave, SAVE_KEY, writeSave, type Save } from '../core/save';
import { setVolume, sfx, wake } from '../audio/audio';
import { BattleView } from './battle';
import { builderScreen } from './builder';
import { codexScreen } from './codex';
import { btn, dialog, h, hideTip, toast } from './dom';
import { homeScreen } from './home';
import { resetTown, townScreen } from './town';

export type Screen = 'home' | 'spells' | 'town' | 'codex' | 'fight';
const TABS: [Exclude<Screen, 'fight'>, string][] = [['home', 'Fight'], ['spells', 'Spells'], ['town', 'Town'], ['codex', 'Codex']];

export class App {
  save: Save;
  screen: Screen = 'home';
  view: BattleView | null = null;
  bossId = 'mossback';
  readonly root: HTMLElement;
  private store: Storage | null = null;
  private keep = new Map<string, number>();
  private saveTimer = 0;
  private warned = false;
  private dirty = false;
  private from: 'home' | 'spells' | 'town' = 'home';

  constructor(root: HTMLElement) {
    this.root = root;
    try {
      this.store = window.localStorage;
    } catch {
      this.store = null;
    }
    const { save, note } = loadSave(this.store);
    this.save = save;
    this.applySettings();
    addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
      if (this.view?.key(e)) e.preventDefault();
    });
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
    addEventListener('resize', () => this.view?.resize());
    // only what changed here: an idle second tab must not put its old save back
    addEventListener('pagehide', () => this.dirty && this.flush());
    addEventListener('storage', (e) => {
      if (e.key !== SAVE_KEY || !e.newValue || this.dirty) return;
      const { settings, dummy } = this.save;
      try {
        this.save = readSave(e.newValue);
      } catch {
        return;
      }
      // open dialogs hold on to these two, so they are filled in place
      this.save.settings = Object.assign(settings, this.save.settings);
      this.save.dummy = Object.assign(dummy, this.save.dummy);
      this.applySettings();
      this.render();
    });
    this.render();
    if (note) toast(note, true);
  }

  applySettings(): void {
    const s = this.save.settings;
    setVolume(s.sound);
    document.body.classList.toggle('calm', s.calm);
    if (this.view) (this.view.stage.calm = s.calm), (this.view.stage.speed = s.speed);
  }
  /** Saves shortly after the last change, so quick clicking does not write every time. */
  persist(): void {
    this.dirty = true;
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.flush(), 200);
  }
  flush(): void {
    clearTimeout(this.saveTimer);
    this.dirty = false;
    if (!writeSave(this.store, this.save) && !this.warned) (this.warned = true), toast('This browser is not letting the game save.', true);
  }

  go(s: Exclude<Screen, 'fight'>): void {
    this.view?.destroy();
    this.view = null;
    this.screen = s;
    this.render();
    scrollTo(0, 0);
  }
  render(): void {
    if (this.view) return;
    hideTip();
    // keep every scroll box and the focused control where they were
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-scroll], .palette, .table, .result, .place')) this.keep.set(`${this.screen}/${el.className.split(' ')[0]}`, el.scrollTop);
    const at = document.activeElement as HTMLElement | null;
    const focus = at && this.root.contains(at) ? [...this.root.querySelectorAll('button, input, select')].indexOf(at as never) : -1;
    const label = at?.getAttribute('aria-label') ?? at?.textContent ?? '';
    const body = this.screen === 'home' ? homeScreen(this) : this.screen === 'spells' ? builderScreen(this) : this.screen === 'town' ? townScreen(this) : codexScreen(this);
    this.root.replaceChildren(
      h('header', { class: 'topbar' }, h('h1', null, 'Spell Infinity'), h('nav', { 'aria-label': 'Screens' }, TABS.map(([id, name]) => h('button', { type: 'button', class: 'tab', 'aria-current': this.screen === id ? 'page' : false, on: { click: () => (sfx.click(), this.go(id)) } }, name))), h('span', { class: 'gold' }, `${this.save.gold} gold`), btn('Settings', () => this.settings(), 'quiet')),
      body,
    );
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-scroll], .palette, .table, .result, .place')) {
      // a new box is already at the top; setting it again would force an extra layout
      const y = this.keep.get(`${this.screen}/${el.className.split(' ')[0]}`);
      if (y) el.scrollTop = y;
    }
    if (focus >= 0) {
      const all = [...this.root.querySelectorAll<HTMLElement>('button, input, select')];
      const same = all.find((x) => label && (x.getAttribute('aria-label') ?? x.textContent) === label && Math.abs(all.indexOf(x) - focus) < 8);
      (same ?? all[Math.min(focus, all.length - 1)])?.focus({ preventScroll: true });
      hideTip();
    }
  }

  // ---- fights
  fight(setup: Setup): void {
    this.view?.destroy();
    this.view = null;
    if (setup.bossId !== 'dummy') {
      // supplies stay in the bag until they are used
      setup = { ...setup, items: this.inBag(setup.items ?? []) };
      this.save.tries[setup.bossId] = (this.save.tries[setup.bossId] ?? 0) + 1;
      this.persist();
    }
    if (this.screen === 'home' || this.screen === 'spells' || this.screen === 'town') this.from = this.screen;
    this.screen = 'fight';
    hideTip();
    this.view = new BattleView(this, setup);
  }
  private inBag(list: string[]): string[] {
    return list.filter((i, n, a) => a.slice(0, n + 1).filter((x) => x === i).length <= (this.save.bag[i] ?? 0));
  }
  /** One supply was used up in a fight. */
  used(b: Battle, id: string): void {
    if (b.bossId === 'dummy') return;
    this.save.bag[id] = Math.max(0, (this.save.bag[id] ?? 0) - 1);
    this.save.packed = this.inBag(this.save.packed);
    this.persist();
  }
  setup(bossId: string): Setup {
    return { bossId, gear: { ...this.save.gear }, spells: structuredClone(this.save.spells), items: [...this.save.packed], seed: Date.now() % 1e9 };
  }
  /** Starts the chosen boss, or says what is wrong with the spells first. */
  start(bossId: string): void {
    const bad = this.save.spells.map((s, i) => [i, problems(s)[0]] as const).filter(([, p]) => p);
    if (bad.length === 3) return sfx.no(), toast('None of your spells can be cast yet. Fix one in Spells first.', true);
    const go = (): void => this.fight(this.setup(bossId));
    if (!bad.length) return go();
    const close = dialog('One of your spells will not cast', [bad.map(([i, p]) => h('p', null, `Spell ${i + 1}: ${p}`))], [btn('Fix it', () => (close(), this.go('spells')), 'main'), btn('Fight anyway', () => (close(), go()), 'quiet')]);
  }
  practice(slot: number): void {
    void slot;
    this.fight({ ...this.setup('dummy'), items: [], dummy: this.save.dummy });
  }
  yard(): void {
    const d = this.save.dummy;
    const row = (label: string, key: 'armor' | 'res' | 'con', min: number, max: number, step: number, show: (v: number) => string): HTMLElement => {
      const out = h('b', null, show(d[key]));
      return h('label', { class: 'slider' }, h('span', null, label), h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(d[key]), on: { input: (e: Event) => ((d[key] = Number((e.target as HTMLInputElement).value)), (out.textContent = show(d[key])), this.persist()) } }), out);
    };
    const close = dialog('Practice Yard', [h('p', null, 'Padded Percival has 5000 health and all day. Set him up like the boss you are worried about.'), row('Armor', 'armor', 0, 120, 2, String), row('Constitution', 'con', 0, 12, 1, (v) => `${v} hits`), row('Resistance', 'res', -0.5, 0.8, 0.05, (v) => `${Math.round(v * 100)}%`), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: d.attacks, on: { change: (e: Event) => ((d.attacks = (e.target as HTMLInputElement).checked), this.persist()) } }), 'He hits back')], [btn('Start practicing', () => (close(), this.practice(0)), 'main')]);
  }
  /** Pays out a finished fight once and records it. */
  reward(b: Battle): number {
    if (b.bossId === 'dummy') return 0;
    const def = BOSS[b.bossId]!;
    let coins = Math.round(b.gold);
    if (b.over === 'won') {
      const w = this.save.wins[def.id];
      coins += w ? Math.round(def.gold * 0.5) : def.gold;
      this.save.wins[def.id] = { n: (w?.n ?? 0) + 1, rounds: Math.min(w?.rounds ?? 999, b.round) };
    }
    this.save.gold += coins;
    this.flush();
    return coins;
  }
  /** The practice dummy sends you back to the screen you came from. */
  leaveFight(to: 'home' | 'spells' | 'town' = this.view?.b.bossId === 'dummy' ? this.from : 'home'): void {
    this.go(to);
  }

  // ---- settings
  settings(): void {
    const s = this.save.settings;
    const set = (): void => (this.applySettings(), this.persist());
    const vol = h('b', null, `${Math.round(s.sound * 100)}%`);
    const close = dialog('Settings', [
      h('label', { class: 'slider' }, h('span', null, 'Sound'), h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s.sound), on: { input: (e: Event) => ((s.sound = Number((e.target as HTMLInputElement).value)), (vol.textContent = `${Math.round(s.sound * 100)}%`), wake(), set()), change: () => sfx.click() } }), vol),
      h('label', { class: 'slider' }, h('span', null, 'Fight speed'), h('select', { on: { change: (e: Event) => ((s.speed = Number((e.target as HTMLSelectElement).value) as 1), set()) } }, [1, 2, 4].map((v) => h('option', { value: String(v), selected: s.speed === v }, `x${v}`)))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.calm, on: { change: (e: Event) => ((s.calm = (e.target as HTMLInputElement).checked), set()) } }), 'Calm picture: no shaking, fewer sparks'),
      h('h3', null, 'Your save'), h('p', { class: 'soft' }, 'Everything is kept in this browser. Copy the text to move it to another one.'),
      h('div', { class: 'row' }, btn('Copy my save', () => void navigator.clipboard?.writeText(JSON.stringify(this.save)).then(() => toast('Save copied.'), () => toast('The browser would not copy it.', true)), 'quiet'), btn('Paste a save', () => (close(), this.paste()), 'quiet'), btn('Start fresh', () => (close(), this.wipe()), 'quiet')),
      h('p', { class: 'soft' }, `Version ${__GAME_VERSION__}`),
    ]);
  }
  private paste(): void {
    const box = h('textarea', { rows: '6', 'aria-label': 'Save text', placeholder: 'Paste the copied text here' });
    const close = dialog('Paste a save', [h('p', null, 'This replaces what you have in this browser.'), box], [btn('Load it', () => {
      try {
        this.save = readSave(box.value);
      } catch {
        return toast('That text is not a Spell Infinity save.', true);
      }
      resetTown();
      this.applySettings();
      this.flush();
      close();
      this.go('home');
      toast('Save loaded.');
    }, 'main')]);
  }
  private wipe(): void {
    const close = dialog('Start fresh?', [h('p', null, 'This deletes your spells, gold and wins from this browser. It cannot be undone.')], [btn('Keep my save', () => close(), 'main'), btn('Delete and start fresh', () => {
      this.save = freshSave();
      resetTown();
      this.applySettings();
      this.flush();
      close();
      this.go('home');
    }, 'quiet')]);
  }
}
export type { Spell };
