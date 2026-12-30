// Onde o QR code vai morar, desenhado em centímetros, para conferir tamanho e cores
// antes de imprimir. O material é a cor escolhida em "Ver sobre".
import { contrast, hexOf, luminance, rgbOf } from './color.js';
import { t } from './i18n/index.js';
import { PAPER } from './render/sheet.js';
import { svgBody } from './render/svg.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => Math.round(v * 1000) / 1000;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const mix = (a, b, k) => hexOf(rgbOf(a).map((v, i) => v * (1 - k) + rgbOf(b)[i] * k));
const inkOn = (c) => (contrast('#ffffff', c) >= 3 ? '#ffffff' : '#000000');

const pen = document.createElement('canvas').getContext('2d');
const widthOf = (text) => { pen.font = '800 100px Gabarito'; return pen.measureText(text).width / 100; };

/** Texto que ocupa a largura dada, em uma ou duas linhas. Devolve { svg, h }. */
function headline(text, x, y, w, max, fill, rows = 2) {
  let lines = [text];
  const words = text.split(' ');
  if (rows > 1 && words.length > 1 && widthOf(text) * max > w) {
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = cuts.sort((a, b) => Math.max(...a.map(widthOf)) - Math.max(...b.map(widthOf)))[0];
  }
  const widest = Math.max(...lines.map(widthOf), 0.1);
  const least = max * 0.32;
  let size = Math.min(max, w / widest);
  if (size < least) {
    size = least;
    lines = lines.map((l) => { let s = l; while (s.length > 4 && widthOf(`${s}…`) * size > w) s = s.slice(0, -1); return s === l ? l : `${s}…`; });
  }
  return {
    h: size * (0.74 + (lines.length - 1) * 0.98),
    svg: lines.map((l, i) => `<text x="${n(x)}" y="${n(y + size * (0.74 + i * 0.98))}" font-size="${n(size)}" font-weight="800" letter-spacing="-.01em" fill="${fill}">${esc(l)}</text>`).join(''),
  };
}

/** Encaixa o QR numa caixa e devolve { svg, w }, com a largura que ele ficou. */
function fit(scene, x, y, w, h, { left = false } = {}) {
  const k = Math.min(w / scene.w, h / scene.h);
  const [qw, qh] = [scene.w * k, scene.h * k];
  return { w: qw, svg: `<g transform="translate(${n(left ? x : x + (w - qw) / 2)} ${n(y + (h - qh) / 2)}) scale(${n(k)})">${svgBody(scene)}</g>` };
}

function poster({ scene, paper, accent, big, small }) {
  const [W, H] = [29.7, 42];
  const on = inkOn(accent);
  const title = headline(big, 2.4, 2.8, W - 4.8, 6, on);
  const top = Math.max(11, title.h + 5.4);
  const qr = fit(scene, 2.4, top + 2, W - 4.8, H - top - (small ? 6 : 4), { left: Boolean(small) });
  const foot = small ? headline(small, 2.4, H - 3, W - 4.8, 1.5, inkOn(paper), 1).svg : '';
  const tape = (x, y, r) => rect(-2.1, -0.75, 4.2, 1.5, '#ffe53b', `opacity=".88" transform="translate(${x} ${y}) rotate(${r})"`);
  return {
    box: [-14, -3, W + 28, H + 6], qr: qr.w,
    svg: rect(0.5, 0.6, W, H, '#000', 'opacity=".16"') + rect(0, 0, W, H, paper) + rect(0, 0, W, top, accent) + title.svg + qr.svg + foot
      + tape(0.6, 0.6, -42) + tape(W - 0.6, 0.6, 40) + tape(0.6, H - 0.6, 43) + tape(W - 0.6, H - 0.6, -39),
  };
}

function card({ scene, paper, accent, big, small }) {
  const [W, H] = [9, 5];
  const ink = inkOn(paper);
  const qr = fit(scene, W - 4.3, 0.6, 3.8, H - 1.2);
  const room = W - qr.w - 1.9;
  const sheet = (fill) => rect(0.08, 0.1, W, H, '#000', 'opacity=".18" rx=".12"') + rect(0, 0, W, H, fill, 'rx=".12"');
  const back = headline(big, 0.7, 0, W - 1.4, 1.3, inkOn(accent));
  const name = headline(big, 0.6, 0.62, room, 0.85, ink);
  const line = small ? headline(small, 0.6, H - 0.88, room, 0.36, ink, 1).svg : '';
  return {
    box: [-2.2, -3, 14.6, 10.6], qr: qr.w,
    svg: `<g transform="translate(1.8 -1.9) rotate(7)">${sheet(accent)}<g transform="translate(0 ${n((H - back.h) / 2)})">${back.svg}</g></g>`
      + `<g transform="rotate(-3)translate(-.2 1.3)">${sheet(paper)}${qr.svg}${name.svg}${line}</g>`,
  };
}

