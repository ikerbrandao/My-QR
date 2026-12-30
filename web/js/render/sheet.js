// Arruma cópias de um QR, ou uma lista deles, numa folha A4 para recortar.
export const PAPER = { w: 21, h: 29.7 };
export const STICKERS = [3, 4, 5, 7, 9]; // largura de cada um, em centímetros
const EDGE = 1; // a maioria das impressoras não chega até a borda
const GAP = 0.5;

/** Quantos cabem e onde, para adesivos de `size` cm de largura e altura `size * ratio`. */
export function plan(size, ratio) {
  const [w, h] = [size, size * ratio];
  const cols = Math.max(1, Math.floor((PAPER.w - 2 * EDGE + GAP) / (w + GAP)));
  const rows = Math.max(1, Math.floor((PAPER.h - 2 * EDGE + GAP) / (h + GAP)));
  const left = (PAPER.w - cols * w - (cols - 1) * GAP) / 2;
  const top = (PAPER.h - rows * h - (rows - 1) * GAP) / 2;
  const spots = Array.from({ length: cols * rows }, (_, i) => ({ x: left + (i % cols) * (w + GAP), y: top + Math.floor(i / cols) * (h + GAP) }));
  return { w, h, cols, rows, spots, each: cols * rows };
}

/** Traços nos cantos, por fora do adesivo. */
function cutMarks({ x, y }, w, h) {
  const [near, far] = [0.05, 0.2];
  return [[x, -1], [x + w, 1]].flatMap(([cx, sx]) => [[y, -1], [y + h, 1]].flatMap(([cy, sy]) => [
    [cx + sx * near, cy, cx + sx * far, cy], [cx, cy + sy * near, cx, cy + sy * far],
  ]));
}

/** Uma cena só enche a folha de cópias; várias saem uma de cada, em quantas folhas precisar. */
export function sheets(scenes, size) {
  const ratio = Math.max(...scenes.map((s) => s.h / s.w));
  const p = plan(size, ratio);
  const all = scenes.length === 1 ? Array(p.each).fill(scenes[0]) : scenes;
  const pages = [];
  for (let i = 0; i < all.length; i += p.each) {
    const stamps = all.slice(i, i + p.each).map((scene, j) => ({ scene, ...p.spots[j], w: p.w }));
    pages.push({ stamps, cuts: stamps.flatMap((s) => cutMarks(s, p.w, (p.w * s.scene.h) / s.scene.w)) });
  }
  return { pages, total: all.length, ...p };
}
