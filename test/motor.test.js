import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, darkenTo, hexOfHsv, hsvOf, palette, toHex } from '../web/js/color.js';
import { readLink, slug } from '../web/js/link.js';
import { BODY } from '../web/js/qr/body.js';
import { FRAMES } from '../web/js/qr/frames.js';
import { buildMatrix } from '../web/js/qr/matrix.js';
import { drawLoops, outline } from '../web/js/qr/path.js';
import { buildScene } from '../web/js/qr/scene.js';
import { toPDF, toSheetPDF } from '../web/js/render/pdf.js';
import { PAPER, STICKERS, sheets } from '../web/js/render/sheet.js';
import { toSVG } from '../web/js/render/svg.js';
import { DEFAULT_LOGO, MODELS, fillStyle } from '../web/js/style.js';
import { font, rasterize, read, scan } from './helpers.js';

const LINK = 'https://exemplo.com.br/safra';

/** Área com sinal de um caminho feito só de retas. */
function area(path) {
  let [sum, start, last] = [0, null, null];
  for (const [c, x, y] of path) {
    if (c === 'M') start = last = [x, y];
    else {
      const p = c === 'Z' ? start : [x, y];
      sum += last[0] * p[1] - p[0] * last[1];
      last = p;
    }
  }
  return sum / 2;
}

test('o contorno cobre exatamente os módulos escuros, inclusive com diagonais e furos', () => {
  const { n, cells } = buildMatrix(LINK, 'H');
  const on = (x, y) => Boolean(cells[y]?.[x]);
  const dark = cells.flat().filter(Boolean).length;
  assert.equal(area(drawLoops(outline(on, n), () => [0])), dark);
});

test('módulos que só se tocam na diagonal viram contornos separados', () => {
  const grid = ['10', '01'];
  assert.equal(outline((x, y) => grid[y]?.[x] === '1', 2).length, 2);
});

test('sem logo a correção sobe de graça; com logo começa no máximo', () => {
  const auto = buildMatrix('https://a.co', 'auto', 'M');
  assert.equal(auto.n, buildMatrix('https://a.co', 'M').n);
  assert.equal(buildMatrix(LINK, 'auto', 'H').level, 'H');
  assert.equal(buildMatrix('x'.repeat(4000)), null);
});

test('o QR guarda o link exato, sem nada no meio', async () => {
  const link = 'https://loja.com.br/promoção?a=1&b=ç#fim';
  const scene = buildScene(fillStyle({}), link);
  const [hit] = await read(rasterize(toSVG(scene), 400), { formats: ['QRCode'] });
  assert.equal(hit.text, link);
});

test('logo no tamanho padrão continua legível em todos os modos de limpeza', async () => {
  const bits = Array.from({ length: 400 }, (_, i) => (Math.hypot((i % 20) - 9.5, Math.floor(i / 20) - 9.5) < 10 ? '1' : '0')).join('');
  for (const clear of ['retangulo', 'circulo', 'contorno']) {
    const logo = { ...DEFAULT_LOGO, icon: 'whatsapp', clear, mask: { cols: 20, rows: 20, bits } };
    assert.equal((await scan(fillStyle({ logo }), LINK)).passed, 3, clear);
  }
});

test('interpreta o link colado', () => {
  assert.equal(readLink(' exemplo.com.br ').url, 'https://exemplo.com.br');
  assert.equal(readLink('http://exemplo.com.br/a/').url, 'http://exemplo.com.br/a/');
  assert.equal(readLink('exemplo.com:8080/x').url, 'https://exemplo.com:8080/x');
  assert.equal(readLink('mailto:oi@exemplo.com').url, 'mailto:oi@exemplo.com');
  assert.ok(readLink('exemplo').error);
  assert.ok(readLink('exemplo.com/a b').error);
  assert.equal(readLink('').error, undefined);
  assert.match(readLink('https://qr.codes/abc').note, /redirecionador/);
  assert.equal(readLink('https://meuqr.io').note, undefined);
  assert.equal(slug('exemplo.com.br/Promoção-2026!'), 'exemplo-com-br-promocao-2026');
});

test('cores: conversão, contraste e paleta', () => {
  for (const c of ['#000000', '#ffffff', '#6fae43', '#f5b014', '#12479c']) assert.equal(hexOfHsv(...hsvOf(c)), c);
  assert.equal(toHex('#AbC'), '#aabbcc');
  assert.equal(toHex('zzz'), null);
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.ok(contrast(darkenTo('#ffd23f', '#ffffff', 4.5), '#ffffff') >= 4.5);
  const data = new Uint8ClampedArray([...Array(60).fill([196, 38, 29, 255]), ...Array(40).fill([18, 71, 156, 255]), ...Array(50).fill([0, 0, 0, 0])].flat());
  assert.deepEqual(palette({ data }), ['#c4261d', '#12479c']);
});

