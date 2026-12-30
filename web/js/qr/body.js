import { bevel, circle, drawLoops, map, move, outline, poly, polar, rect, rotate, rrect } from './path.js';

// Formas unitárias centradas em (0,0), feitas para um módulo de lado 1.
const ngon = (sides, r, turn = 0) => poly(Array.from({ length: sides }, (_, i) => {
  const t = turn + (i / sides) * Math.PI * 2;
  return [Math.sin(t) * r, -Math.cos(t) * r];
}));

export const star = (r, inner, points = 5) => poly(Array.from({ length: points * 2 }, (_, i) => {
  const t = (i / points) * Math.PI;
  const q = i % 2 ? inner : r;
  return [Math.sin(t) * q, -Math.cos(t) * q];
}));

export const plus = (r, arm) => poly([
  [-arm, -r], [arm, -r], [arm, -arm], [r, -arm], [r, arm], [arm, arm],
  [arm, r], [-arm, r], [-arm, arm], [-r, arm], [-r, -arm], [-arm, -arm],
]);

/** Coração com largura 2r, centrado na caixa. */
export const heart = (r) => map([
  ['M', 0, 0.92], ['C', -0.35, 0.62, -1, 0.25, -1, -0.32],
  ['C', -1, -0.72, -0.72, -0.92, -0.48, -0.92], ['C', -0.24, -0.92, -0.08, -0.8, 0, -0.62],
  ['C', 0.08, -0.8, 0.24, -0.92, 0.48, -0.92], ['C', 0.72, -0.92, 1, -0.72, 1, -0.32],
  ['C', 1, 0.25, 0.35, 0.62, 0, 0.92], ['Z'],
], (x, y) => [x * r, y * r]);

/** Quatro pétalas nas diagonais, com vinco no meio de cada lado. */
export const flower = (r, depth = 0.3) =>
  polar((t) => r * (1 - depth + depth * Math.sqrt(Math.abs(Math.sin(2 * t)))), 96);

export const hexagon = (r) => ngon(6, r);
export const diamond = (r) => ngon(4, r);

// Variação de tamanho estável: o mesmo módulo recebe sempre o mesmo valor.
const noise = (x, y) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const each = (shape) => (on, n) => {
  const path = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (on(x, y)) for (const c of shape(x + 0.5, y + 0.5, x, y)) path.push(c);
    }
  }
  return path;
};
const stamp = (unit) => each((cx, cy) => move(unit, cx, cy));
const traced = (corner, tip) => (on, n) => drawLoops(outline(on, n), corner, tip);

/** Junta vizinhos de uma linha (ou coluna) numa barra só. */
const bars = (vertical, thick, ends) => (on, n) => {
  const at = vertical ? (i, j) => on(i, j) : (i, j) => on(j, i);
  const path = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (!at(i, j)) continue;
      const start = j;
      while (j + 1 < n && at(i, j + 1)) j++;
      const [a, len] = [i + (1 - thick) / 2, j + 1 - start];
      path.push(...(vertical ? rrect(a, start, thick, len, ends) : rrect(start, a, len, thick, ends)));
    }
  }
  return path;
};

// from/to dos cantos convexos: 3→0 cima-esq, 0→1 cima-dir, 1→2 baixo-dir, 2→3 baixo-esq.
const leafCorner = (v) => (v.convex && (v.to === 1 || v.to === 3) ? [0.5] : [0]);
const lensCorner = (v) => {
  if (!v.convex || v.to === 0 || v.to === 2) return [0];
  return [v.opens || v.closes ? 0.94 : 0.4];
};

const swallowtail = (P) => [['L', ...P(0, 0)], ['L', ...P(0.5, 0.36)], ['L', ...P(1, 0)]];
const wave = (P) => [
  ['L', ...P(0, 0.95)], ['C', ...P(0, 0.4), ...P(0.45, 0), ...P(1, 0)],
  ['C', ...P(0.74, 0.12), ...P(0.74, 0.44), ...P(1, 0.62)],
];

export const BODY = {
  quadrado: { label: 'Quadrado', draw: traced(() => [0]) },
  arredondado: { label: 'Arredondado', draw: traced((v) => [v.convex ? 0.5 : 0]) },
  fluido: { label: 'Fluido', draw: traced(() => [0.5]) },
  suave: { label: 'Quinas suaves', draw: traced((v) => [v.convex ? 0.25 : 0]) },
  chanfrado: { label: 'Chanfrado', draw: traced((v) => [v.convex ? 0.5 : 0, 'cut']) },
  folha: { label: 'Folha', draw: traced(leafCorner) },
  elipse: { label: 'Elipse', draw: traced(lensCorner) },
  bandeirola: { label: 'Bandeirola', draw: traced(() => [0], swallowtail) },
  onda: { label: 'Onda', draw: traced((v) => [v.convex ? 0.5 : 0], wave) },
  pontos: { label: 'Pontos', draw: stamp(circle(0, 0, 0.5)) },
  bolhas: { label: 'Bolhas', draw: each((cx, cy, x, y) => circle(cx, cy, 0.36 + noise(x, y) * 0.16)) },
  azulejo: { label: 'Azulejo', draw: stamp(rect(-0.44, -0.44, 0.88, 0.88)) },
  mosaico: { label: 'Mosaico', draw: each((cx, cy, x, y) => { const s = 0.36 + noise(x, y) * 0.14; return rect(cx - s, cy - s, s * 2, s * 2); }) },
  linhas: { label: 'Linhas deitadas', draw: bars(false, 0.82, 0.41) },
  colunas: { label: 'Linhas em pé', draw: bars(true, 0.82, 0.41) },
  petalas: { label: 'Pétalas', draw: stamp(rrect(-0.49, -0.49, 0.98, 0.98, [0.49, 0, 0.49, 0])) },
  losango: { label: 'Losango', draw: stamp(diamond(0.64)) },
  hexagono: { label: 'Hexágono', draw: stamp(hexagon(0.54)) },
  estrela: { label: 'Estrela', draw: stamp(star(0.66, 0.34)) },
  brilho: { label: 'Brilho', draw: stamp(star(0.7, 0.32, 4)) },
  cruz: { label: 'Cruz', draw: stamp(plus(0.5, 0.21)) },
  xis: { label: 'Xis', draw: stamp(rotate(plus(0.6, 0.2), Math.PI / 4)) },
  coracao: { label: 'Coração', draw: stamp(heart(0.54)) },
  flor: { label: 'Flor', draw: stamp(flower(0.6, 0.36)) },
  retalho: { label: 'Retalho', draw: each((cx, cy, x, y) => move(rotate(bevel(-0.46, -0.46, 0.92, 0.92, 0.08), (noise(x, y) - 0.5) * 0.45), cx, cy)) },
};
