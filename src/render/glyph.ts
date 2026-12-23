// Projectile shapes, element gems and card icons.
import { ELEMENT, type Base, type ElId, type Shape } from '../data/elements';
import type { CardId } from '../data/cards';
import { arc, at, box, line, oval, poly, type G } from './shapes';

export const BASE_COLOR: Record<Base, string> = { fire: '#ff6a2b', water: '#3fa7ff', air: '#a9f0df', earth: '#b08a4f', void: '#7b4bd6', light: '#ffe27a' };
export const PLAIN_LOOK = { a: '#dfe7ff', b: '#ffffff', shape: 'orb' as Shape };
export const lookOf = (el: ElId | null): { a: string; b: string; shape: Shape } => (el ? ELEMENT[el].look : PLAIN_LOOK);

const star = (g: G, c: string, n: number, r1: number, r2: number): void => {
  const p: number[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    p.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  poly(g, c, ...p);
};
/** One shape about 32 px wide, centered. */
export function drawShape(g: G, s: Shape, a: string, b: string): void {
  switch (s) {
    case 'orb': return oval(g, a, 0, 0, 15), oval(g, b, -4, -5, 6);
    case 'shard': return poly(g, a, 18, 0, 0, -9, -16, 0, 0, 9), poly(g, b, 18, 0, 0, -9, -4, 0);
    case 'wave': return arc(g, a, 8, -6, 0, 14, -1.2, 1.2), arc(g, b, 4, -14, 0, 14, -1, 1);
    case 'star': return star(g, a, 5, 18, 8), star(g, b, 5, 9, 4);
    case 'ring': return arc(g, a, 6, 0, 0, 13, 0, 7), arc(g, b, 3, 0, 0, 7, 0, 7);
    case 'petal': return [0, 1, 2, 3, 4].forEach((i) => at(g, 0, 0, () => oval(g, a, 9, 0, 9, 5), i * 1.257)), oval(g, b, 0, 0, 5);
    case 'skull': return oval(g, a, 0, -3, 14, 13), box(g, a, -8, 4, 16, 11, 3), oval(g, b, -5, -3, 4), oval(g, b, 6, -3, 4);
    case 'bell': return poly(g, a, -14, 10, -9, -6, -4, -15, 4, -15, 9, -6, 14, 10), oval(g, b, 0, 13, 5), box(g, b, -14, 6, 28, 4, 2);
    case 'coin': return oval(g, a, 0, 0, 15), oval(g, b, 0, 0, 10), box(g, a, -2, -7, 4, 14, 1);
    case 'leaf': return poly(g, a, 18, 0, 4, -11, -12, -7, -16, 0, -12, 7, 4, 11), line(g, b, 2.5, -20, 0, 12, 0);
    case 'feather': return poly(g, a, 18, -2, 2, -10, -16, -3, -18, 3, 2, 7), line(g, b, 2, -20, 2, 14, -2);
    case 'drop': return oval(g, a, 4, 0, 12), poly(g, a, -18, 0, 0, -11, 0, 11), oval(g, b, 7, -4, 4);
    case 'bolt': return poly(g, a, -18, -2, -2, -12, 0, -3, 18, -8, 2, 12, 0, 2, -14, 6), poly(g, b, -6, -3, 0, -7, 1, 0, 9, -3, 2, 7, 0, 1);
    case 'moon': return oval(g, a, 0, 0, 15), oval(g, b, 6, -3, 11);
    case 'cube': return poly(g, a, -13, -7, 0, -14, 13, -7, 13, 8, 0, 15, -13, 8), poly(g, b, -13, -7, 0, -14, 13, -7, 0, 0);
    case 'flame': return poly(g, a, 16, 0, 6, -12, -6, -8, -20, -10, -12, -1, -22, 6, -6, 8, 6, 12), oval(g, b, 5, 0, 7, 6);
    case 'eye': return poly(g, a, -18, 0, 0, -12, 18, 0, 0, 12), oval(g, b, 0, 0, 7), oval(g, a, 0, 0, 3);
    case 'note': return oval(g, a, -5, 8, 8, 6), box(g, a, 0, -16, 4, 24), poly(g, b, 4, -16, 16, -8, 4, -5);
    case 'seed': return oval(g, a, 0, 0, 13, 8), poly(g, b, -10, 0, -22, -9, -16, 0, -22, 9);
    case 'rock': return poly(g, a, 15, -3, 7, -14, -8, -13, -16, 0, -9, 13, 6, 14), poly(g, b, 7, -14, -8, -13, -4, -2, 8, -3);
  }
}
/** An element's badge: its shape on a disc cut into its base elements. */
export function drawGem(g: G, el: ElId | null, r: number): void {
  const of = el ? ELEMENT[el].of : [];
  if (!of.length) return oval(g, '#3a4672', 0, 0, r), oval(g, '#56659c', 0, 0, r * 0.6);
  of.forEach((b, i) => {
    g.fillStyle = BASE_COLOR[b];
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, r, (i / of.length) * Math.PI * 2 - Math.PI / 2, ((i + 1) / of.length) * Math.PI * 2 - Math.PI / 2);
    g.fill();
  });
  oval(g, '#141b33', 0, 0, r * 0.76);
  const l = lookOf(el);
  at(g, 0, 0, () => drawShape(g, l.shape, l.a, l.b), 0, (r * 0.62) / 18);
}

