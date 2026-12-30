// Imprime uma arte na foto de um produto. Cada produto foi fotografado duas vezes, por
// scripts/produtos: com papel preto (a `sombra`) e com papel branco. A diferença é a `luz`
// que o papel devolve, então uma tinta de cor c aparece como sombra + c × luz.

const TO_LIGHT = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const FINE = 4095;
const TO_SCREEN = Uint8ClampedArray.from({ length: FINE + 1 }, (_, i) => { const c = i / FINE; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); });
const show = (v) => TO_SCREEN[v >= 1 ? FINE : (v * FINE + 0.5) | 0];
const BLEED = 1.5; // pixels de arte além da borda, para o contorno suave da foto não mostrar papel

/** Empurra a borda da malha para fora; a arte da borda se repete ali. */
function bleed(rows, w, h) {
  const px = rows.map((r) => r.map(([x, y]) => [x * w, y * h]));
  const out = ([x, y], [ix, iy]) => { const d = Math.hypot(x - ix, y - iy) || 1; return [x + ((x - ix) / d) * BLEED, y + ((y - iy) / d) * BLEED]; };
  const wide = px.map((r) => [out(r[0], r[1]), ...r, out(r.at(-1), r.at(-2))]);
  return [wide[0].map((p, i) => out(p, wide[1][i])), ...wide, wide.at(-1).map((p, i) => out(p, wide.at(-2)[i]))];
}

/** Distância de um ponto até o contorno, uma lista fechada de pontos. */
function toEdge(px, py, ring) {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[(i + 1) % ring.length]];
    const [dx, dy] = [bx - ax, by - ay];
    const k = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - ax - dx * k, py - ay - dy * k));
  }
  return best;
}

/**
 * Para cada pixel de uma foto de w × h, que ponto de qual arte aparece ali.
 * faces: malhas de pontos [x, y] de 0 a 1, com a primeira linha no topo da arte; as últimas
 * ficam na frente. Devolve { maps, rim }. Cada mapa tem { at, u, v, over }, com u e v de 0 a 1;
 * `over` é menor que 1 na borda, onde a arte cobre só parte do pixel, e `rim` lista esses pixels.
 */
export function warp(faces, w, h) {
  const [U, V, who] = [new Float32Array(w * h), new Float32Array(w * h), new Uint8Array(w * h)];
  const rim = [];
  const maps = faces.map((rows, f) => {
    const [ny, nx] = [rows.length - 1, rows[0].length - 1];
    const pts = bleed(rows, w, h);
    const tag = (i, n) => Math.min(Math.max(i - 1, 0), n) / n;
    const at = [];
    const tri = (a, b, c, ua, va, ub, vb, uc, vc) => {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (area <= 0) return; // de costas para a câmera
      const [x0, x1] = [Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])))];
      const [y0, y1] = [Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])))];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const kb = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area;
        const kc = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area;
        if (kb < -1e-6 || kc < -1e-6 || kb + kc > 1 + 1e-6) continue;
        const p = y * w + x;
        U[p] = ua + (ub - ua) * kb + (uc - ua) * kc;
        V[p] = va + (vb - va) * kb + (vc - va) * kc;
        if (who[p] === f + 1) continue;
        at.push(p);
        who[p] = f + 1;
      }
    };
    for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < pts[0].length - 1; i++) {
      const [u0, u1, v0, v1] = [tag(i, nx), tag(i + 1, nx), tag(j, ny), tag(j + 1, ny)];
      tri(pts[j][i], pts[j][i + 1], pts[j + 1][i], u0, v0, u1, v0, u0, v1);
      tri(pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i], u1, v0, u1, v1, u0, v1);
    }
    const map = { at: Uint32Array.from(at), u: Float32Array.from(at, (p) => U[p]), v: Float32Array.from(at, (p) => V[p]), over: new Float32Array(at.length).fill(1) };
    const flat = rows.map((r) => r.map(([x, y]) => [x * w, y * h]));
    const ring = [...flat[0], ...flat.slice(1, -1).map((r) => r.at(-1)), ...[...flat.at(-1)].reverse(), ...flat.slice(1, -1).map((r) => r[0]).reverse()];
    at.forEach((p, i) => {
      const [a, b] = [Math.min(map.u[i], 1 - map.u[i]), Math.min(map.v[i], 1 - map.v[i])];
      if (Math.min(a, b) > 0.006) return; // longe da borda, nem mede
      const d = toEdge((p % w) + 0.5, Math.floor(p / w) + 0.5, ring);
      map.over[i] = Math.min(a, b) > 0 ? 1 : Math.max(0, 1 - d);
      if (map.over[i] < 1) rim.push(p);
    });
    return map;
  });
  return { maps, rim: Uint32Array.from(rim) };
}

/** sombra e luz em RGBA de tela; a luz é cinza, então basta um canal. */
export function expose(shadow, light) {
  const n = shadow.length / 4;
  const [dark, lit] = [new Float32Array(n * 3), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) dark[i * 3 + c] = TO_LIGHT[shadow[i * 4 + c]];
    lit[i] = TO_LIGHT[light[i * 4 + 1]];
  }
  return { dark, lit };
}

/** O que não é arte (bordas, costas, o reflexo na mesa) recebe a cor do papel. `only` limita a alguns pixels. */
export function fillPaper(out, { dark, lit }, paper, only) {
  const [r, g, b] = paper.map((c) => TO_LIGHT[c]);
  for (let k = 0; k < (only || lit).length; k++) {
    const i = only ? only[k] : k;
    out[i * 4] = show(dark[i * 3] + r * lit[i]);
    out[i * 4 + 1] = show(dark[i * 3 + 1] + g * lit[i]);
    out[i * 4 + 2] = show(dark[i * 3 + 2] + b * lit[i]);
    if (!only) out[i * 4 + 3] = 255;
  }
}

/** Imprime uma arte { data, width, height } nos pixels que `warp` separou para ela. */
export function printArt(out, { dark, lit }, { at, u, v, over }, art) {
  const { data, width: w, height: h } = art;
  for (let i = 0; i < at.length; i++) {
    const p = at[i];
    const x = Math.min(Math.max(u[i] * w - 0.5, 0), w - 1.001);
    const y = Math.min(Math.max(v[i] * h - 0.5, 0), h - 1.001);
    const [x0, y0] = [x | 0, y | 0];
    const [fx, fy] = [x - x0, y - y0];
    const a = (y0 * w + x0) * 4;
    const b = a + w * 4;
    for (let c = 0; c < 3; c++) {
      const top = data[a + c] + (data[a + c + 4] - data[a + c]) * fx;
      const low = data[b + c] + (data[b + c + 4] - data[b + c]) * fx;
      const ink = show(dark[p * 3 + c] + TO_LIGHT[(top + (low - top) * fy + 0.5) | 0] * lit[p]);
      out[p * 4 + c] = over[i] < 1 ? out[p * 4 + c] + (ink - out[p * 4 + c]) * over[i] : ink;
    }
  }
}

/** Some com as bordas da foto, para ela continuar na mesa em volta. Dos lados a sombra vai mais longe. */
export function fadeEdges(out, w, h) {
  const ease = (k) => (k >= 1 ? 1 : k * k * (3 - 2 * k));
  const across = Float32Array.from({ length: w }, (_, x) => ease(Math.min(x, w - 1 - x) / (w * 0.12)));
  for (let y = 0; y < h; y++) {
    const down = ease(Math.min(y, h - 1 - y) / (h * 0.04));
    for (let x = 0; x < w; x++) out[(y * w + x) * 4 + 3] = 255 * down * across[x];
  }
}
