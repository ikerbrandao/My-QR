import { toD } from '../qr/path.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const num = (v) => Math.round(v * 1000) / 1000;
let uid = 0;

/** Conteúdo do SVG, sem a etiqueta de fora. */
export function svgBody(scene) {
  const id = `g${++uid}`;
  const grads = [];
  const paint = (fill) => {
    if (typeof fill === 'string') return esc(fill);
    let i = grads.indexOf(fill);
    if (i < 0) i = grads.push(fill) - 1;
    return `url(#${id}-${i})`;
  };
  const body = scene.items.map((it) => {
    if (it.image) return `<image href="${esc(it.image)}" x="${num(it.x)}" y="${num(it.y)}" width="${num(it.w)}" height="${num(it.h)}" preserveAspectRatio="none"/>`;
    const rule = it.rule === 'nonzero' ? '' : ' fill-rule="evenodd"';
    return `<path fill="${paint(it.fill)}"${rule} d="${toD(it.path)}"/>`;
  }).join('');
  const defs = grads.map((f, i) => {
    const [tag, geo] = f.type === 'radial' ? ['radialGradient', ['cx', 'cy', 'r']] : ['linearGradient', ['x1', 'y1', 'x2', 'y2']];
    return `<${tag} id="${id}-${i}" gradientUnits="userSpaceOnUse" ${geo.map((k) => `${k}="${num(f[k])}"`).join(' ')}>`
      + `<stop stop-color="${esc(f.stops[0])}"/><stop offset="1" stop-color="${esc(f.stops[1])}"/></${tag}>`;
  }).join('');
  return (defs ? `<defs>${defs}</defs>` : '') + body;
}

/** `size` é a largura em pixels do arquivo; sem ela o SVG se ajusta ao espaço. */
export function toSVG(scene, { size, title } = {}) {
  const dims = size ? ` width="${size}" height="${Math.round((size * scene.h) / scene.w)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(scene.w)} ${num(scene.h)}"${dims}>`
    + (title ? `<title>${esc(title)}</title>` : '') + svgBody(scene) + '</svg>';
}
