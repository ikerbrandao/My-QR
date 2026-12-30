import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import * as opentype from '../web/vendor/opentype.js';
import { prepareZXingModule, readBarcodes } from '../web/vendor/zxing/reader/index.js';
import { TEST_SCALE, checkImage } from '../web/js/check.js';
import { buildScene } from '../web/js/qr/scene.js';
import { toSVG } from '../web/js/render/svg.js';

export const web = (p) => fileURLToPath(new URL(`../web/${p}`, import.meta.url));
const buffer = (p) => { const b = fs.readFileSync(web(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

await prepareZXingModule({ overrides: { wasmBinary: buffer('vendor/zxing/zxing_reader.wasm') }, fireImmediately: true });

const fonts = new Map();
export function font(id) {
  if (!fonts.has(id)) fonts.set(id, opentype.parse(buffer(`fonts/frase/${id}.ttf`)));
  return fonts.get(id);
}

export const read = (img, options) => readBarcodes(img, options);

export function rasterize(svg, width, background = '#ffffff') {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(width) }, background }).render();
  return { data: new Uint8ClampedArray(r.pixels), width: r.width, height: r.height };
}

export async function scan(style, link) {
  const scene = buildScene(style, link, font(style.frame.font));
  return checkImage(rasterize(toSVG(scene), scene.w * TEST_SCALE), read, link);
}
