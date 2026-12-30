import { t } from './i18n/index.js';
import { palette } from './color.js';
import { loadImage } from './render/canvas.js';
import { ICONS } from './qr/icons.js';
import { DEFAULT_LOGO } from './style.js';

const MAX_SIDE = 1200;
const MASK = 56;

const readAs = (file, how) => new Promise((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => fail(new Error(t('Não consegui ler esse arquivo.')));
  r[how](file);
});

function pixels(img, w, h, crop = null) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  if (crop) g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  else g.drawImage(img, 0, 0, c.width, c.height);
  return { canvas: c, image: g.getImageData(0, 0, c.width, c.height) };
}

/** Tira de um SVG o que não é desenho: scripts, animações e tudo o que vem de fora do arquivo. */
export function stripSVG(svg) {
  svg.querySelectorAll('script, foreignObject, iframe, animate, animateMotion, animateTransform, set').forEach((el) => el.remove());
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    for (const a of [...el.attributes]) {
      const outside = /(^|:)href$/i.test(a.name) && !/^\s*(#|data:image\/)/i.test(a.value);
      if (outside && el.localName === 'image') el.remove();
      else if (outside || /^on/i.test(a.name)) el.removeAttribute(a.name);
    }
  }
}

/** Um SVG sem largura e altura abre com tamanho errado no canvas; usa o viewBox. */
function sizeSVG(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName !== 'svg' || doc.querySelector('parsererror')) throw new Error(t('Esse SVG está com erro e não abre.'));
  stripSVG(svg);
  const box = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const own = ['width', 'height'].map((k) => (/%$/.test(svg.getAttribute(k) || '%') ? 0 : parseFloat(svg.getAttribute(k))));
  let [w, h] = own[0] && own[1] ? own : [box[2] || 300, box[3] || 300];
  if (box.length !== 4) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const k = MAX_SIDE / Math.max(w, h);
  [w, h] = [w * k, h * k];
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  return new XMLSerializer().serializeToString(svg);
}

const toURI = (text) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;

/** Área que tem desenho, ignorando a sobra transparente em volta. */
function trim({ data, width, height }) {
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Silhueta em baixa resolução; null quando a logo preenche a caixa toda. */
function silhouette(img, ratio, crop) {
  const cols = ratio >= 1 ? MASK : Math.max(4, Math.round(MASK * ratio));
  const rows = ratio >= 1 ? Math.max(4, Math.round(MASK / ratio)) : MASK;
  const { image } = pixels(img, cols, rows, crop);
  let bits = '';
  for (let i = 3; i < image.data.length; i += 4) bits += image.data[i] > 40 ? '1' : '0';
  return bits.includes('0') ? { cols, rows, bits } : null;
}

export async function logoFromFile(file) {
  if (!/^image\/(png|jpe?g|webp|gif|svg\+xml|avif|bmp)$/.test(file.type)) {
    throw new Error(t('Esse arquivo não é uma imagem que dê para usar. Envie PNG, JPG, SVG ou WebP.'));
  }
  if (file.size > 20 * 1024 * 1024) throw new Error(t('A imagem passa de 20 MB. Envie uma versão menor.'));
  const vector = file.type === 'image/svg+xml';
  const original = vector ? toURI(sizeSVG(await readAs(file, 'readAsText'))) : await readAs(file, 'readAsDataURL');
  const img = await loadImage(original).catch(() => { throw new Error(t('O navegador não conseguiu abrir essa imagem. Tente salvar como PNG.')); });
  const [iw, ih] = [img.naturalWidth || MAX_SIDE, img.naturalHeight || MAX_SIDE];
  const k = Math.min(1, MAX_SIDE / Math.max(iw, ih));
  const full = pixels(img, iw * k, ih * k);
  const box = trim(full.image);
  if (!box) throw new Error(t('Essa imagem está toda transparente.'));
  const whole = box.w >= full.canvas.width - 2 && box.h >= full.canvas.height - 2;
  const crop = { x: box.x / k, y: box.y / k, w: box.w / k, h: box.h / k };
  const ratio = box.w / box.h;

  let src = original;
  if (vector && !whole) {
    // Recorta pela viewBox para a logo continuar vetorial no SVG final.
    const doc = new DOMParser().parseFromString(sizeSVG(await readAs(file, 'readAsText')), 'image/svg+xml');
    const svg = doc.documentElement;
    const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
    const s = Math.max(vb[2] / full.canvas.width, vb[3] / full.canvas.height);
    const [px, py] = [(full.canvas.width * s - vb[2]) / 2, (full.canvas.height * s - vb[3]) / 2];
    svg.setAttribute('viewBox', [vb[0] - px + box.x * s, vb[1] - py + box.y * s, box.w * s, box.h * s].join(' '));
    svg.setAttribute('width', box.w);
    svg.setAttribute('height', box.h);
    src = toURI(new XMLSerializer().serializeToString(svg));
  } else if (!vector && (k < 1 || !whole)) {
    const kk = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h));
    src = pixels(img, crop.w * kk, crop.h * kk, crop).canvas.toDataURL('image/png');
  }
  const mask = silhouette(img, ratio, crop);
  return {
    ...DEFAULT_LOGO,
    src, ratio, mask,
    name: file.name || t('imagem colada'),
    colors: palette(pixels(img, 120, Math.max(1, 120 / ratio), crop).image),
    clear: 'retangulo',
  };
}

/** Refaz a logo que veio num arquivo .myqr: a imagem passa pelo mesmo caminho de um envio comum. */
export async function logoAgain({ src, icon, name, color, size, gap, clear }) {
  let logo;
  if (icon) logo = await logoFromIcon(icon, color);
  else {
    const blob = await (await fetch(src)).blob();
    logo = await logoFromFile(new File([blob], name, { type: blob.type.split(';')[0] }));
  }
  return { ...logo, size, gap, clear: clear === 'contorno' && !logo.mask ? 'retangulo' : clear };
}

export async function logoFromIcon(id, color) {
  const { box, path, label } = ICONS[id];
  const [w, h] = [box[2] - box[0], box[3] - box[1]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box[0]} ${box[1]} ${w} ${h}" width="${w * 2}" height="${h * 2}"><path d="${path}"/></svg>`;
  const img = await loadImage(toURI(svg));
  return { ...DEFAULT_LOGO, icon: id, name: t(label), color, ratio: w / h, mask: silhouette(img, w / h, null), size: 0.2 };
}
