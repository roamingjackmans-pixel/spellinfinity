// The battle on a canvas: a fixed backdrop, everyone standing on it, and the events of the fight played one by one.
import { conOf, unit } from '../core/units';
import type { Battle, Ev, Unit } from '../core/types';
import { BOSS } from '../data/bosses';
import type { ElId } from '../data/elements';
import { backdrop } from './backdrop';
import { drawBuild, drawFoe, drawHero, drawSummon, FOE_SIZE } from './figures';
import { drawShape, lookOf } from './glyph';
import { arc, at, box, oval, type G } from './shapes';

const W = 1152, H = 720, GROUND = 486;

interface View {
  id: number;
  u: Unit;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  shown: number;
  shield: number;
  used: number;
  flash: number;
  flashAt: number;
  shake: number;
  lunge: number;
  alpha: number;
  gone: boolean;
  tall: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  el: ElId | null;
  grav: number;
}
interface Bolt {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  el: ElId | null;
  size: number;
  arc: number;
}
interface Pop {
  /** Who a word belongs to, so several stack up. */
  id?: number;
  x: number;
  y: number;
  t: number;
  text: string;
  c: string;
  size: number;
}

export class Stage {
  private g: G;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private views = new Map<number, View>();
  private sparks: Spark[] = [];
  private bolts: Bolt[] = [];
  private pops: Pop[] = [];
  private rings: { x: number; y: number; t: number; el: ElId | null; big: boolean }[] = [];
  private queue: Ev[] = [];
  private wait = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private swing = 0;
  private quake = 0;
  private castEl: ElId | null = null;
  private castT = 0;
  private slow = 0;
  private quality = 1;
  private mask = document.createElement('canvas');
  private maskG = this.mask.getContext('2d')!;
  private popN = 0;
  speed = 1;
  calm = false;
  paused = false;
  /** How much of the bottom the panels cover, in page pixels. */
  floor = 0;
  hover = 0;
  /** Called as each event starts, so the panels and the log keep pace with the picture. */
  onEvent: (e: Ev) => void = () => {};
  onIdle: () => void = () => {};
  frames = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private b: Battle,
  ) {
    this.g = canvas.getContext('2d')!;
    this.resize();
    for (const u of b.units) this.add(u, true);
    b.log = b.log.filter((e) => e.t !== 'spawn');
  }

  start(): void {
    this.last = performance.now();
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      // a slow machine gets fewer pixels, never a slower game
      this.slow = this.slow * 0.96 + (now - this.last > 26 ? 0.04 : 0);
      if (this.slow > 0.6 && this.quality > 0.6) (this.quality -= 0.2), (this.slow = 0), this.resize();
      this.last = now;
      if (!this.paused) this.step(dt);
      this.draw();
      this.frames++;
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void {
    cancelAnimationFrame(this.raf);
  }
  get busy(): boolean {
    return this.queue.length > 0 || this.wait > 0;
  }
  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(1.5, window.devicePixelRatio || 1) * this.quality;
    const w = Math.max(320, Math.round(r.width * dpr)), h = Math.max(240, Math.round(r.height * dpr));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.scale = Math.min(w / W, h / H);
    this.ox = (w - W * this.scale) / 2;
    this.oy = h - H * this.scale;
    // on a low window the panels would cover everyone's feet and names, so the ground moves up
    this.oy -= Math.max(0, Math.min(120 * this.scale, (GROUND + 62) * this.scale + this.oy - (h - this.floor * dpr)));
    this.bg = null;
  }

  /** Takes the events the engine just wrote and plays them in order. */
  feed(): void {
    this.queue.push(...this.b.log);
    this.b.log = [];
  }
  /** Skips straight to the end of what is playing. */
  finish(): void {
    while (this.queue.length) this.begin(this.queue.shift()!, true);
    this.wait = 0;
    this.sync();
    this.onIdle();
  }

  private spot(u: Unit): [number, number] {
    if (u.kind === 'hero') return [235, GROUND + 6];
    if (u.kind === 'boss') return [790, GROUND + 6 - (u.far && u.key !== 'vesper' ? 70 : u.far ? 26 : 0)];
    if (u.kind === 'helper') {
      const same = [...this.views.values()].filter((v) => v.u.kind === 'helper' && v.id !== u.id && !v.gone).map((v) => v.tx);
      const x = [600, 1010, 525, 1085, 680].find((s) => !same.includes(s)) ?? 600;
      return [x, GROUND + (x > 850 ? 20 : 24) - (u.far ? 150 : 0)];
    }
    if (u.kind === 'wall') return [430, GROUND + 14];
    const same = [...this.views.values()].filter((v) => v.u.side === 0 && v.id !== u.id && !v.gone).map((v) => v.tx);
    const x = (u.kind === 'trap' ? [570, 535, 605] : [368, 92, 482, 172, 300, 40]).find((s) => !same.includes(s)) ?? 368;
    return [x, GROUND + (x < 200 ? 14 : 20)];
  }
  private add(u: Unit, now = false): void {
    const [x, y] = this.spot(u);
    const tall = u.kind === 'hero' ? 190 : u.side === 1 ? (FOE_SIZE[u.key] ?? 100) : u.kind === 'wall' ? 130 : u.kind === 'trap' ? 24 : 110;
    this.views.set(u.id, { id: u.id, u, x: now ? x : u.side ? x + 160 : x, y, tx: x, ty: y, hp: u.hp, shown: u.hp, shield: u.shield, used: 0, flash: 0, flashAt: -9, shake: 0, lunge: 0, alpha: now ? 1 : 0, gone: false, tall });
  }
  private sync(): void {
    for (const v of this.views.values()) {
      const u = unit(this.b, v.id);
      if (!u) {
        if (v.u.kind !== 'boss' && v.u.kind !== 'hero') v.gone = true;
        continue;
      }
      v.u = u;
      v.hp = u.hp;
      v.shield = u.shield;
      v.used = u.used;
      const [, y] = u.kind === 'boss' ? this.spot(u) : [0, v.ty];
      v.ty = y;
    }
    for (const u of this.b.units) if (!this.views.has(u.id)) this.add(u);
  }

  private mid(id: number): [number, number] {
    const v = this.views.get(id);
    return v ? [v.x, v.y - v.tall * (v.u.kind === 'boss' ? 0.5 : 0.55)] : [600, 300];
  }
  private burst(x: number, y: number, el: ElId | null, count: number, power: number): void {
    const k = this.calm ? count * 0.4 : count;
    for (let i = 0; i < k && this.sparks.length < 260; i++) {
      const a = Math.random() * 6.283, s = (0.3 + Math.random()) * power;
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - power * 0.3, t: 0, life: 0.35 + Math.random() * 0.4, size: 0.25 + Math.random() * 0.45, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 9, el, grav: 420 });
    }
  }
  private pop(id: number, text: string, c: string, size = 26): void {
    const [x, y] = this.mid(id);
    // numbers take turns around the body, so a volley can be read
    const spread = this.views.get(id)?.u.kind === 'boss' ? 88 : 34;
    const k = this.popN++ % 5;
    // words are wider than numbers, so they stack in one column instead
    if (!/\d/.test(text)) {
      const row = this.pops.filter((p) => p.id === id && p.t < 0.6).length % 5;
      this.pops.push({ x, y: y - 40 - row * 22, t: 0, text, c, size, id });
    } else this.pops.push({ x: x + [0, -1, 1, -0.5, 0.5][k]! * spread, y: y - 30 - [0, 26, 12, 52, 44][k]!, t: 0, text, c, size });
    if (this.pops.length > 40) this.pops.shift();
  }

  /** Starts one event and returns how long it holds the queue, in seconds. */
  private begin(e: Ev, skip = false): number {
    this.onEvent(e);
    switch (e.t) {
      case 'cast':
        this.castEl = e.el;
        this.castT = 0.45;
        this.swing = 0.6;
        if (!skip) this.burst(290, GROUND - 150, e.el, 10, 120);
        return 0.22;
      case 'strike': {
        const v = this.views.get(e.u);
        if (v) v.lunge = 1;
        if (e.u === 1) this.swing = 1;
        return 0.2;
      }
      case 'shot': {
        if (skip) return 0;
        const [x0, y0] = e.from === 1 ? [292, GROUND - 150] : this.mid(e.from);
        const [x1, y1] = this.mid(e.to);
        const dur = e.form === 'area' ? 0.12 : 0.2;
        this.bolts.push({ x0, y0, x1, y1, t: 0, dur, el: e.el, size: 0.9 + Math.min(1.8, e.w * 0.45), arc: e.form === 'area' ? 0 : 40 + Math.random() * 50 });
        return dur * 0.8;
      }
      case 'hit': {
        const v = this.views.get(e.to);
        if (!v) return 0;
        v.hp = e.hp;
        v.shield = e.shield;
        v.used = e.used;
        if (skip) return 0;
        // at most two flashes a second, however many hits land
        const by = this.views.get(e.from);
        if (by && by.u.side !== v.u.side && by.id !== 1 && !e.dot && Math.abs(by.lunge) < 0.4) by.lunge = by.u.side === 1 ? -0.75 : 0.75;
        if (!e.dot && !this.calm && this.time - v.flashAt > 0.5) (v.flash = 1), (v.flashAt = this.time);
        v.shake = e.dot ? 0.2 : Math.min(1, 0.3 + e.n / 150);
        if (!e.dot && e.n > 120 && !this.calm) this.quake = Math.min(1, e.n / 350);
        const mine = v.u.side === 0;
        this.pop(e.to, e.n ? `${e.n}${e.crit ? '!' : ''}` : 'Blocked', e.n ? (mine ? '#ff8a80' : e.crit ? '#ffd35c' : '#ffffff') : '#9fb2c8', e.n ? Math.min(46, 20 + Math.sqrt(e.n) * 1.5 + (e.crit ? 6 : 0)) : 18);
        const [x, y] = this.mid(e.to);
        this.burst(x, y, e.el, e.dot ? 3 : Math.min(16, 4 + e.n / 12), e.dot ? 80 : 190);
        return e.dot ? 0.09 : 0.13;
      }
      case 'miss':
        this.pop(e.to, e.why, '#c9d4f5', 18);
        return 0.13;
      case 'heal': {
        const v = this.views.get(e.to);
        if (v) v.hp = e.hp;
        this.pop(e.to, `+${e.n}`, '#7ef08e', 24);
        return 0.12;
      }
      case 'shield': {
        const v = this.views.get(e.to);
        if (v) v.shield = e.shield;
        if (e.n > 0) this.pop(e.to, `+${e.n} shield`, '#9be8ff', 20);
        return 0.1;
      }
      case 'fx':
        this.pop(e.to, e.text, e.good ? '#c9f5a8' : '#e6b8ff', 17);
        return 0.09;
      case 'spawn':
        if (!this.views.has(e.unit.id)) this.add(e.unit);
        return 0.24;
      case 'gone': {
        const v = this.views.get(e.u);
        if (v && v.u.kind !== 'hero') {
          v.gone = true;
          if (!skip) this.burst(...this.mid(e.u), null, 14, 200);
        }
        return e.why === 'dead' ? 0.3 : 0.12;
      }
      case 'move': {
        const v = this.views.get(e.u);
        if (v && e.kind !== 'self') v.lunge = -1;
        if (v) this.pops.push(v.u.kind === 'boss' ? { x: 520, y: 196, t: -0.5, text: e.name, c: '#ffd9a0', size: 34 } : { x: v.x, y: v.y - v.tall - 26, t: -0.35, text: e.name, c: '#ffd9a0', size: 22 });
        return 0.5;
      }
      case 'skip':
        this.pop(e.u, 'loses its turn', '#ffd35c', 22);
        return 0.45;
      case 'row': {
        const v = this.views.get(e.u);
        if (v) {
          v.u = { ...v.u, far: e.far };
          v.ty = v.u.kind === 'boss' ? this.spot(v.u)[1] : GROUND + 26 - (e.far ? 150 : 0);
        }
        return 0.2;
      }
      case 'boom': {
        const [x, y] = this.mid(e.to);
        if (!skip) this.rings.push({ x, y, t: 0, el: e.el, big: e.big }), this.burst(x, y, e.el, e.big ? 20 : 10, e.big ? 300 : 200);
        return 0.14;
      }
      case 'phase':
        if (!this.calm) this.quake = 0.8;
        return 0.9;
      case 'round':
        return 0.12;
      case 'over':
        return 0.5;
      default:
        return e.t === 'say' ? 0.08 : 0;
    }
  }

  private step(dt: number): void {
    this.time += dt;
    const fast = this.speed * (this.queue.length > 40 ? 2 : 1);
    let left = dt * fast;
    const was = this.busy;
    while (left > 0) {
      if (this.wait > 0) {
        const w = Math.min(this.wait, left);
        this.wait -= w;
        left -= w;
        if (this.wait > 1e-6) break;
        this.wait = 0;
      }
      const e = this.queue.shift();
      if (!e) break;
      this.wait = this.begin(e);
    }
    if (was && !this.busy) this.sync(), this.onIdle();

    const k = 1 - Math.exp(-dt * 9);
    for (const v of this.views.values()) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      v.shown += (v.hp - v.shown) * (1 - Math.exp(-dt * 7));
      v.flash = Math.max(0, v.flash - dt * 5);
      v.shake = Math.max(0, v.shake - dt * 3.2);
      v.lunge *= Math.exp(-dt * 7);
      v.alpha = v.gone ? v.alpha - dt * 3 : Math.min(1, v.alpha + dt * 5);
      if (v.gone && v.alpha <= 0) this.views.delete(v.id);
    }
    this.swing *= Math.exp(-dt * 6);
    this.castT = Math.max(0, this.castT - dt);
    this.quake = Math.max(0, this.quake - dt * 2.6);
    for (const s of this.sparks) (s.t += dt), (s.x += s.vx * dt), (s.y += s.vy * dt), (s.vy += s.grav * dt), (s.rot += s.spin * dt);
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const s of this.bolts) s.t += dt * fast;
    this.bolts = this.bolts.filter((s) => s.t < s.dur);
    for (const s of this.pops) s.t += dt;
    this.pops = this.pops.filter((s) => s.t < 0.95);
    for (const s of this.rings) s.t += dt * 2.6;
    this.rings = this.rings.filter((s) => s.t < 1);
  }

  /** Which unit is under a point on the page, if any. */
  pick(cx: number, cy: number): number {
    const r = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / r.width;
    const x = ((cx - r.left) * k - this.ox) / this.scale, y = ((cy - r.top) * k - this.oy) / this.scale;
    let best = 0, bd = 1e9;
    for (const v of this.views.values()) {
      const half = v.u.kind === 'boss' ? 130 : 48;
      if (v.gone || Math.abs(x - v.x) > half || y > v.y + 24 || y < v.y - v.tall - 24) continue;
      const d = Math.abs(x - v.x) + (v.u.kind === 'boss' ? 60 : 0);
      if (d < bd) (bd = d), (best = v.id);
    }
    return best;
  }
  /** Where a unit stands on the page, for the help bubbles and tests. */
  where(id: number): { x: number; y: number } | null {
    const v = this.views.get(id);
    if (!v) return null;
    const r = this.canvas.getBoundingClientRect();
    const k = r.width / this.canvas.width;
    return { x: r.left + (v.tx * this.scale + this.ox) * k, y: r.top + ((v.ty - v.tall * 0.5) * this.scale + this.oy) * k };
  }

  private draw(): void {
    const g = this.g, cw = this.canvas.width, ch = this.canvas.height;
    const def = BOSS[this.b.bossId]!;
    const key = `${def.id}/${cw}/${ch}/${Math.round(this.oy)}`;
    if (!this.bg || this.bgKey !== key) (this.bg = backdrop(def, cw, ch, this.scale, this.ox, this.oy, GROUND)), (this.bgKey = key);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.bg, 0, 0);
    const q = this.quake * this.quake * 14;
    g.setTransform(this.scale, 0, 0, this.scale, this.ox + (Math.random() - 0.5) * q * this.scale, this.oy + (Math.random() - 0.5) * q * this.scale);
    const t = this.time;
    if (this.b.growth > 0) for (let i = 0; i < this.b.growth; i++) at(g, 480 + ((i * 97) % 480), GROUND + 24 + ((i * 31) % 24), () => drawShape(g, 'leaf', '#4fae4a', '#ffe08a'), -1.2 + Math.sin(t * 2 + i) * 0.1, 1.1);
    const list = [...this.views.values()].sort((a, b) => a.y + (a.u.far ? 150 : 0) - b.y - (b.u.far ? 150 : 0));
    for (const v of list) this.drawUnit(g, v, t);
    for (let i = 0; i < this.b.decoys; i++) {
      g.globalAlpha = 0.4;
      at(g, 150 - i * 52, GROUND + 16 + i * 6, () => drawHero(g, t + i, this.b.gear), 0, 0.9);
    }
    g.globalAlpha = 1;
    if (this.castT > 0) {
      const l = lookOf(this.castEl);
      arc(g, l.a, 5 * (this.castT / 0.45), 235, GROUND - 90, 60 + (0.45 - this.castT) * 180, 0, 7);
    }
    for (const r of this.rings) {
      const l = lookOf(r.el);
      g.globalAlpha = 1 - r.t;
      arc(g, l.a, 16 * (1 - r.t) + 2, r.x, r.y, (r.big ? 150 : 90) * (0.2 + r.t), 0, 7);
      arc(g, l.b, 7 * (1 - r.t) + 1, r.x, r.y, (r.big ? 110 : 60) * (0.2 + r.t), 0, 7);
    }
    g.globalAlpha = 1;
    for (const s of this.bolts) this.drawBolt(g, s);
    for (const s of this.sparks) {
      const l = lookOf(s.el);
      g.globalAlpha = 1 - s.t / s.life;
      at(g, s.x, s.y, () => drawShape(g, l.shape, l.a, l.b), s.rot, s.size);
    }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of this.pops) {
      const k = Math.max(0, p.t);
      g.globalAlpha = Math.min(1, (0.95 - k) * 3);
      const s = p.size * (k < 0.1 ? 0.7 + k * 4 : 1.1 - Math.min(0.1, (k - 0.1) * 0.6));
      g.font = `800 ${s.toFixed(1)}px 'Segoe UI', system-ui, sans-serif`;
      g.fillStyle = 'rgba(12,16,34,.75)';
      g.fillText(p.text, p.x + 2, p.y - k * 46 + 2.5);
      g.fillStyle = p.c;
      g.fillText(p.text, p.x, p.y - k * 46);
    }
    g.globalAlpha = 1;
  }

  private drawBolt(g: G, s: Bolt): void {
    const l = lookOf(s.el);
    const pos = (k: number): [number, number] => [s.x0 + (s.x1 - s.x0) * k, s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * s.arc];
    const k = Math.min(1, s.t / s.dur);
    for (let i = 5; i > 0; i--) {
      const kk = k - i * 0.05;
      if (kk < 0) continue;
      const [x, y] = pos(kk);
      g.globalAlpha = 0.5 - i * 0.08;
      oval(g, l.a, x, y, (13 - i * 1.8) * s.size);
    }
    g.globalAlpha = 1;
    const [x, y] = pos(k), [x2, y2] = pos(Math.min(1, k + 0.02));
    at(g, x, y, () => drawShape(g, l.shape, l.a, l.b), Math.atan2(y2 - y, x2 - x), s.size * 1.25);
  }

  private drawUnit(g: G, v: View, t: number): void {
    const u = v.u;
    if (u.kind === 'boss' && this.b.over === 'won' && !this.busy) v.alpha = Math.max(0, v.alpha);
    g.globalAlpha = Math.max(0, v.alpha);
    const shake = this.calm ? 0 : Math.sin(t * 60) * v.shake * 9;
    const x = v.x + shake + v.lunge * (u.side === 0 ? 70 : 60);
    const wide = u.kind === 'boss' ? 120 : u.kind === 'hero' ? 58 : 38;
    const groundY = u.far ? (u.kind === 'boss' ? GROUND + 8 : GROUND + 26) : v.y;
    oval(g, 'rgba(10,14,30,.28)', v.x, groundY + 2, wide * (u.far ? 0.75 : 1), wide * 0.16);
    if (v.id === this.b.focus && u.side === 1) arc2(g, '#ffd35c', v.x, groundY + 2, wide * 1.12, wide * 0.2);
    else if (v.id === this.hover) arc2(g, '#ffffff', v.x, groundY + 2, wide * 1.12, wide * 0.2);
    const has = (k: string): boolean => u.fx.some((f) => f.k === k);
    const stopped = has('stone') || has('asleep') || has('stun');
    const lift = has('lifted') ? -24 - Math.sin(t * 3) * 5 : 0;
    const tt = stopped ? 1 : t + v.id * 1.3;
    if (has('hidden')) g.globalAlpha *= 0.45;
    const ink = (): void => {
      const g = this.g;
      if (u.kind === 'hero') drawHero(g, tt, this.b.gear, this.swing, u.hp <= 0 || u.hp < u.max * 0.25);
      else if (u.side === 1) drawFoe(g, u.key, tt, u.phase);
      else if (u.kind === 'summon') drawSummon(g, u.key as ElId, tt, u.p?.lvl ?? 1);
      else drawBuild(g, u.kind, u.key as ElId, tt);
    };
    const small = u.p?.small ? 0.6 : 1;
    const dead = u.kind === 'hero' && v.hp <= 0;
    at(g, x, v.y + lift, ink, dead ? -1.45 : 0, small);
    // a hit whitens the figure for a moment
    if (v.flash > 0) this.whiten(g, v, x, v.y + lift, small, ink);
    g.globalAlpha = Math.max(0, v.alpha);
    const [, my] = this.mid(v.id);
    if (has('stone')) (g.globalAlpha = 0.55), oval(g, '#9a917f', x, my, wide * 0.95, v.tall * 0.5), (g.globalAlpha = 1);
    if (has('asleep')) for (let i = 0; i < 3; i++) text(g, 'z', x + 30 + i * 18, v.y - v.tall - 4 - i * 16 + Math.sin(t * 2 + i) * 4, 18 + i * 6, '#d9d2ff');
    if (has('stun')) for (let i = 0; i < 3; i++) at(g, x + Math.cos(t * 4 + i * 2.1) * 34, v.y - v.tall - 8 + Math.sin(t * 4 + i * 2.1) * 8, () => drawShape(g, 'star', '#ffd35c', '#fff'), t * 2, 0.45);
    if (has('burn')) for (let i = 0; i < 3; i++) at(g, x - wide * 0.5 + i * wide * 0.5, my + 20 - ((t * 50 + i * 21) % 46), () => drawShape(g, 'flame', '#ff6a2b', '#ffd36b'), -1.57, 0.55);
    if (has('marked')) at(g, x, my, () => drawShape(g, 'eye', '#ffe27a', '#ffffff'), 0, 1.2);
    if (has('sworn')) at(g, x + 26, v.y - v.tall - 14, () => drawShape(g, 'eye', '#b3203c', '#ffffff'), 0, 0.7);
    if (has('charmed')) at(g, x - 26, v.y - v.tall - 14, () => drawShape(g, 'note', '#5ad1c9', '#d08bff'), Math.sin(t * 5) * 0.2, 0.9);
    if (v.shield > 0) (g.globalAlpha = 0.5 * v.alpha), arc(g, '#9be8ff', 5, x, my, Math.max(wide, v.tall * 0.42) + 10, -1.1, 1.1), arc(g, '#9be8ff', 5, x, my, Math.max(wide, v.tall * 0.42) + 10, 2.04, 4.24);
    g.globalAlpha = Math.max(0, v.alpha);
    if (u.kind !== 'boss' && u.kind !== 'hero' && u.kind !== 'trap') this.plate(g, v);
    g.globalAlpha = 1;
  }
  /** The figure's own outline in white, drawn off to the side first so only its shape lights up. */
  private whiten(g: G, v: View, x: number, y: number, small: number, ink: () => void): void {
    const half = v.u.kind === 'boss' ? 270 : 90, up = v.tall + 50, k = this.scale * 0.5;
    const w = Math.ceil(half * 2 * k), hh = Math.ceil((up + 30) * k);
    const c = this.mask, m = this.maskG;
    if (c.width < w || c.height < hh) (c.width = Math.max(c.width, w)), (c.height = Math.max(c.height, hh));
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, w, hh);
    m.setTransform(k * small, 0, 0, k * small, half * k, up * k);
    const real = this.g;
    this.g = m;
    ink();
    this.g = real;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = '#ffffff';
    m.fillRect(0, 0, w, hh);
    const was = g.globalAlpha;
    g.globalAlpha = was * v.flash * 0.42;
    g.drawImage(c, 0, 0, w, hh, x - half, y - up, half * 2, up + 30);
    g.globalAlpha = was;
  }
  private plate(g: G, v: View): void {
    const w = 74, x = v.x - w / 2, y = v.y + 12;
    box(g, '#0e1430', x - 2, y - 2, w + 4, 12, 6);
    const k = Math.max(0, Math.min(1, v.shown / v.u.max));
    if (k > 0.02) box(g, v.u.side === 0 ? '#4fd06a' : '#e8503c', x, y, w * k, 8, 4);
    if (v.shield > 0) box(g, '#9be8ff', x, y, w * Math.min(1, v.shield / v.u.max), 3, 1.5);
    // neighbours stand close, so every other name sits one line lower, and a wall needs no name
    if (v.u.kind !== 'wall') text(g, v.u.name, v.x, y + (v.tx === 482 || v.tx === 172 || v.tx === 525 ? 34 : 20), 13, '#ffffff');
    if (v.u.side === 0 && v.u.ttl < 900) text(g, `${v.u.ttl}`, v.x + w / 2 + 12, y + 4, 13, '#ffd35c');
    if (v.u.side === 1 && v.u.armor > 0) for (let i = 0; i < conOf(v.u); i++) oval(g, i < conOf(v.u) - v.used ? '#c9d2e2' : '#3a4672', x + 5 + i * 10, y - 8, 3.4);
  }
}
const arc2 = (g: G, c: string, x: number, y: number, rx: number, ry: number): void => {
  g.strokeStyle = c;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.stroke();
};
const text = (g: G, s: string, x: number, y: number, size: number, c: string): void => {
  g.font = `700 ${size}px 'Segoe UI', system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(12,16,34,.8)';
  g.fillText(s, x + 1, y + 1.5);
  g.fillStyle = c;
  g.fillText(s, x, y);
};
