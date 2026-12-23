// Everyone in the game, drawn from flat shapes. Origin is at the feet; up is negative y; heroes face right, foes left.
import type { ElId, SummonBody } from '../data/elements';
import { ELEMENT } from '../data/elements';
import type { Loadout } from '../data/gear';
import { arc, at, box, line, mix, oval, poly, type G } from './shapes';

const S = Math.sin;

/** The caster, dressed in whatever they are wearing. swing 0..1 moves the weapon arm. */
export function drawHero(g: G, t: number, gear: Loadout, swing = 0, sad = false): void {
  const bob = S(t * 2) * 2;
  const plate = gear.outfit === 'plate', robe = gear.outfit === 'robe', mantle = gear.outfit === 'mantle';
  const main = plate ? '#8e9db8' : robe ? '#6d3fb0' : mantle ? '#3f7a4a' : '#a8663a';
  const lite = mix(main, '#ffffff', 0.22), dark = mix(main, '#000000', 0.3);
  // off hand, behind
  at(g, -34, -88 + bob, () => {
    if (gear.off === 'shield') box(g, '#7b8aa5', -16, -34, 34, 68, 8), box(g, '#4d5b77', -4, -34, 8, 68), box(g, '#ffd35c', -10, -6, 20, 10, 4);
    else if (gear.off === 'orb') oval(g, '#7ef0ff', 0, -8 + S(t * 3) * 3, 14), oval(g, '#e9fdff', -4, -13 + S(t * 3) * 3, 4);
    else if (gear.off === 'spellbook') at(g, 0, 0, () => (box(g, '#7a2f3a', -18, -14, 36, 26, 3), box(g, '#f3e8cf', -15, -12, 14, 21, 2), box(g, '#f3e8cf', 1, -12, 14, 21, 2)), -0.15);
    else at(g, 0, 0, () => (poly(g, '#d7dfec', -3, 6, 3, 6, 2, -44, 0, -50, -2, -44), box(g, '#5a4030', -7, 4, 14, 5, 2)), -0.5);
  });
  // legs and body
  if (robe || mantle) {
    poly(g, main, -22, -106 + bob, 22, -106 + bob, 40, 0, -40, 0);
    poly(g, lite, -22, -106 + bob, 0, -106 + bob, -6, 0, -40, 0);
    if (mantle) for (let i = -30; i < 40; i += 14) poly(g, dark, i, 0, i + 14, 0, i + 7, -14);
    else for (const [x, y] of [[-14, -50], [10, -30], [18, -66], [-24, -20]] as const) oval(g, '#ffd35c', x, y, 2.5);
  } else {
    box(g, dark, -20, -40, 16, 40, 4);
    box(g, dark, 4, -40, 16, 40, 4);
    box(g, main, -25, -106 + bob, 50, 72, 9);
    box(g, lite, -25, -106 + bob, 22, 72, 9);
    if (plate) box(g, '#c9d2e2', -31, -108 + bob, 18, 20, 8), box(g, '#c9d2e2', 13, -108 + bob, 18, 20, 8), box(g, '#ffd35c', -25, -50 + bob, 50, 6);
    else box(g, '#5b3520', -25, -54 + bob, 50, 8), oval(g, '#ffd35c', 0, -50 + bob, 5);
  }
  // head
  const hy = -132 + bob;
  oval(g, '#f2c79c', 0, hy, 25, 26);
  oval(g, '#222', 5, hy + 1, 3.4, sad ? 1.2 : 3.6);
  oval(g, '#222', 18, hy + 1, 3, sad ? 1.2 : 3.4);
  if (plate) box(g, '#8e9db8', -28, hy - 28, 56, 26, 12), box(g, '#c9d2e2', -28, hy - 8, 56, 6, 3), poly(g, '#e8503c', -6, hy - 26, 6, hy - 26, -14, hy - 54, -26, hy - 44);
  else if (robe) poly(g, '#4b2a85', -40, hy - 6, 40, hy - 6, 8, hy - 76, 26, hy - 66), box(g, '#ffd35c', -31, hy - 17, 62, 9, 4);
  else if (mantle) poly(g, '#2f5c38', -31, hy + 14, -30, hy - 18, -8, hy - 38, 22, hy - 28, 28, hy - 12, 10, hy - 14, -8, hy + 4, -14, hy + 26), line(g, '#8a6a42', 5, -14, hy - 32, -26, hy - 58, -38, hy - 62), line(g, '#8a6a42', 5, 8, hy - 34, 14, hy - 60, 26, hy - 66);
  else poly(g, '#5b3520', -30, hy - 8, 30, hy - 10, 22, hy - 30, -20, hy - 32), poly(g, '#6fbf5a', -18, hy - 28, -8, hy - 30, -30, hy - 56);
  // weapon arm
  at(g, 22, -92 + bob, () => {
    box(g, mix(main, '#ffffff', 0.1), -6, -7, 36, 14, 7);
    oval(g, '#f2c79c', 32, 0, 8);
    at(g, 32, 0, () => weapon(g, gear.main, t), 0.15 + swing * 1.5);
  }, -0.35 + swing * 0.9);
}
function weapon(g: G, id: string, t: number): void {
  if (id === 'sword') poly(g, '#dfe7f3', -5, -8, 5, -8, 4, -74, 0, -84, -4, -74), poly(g, '#aab8cf', 0, -8, 5, -8, 4, -74, 0, -84), box(g, '#ffd35c', -14, -10, 28, 6, 3), box(g, '#5a4030', -3, -5, 6, 18, 2);
  else if (id === 'daggers') for (const r of [-0.35, 0.35]) at(g, 0, 0, () => (poly(g, '#dfe7f3', -4, -6, 4, -6, 0, -42), box(g, '#3a2c44', -8, -8, 16, 5, 2)), r);
  else if (id === 'hammer') box(g, '#7a5232', -4, -84, 8, 104, 3), box(g, '#76829c', -26, -112, 52, 34, 6), box(g, '#a3aec6', -26, -112, 14, 34, 6);
  else if (id === 'wand') box(g, '#6b4a86', -3, -40, 6, 50, 3), oval(g, '#ffd35c', 0, -44, 8 + S(t * 5) * 1.5), oval(g, '#fff8d8', -2, -46, 3);
  else box(g, '#8a5a34', -4, -100, 8, 150, 4), oval(g, '#7ef0ff', 0, -108, 15), oval(g, '#ffffff', -5, -113, 4.5);
}