function pouch({ scene, paper, accent, big, small }) {
  const [W, H] = [15, 22];
  const shape = `M.3 0H${W - 0.3}L${W} 3.2C${W + 0.25} 9 ${W + 0.3} 15 ${W - 0.1} ${H - 0.7}Q${W / 2} ${H + 0.9} .1 ${H - 0.7}C-.3 15 -.25 9 0 3.2Z`;
  const title = headline(big, 1.5, 4.7, W - 3, 2, inkOn(accent));
  const band = title.h + 1.9;
  const top = 3.75 + band;
  const qr = fit(scene, 1.5, top + 0.9, W - 3, H - top - 4.2);
  const foot = small ? headline(small, 1.5, H - 2.35, W - 3, 0.75, inkOn(paper), 1).svg : '';
  const ridges = [0.55, 0.95, 1.35, 1.75].map((y) => `<path d="M.35 ${y}H${W - 0.35}" stroke="#000" stroke-width=".07" opacity=".28"/>`).join('');
  const shade = `<defs><linearGradient id="pouch"><stop stop-opacity=".3"/><stop offset=".09" stop-opacity=".04"/><stop offset=".2" stop-color="#fff" stop-opacity=".16"/><stop offset=".32" stop-opacity="0"/><stop offset=".9" stop-opacity=".03"/><stop offset="1" stop-opacity=".28"/></linearGradient><clipPath id="pouch-cut"><path d="${shape}"/></clipPath></defs>`;
  return {
    box: [-9, -1.6, W + 18, H + 3.6], qr: qr.w,
    svg: `${shade}<ellipse cx="${W / 2}" cy="${H - 0.2}" rx="${W / 2 + 0.5}" ry=".95" opacity=".2"/><path d="${shape}" fill="${paper}"/>`
      + `<g clip-path="url(#pouch-cut)">${rect(-1, 3.75, W + 2, band, accent)}</g>${title.svg}${qr.svg}${foot}`
      + `<path d="${shape}" fill="url(#pouch)"/>${ridges}<path d="M.2 2.55H${W - 0.2}" stroke="#000" stroke-width=".12" opacity=".35"/>`
      + `<path d="M.4 ${H - 2.9}Q${W / 2} ${H + 0.1} ${W - 0.4} ${H - 2.9}" fill="none" stroke="#000" stroke-width=".07" opacity=".22"/>`,
  };
}

/** `paper` é o material de cada lugar quando a pessoa não escolheu outro. */
export const PLACES = {
  cartaz: { label: 'Cartaz', where: 'Num cartaz A3', paper: '#ffffff', draw: poster },
  cartao: { label: 'Cartão', where: 'Num cartão de visita', paper: '#ffffff', draw: card },
  embalagem: { label: 'Embalagem', where: 'Numa embalagem', paper: '#c9a77c', draw: pouch },
};

/**
 * scene: o QR; big e small: as duas linhas de texto; accent: a cor principal do QR.
 * Devolve { svg, cm }, com a largura do QR naquele lugar.
 */
export function drawPlace(id, { scene, paper, accent, big, small }) {
  // Uma cor quase igual à do material sumiria: puxa para o preto.
  const tone = contrast(accent, paper) < 1.5 ? mix(accent, luminance(paper) < 0.2 ? '#ffffff' : '#000000', 0.55) : accent;
  const { box, svg, qr } = PLACES[id].draw({ scene, paper, accent: tone, big, small });
  return { cm: qr, svg: `<svg viewBox="${box.join(' ')}" role="img" aria-label="${esc(t(PLACES[id].where))}">${svg}</svg>` };
}

/** A primeira folha A4, com as marcas de corte. */
export function drawSheet({ stamps, cuts }) {
  const ids = new Map();
  const defs = [];
  const uses = stamps.map(({ scene, x, y, w }) => {
    if (!ids.has(scene)) {
      ids.set(scene, `stamp-${ids.size}`);
      defs.push(`<g id="${ids.get(scene)}">${svgBody(scene)}</g>`);
    }
    return `<use href="#${ids.get(scene)}" transform="translate(${n(x)} ${n(y)}) scale(${n(w / scene.w)})"/>`;
  });
  const marks = cuts.map(([x1, y1, x2, y2]) => `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`).join('');
  return `<svg viewBox="-.6 -.6 ${PAPER.w + 1.2} ${PAPER.h + 1.2}" role="img" aria-label="${esc(t('Folha A4'))}"><defs>${defs.join('')}</defs>${rect(0.12, 0.15, PAPER.w, PAPER.h, '#000', 'opacity=".16"')}${rect(0, 0, PAPER.w, PAPER.h, '#ffffff')}${uses.join('')}<path d="${marks}" stroke="#000" stroke-width=".03"/></svg>`;
}
