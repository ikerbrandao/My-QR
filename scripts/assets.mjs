// Desenha as imagens do README e a capa do site com o próprio My QR. Todo QR code daqui é
// de verdade e abre o repositório ou o site; o script falha se algum não puder ser lido.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { checkImage, TEST_SCALE } from '../web/js/check.js';
import { move, rect, toD } from '../web/js/qr/path.js';
import { buildScene } from '../web/js/qr/scene.js';
import { textPath } from '../web/js/qr/text.js';
import { svgBody, toSVG } from '../web/js/render/svg.js';
import { DEFAULT_LOGO, MODELS, fillStyle } from '../web/js/style.js';
import { font, rasterize, read } from '../test/helpers.js';

const LINK = 'https://github.com/ikerbrandao/My-QR';
const out = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));
const model = (id) => MODELS.find((m) => m.id === id);
const withIcon = (style, icon, color) => ({ ...style, logo: { ...DEFAULT_LOGO, icon, color, size: 0.24 } });

async function draw(style, link = LINK) {
  const full = fillStyle(style);
  const scene = buildScene(full, link, font(full.frame.font));
  const { passed } = await checkImage(rasterize(toSVG(scene), scene.w * TEST_SCALE), read, link);
  if (passed < 3) throw new Error(`QR code do README passou em ${passed} de 3 leituras`);
  return scene;
}

// Duas casas bastam nestes tamanhos e deixam o arquivo bem menor.
const short = (svg) => svg.replace(/\d+\.\d{3,}/g, (v) => String(Math.round(v * 100) / 100));

/** Encaixa a cena num quadrado, centrada. */
function fit(scene, x, y, side) {
  const k = side / Math.max(scene.w, scene.h);
  return `<g transform="translate(${(x + (side - scene.w * k) / 2).toFixed(2)} ${(y + (side - scene.h * k) / 2).toFixed(2)}) scale(${k.toFixed(4)})">${short(svgBody(scene))}</g>`;
}

// ---------- faixa do topo ----------

const cast = [
  withIcon(model('safra').style, 'planta', '#26703a'),
  model('cafe').style,
  withIcon(model('azulejo').style, 'coracao', '#12479c'),
  model('festa').style,
  model('rotulo').style,
  withIcon(model('mar').style, 'foto', '#0b2f5e'),
  model('feira').style,
  model('cinema').style,
];
const STAY = 1.2; // segundos de cada estilo
const scenes = [];
for (const s of cast) scenes.push(await draw(s));

// A marca escrita, com o Q no formato do canto de um QR code.
const [, wide, word] = (await fs.readFile(new URL('../web/marca.svg', import.meta.url), 'utf8')).match(/viewBox="0 0 (\S+) \S+">(.*)<\/svg>/s);
const [QR, GAP, SIZE] = [330, 62, 4.75];
const [W, H] = [Math.ceil(QR + GAP + wide * SIZE) + 1, QR];
const share = 100 / cast.length;
const css = `.q{visibility:hidden;transform-origin:${QR / 2}px ${H / 2}px;animation:q ${STAY * cast.length}s infinite}`
  + `@keyframes q{0%{visibility:visible;transform:scale(1.05)}${(share * 0.2).toFixed(2)}%{transform:none}${(share - 0.01).toFixed(2)}%{visibility:visible}${share}%,100%{visibility:hidden}}`
  + '@media(prefers-reduced-motion){.q{animation:none}.q:first-of-type{visibility:visible}}';
const banner = (ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="My QR"><title>My QR</title><style>${css}</style>`
  + scenes.map((s, i) => `<g class="q" style="animation-delay:${(i * STAY).toFixed(1)}s">${fit(s, 0, 0, QR)}</g>`).join('')
  + `<g fill="${ink}" transform="translate(${QR + GAP} ${(H - 28 * SIZE) / 2}) scale(${SIZE})">${word}</g></svg>`;
await fs.writeFile(out('banner-light.svg'), banner('#000'));
await fs.writeFile(out('banner-dark.svg'), banner('#fff'));

// ---------- parede de exemplos ----------

const wall = [
  ['safra', (s) => withIcon(s, 'planta', '#26703a')], ['cafe'], ['festa'], ['mar', (s) => withIcon(s, 'foto', '#0b2f5e')],
  ['cinema'], ['azulejo'], ['feira'], ['rotulo'],
];
const T = 400;
const tiles = [];
for (const [i, [id, change = (s) => s]] of wall.entries()) {
  const m = model(id);
  const [x, y] = [(i % 4) * T, Math.floor(i / 4) * T];
  tiles.push(`<path fill="${m.wall}" d="${toD(move(rect(0, 0, T, T), x, y))}"/>${fit(await draw(change(m.style)), x + 48, y + 48, T - 96)}`);
}
const gallery = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T * 4} ${T * 2}">${tiles.join('')}</svg>`;
const { Resvg } = await import('@resvg/resvg-js');
await fs.writeFile(out('exemplos.png'), new Resvg(gallery, { fitTo: { mode: 'width', value: 1600 } }).render().asPng());

// ---------- capa do site ----------

// O que aparece quando alguém manda o endereço numa conversa. O QR code abre o site.
const { homepage } = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
const [CW, CH] = [1200, 630];
const LONG = 'com a sua cara.';
const phrase = (text, y) => {
  const w = (510 * font('gabarito').getAdvanceWidth(text, 100)) / font('gabarito').getAdvanceWidth(LONG, 100);
  return `<path d="${toD(move(textPath(font('gabarito'), text, w, 200), 60 + w / 2, y))}"/>`;
};
const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}"><path fill="#ffe53b" d="M0 0H${CW}V${CH}H0z"/><path fill="${model('safra').wall}" d="M630 0H${CW}V${CH}H630z"/>`
  + `<g transform="translate(60 60) scale(1.6)">${word}</g>${phrase('Seu link,', 422)}${phrase(LONG, 506)}${fit(await draw(model('safra').style, homepage), 700, 100, 430)}</svg>`;
await fs.writeFile(fileURLToPath(new URL('../web/home/capa.png', import.meta.url)), new Resvg(cover, { fitTo: { mode: 'width', value: CW } }).render().asPng());
console.log('assets/ atualizado');