const eyes = (g: G, x1: number, x2: number, y: number, r: number, c = '#b01e2e'): void => {
  for (const x of [x1, x2]) oval(g, '#fff', x, y, r), oval(g, c, x - r * 0.3, y + 1, r * 0.5);
};

export function drawFoe(g: G, key: string, t: number, phase = 0): void {
  FOES[key]?.(g, t, phase);
}
const FOES: Record<string, (g: G, t: number, phase: number) => void> = {
  mossback: (g, t) => {
    const b = S(t * 1.6) * 3;
    box(g, '#5b7f45', -70, -62, 45, 62, 12), box(g, '#5b7f45', 28, -62, 45, 62, 12);
    oval(g, '#6f9a53', 0, -140 + b, 112, 105), oval(g, '#9cc27a', -8, -116 + b, 70, 68);
    for (const [x, y, r] of [[60, -210, 26], [84, -180, 20], [30, -226, 20]] as const) oval(g, '#4d7a3a', x, y + b, r, r * 0.6);
    oval(g, '#6f9a53', -8, -258 + b, 62, 56), oval(g, '#6f9a53', -66, -266 + b, 16, 24), oval(g, '#6f9a53', 50, -266 + b, 16, 24);
    eyes(g, -30, 10, -266 + b, 12), poly(g, '#31491f', -48, -288 + b, -12, -278 + b, -12, -284 + b, -46, -294 + b), poly(g, '#31491f', 30, -288 + b, -6, -278 + b, -6, -284 + b, 28, -294 + b);
    box(g, '#31491f', -38, -240 + b, 58, 10, 5), poly(g, '#fff', -32, -238 + b, -20, -238 + b, -26, -256 + b), poly(g, '#fff', 2, -238 + b, 14, -238 + b, 8, -256 + b);
    at(g, -112, -150 + b, () => (poly(g, '#8a5a34', -14, 30, 8, 34, 26, -140, -26, -146), oval(g, '#6b4326', 4, -90, 7), oval(g, '#6b4326', -8, -50, 5)), -0.28 + S(t * 1.6) * 0.04);
    oval(g, '#6f9a53', -106, -140 + b, 34, 66, 0.2), oval(g, '#6f9a53', 110, -150 + b, 32, 72, -0.2);
  },
  skitter: (g, t) => {
    const b = S(t * 3) * 3;
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const w = S(t * 4 + i * 1.7 + s) * 6;
      line(g, '#2b1a3a', 11, s * 30, -90 + b, s * (90 + i * 22), -170 + i * 22 + w, s * (110 + i * 30), 0);
    }
    oval(g, '#5b2f6e', 62, -128 + b, 92, 78), poly(g, '#e05a7a', 62, -178 + b, 84, -146 + b, 62, -128 + b, 40, -146 + b), poly(g, '#e05a7a', 62, -78 + b, 84, -110 + b, 62, -128 + b, 40, -110 + b);
    oval(g, '#6f3c86', -48, -104 + b, 58, 50);
    for (const [x, y, r] of [[-76, -122, 11], [-48, -130, 13], [-86, -100, 7], [-62, -106, 8], [-34, -112, 8], [-22, -128, 7], [-94, -114, 5], [-40, -94, 5]] as const) oval(g, '#ffe27a', x, y + b, r), oval(g, '#2b1a3a', x - 2, y + b, r * 0.45);
    poly(g, '#f3e6ff', -78, -72 + b, -66, -70 + b, -80, -44 + b), poly(g, '#f3e6ff', -48, -66 + b, -36, -68 + b, -46, -42 + b);
    poly(g, '#ffd35c', -84, -148 + b, -74, -176 + b, -62, -156 + b, -50, -184 + b, -38, -156 + b, -26, -176 + b, -16, -146 + b);
  },
  hollowplate: (g, t, phase) => {
    const b = S(t * 1.4) * 2;
    box(g, '#5f6d86', -48, -110, 36, 110, 8), box(g, '#5f6d86', 12, -110, 36, 110, 8), box(g, '#8796b0', -54, -14, 46, 14, 5), box(g, '#8796b0', 8, -14, 46, 14, 5);
    poly(g, '#7d8ca6', -72, -240 + b, 72, -240 + b, 54, -96 + b, -54, -96 + b), poly(g, '#a4b2ca', -72, -240 + b, 0, -240 + b, 0, -96 + b, -54, -96 + b);
    poly(g, '#8c2f3f', -18, -240 + b, 18, -240 + b, 26, -70 + b, 0, -84 + b, -26, -70 + b), oval(g, '#ffd35c', 0, -186 + b, 13);
    oval(g, '#a4b2ca', -82, -230 + b, 36, 30), oval(g, '#7d8ca6', 82, -230 + b, 36, 30);
    if (phase < 1) box(g, '#8796b0', -38, -316 + b, 76, 78, 20), box(g, '#1a2034', -34, -284 + b, 56, 12, 3), poly(g, '#8c2f3f', -4, -312 + b, 10, -312 + b, 58, -366 + b, 40, -376 + b), oval(g, '#7ef0ff', -22, -278 + b, 4), oval(g, '#7ef0ff', 6, -278 + b, 4);
    else oval(g, '#1a2034', 0, -240 + b, 34, 12), oval(g, '#7ef0ff', -14, -268 + b + S(t * 5) * 4, 7), oval(g, '#7ef0ff', 14, -268 + b + S(t * 5 + 1) * 4, 7);
    at(g, -108, -160 + b, () => (box(g, '#5a4030', -5, -40, 10, 100, 4), poly(g, '#dfe7f3', -14, -40, 14, -40, 8, -190, 0, -214, -8, -190), poly(g, '#aab8cf', 0, -40, 14, -40, 8, -190, 0, -214), box(g, '#ffd35c', -26, -46, 52, 10, 4)), -0.35 + S(t * 1.4) * 0.03);
    box(g, '#7d8ca6', -120, -214 + b, 30, 70, 12);
    at(g, 96, -140 + b, () => (poly(g, '#8c2f3f', -34, -60, 34, -60, 34, 10, 0, 56, -34, 10), poly(g, '#ffd35c', -6, -48, 6, -48, 6, 30, -6, 30), poly(g, '#ffd35c', -24, -20, 24, -20, 24, -8, -24, -8)));
  },
  vesper: (g, t, phase) => {
    const b = S(t * 1.8) * 8 - 26;
    for (let i = 0; i < 3; i++) oval(g, `rgba(120,240,220,${0.14 - i * 0.04})`, 0, -4, 70 + i * 24, 14 + i * 4);
    poly(g, '#26344a', -60, -210 + b, 60, -210 + b, 92, -30 + b, 60, -52 + b, 34, -16 + b, 4, -46 + b, -28, -14 + b, -56, -50 + b, -92, -26 + b), poly(g, '#34465f', -60, -210 + b, -6, -210 + b, -10, -40 + b, -28, -14 + b, -56, -50 + b, -92, -26 + b);
    poly(g, '#dbe7e4', -14, -206 + b, 14, -206 + b, 8, -130 + b, 0, -118 + b, -8, -130 + b), poly(g, '#8c2f5f', -12, -204 + b, 12, -204 + b, 5, -188 + b, 9, -168 + b, -9, -168 + b, -5, -188 + b);
    oval(g, '#e8ecdf', -2, -248 + b, 42, 44), box(g, '#e8ecdf', -26, -220 + b, 46, 22, 6);
    for (const x of [-22, 12]) oval(g, '#121a2a', x, -250 + b, 13, 15), oval(g, phase ? '#ff6ad5' : '#7dffe0', x - 2, -249 + b, 5 + S(t * 4) * 1);
    poly(g, '#121a2a', -7, -232 + b, 0, -232 + b, -4, -242 + b);
    for (let i = -20; i < 18; i += 8) line(g, '#121a2a', 2, i, -216 + b, i, -204 + b);
    box(g, '#26344a', -52, -296 + b, 100, 12, 5), box(g, '#26344a', -32, -346 + b, 60, 54, 4), box(g, '#8c2f5f', -32, -308 + b, 60, 10);
    for (const s of [-1, 1]) at(g, s * 96, -168 + b + S(t * 2 + s) * 6, () => (oval(g, '#e8ecdf', 0, 0, 12, 10), [-0.6, -0.2, 0.2, 0.6].forEach((a) => line(g, '#e8ecdf', 4, 0, 0, S(a) * 24, -22)), oval(g, phase ? '#ff6ad5' : '#7dffe0', 0, -34, 9 + S(t * 5) * 2)));
  },
  kilnheart: (g, t, phase) => {
    const b = S(t * 1.3) * 4;
    const glow = phase >= 2 ? '#ffd35c' : phase === 1 ? '#ff9a3c' : '#e0653a';
    const flap = S(t * 2.2) * 0.12;
    at(g, 40, -210 + b, () => (poly(g, '#7a2432', 0, 0, 60, -150, 190, -170, 150, -70, 170, -20, 100, -30, 80, 30), poly(g, '#99313f', 0, 0, 60, -150, 100, -30)), flap);
    line(g, '#8c2b38', 34, 90, -50, 170, -20, 214, -60), poly(g, '#ffb35a', 200, -70, 232, -66, 226, -104);
    box(g, '#7a2432', -46, -70, 42, 70, 12), box(g, '#7a2432', 56, -76, 50, 76, 14), box(g, '#f3e8cf', -52, -10, 12, 10, 3), box(g, '#f3e8cf', -36, -10, 12, 10, 3), box(g, '#f3e8cf', 58, -10, 12, 10, 3);
    oval(g, '#a8323f', 24, -128 + b, 112, 88), oval(g, '#e8b06a', -14, -112 + b, 64, 66);
    for (let i = 0; i < 4; i++) box(g, i % 2 ? '#d99a55' : glow, -66 + i * 3, -152 + b + i * 24, 96 - i * 6, 9, 4);
    line(g, '#a8323f', 58, -44, -176 + b, -76, -240 + b, -100, -282 + b), line(g, '#e8b06a', 20, -62, -170 + b, -98, -238 + b);
    for (let i = 0; i < 5; i++) poly(g, '#ffb35a', -58 + i * 34, -262 + b + i * 22, -36 + i * 34, -254 + b + i * 22, -34 + i * 34, -288 + b + i * 24);
    oval(g, '#a8323f', -118, -306 + b, 50, 40), poly(g, '#a8323f', -126, -334 + b, -206, -304 + b, -208, -284 + b, -120, -268 + b), poly(g, '#7a2432', -200, -284 + b, -120, -280 + b, -124, -262 + b, -186, -270 + b);
    for (let i = 0; i < 4; i++) poly(g, '#fff', -196 + i * 16, -286 + b, -186 + i * 16, -286 + b, -191 + i * 16, -274 + b);
    oval(g, '#ffe27a', -132, -316 + b, 11, 9), oval(g, '#241018', -135, -316 + b, 3.4, 8), oval(g, '#241018', -198, -300 + b, 3);
    poly(g, '#f3e8cf', -104, -338 + b, -86, -334 + b, -52, -388 + b), poly(g, '#f3e8cf', -84, -328 + b, -70, -318 + b, -30, -356 + b);
    at(g, 10, -190 + b, () => (poly(g, '#99313f', 0, 0, -20, -160, 90, -220, 84, -120, 124, -80, 66, -60, 60, 10), poly(g, '#b8424f', 0, 0, -20, -160, 40, -90)), -flap * 1.4);
    if (phase >= 1) for (let i = 0; i < 3; i++) oval(g, `rgba(255,${150 + i * 30},80,.7)`, -205 - ((t * 40 + i * 20) % 60), -296 + b - ((t * 30 + i * 20) % 50), 5 - i);
  },
  dummy: (g, t) => {
    const b = S(t * 1.2) * 0.02;
    box(g, '#7a5232', -7, -120, 14, 120, 3), box(g, '#7a5232', -46, -8, 92, 10, 4);
    at(g, 0, -100, () => (box(g, '#c9a66b', -44, -120, 88, 130, 24), box(g, '#b48d52', 6, -120, 38, 130, 20), line(g, '#7a5232', 13, -84, -78, 84, -78), oval(g, '#e6cfa0', 0, -150, 36), line(g, '#5a4030', 3, -18, -160, -8, -150), line(g, '#5a4030', 3, -8, -160, -18, -150), line(g, '#5a4030', 3, 8, -160, 18, -150), line(g, '#5a4030', 3, 18, -160, 8, -150), arc(g, '#5a4030', 3, 0, -142, 12, 0.3, 2.8), oval(g, '#e8503c', 0, -58, 26), oval(g, '#fff', 0, -58, 17), oval(g, '#e8503c', 0, -58, 8)), b);
  },
  toadling: (g, t) => {
    const b = Math.abs(S(t * 3)) * 6;
    oval(g, '#4d7a3a', -20, -8, 16, 9), oval(g, '#4d7a3a', 20, -8, 16, 9), oval(g, '#6fa84f', 0, -28 - b, 34, 27), oval(g, '#c6dfa0', -4, -20 - b, 22, 16), oval(g, '#6fa84f', -14, -54 - b, 11), oval(g, '#6fa84f', 12, -54 - b, 11), eyes(g, -15, 11, -55 - b, 7, '#222'), line(g, '#31491f', 3, -20, -32 - b, 10, -31 - b);
  },
  spiderling: (g, t) => {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) line(g, '#2b1a3a', 4, s * 8, -20, s * (26 + i * 6), -36 + i * 8 + S(t * 9 + i) * 4, s * (30 + i * 8), 0);
    oval(g, '#6f3c86', 6, -24, 22, 19), oval(g, '#8a52a3', -14, -22, 14, 13), eyes(g, -20, -10, -25, 4.5, '#222'), oval(g, '#e05a7a', 10, -30, 5);
  },
  squire: (g, t) => {
    const b = S(t * 3) * 2;
    box(g, '#4d5b77', -16, -34, 13, 34, 4), box(g, '#4d5b77', 3, -34, 13, 34, 4), box(g, '#8c2f3f', -21, -78 + b, 42, 48, 8), oval(g, '#f2c79c', 0, -92 + b, 17), box(g, '#a4b2ca', -20, -112 + b, 40, 18, 8), oval(g, '#222', -9, -91 + b, 2.4), oval(g, '#222', 1, -91 + b, 2.4), at(g, -26, -54 + b, () => (box(g, '#7a5232', -2, -50, 5, 84, 2), poly(g, '#dfe7f3', -7, -50, 8, -50, 0, -74)), -0.3);
  },
  skeleton: (g, t) => {
    const b = S(t * 4) * 2;
    line(g, '#dfe3d2', 7, -8, 0, -6, -34, 0, -44), line(g, '#dfe3d2', 7, 10, 0, 8, -34, 0, -44), line(g, '#dfe3d2', 7, 0, -44, 0, -84 + b);
    for (let i = 0; i < 3; i++) line(g, '#dfe3d2', 5, -14, -78 + i * 11 + b, 14, -78 + i * 11 + b);
    line(g, '#dfe3d2', 6, -12, -82 + b, -30, -60 + b, -38, -86 + b), line(g, '#c3c8b3', 6, 12, -82 + b, 26, -58), oval(g, '#eef1e4', -2, -104 + b, 19, 20), box(g, '#eef1e4', -13, -92 + b, 22, 12, 3), oval(g, '#1a2034', -9, -105 + b, 5), oval(g, '#1a2034', 4, -105 + b, 5), line(g, '#c3c8b3', 9, -38, -86 + b, -48, -122 + b);
  },
  whelp: (g, t) => {
    const f = S(t * 9) * 0.5, b = S(t * 3) * 6;
    at(g, 8, -52 + b, () => poly(g, '#c2495a', 0, 0, 16, -46, 60, -42, 40, -8), f), oval(g, '#d1606a', 0, -40 + b, 28, 21), oval(g, '#ffd9a0', -6, -34 + b, 17, 13), oval(g, '#d1606a', -26, -62 + b, 18, 16), poly(g, '#d1606a', -34, -72 + b, -56, -58 + b, -34, -50 + b), oval(g, '#fff', -28, -66 + b, 6), oval(g, '#222', -30, -66 + b, 3), poly(g, '#ffb35a', -24, -76 + b, -14, -74 + b, -12, -90 + b), line(g, '#d1606a', 8, 22, -34 + b, 44, -30 + b, 52, -44 + b), at(g, -2, -50 + b, () => poly(g, '#e07a84', 0, 0, 4, -48, 46, -52, 34, -10), -f);
  },
};
export const FOE_SIZE: Record<string, number> = { mossback: 330, skitter: 220, hollowplate: 380, vesper: 380, kilnheart: 400, dummy: 290, toadling: 75, spiderling: 55, squire: 130, skeleton: 135, whelp: 110 };

