// Backdrops, painted once per fight and size.
import type { BossDef } from '../data/bosses';
import { arc, at, box, line, mix, oval, poly, type G } from './shapes';

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function backdrop(def: BossDef, cw: number, ch: number, scale: number, ox: number, oy: number, ground: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, oy + ground * scale);
  sky.addColorStop(0, def.sky[0]);
  sky.addColorStop(1, def.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, cw, ch);
  g.setTransform(scale, 0, 0, scale, ox, oy);
  const L = -ox / scale - 20, R = (cw - ox) / scale + 20, T = -oy / scale - 10;
  const r = rng(def.level * 97 + 11);
  const hills = (y: number, amp: number, col: string, step: number): void => {
    const p: number[] = [L, 760];
    for (let x = L; x <= R + step; x += step) p.push(x, y - r() * amp);
    p.push(R + step, 760);
    poly(g, col, ...p);
  };
  if (def.id === 'mossback' || def.id === 'dummy') oval(g, def.id === 'dummy' ? '#fff6c9' : '#f3e3b3', 960, 120, 46);
  if (def.id === 'mossback' || def.id === 'vesper') for (let i = 0; i < 60; i++) oval(g, 'rgba(255,255,255,.5)', L + r() * (R - L), T + r() * 300, 0.8 + r() * 1.4);
  hills(300, 170, def.hills, 170);
  hills(400, 70, mix(def.hills, def.ground[0], 0.5), 110);
  FAR[def.id]?.(g, r, L, R);
  box(g, def.ground[0], L, ground - 60, R - L, 400);
  hills(ground - 48, 16, def.ground[0], 90);
  box(g, def.ground[1], L, ground + 52, R - L, 300);
  hills(ground + 58, 12, def.ground[1], 120);
  for (let i = 0; i < 40; i++) {
    const x = L + r() * (R - L), y = ground - 36 + r() * 150;
    box(g, mix(def.ground[1], '#000000', 0.12), x, y, 18 + r() * 34, 4, 2);
  }
  NEAR[def.id]?.(g, r, L, R);
  return c;
}
type Paint = (g: G, r: () => number, L: number, R: number) => void;
const FAR: Record<string, Paint> = {
  mossback: (g) => {
    box(g, '#5a6684', 480, 300, 700, 34, 4);
    for (let i = 0; i < 4; i++) box(g, '#5a6684', 520 + i * 190, 330, 44, 130), arc(g, '#4b5673', 16, 637 + i * 190, 420, 74, Math.PI, 0);
    for (let i = 0; i < 12; i++) box(g, '#6b789a', 486 + i * 60, 282, 30, 20, 3);
  },
  skitter: (g, r, L, R) => {
    for (let i = 0; i < 9; i++) {
      const x = L + ((R - L) * i) / 8 + r() * 40;
      box(g, '#35254d', x, -200, 40 + r() * 30, 660, 6);
    }
    g.globalAlpha = 0.35;
    for (const [x, y] of [[960, 60], [330, 40]] as const) {
      for (let a = 0; a < 8; a++) line(g, '#e9dcff', 2, x, y, x + Math.cos(a * 0.785) * 230, y + Math.sin(a * 0.785) * 230);
      for (let k = 1; k < 6; k++) for (let a = 0; a < 8; a++) line(g, '#e9dcff', 2, x + Math.cos(a * 0.785) * k * 40, y + Math.sin(a * 0.785) * k * 40, x + Math.cos((a + 1) * 0.785) * k * 40, y + Math.sin((a + 1) * 0.785) * k * 40);
    }
    g.globalAlpha = 1;
  },
  hollowplate: (g) => {
    box(g, '#6b7a94', 640, 170, 420, 290);
    for (const x of [600, 820, 1040]) box(g, '#75849f', x, 90, 84, 370), [0, 1, 2].forEach((i) => box(g, '#75849f', x - 6 + i * 36, 68, 24, 30)), box(g, '#3b4760', x + 30, 150, 22, 44, 11), poly(g, '#8c2f3f', x + 40, 68, x + 40, 10, x + 92, 28, x + 40, 44);
    box(g, '#3b4760', 706, 330, 90, 130, 40);
  },
  vesper: (g, r, L, R) => {
    oval(g, '#cfe8dc', 300, 110, 54), oval(g, '#132033', 322, 98, 46);
    for (let i = 0; i < 9; i++) {
      const x = L + ((R - L) * (i + 0.5)) / 9 + r() * 30, h = 60 + r() * 50;
      box(g, '#2a3b47', x, 440 - h, 46, h, 20);
      if (i % 3 === 1) box(g, '#2a3b47', x + 60, 440 - h - 30, 10, h + 30), box(g, '#2a3b47', x + 45, 440 - h - 8, 40, 10);
    }
    line(g, '#1a2934', 16, 1100, 460, 1090, 330, 1120, 220), line(g, '#1a2934', 9, 1092, 340, 1030, 270, 1000, 200), line(g, '#1a2934', 7, 1110, 260, 1160, 190);
  },
  kilnheart: (g, r, L, R) => {
    poly(g, '#ffb35a', 180, 60, 216, 60, 270, 460, 150, 460), poly(g, '#ff7a3c', 190, 60, 206, 60, 236, 460, 176, 460);
    for (let i = 0; i < 16; i++) {
      const x = L + ((R - L) * i) / 15;
      poly(g, '#451a26', x - 40, -200, x + 40, -200, x + (r() - 0.5) * 30, 60 + r() * 130 - 60);
    }
  },
  dummy: (g, _r, L, R) => {
    for (let x = L; x < R; x += 46) box(g, '#a67c4e', x, 372, 30, 80, 4), poly(g, '#a67c4e', x, 376, x + 30, 376, x + 15, 356);
    box(g, '#8f6940', L, 392, R - L, 10), box(g, '#8f6940', L, 424, R - L, 10);
    for (const x of [90, 200]) oval(g, '#e6cfa0', x, 400, 34), oval(g, '#e8503c', x, 400, 25), oval(g, '#fff', x, 400, 16), oval(g, '#e8503c', x, 400, 7);
  },
};
const NEAR: Record<string, Paint> = {
  mossback: (g, r, L, R) => {
    for (let i = 0; i < 14; i++) at(g, L + r() * (R - L), 560 + r() * 60, () => [-0.5, 0, 0.5].forEach((a) => at(g, 0, 0, () => poly(g, '#4fa67f', -4, 0, 4, 0, 0, -22), a)));
  },
  skitter: (g, r, L, R) => {
    for (let i = 0; i < 9; i++) oval(g, '#d9cfee', L + r() * (R - L), 560 + r() * 40, 14, 18), oval(g, '#f2ecff', L + r() * (R - L), 575 + r() * 30, 9, 12);
  },
  vesper: (g, r, L, R) => {
    for (let i = 0; i < 6; i++) (g.globalAlpha = 0.14), oval(g, '#9fd8cc', L + r() * (R - L), 470 + r() * 90, 130 + r() * 90, 12);
    g.globalAlpha = 1;
  },
  kilnheart: (g, r, L, R) => {
    for (let i = 0; i < 6; i++) {
      const x = L + r() * (R - L), y = 556 + r() * 50;
      line(g, '#ff7a3c', 5, x, y, x + 40, y + 8, x + 60, y - 4, x + 110, y + 10);
    }
  },
};
