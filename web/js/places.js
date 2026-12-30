// Onde o QR code vai morar. A arte de cada lugar é desenhada em centímetros e impressa na
// foto de um produto, para conferir tamanho e cores antes de mandar fazer. O material é a cor
// escolhida em "Ver sobre".
import { contrast, hexOf, luminance, rgbOf } from './color.js';
import { t } from './i18n/index.js';
import { loadPics, paintScene } from './render/canvas.js';
import { expose, fadeEdges, fillPaper, printArt, warp } from './render/photo.js';
import { PAPER } from './render/sheet.js';
import { svgBody } from './render/svg.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => Math.round(v * 1000) / 1000;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`;
const mix = (a, b, k) => hexOf(rgbOf(a).map((v, i) => v * (1 - k) + rgbOf(b)[i] * k));
const inkOn = (c) => (contrast('#ffffff', c) >= 3 ? '#ffffff' : '#000000');

const FONT = '800 100px Gabarito, system-ui, sans-serif';
const pen = document.createElement('canvas').getContext('2d');
const widthOf = (text) => { pen.font = FONT; return pen.measureText(text).width / 100; };

/** Texto que ocupa a largura dada, em uma ou duas linhas. Devolve { h, draw(g, x, y, fill) }. */
function headline(text, w, max, rows = 2, shrink = 0.32) {
  let lines = [text];
  const words = text.split(' ');
  if (rows > 1 && words.length > 1 && widthOf(text) * max > w) {
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = cuts.sort((a, b) => Math.max(...a.map(widthOf)) - Math.max(...b.map(widthOf)))[0];
  }
  const widest = Math.max(...lines.map(widthOf), 0.1);
  const least = max * shrink;
  let size = Math.min(max, w / widest);
  if (size < least) {
    size = least;
    lines = lines.map((l) => { let s = l; while (s.length > 4 && widthOf(`${s}…`) * size > w) s = s.slice(0, -1); return s === l ? l : `${s}…`; });
  }
  return {
    h: size * (0.74 + (lines.length - 1) * 0.98),
    draw(g, x, y, fill) {
      g.save();
      g.translate(x, y);
      g.scale(size / 100, size / 100);
      g.font = FONT;
      g.fillStyle = fill;
      lines.forEach((l, i) => g.fillText(l, 0, 74 + i * 98));
      g.restore();
    },
  };
}

/** Uma linha de apoio, como o endereço: antes de ficar ilegível, corta. */
const line = (text, w, max) => headline(text, w, max, 1, 0.5);

/** Encaixa o QR numa caixa de w × h. Devolve { w, h, draw(g, x, y) }. */
function fit(scene, w, h) {
  const k = Math.min(w / scene.w, h / scene.h);
  return {
    w: scene.w * k, h: scene.h * k,
    draw(g, x, y, pics) { g.save(); g.translate(x, y); g.scale(k, k); paintScene(g, scene, pics); g.restore(); },
  };
}

const block = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };

function poster({ scene, paper, accent, big, small }) {
  const [W, H] = [29.7, 42];
  const title = headline(big, W - 5.2, 6);
  const top = Math.max(11, title.h + 5.6);
  const foot = small && line(small, W - 5.2, 1.5);
  const room = H - top - (small ? 8.4 : 5);
  const qr = fit(scene, W - 5.2, room);
  return {
    qr: qr.w,
    frente(g, pics) {
      block(g, 0, 0, W, top, accent);
      title.draw(g, 2.6, 3, inkOn(accent));
      qr.draw(g, small ? 2.6 : (W - qr.w) / 2, top + 2.3 + (room - qr.h) / 2, pics);
      if (foot) foot.draw(g, 2.6, H - 5.2, inkOn(paper)); // acima da fita
    },
  };
}

function card({ scene, paper, accent, big, small }) {
  const [W, H] = [9, 5];
  const qr = fit(scene, 3.9, H - 1.1);
  const room = W - qr.w - 1.75;
  const wide = W - 1.3;
  const back = headline(small && widthOf(small) * 0.5 < wide ? small : big, wide, 0.95, 1);
  const name = headline(big, room, 0.85);
  const foot = small && line(small, room, 0.36);
  return {
    qr: qr.w,
    verso(g) {
      block(g, 0, 0, W, H, accent);
      back.draw(g, 0.65, 0.6, inkOn(accent));
    },
    frente(g, pics) {
      name.draw(g, 0.6, 0.6, inkOn(paper));
      if (foot) foot.draw(g, 0.6, H - 0.6 - foot.h, inkOn(paper));
      qr.draw(g, W - 0.55 - qr.w, (H - qr.h) / 2, pics);
    },
  };
}

function pouch({ scene, paper, accent, back, big, small }) {
  const [W, w, pad] = [15, 10.8, 0.8];
  const title = headline(big, w - pad * 2, 1.9);
  const band = title.h + pad * 1.9;
  const foot = small && line(small, w - pad * 2, 0.72);
  const rest = pad + (foot ? pad * 1.75 + foot.h : pad);
  const qr = fit(scene, w - pad * 2, 15.4 - band - rest);
  const h = band + qr.h + rest;
  const [x, y] = [(W - w) / 2, 4.3 + (15.4 - h) / 2];
  return {
    qr: qr.w,
    // Um rótulo adesivo. Com fundo transparente só a faixa é colada e o resto vai no papel.
    frente(g, pics, k) {
      const tall = back ? h : band;
      g.save();
      Object.assign(g, { shadowColor: 'rgb(0 0 0 / .45)', shadowBlur: 0.12 * k, shadowOffsetX: 0.03 * k, shadowOffsetY: 0.05 * k });
      g.beginPath();
      g.roundRect(x, y, w, tall, 0.35);
      g.fillStyle = back || accent;
      g.fill();
      g.restore();
      g.save();
      g.clip();
      block(g, x, y, w, band, accent);
      g.restore();
      title.draw(g, x + pad, y + pad * 0.95, inkOn(accent));
      qr.draw(g, x + (w - qr.w) / 2, y + band + pad, pics);
      if (foot) foot.draw(g, x + pad, y + h - pad - foot.h, inkOn(back || paper));
    },
  };
}

