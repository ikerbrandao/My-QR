import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { rgbOf } from '../web/js/color.js';
import { buildScene } from '../web/js/qr/scene.js';
import { expose, fadeEdges, fillPaper, printArt, warp } from '../web/js/render/photo.js';
import { svgBody } from '../web/js/render/svg.js';
import { MODELS, fillStyle } from '../web/js/style.js';
import { font, rasterize, read, web } from './helpers.js';

const LINK = 'https://exemplo.com.br/cardapio';
const W = 1000;

test('malha reta: cada pixel aponta para o ponto certo da arte', () => {
  const rows = [0, 1, 2].map((j) => [0, 1, 2, 3].map((i) => [0.25 + i / 6, 0.25 + j / 4]));
  const { maps: [{ at, u, v }] } = warp([rows], 80, 40);
  const seen = new Map([...at].map((p, i) => [p, [u[i], v[i]]]));
  const near = (x, y, a, b) => { const [p, q] = seen.get(y * 80 + x); assert.ok(Math.abs(p - a) < 1e-4 && Math.abs(q - b) < 1e-4, `${x},${y}: ${p},${q}`); };
  near(20, 10, 0.5 / 40, 0.5 / 20);
  near(59, 29, 39.5 / 40, 19.5 / 20);
  assert.equal(seen.get(5 * 80 + 40), undefined);
  // Um pixel além da borda repete a borda.
  near(19, 20, 0, 10.5 / 20);
});

test('a arte da frente cobre a de trás, e o que está de costas não aparece', () => {
  const card = (x) => [[[x, 0.2], [x + 0.5, 0.2]], [[x, 0.8], [x + 0.5, 0.8]]];
  const { maps: [back, front], rim } = warp([card(0.1), card(0.4)], 100, 100);
  const has = (m, x, y) => m.at.includes(y * 100 + x);
  const over = (m, x, y) => m.over[m.at.indexOf(y * 100 + x)];
  assert.ok(has(back, 20, 50) && !has(front, 20, 50) && over(front, 50, 50) === 1);
  // Meio pixel além da borda, a da frente cobre só metade e deixa ver a de trás.
  assert.ok(over(front, 40, 50) === 1 && Math.abs(over(front, 39, 50) - 0.5) < 0.01);
  assert.ok(rim.includes(50 * 100 + 39) && !rim.includes(50 * 100 + 40));
  const { maps: [turned] } = warp([card(0.1).map((r) => r.reverse())], 100, 100);
  assert.equal(turned.at.length, 0);
});

test('preto fica na sombra e branco devolve a luz inteira', () => {
  const film = expose(Uint8Array.of(20, 30, 40, 255), Uint8Array.of(200, 200, 200, 255));
  const out = new Uint8ClampedArray(4);
  fillPaper(out, film, [0, 0, 0]);
  assert.deepEqual([...out], [20, 30, 40, 255]);
  fillPaper(out, film, [255, 255, 255]);
  assert.ok(out[0] >= 200 && out[0] <= 203 && out[2] > out[0]);
});

test('as bordas somem e o meio fica inteiro', () => {
  const out = new Uint8ClampedArray(100 * 80 * 4).fill(255);
  fadeEdges(out, 100, 80);
  assert.equal(out[3], 0);
  assert.equal(out[(40 * 100 + 50) * 4 + 3], 255);
});

for (const [id, cw, ch, paper, x, y, size] of [
  ['cartaz', 29.7, 42, '#ffffff', 2.6, 14, 17], ['cartao', 9, 5, '#1c1c1c', 4.6, 0.55, 3.9], ['embalagem', 15, 22, '#c9a77c', 4, 9, 7],
]) {
  test(`${id}: o QR impresso na foto ainda abre`, async () => {
    const grid = JSON.parse(fs.readFileSync(web(`photos/${id}.json`), 'utf8'));
    const h = Math.round((W * grid.h) / grid.w);
    const photo = (what) => {
      const data = fs.readFileSync(web(`photos/${id}-${what}.jpg`)).toString('base64');
      return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}"><image width="${W}" height="${h}" preserveAspectRatio="none" href="data:image/jpeg;base64,${data}"/></svg>`).render().pixels;
    };
    const film = expose(photo('sombra'), photo('luz'));
    const style = fillStyle(MODELS.find((m) => m.id === 'safra').style);
    const scene = buildScene(style, LINK, font(style.frame.font));
    const art = rasterize(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cw} ${ch}"><g transform="translate(${x} ${y}) scale(${size / scene.w})">${svgBody(scene)}</g></svg>`, 900, paper);
    const out = new Uint8ClampedArray(W * h * 4);
    fillPaper(out, film, rgbOf(paper));
    const { maps: [map] } = warp([grid.faces.frente], W, h);
    assert.ok(map.at.length > W * h * 0.1, 'a arte quase não aparece na foto');
    printArt(out, film, map, art);
    const found = await read({ data: out, width: W, height: h }, { tryHarder: true, formats: ['QRCode'] });
    assert.equal(found[0]?.text, LINK);
  });
}