/** White line icons for the cards, drawn in a 48 px square. */
export function drawCardIcon(g: G, id: CardId, c = '#ffffff'): void {
  const L = (...p: number[]): void => line(g, c, 3.6, ...p);
  const O = (x: number, y: number, r: number): void => oval(g, c, x, y, r);
  const A = (x: number, y: number, r: number, a = 0, b = 7): void => arc(g, c, 3.6, x, y, r, a, b);
  switch (id) {
    case 'self': return O(24, 13, 6), L(12, 40, 14, 26, 34, 26, 36, 40);
    case 'touch': return L(16, 40, 16, 22), L(16, 24, 24, 8), L(24, 24, 30, 10), L(31, 26, 36, 15), L(16, 40, 32, 40, 36, 24);
    case 'missile': return O(33, 24, 7), L(6, 18, 20, 21), L(4, 27, 20, 27), L(10, 34, 22, 31);
    case 'area': return O(24, 24, 4), A(24, 24, 11), A(24, 24, 19);
    case 'wall': return L(8, 14, 40, 14, 40, 38, 8, 38, 8, 14), L(8, 26, 40, 26), L(24, 14, 24, 26), L(16, 26, 16, 38), L(32, 26, 32, 38);
    case 'trap': return L(6, 34, 42, 34), L(10, 34, 15, 20, 20, 34, 25, 20, 30, 34, 35, 20, 39, 34);
    case 'summon': return A(24, 27, 13), L(14, 18, 12, 8, 21, 14), L(34, 18, 36, 8, 27, 14), O(19, 25, 2.5), O(29, 25, 2.5);
    case 'altar': return L(10, 40, 38, 40), L(14, 40, 16, 27, 32, 27, 34, 40), O(24, 14, 6);
    case 'turret': return L(14, 41, 24, 28, 34, 41), L(12, 20, 28, 20), L(28, 20, 42, 15), O(20, 20, 8);
    case 'weapon': return L(12, 38, 38, 10), L(12, 26, 22, 36);
    case 'armor': return L(10, 10, 38, 10, 36, 28, 24, 41, 12, 28, 10, 10);
    case 'stamina': return L(24, 41, 8, 24, 8, 15, 15, 9, 24, 16, 33, 9, 40, 15, 40, 24, 24, 41), L(14, 24, 21, 24, 24, 18, 27, 29, 30, 24, 35, 24);
    case 'wellspring': return L(24, 7, 13, 25, 13, 32, 18, 39, 30, 39, 35, 32, 35, 25, 24, 7), L(24, 19, 24, 32), L(18, 26, 30, 26);
    case 'command': return L(12, 42, 12, 7, 38, 13, 12, 24), O(12, 7, 3);
    case 'precision': return A(24, 24, 13), L(24, 4, 24, 16), L(24, 32, 24, 44), L(4, 24, 16, 24), L(32, 24, 44, 24);
    case 'reinforce': return L(8, 40, 40, 40), L(12, 40, 12, 22, 36, 22, 36, 40), L(12, 31, 36, 31), L(17, 14, 24, 7, 31, 14), L(24, 8, 24, 18);
    case 'dodge': return O(31, 10, 5), L(29, 18, 21, 28, 30, 33, 26, 43), L(21, 28, 12, 36), L(28, 19, 39, 25), L(5, 16, 14, 16), L(4, 25, 12, 25);
    case 'body': return L(8, 30, 14, 16, 24, 18, 22, 28, 34, 24, 40, 34, 28, 40, 10, 38);
    case 'mind': return A(24, 20, 12), L(18, 34, 30, 34), L(20, 40, 28, 40), L(24, 26, 24, 18);
    case 'voice': return L(8, 20, 16, 20, 26, 11, 26, 37, 16, 28, 8, 28, 8, 20), A(26, 24, 10, -0.8, 0.8), A(26, 24, 17, -0.7, 0.7);
    case 'senses': return L(5, 24, 16, 14, 32, 14, 43, 24, 32, 34, 16, 34, 5, 24), O(24, 24, 5);
    case 'craft': return L(12, 40, 27, 22), L(20, 14, 30, 8, 40, 18, 33, 25, 20, 14);
    case 'stride': return L(20, 8, 20, 28, 38, 32, 38, 40, 12, 40, 12, 8), L(4, 16, 8, 16), L(3, 25, 8, 25);
    case 'damage': return L(24, 5, 24, 14), L(24, 34, 24, 43), L(5, 24, 14, 24), L(34, 24, 43, 24), L(11, 11, 17, 17), L(31, 31, 37, 37), L(37, 11, 31, 17), L(17, 31, 11, 37), O(24, 24, 5);
    case 'protection': return L(24, 9, 24, 39), L(9, 24, 39, 24);
    case 'time': return A(24, 24, 17), L(24, 13, 24, 24, 32, 29);
    case 'homing': return A(28, 24, 12), O(28, 24, 4), L(4, 36, 10, 26, 18, 25);
    case 'ricochet': return L(6, 10, 20, 36, 32, 14, 42, 34), L(42, 34, 41, 25), L(42, 34, 34, 31);
    case 'spray': return L(8, 24, 38, 8), L(8, 24, 42, 24), L(8, 24, 38, 40);
    case 'hush': return A(24, 24, 16), L(13, 36, 36, 13);
    case 'thrift': return A(24, 24, 16), L(29, 17, 20, 18, 28, 29, 19, 31), L(24, 12, 24, 36);
    case 'read': return L(24, 14, 8, 10, 8, 36, 24, 40, 40, 36, 40, 10, 24, 14, 24, 40);
    case 'ward': return A(24, 26, 16, 3.3, 6.1), A(24, 26, 9, 3.3, 6.1), O(24, 32, 4), L(8, 40, 40, 40);
    case 'break': return L(26, 5, 18, 20, 29, 24, 20, 43), L(8, 14, 14, 20), L(34, 32, 41, 38);
    case 'sustain': return A(15, 24, 9), A(33, 24, 9);
    case 'trigger': return L(27, 5, 14, 26, 25, 26, 20, 43, 35, 20, 24, 20, 27, 5);
    case 'vessel': return L(18, 7, 30, 7), L(20, 7, 20, 17, 10, 33, 14, 41, 34, 41, 38, 33, 28, 17, 28, 7), L(14, 29, 34, 29);
  }
}
