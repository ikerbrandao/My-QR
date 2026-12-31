// O arquivo .myqr: leva um estilo para outra pessoa ou o trabalho inteiro para outro
// computador. Quem abre não sabe de onde ele veio, então nada entra sem conferir.
import { KINDS } from './content.js';
import { FORMATS, SIZES } from './export.js';
import { getLang, t } from './i18n/index.js';
import { onSite } from './keep.js';
import { BODY } from './qr/body.js';
import { BORDER, CENTER } from './qr/eyes.js';
import { FRAMES } from './qr/frames.js';
import { ICONS } from './qr/icons.js';
import { FONTS } from './qr/text.js';
import { STICKERS } from './render/sheet.js';
import { DEFAULT_LOGO, DEFAULT_STYLE } from './style.js';

const VERSION = 1;
const MAX_SAVED = 300;
const LOGO = /^data:image\/(png|jpeg|webp|gif|svg\+xml|avif|bmp)[;,]/;

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const between = (v, min, max, base) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : base);
const hex = (v, base) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : base);

/**
 * Refaz um estilo só com o que o My QR conhece. `lost` é chamada quando uma opção não
 * existe aqui, o que acontece com um arquivo feito numa versão mais nova.
 */
export function cleanStyle(raw, lost = () => {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const D = DEFAULT_STYLE;
  const one = (v, ids, base) => {
    if (ids.includes(v)) return v;
    if (v !== undefined) lost();
    return base;
  };
  const key = (v, set, base) => one(v, Object.keys(set), base);
  const { body = {}, background = {}, eyes = {}, frame = {}, logo } = s;
  return {
    body: {
      pattern: key(body.pattern, BODY, D.body.pattern), color: hex(body.color, D.body.color),
      gradient: one(body.gradient, ['nenhum', 'linear', 'radial'], D.body.gradient),
      color2: hex(body.color2, D.body.color2), angle: between(body.angle, 0, 360, D.body.angle),
    },
    background: { color: hex(background.color, D.background.color), transparent: background.transparent === true, around: background.around === true },
    eyes: {
      border: key(eyes.border, BORDER, D.eyes.border), center: key(eyes.center, CENTER, D.eyes.center), sameColor: eyes.sameColor !== false,
      borderColor: hex(eyes.borderColor, D.eyes.borderColor), centerColor: hex(eyes.centerColor, D.eyes.centerColor),
    },
    frame: {
      style: key(frame.style, FRAMES, D.frame.style), text: text(frame.text, 40), font: key(frame.font, FONTS, D.frame.font),
      textSize: between(frame.textSize, 0.5, 1, D.frame.textSize), color: hex(frame.color, D.frame.color), textColor: hex(frame.textColor, D.frame.textColor),
    },
    logo: cleanLogo(logo, one, lost),
    margin: between(s.margin, 0, 6, D.margin),
    level: one(s.level, ['auto', 'L', 'M', 'Q', 'H'], D.level),
  };
}

/** Só a imagem e os ajustes. Proporção, contorno e cores são medidos de novo ao abrir. */
function cleanLogo(logo, one, lost) {
  if (!logo || typeof logo !== 'object') return null;
  const own = typeof logo.src === 'string' && LOGO.test(logo.src);
  if (!own && !Object.hasOwn(ICONS, String(logo.icon))) {
    lost();
    return null;
  }
  return {
    ...(own ? { src: logo.src, name: text(logo.name, 120) } : { icon: logo.icon, color: hex(logo.color, DEFAULT_LOGO.color) }),
    size: between(logo.size, 0.1, 0.4, DEFAULT_LOGO.size), gap: between(logo.gap, 0, 3, DEFAULT_LOGO.gap),
    clear: one(logo.clear, ['retangulo', 'circulo', 'contorno', 'nada'], DEFAULT_LOGO.clear),
  };
}

export const sameStyle = (a, b) => JSON.stringify(cleanStyle(a)) === JSON.stringify(cleanStyle(b));

function cleanValues(kind, raw) {
  const out = {};
  for (const f of KINDS[kind].fields) {
    const v = raw?.[f.id];
    if (v === undefined) continue;
    if (f.toggle) out[f.id] = v === true;
    else if (f.options) out[f.id] = f.options.some((o) => o.id === v) ? v : f.options[0].id;
    else out[f.id] = text(v, f.max || 2000);
  }
  return out;
}

const SITE = onSite ? `${location.origin}/editor` : 'https://usemyqr.pages.dev/editor';
const pack = (data) => JSON.stringify({ tipo: 'myqr', versao: VERSION, como_abrir: t('Solte este arquivo na página do My QR: {site}', { site: SITE }), ...data }, null, 1);

/** Só a aparência: nem o conteúdo do QR code nem os outros estilos vão junto. */
export const packStyle = (name, style) => pack({ nome: name, estilo: cleanStyle(style) });

/** O trabalho todo. Dos conteúdos, só o que está na tela: uma senha digitada em outra aba não vai. */
export const packWork = ({ kind, values, style, output, saved }) => pack({
  estilo: cleanStyle(style), conteudo: { tipo: kind, valores: cleanValues(kind, values[kind]) }, saida: output,
  ...(saved.length && { salvos: saved.map((s) => ({ nome: s.name, estilo: cleanStyle(s.style) })) }),
});

export const isShared = (s) => /^\s*\{/.test(s) && /"tipo"\s*:\s*"myqr"/.test(s.slice(0, 400));

/** Devolve { name, style, work, saved, lost }. `work` é null num arquivo que só tem o estilo. */
export function readShared(source) {
  let d = null;
  try {
    d = JSON.parse(source);
  } catch { /* a mensagem abaixo serve para os dois casos */ }
  if (d?.tipo !== 'myqr' || !d.estilo) throw new Error(t('Esse arquivo não é do My QR ou chegou incompleto.'));
  if (d.versao > VERSION) throw new Error(t('Esse arquivo é de uma versão mais nova. Atualize com {comando}.', { comando: updateCommand() }));
  let lost = false;
  const style = (raw) => cleanStyle(raw, () => { lost = true; });
  const name = (raw, i) => text(raw, 40).trim() || t('Estilo {n}', { n: i + 1 });
  const { tipo: kind, valores } = d.conteudo || {};
  const known = Object.hasOwn(KINDS, String(kind));
  if (d.conteudo && !known) lost = true;
  const out = d.saida || {};
  return {
    name: name(d.nome, 0),
    style: style(d.estilo),
    work: known ? {
      kind, values: cleanValues(kind, valores),
      output: {
        format: Object.hasOwn(FORMATS, String(out.format)) ? out.format : 'png',
        size: SIZES.includes(out.size) ? out.size : 2000, sticker: STICKERS.includes(out.sticker) ? out.sticker : 5,
      },
    } : null,
    saved: (Array.isArray(d.salvos) ? d.salvos : []).slice(0, MAX_SAVED).map((s, i) => ({ name: name(s?.nome, i), style: style(s?.estilo) })),
    lost,
  };
}

export const updateCommand = () => (getLang() === 'pt' ? 'myqr --atualizar' : 'myqr --update');