test('com fundo transparente, nenhuma moldura deixa cor nem fiapos onde não há desenho', () => {
  const clear = 'rgba(0, 0, 0, 0)';
  for (const style of Object.keys(FRAMES)) {
    const draw = (transparent) => rasterize(toSVG(buildScene(fillStyle({ frame: { style }, background: { color: '#ff00ff', transparent } }), LINK, font('gabarito'))), 500, clear);
    const [full, bare] = [draw(false).data, draw(true)];
    const { data, width, height } = bare;
    const alpha = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : data[(y * width + x) * 4 + 3]);
    let [left, lint] = [0, 0];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = alpha(x, y);
        const i = (y * width + x) * 4;
        if (a && full[i] === 255 && full[i + 1] === 0 && full[i + 2] === 255) left++;
        // A borda suave de um desenho sempre encosta em tinta cheia; um fiapo fica solto.
        if (a && ![-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => alpha(x + dx, y + dy) > 127))) lint++;
      }
    }
    assert.deepEqual({ left, lint }, { left: 0, lint: 0 }, style);
  }
});

test('em volta da moldura fica vazio, ou com a cor do fundo quando a pessoa escolhe', () => {
  for (const style of Object.keys(FRAMES)) {
    const count = (background) => {
      const { data } = rasterize(toSVG(buildScene(fillStyle({ frame: { style }, background: { color: '#ff00ff', ...background } }), LINK, font('gabarito'))), 300, 'rgba(0, 0, 0, 0)');
      let [empty, back] = [0, 0];
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) empty++;
        else if (data[i] === 255 && data[i + 1] === 0 && data[i + 2] === 255) back++;
      }
      return { empty, back };
    };
    const [usual, around, clear] = [count({}), count({ around: true }), count({ around: true, transparent: true })];
    assert.ok(usual.back > 0, `${style}: o QR code tem fundo`);
    assert.equal(around.empty, 0, `${style}: com a cor em volta não sobra vazio`);
    assert.equal(clear.back, 0, `${style}: transparente vale mais que a cor em volta`);
    if (style === 'claquete') assert.ok(usual.empty > 10_000, 'a claquete sai vazia em volta');
  }
});

test('o SVG escapa o que vem de fora', () => {
  const scene = { w: 1, h: 1, items: [{ image: '"><script>x</script>', x: 0, y: 0, w: 1, h: 1 }] };
  assert.ok(!toSVG(scene, { title: '<b>' }).includes('<script>'));
  assert.ok(toSVG(scene, { title: '<b>' }).includes('&lt;b&gt;'));
});

test('o PDF tem a tabela de objetos nos lugares certos', async () => {
  const { style } = MODELS.find((m) => m.id === 'festa');
  const logo = { ...DEFAULT_LOGO, src: 'data:image/png;base64,AA==' };
  const scene = buildScene({ ...style, logo }, LINK, font(style.frame.font));
  const rasterizeLogo = async () => ({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(200) });
  checkPDF(await toPDF(scene, { rasterize: rasterizeLogo }));
  const { pages } = sheets([scene, { ...scene }, ...Array(80).fill(scene)], 4);
  const text = await checkPDF(await toSheetPDF(pages, { paper: PAPER, rasterize: rasterizeLogo }));
  assert.equal(text.match(/\/Type \/Page /g).length, pages.length);
  assert.equal(text.match(/\/SMask/g).length, 1, 'a logo entra uma vez só');
});

async function checkPDF(blob) {
  const pdf = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  const xref = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(xref, xref + 4), 'xref');
  const offsets = [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offsets.forEach((o, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, o)));
  assert.match(pdf, /\/ShadingType 3/);
  assert.match(pdf, /\/SMask/);
  return pdf;
}

test('a folha A4 nunca passa da borda nem encavala adesivos', () => {
  for (const size of STICKERS) {
    for (const ratio of [0.8, 1, 1.15, 1.5]) {
      const { pages, w, h, cols, rows } = sheets([{ w: 10, h: 10 * ratio }], size);
      const { stamps, cuts } = pages[0];
      assert.equal(stamps.length, cols * rows);
      for (const { x, y } of stamps) assert.ok(x >= 0.9 && y >= 0.9 && x + w <= PAPER.w - 0.9 && y + h <= PAPER.h - 0.9, `${size} ${ratio}`);
      if (cols > 1) assert.ok(stamps[1].x - stamps[0].x > w + 0.4);
      for (const [x1, y1, x2, y2] of cuts) for (const s of stamps) assert.ok(Math.max(x1, x2) <= s.x + 1e-9 || Math.min(x1, x2) >= s.x + w - 1e-9 || Math.max(y1, y2) <= s.y + 1e-9 || Math.min(y1, y2) >= s.y + h - 1e-9);
    }
  }
});

test('todo modelo pronto usa opções que existem', () => {
  for (const { style } of MODELS) assert.ok(BODY[style.body.pattern]);
});
