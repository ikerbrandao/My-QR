import { t } from '../i18n/index.js';

const images = new Map();

export function loadImage(src) {
  if (!images.has(src)) {
    if (images.size > 8) images.clear();
    images.set(src, new Promise((ok, fail) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => { images.delete(src); fail(new Error(t('Não foi possível abrir a imagem da logo.'))); };
      img.src = src;
    }));
  }
  return images.get(src);
}

/** Pinta a cena na origem, com um módulo por unidade. `pics` leva de cada endereço à imagem já carregada. */
export function paintScene(g, scene, pics) {
  g.imageSmoothingQuality = 'high';
  for (const it of scene.items) {
    if (it.image) {
      g.drawImage(pics.get(it.image), it.x, it.y, it.w, it.h);
      continue;
    }
    g.beginPath();
    for (const [c, ...n] of it.path) {
      if (c === 'M') g.moveTo(...n);
      else if (c === 'L') g.lineTo(...n);
      else if (c === 'C') g.bezierCurveTo(...n);
      else g.closePath();
    }
    const f = it.fill;
    if (typeof f === 'string') g.fillStyle = f;
    else {
      const grad = f.type === 'radial'
        ? g.createRadialGradient(f.cx, f.cy, 0, f.cx, f.cy, f.r)
        : g.createLinearGradient(f.x1, f.y1, f.x2, f.y2);
      grad.addColorStop(0, f.stops[0]);
      grad.addColorStop(1, f.stops[1]);
      g.fillStyle = grad;
    }
    g.fill(it.rule === 'nonzero' ? 'nonzero' : 'evenodd');
  }
}

/** As imagens da cena, prontas para `paintScene`. */
export async function loadPics(scene) {
  const list = scene.items.filter((it) => it.image).map((it) => it.image);
  return new Map(await Promise.all(list.map(async (src) => [src, await loadImage(src)])));
}

/** Desenha a cena num canvas com `width` pixels de largura. */
export async function toCanvas(scene, width, { background = null } = {}) {
  const pics = await loadPics(scene);
  const k = width / scene.w;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(scene.h * k);
  const g = canvas.getContext('2d', { willReadFrequently: width < 900 });
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  g.scale(k, k);
  paintScene(g, scene, pics);
  return canvas;
}

export const canvasBlob = (canvas, type, quality) => new Promise((ok, fail) => {
  canvas.toBlob((b) => (b ? ok(b) : fail(new Error(t('O navegador não conseguiu gerar a imagem nesse tamanho.')))), type, quality);
});