/** Your summoned creatures: ten body plans in 41 color sets. */
export function drawSummon(g: G, el: ElId | 'plain', t: number, lvl: number): void {
  const def = el === 'plain' ? null : ELEMENT[el];
  const a = def?.look.a ?? '#c86b5a', b = def?.look.b ?? '#f3d3b0';
  const body: SummonBody = def?.summon.body ?? 'blob';
  const s = 0.85 + lvl * 0.16;
  at(g, 0, 0, () => BODIES[body](g, t, a, b, mix(a, '#000000', 0.35)), 0, s);
}
const eye = (g: G, x: number, y: number, r: number): void => {
  oval(g, '#fff', x, y, r), oval(g, '#1a1a2a', x + r * 0.3, y, r * 0.55);
};
const BODIES: Record<SummonBody, (g: G, t: number, a: string, b: string, d: string) => void> = {
  blob: (g, t, a, b, d) => {
    const q = S(t * 4) * 4;
    oval(g, a, 0, -28 - q / 2, 30 - q / 2, 28 + q / 2), oval(g, b, -6, -36, 13, 10), poly(g, a, -14, -50, 6, -54, -8, -76 - q), eye(g, 6, -30, 7), eye(g, 20, -30, 6), line(g, d, 3, 6, -16, 18, -16);
  },
  beast: (g, t, a, b, d) => {
    const w = S(t * 6) * 4;
    for (const [x, k] of [[-28, 1], [-14, -1], [12, 1], [26, -1]] as const) box(g, d, x - 5 + w * k * 0.4, -22, 10, 22, 4);
    line(g, a, 9, -34, -40, -52, -58 + w), oval(g, a, 0, -38, 38, 21), oval(g, b, -2, -31, 26, 11), oval(g, a, 34, -56, 20, 18), poly(g, d, 22, -68, 32, -72, 22, -90), poly(g, d, 38, -72, 48, -68, 48, -88), eye(g, 40, -58, 5), oval(g, d, 53, -52, 4);
  },
  bird: (g, t, a, b, d) => {
    const f = S(t * 8) * 0.5, y = -58 + S(t * 3) * 5;
    at(g, -4, y, () => poly(g, d, 0, 0, -48, -34, -34, 8), f), oval(g, a, 0, y, 26, 19), oval(g, b, 4, y + 5, 16, 10), oval(g, a, 22, y - 17, 13), poly(g, '#ffb33c', 32, y - 20, 50, y - 14, 32, y - 9), eye(g, 25, y - 20, 4.5), at(g, -2, y - 4, () => poly(g, b, 0, 0, -44, -40, -26, 6), -f), poly(g, d, -24, y, -50, y + 6, -26, y + 10);
  },
  golem: (g, t, a, b, d) => {
    const k = S(t * 2) * 2;
    box(g, d, -24, -26, 20, 26, 4), box(g, d, 6, -26, 20, 26, 4), box(g, a, -34, -82 + k, 68, 60, 12), box(g, b, -26, -76 + k, 24, 18, 5), box(g, a, -18, -110 + k, 38, 32, 8), eye(g, 4, -96 + k, 5), eye(g, 15, -96 + k, 5), box(g, d, -50, -78 + k, 18, 48, 8), box(g, d, 32, -78 + k, 18, 48, 8);
  },
  ghost: (g, t, a, b) => {
    const y = S(t * 2.5) * 6 - 20;
    g.globalAlpha *= 0.88;
    poly(g, a, -26, -58 + y, 26, -58 + y, 32, 8 + y, 18, -4 + y, 8, 10 + y, -4, -4 + y, -16, 10 + y, -32, 0 + y), oval(g, a, 0, -58 + y, 26, 26), oval(g, b, -9, -66 + y, 9, 7), eye(g, 4, -56 + y, 6), eye(g, 18, -56 + y, 5.5);
  },
  snake: (g, t, a, b, d) => {
    const w = (i: number): number => S(t * 4 + i) * 5;
    line(g, d, 16, -48, -8 + w(0) * 0.4, -26, -18, -4, -8, 12, -24 + w(1) * 0.5, 14, -58), line(g, a, 11, -48, -10 + w(0) * 0.4, -26, -20, -4, -10, 12, -26 + w(1) * 0.5, 14, -58), oval(g, a, 22, -66, 18, 13), poly(g, b, 4, -72, 14, -78, 0, -92), eye(g, 28, -69, 5), line(g, '#e8506a', 2, 39, -62, 50, -60 + w(2) * 0.4);
  },
  bug: (g, t, a, b, d) => {
    for (let i = 0; i < 3; i++) line(g, d, 4, -14 + i * 14, -20, -20 + i * 17 + S(t * 10 + i) * 3, 0);
    const f = S(t * 16) * 0.2;
    oval(g, d, 24, -34, 14), at(g, -6, -40, () => oval(g, b, -6, -14, 30, 11), -0.5 + f), oval(g, a, -4, -32, 31, 20), line(g, d, 3, -4, -52, -4, -13), eye(g, 28, -37, 5), line(g, d, 3, 28, -46, 38, -62), line(g, d, 3, 22, -46, 24, -64), oval(g, b, 38, -63, 4), oval(g, b, 24, -65, 4);
  },
  plant: (g, t, a, b, d) => {
    const w = S(t * 2) * 0.08;
    line(g, d, 6, -8, -20, -18, 0), line(g, d, 6, 8, -20, 16, 0), box(g, d, -18, -58, 36, 42, 12), at(g, 0, -58, () => (([-1.1, -0.55, 0, 0.55, 1.1] as const).forEach((r, i) => at(g, 0, 0, () => poly(g, i % 2 ? b : a, -10, 0, 10, 0, 0, -44), r)), oval(g, a, 0, -12, 22, 18)), w), eye(g, 4, -70, 5), eye(g, 15, -70, 5), line(g, a, 7, -18, -42, -36, -54), line(g, a, 7, 18, -42, 34, -50);
  },
  knight: (g, t, a, b, d) => {
    const k = S(t * 2.4) * 2;
    box(g, d, -16, -32, 13, 32, 4), box(g, d, 4, -32, 13, 32, 4), box(g, a, -22, -76 + k, 44, 48, 9), poly(g, b, -4, -72 + k, 8, -72 + k, 2, -34 + k), box(g, a, -17, -106 + k, 36, 32, 11), box(g, '#1a1a2a', -4, -95 + k, 24, 7, 2), poly(g, b, -6, -104 + k, 4, -106 + k, -20, -128 + k), at(g, 30, -56 + k, () => (poly(g, '#eef3fb', -4, 0, 5, 0, 3, -52, 0, -60), box(g, b, -11, -2, 22, 6, 3)), 0.35), box(g, a, 14, -68 + k, 20, 12, 6);
  },
  fish: (g, t, a, b, d) => {
    const y = -58 + S(t * 2.4) * 7, w = S(t * 7) * 8;
    poly(g, d, -26, y, -54, y - 18 + w, -48, y, -54, y + 18 + w), oval(g, a, 0, y, 35, 22), oval(g, b, 2, y + 8, 26, 10), poly(g, d, -8, y - 18, 12, y - 20, -6, y - 38), poly(g, b, 0, y + 6, -14, y + 24 + w * 0.4, 8, y + 14), eye(g, 20, y - 5, 6), arc(g, d, 3, 26, y + 6, 5, 0.2, 1.9);
  },
};