/** `paper` é o material de cada lugar quando a pessoa não escolheu outro; `faces`, em cm. */
export const PLACES = {
  cartaz: { label: 'Cartaz', where: 'Num cartaz A3', paper: '#ffffff', lay: poster, faces: { frente: [29.7, 42] } },
  cartao: { label: 'Cartão', where: 'Num cartão de visita', paper: '#ffffff', lay: card, faces: { verso: [9, 5], frente: [9, 5] } },
  embalagem: { label: 'Embalagem', where: 'Numa embalagem', paper: '#c9a77c', lay: pouch, faces: { frente: [15, 22] } },
};

const grab = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r; };
const shots = new Map();
/** A foto e a malha de um lugar. Fica na memória, para funcionar mesmo com o terminal fechado. */
export function loadPhoto(id) {
  if (!shots.has(id)) {
    const image = async (what) => createImageBitmap(await (await grab(`/photos/${id}-${what}.jpg`)).blob());
    const all = Promise.all([grab(`/photos/${id}.json`).then((r) => r.json()), image('sombra'), image('luz')]);
    all.catch(() => shots.delete(id));
    shots.set(id, all);
  }
  return shots.get(id);
}

const board = (w, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  return c.getContext('2d', { willReadFrequently: true });
};
let last = {}; // o que não muda enquanto a pessoa mexe no estilo

function stage(id, [grid, shadow, light], width) {
  if (last.id === id && last.width === width) return last;
  const height = Math.round((width * grid.h) / grid.w);
  const pixels = (img) => { const g = board(width, height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, width, height); return g.getImageData(0, 0, width, height).data; };
  const names = Object.keys(PLACES[id].faces);
  const { maps, rim } = warp(names.map((f) => grid.faces[f]), width, height);
  const arts = names.map((f) => {
    const [cw, ch] = PLACES[id].faces[f];
    const span = Math.max(...[grid.faces[f][0], grid.faces[f].at(-1)].map((r) => Math.hypot((r.at(-1)[0] - r[0][0]) * width, (r.at(-1)[1] - r[0][1]) * height)));
    const k = (span * 1.4) / cw;
    return { k, cw, ch, g: board(cw * k, ch * k) };
  });
  last = { id, width, height, names, maps, rim, arts, film: expose(pixels(shadow), pixels(light)), out: new ImageData(width, height), paper: '' };
  return last;
}

let turn = 0;
/**
 * scene: o QR; big e small: as duas linhas de texto; accent: a cor principal do QR; back: o
 * fundo do QR, ou null. Devolve { cm, print(canvas, width) }: a largura do QR naquele lugar e
 * a função que põe tudo na foto, com `width` pixels.
 */
export function drawPlace(id, { scene, paper, accent, back, big, small }) {
  // Uma cor quase igual à do material sumiria: puxa para o preto.
  const tone = contrast(accent, paper) < 1.5 ? mix(accent, luminance(paper) < 0.2 ? '#ffffff' : '#000000', 0.55) : accent;
  const plan = PLACES[id].lay({ scene, paper, accent: tone, back, big, small });
  return {
    cm: plan.qr,
    async print(canvas, width) {
      const mine = ++turn;
      const [photo, pics] = await Promise.all([loadPhoto(id), loadPics(scene), document.fonts.load(FONT)]);
      // Uma foto por quadro: quem arrasta um controle só espera a última.
      await new Promise(requestAnimationFrame);
      if (mine !== turn) return;
      const s = stage(id, photo, width);
      if (s.paper !== paper) {
        fillPaper(s.out.data, s.film, rgbOf(paper));
        fadeEdges(s.out.data, s.width, s.height);
        s.paper = paper;
      }
      fillPaper(s.out.data, s.film, rgbOf(paper), s.rim);
      s.arts.forEach(({ g, k, cw, ch }, i) => {
        g.setTransform(k, 0, 0, k, 0, 0);
        block(g, 0, 0, cw + 1, ch + 1, paper);
        plan[s.names[i]](g, pics, k);
        printArt(s.out.data, s.film, s.maps[i], g.getImageData(0, 0, g.canvas.width, g.canvas.height));
      });
      if (canvas.width !== s.width || canvas.height !== s.height) Object.assign(canvas, { width: s.width, height: s.height });
      canvas.getContext('2d').putImageData(s.out, 0, 0);
      canvas.setAttribute('aria-label', t(PLACES[id].where));
    },
  };
}

/** A primeira folha A4, com as marcas de corte. */
export function drawSheet({ stamps, cuts }, paper) {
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
  return `<svg viewBox="-.6 -.6 ${PAPER.w + 1.2} ${PAPER.h + 1.2}" role="img" aria-label="${esc(t('Folha A4'))}"><defs>${defs.join('')}</defs>${rect(0.12, 0.15, PAPER.w, PAPER.h, '#000', 'opacity=".16"')}${rect(0, 0, PAPER.w, PAPER.h, paper)}${uses.join('')}<path d="${marks}" stroke="${inkOn(paper)}" stroke-width=".03"/></svg>`;
}
