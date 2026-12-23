// Flat-shape drawing helpers. Everything in the game is drawn from these: solid colors, no outlines.
export type G = CanvasRenderingContext2D;
export const poly = (g: G, c: string, ...p: number[]): void => {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.closePath();
  g.fill();
};
export const oval = (g: G, c: string, x: number, y: number, rx: number, ry = rx, rot = 0): void => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, 7);
  g.fill();
};
export const box = (g: G, c: string, x: number, y: number, w: number, h: number, r = 0): void => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
export const line = (g: G, c: string, w: number, ...p: number[]): void => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.stroke();
};
export const arc = (g: G, c: string, w: number, x: number, y: number, r: number, a: number, b: number): void => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y, Math.max(0, r), a, b);
  g.stroke();
};
export const at = (g: G, x: number, y: number, fn: () => void, rot = 0, sx = 1, sy = sx): void => {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (sx !== 1 || sy !== 1) g.scale(sx, sy);
  fn();
  g.restore();
};
/** Mixes two hex colors. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