/** Turrets, walls, traps and altars, tinted by element. */
export function drawBuild(g: G, kind: string, el: ElId | 'plain', t: number): void {
  const look = el === 'plain' ? { a: '#9fb2c8', b: '#e8eefb' } : ELEMENT[el].look;
  const d = mix(look.a, '#101426', 0.45);
  if (kind === 'turret') box(g, d, -24, -14, 48, 14, 4), poly(g, '#5a6684', -14, -14, 14, -14, 9, -54, -9, -54), at(g, 0, -62, () => (box(g, look.a, -20, -15, 44, 30, 12), box(g, d, 18, -8, 26, 16, 5), oval(g, look.b, -2, 0, 9)), -0.08 + S(t * 2) * 0.06);
  else if (kind === 'wall') for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) box(g, (r + c) % 2 ? look.a : d, -28 + c * 28 + (r % 2 ? 4 : -4), -26 - r * 26, 26, 24, 4);
  else if (kind === 'trap') oval(g, d, 0, -4, 36, 10), oval(g, look.a, 0, -7, 26, 7), [-20, -7, 7, 20].forEach((x) => poly(g, look.b, x - 5, -7, x + 5, -7, x, -22 - S(t * 3 + x) * 2));
  else if (kind === 'altar') box(g, d, -34, -12, 68, 12, 3), box(g, '#6b7694', -24, -44, 48, 34, 3), box(g, '#8b97b5', -32, -54, 64, 12, 4), oval(g, look.a, 0, -80 + S(t * 2.5) * 5, 14), oval(g, look.b, -4, -85 + S(t * 2.5) * 5, 5);
}
