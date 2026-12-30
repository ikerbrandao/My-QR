// Roda o teste de leitura no navegador e procura um ajuste quando ele não passa.
import { prepareZXingModule, readBarcodes } from '../vendor/zxing/reader/index.js';
import { TEST_SCALE, checkImage } from './check.js';
import { contrast, darkenTo, luminance } from './color.js';
import { fontNow } from './fonts.js';
import { buildScene } from './qr/scene.js';
import { toCanvas } from './render/canvas.js';

prepareZXingModule({ overrides: { locateFile: () => '/vendor/zxing/zxing_reader.wasm' } });

/** O leitor do teste enxerga melhor que uma câmera no escuro; isto é o piso dela. */
function isPale({ body, eyes }, surface) {
  const main = [body.color, ...(body.gradient === 'nenhum' ? [] : [body.color2])];
  const corners = eyes.sameColor ? [] : [eyes.borderColor, eyes.centerColor];
  return main.some((c) => contrast(c, surface) < 2) || corners.some((c) => contrast(c, surface) < 1.6);
}

const isInverted = (style, surface) => luminance(style.body.color) > luminance(surface) && contrast(style.body.color, surface) >= 2;

export async function testReading(style, link, backdrop) {
  const scene = buildScene(style, link, fontNow(style.frame.font));
  if (!scene) return { level: 'falha', passed: 0, views: [] };
  const canvas = await toCanvas(scene, scene.w * TEST_SCALE, { background: backdrop });
  const img = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const { ok, passed, views } = await checkImage(img, readBarcodes, link);
  const surface = style.background.transparent ? backdrop : style.background.color;
  const inverted = isInverted(style, surface);
  const pale = !inverted && isPale(style, surface);
  const level = passed === 0 ? 'falha' : ok && passed === 3 && !inverted && !pale ? 'boa' : 'limite';
  return { level, passed, inverted, pale, views };
}

/** Ajustes possíveis, do que menos muda o visual para o que mais muda. */
function* fixes(style, backdrop) {
  const { body, eyes, logo, background } = style;
  const surface = background.transparent ? backdrop : background.color;
  if (isInverted(style, surface)) {
    if (background.transparent) return;
    yield {
      label: 'Trocar claro por escuro',
      why: 'Módulos claros em fundo escuro: parte dos celulares não lê.',
      style: {
        ...style,
        background: { ...background, color: body.color },
        body: { ...body, color: surface, color2: darkenTo(body.color2, body.color, 5) },
        eyes: { ...eyes, borderColor: darkenTo(eyes.borderColor, body.color, 4), centerColor: darkenTo(eyes.centerColor, body.color, 4) },
      },
    };
    return;
  }
  const darker = (ratio) => ({
    ...style,
    body: { ...body, color: darkenTo(body.color, surface, ratio), color2: darkenTo(body.color2, surface, ratio) },
    eyes: { ...eyes, borderColor: darkenTo(eyes.borderColor, surface, ratio * 0.7), centerColor: darkenTo(eyes.centerColor, surface, ratio * 0.7) },
  });
  const inks = [body.color, ...(body.gradient === 'nenhum' ? [] : [body.color2]), ...(eyes.sameColor ? [] : [eyes.borderColor, eyes.centerColor])];
  const light = Math.min(...inks.map((c) => contrast(c, surface))) < 3;
  const color = { label: 'Escurecer as cores', why: 'As cores têm pouco contraste com este fundo.' };
  if (light) for (const r of [3, 4.5]) yield { ...color, style: darker(r) };
  if (logo) {
    const why = 'A logo está cobrindo módulos demais.';
    for (const k of [0.85, 0.7, 0.55]) yield { label: 'Diminuir a logo', why, style: { ...style, logo: { ...logo, size: logo.size * k } } };
    if (logo.clear === 'nada') yield { label: 'Limpar atrás da logo', why: 'A logo se mistura com os módulos de trás.', style: { ...style, logo: { ...logo, clear: 'retangulo' } } };
    if (logo.gap > 0) yield { label: 'Diminuir a folga da logo', why, style: { ...style, logo: { ...logo, gap: 0 } } };
  }
  if (style.margin < 3) yield { label: 'Aumentar a margem', why: 'Falta espaço vazio em volta do código.', style: { ...style, margin: 4 } };
  if (style.level !== 'auto') yield { label: 'Voltar a correção para automática', why: 'A correção de erro escolhida é baixa para este desenho.', style: { ...style, level: 'auto' } };
  yield { ...color, style: darker(7) };
  yield { label: 'Usar cantos mais simples', why: 'Os cantos estão difíceis de reconhecer.', style: { ...style, eyes: { ...eyes, border: 'arredondado', center: 'arredondado' } } };
}

/** Testa os ajustes de verdade e devolve o primeiro que resolve, ou null. */
export async function findFix(style, link, backdrop, stillWanted) {
  for (const f of fixes(style, backdrop)) {
    if (!stillWanted()) return null;
    if ((await testReading(f.style, link, backdrop)).level === 'boa') return f;
  }
  return null;
}
