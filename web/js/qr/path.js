// Um caminho é uma lista de comandos absolutos: ['M',x,y] ['L',x,y] ['C',…] ['Z'].
// A mesma lista alimenta SVG, canvas e PDF, então os três saem idênticos.

const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const K = 0.5522847498; // aproximação de um quarto de círculo por Bézier

export const poly = (pts) => [...pts.map(([x, y], i) => [i ? 'L' : 'M', x, y]), ['Z']];

export const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

/** Retângulo com raio por canto: [cima-esq, cima-dir, baixo-dir, baixo-esq]. */
export function rrect(x, y, w, h, r) {
  const max = Math.min(w, h) / 2;
  const [a, b, c, d] = (Array.isArray(r) ? r : [r, r, r, r]).map((v) => Math.min(v, max));
  const X = x + w;
  const Y = y + h;
  const k = 1 - K;
  const p = [['M', x + a, y], ['L', X - b, y]];
  if (b) p.push(['C', X - b * k, y, X, y + b * k, X, y + b]);
  p.push(['L', X, Y - c]);
  if (c) p.push(['C', X, Y - c * k, X - c * k, Y, X - c, Y]);
  p.push(['L', x + d, Y]);
  if (d) p.push(['C', x + d * k, Y, x, Y - d * k, x, Y - d]);
  p.push(['L', x, y + a]);
  if (a) p.push(['C', x, y + a * k, x + a * k, y, x + a, y]);
  p.push(['Z']);
  return p;
}

export const circle = (cx, cy, r) => rrect(cx - r, cy - r, r * 2, r * 2, r);

/** Retângulo com cantos cortados em 45°. */
export const bevel = (x, y, w, h, c) => poly([
  [x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c],
  [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c],
]);

/** Contorno fechado e suave passando por todos os pontos. */
export function smooth(pts, tension = 1 / 6) {
  const n = pts.length;
  const at = (i) => pts[(i + n) % n];
  const p = [['M', ...pts[0]]];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    p.push(['C',
      p1[0] + (p2[0] - p0[0]) * tension, p1[1] + (p2[1] - p0[1]) * tension,
      p2[0] - (p3[0] - p1[0]) * tension, p2[1] - (p3[1] - p1[1]) * tension,
      p2[0], p2[1]]);
  }
  p.push(['Z']);
  return p;
}

/** Curva fechada definida pelo raio em função do ângulo. */
export const polar = (fn, steps = 96) => smooth(Array.from({ length: steps }, (_, i) => {
  const t = (i / steps) * Math.PI * 2;
  const r = fn(t);
  return [Math.sin(t) * r, -Math.cos(t) * r];
}));

export const map = (path, fn) => path.map(([c, ...n]) => {
  const out = [c];
  for (let i = 0; i < n.length; i += 2) out.push(...fn(n[i], n[i + 1]));
  return out;
});
export const move = (path, dx, dy, sx = 1, sy = sx) => map(path, (x, y) => [x * sx + dx, y * sy + dy]);
export const rotate = (path, a) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return map(path, (x, y) => [x * c - y * s, x * s + y * c]);
};

export function bounds(path) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [, ...n] of path) {
    for (let i = 0; i < n.length; i += 2) {
      x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]);
      y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Lê os caminhos já normalizados de icons.js (só M/L/C/Z absolutos). */
export const parse = (d) => [...d.matchAll(/([MLCZ])([^MLCZ]*)/gi)]
  .map(([, c, n]) => [c.toUpperCase(), ...(n.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number)]);

const num = (v) => String(Math.round(v * 1000) / 1000);
export const toD = (path) => path.map(([c, ...n]) => c + n.map(num).join(' ')).join('');

/**
 * Contorna as áreas preenchidas de uma grade e devolve um laço por contorno.
 * Cada vértice diz se o canto é convexo e para onde ele aponta. Módulos que só
 * se encostam pela diagonal ficam separados.
 */
export function outline(on, n) {
  const edges = new Set(); // arestas com a área cheia à direita de quem caminha
  const key = (x, y, d) => (y * (n + 1) + x) * 4 + d;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) edges.add(key(x, y, 0));
      if (!on(x + 1, y)) edges.add(key(x + 1, y, 1));
      if (!on(x, y + 1)) edges.add(key(x + 1, y + 1, 2));
      if (!on(x - 1, y)) edges.add(key(x, y + 1, 3));
    }
  }
  const seen = new Set();
  const loops = [];
  for (const start of edges) {
    if (seen.has(start)) continue;
    const loop = [];
    let k = start;
    while (!seen.has(k)) {
      seen.add(k);
      const d = k % 4;
      const v = (k - d) / 4;
      const x = (v % (n + 1)) + DIR[d][0];
      const y = Math.floor(v / (n + 1)) + DIR[d][1];
      const right = (d + 1) % 4;
      // Virar à direita primeiro mantém separados os módulos em diagonal.
      const to = edges.has(key(x, y, right)) ? right : edges.has(key(x, y, d)) ? d : (d + 3) % 4;
      if (to !== d) loop.push({ x, y, from: d, to, convex: to === right });
      k = key(x, y, to);
    }
    loops.push(loop);
  }
  return loops;
}

/** Marca as pontas: arestas de um módulo com os dois cantos para fora. */
function markTips(loop) {
  const n = loop.length;
  const tips = loop.map((v, i) => {
    const w = loop[(i + 1) % n];
    return v.convex && w.convex && Math.abs(v.x - w.x) + Math.abs(v.y - w.y) === 1;
  });
  const alone = n === 4 && tips.every(Boolean);
  const out = loop.map((v, i) => ({ ...v, alone, opens: tips[i], closes: tips[(i + n - 1) % n] }));
  // Nunca começar no meio de uma ponta.
  while (!alone && out[0].closes) out.push(out.shift());
  return out;
}

/**
 * Desenha os laços de `outline`; `corner(v)` devolve [raio, 'round' | 'cut'].
 * `tip`, se houver, redesenha as pontas: recebe P(u, s), com u de 0 a 1 ao longo
 * da ponta e s para dentro do módulo, e devolve os comandos.
 */
export function drawLoops(loops, corner, tip = null) {
  const path = [];
  for (const loop of loops) {
    let first = true;
    const add = ([c, ...n]) => {
      path.push([first ? 'M' : c, ...n]);
      first = false;
    };
    for (const v of markTips(loop)) {
      const [fx, fy] = DIR[v.from];
      const [tx, ty] = DIR[v.to];
      if (tip && !v.alone && v.closes) continue;
      if (tip && !v.alone && v.opens) {
        tip((u, s) => [v.x + tx * u - fx * s, v.y + ty * u - fy * s]).forEach(add);
        continue;
      }
      const [r, kind = 'round'] = corner(v);
      if (!r) {
        add(['L', v.x, v.y]);
        continue;
      }
      add(['L', v.x - fx * r, v.y - fy * r]);
      const end = [v.x + tx * r, v.y + ty * r];
      const k = r * (1 - K);
      add(kind === 'cut' ? ['L', ...end] : ['C', v.x - fx * k, v.y - fy * k, v.x + tx * k, v.y + ty * k, ...end]);
    }
    path.push(['Z']);
  }
  return path;
}
