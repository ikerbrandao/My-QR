import { bounds, move } from './path.js';

export const FONTS = {
  gabarito: 'Gabarito', montserrat: 'Montserrat', oswald: 'Oswald', 'bebas-neue': 'Bebas Neue',
  'archivo-black': 'Archivo Black', 'roboto-slab': 'Roboto Slab', 'playfair-display': 'Playfair Display',
  'abril-fatface': 'Abril Fatface', lobster: 'Lobster', pacifico: 'Pacifico', caveat: 'Caveat',
  'permanent-marker': 'Permanent Marker', 'special-elite': 'Special Elite',
};

/** Transforma a frase em contornos, centrados em (0,0) e no maior tamanho que cabe. */
export function textPath(font, text, maxW, maxH, scale = 1) {
  const clean = text.trim();
  if (!clean || !font) return null;
  const path = [];
  let [x, y] = [0, 0];
  for (const c of font.getPath(clean, 0, 0, 100).commands) {
    if (c.type === 'Q') {
      path.push(['C', x + (2 / 3) * (c.x1 - x), y + (2 / 3) * (c.y1 - y), c.x + (2 / 3) * (c.x1 - c.x), c.y + (2 / 3) * (c.y1 - c.y), c.x, c.y]);
    } else if (c.type === 'C') path.push(['C', c.x1, c.y1, c.x2, c.y2, c.x, c.y]);
    else if (c.type === 'Z') path.push(['Z']);
    else path.push([c.type, c.x, c.y]);
    if (c.type !== 'Z') [x, y] = [c.x, c.y];
  }
  if (!path.length) return null;
  const b = bounds(path);
  // A altura de referência é a da fonte, não a da frase: "ação" e "AÇÃO" saem
  // no mesmo corpo e a frase não pula de tamanho enquanto a pessoa digita.
  const cap = bounds(font.getPath('HÁ', 0, 0, 100).commands.filter((c) => c.type !== 'Z').map((c) => ['L', c.x, c.y])).h;
  const k = Math.min(maxW / b.w, maxH / Math.max(cap * 0.86, b.h * 0.82)) * scale;
  return move(move(path, -(b.x + b.w / 2), -(b.y + b.h / 2)), 0, 0, k);
}
