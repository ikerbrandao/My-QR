import { t } from './i18n/index.js';

export const DEFAULT_STYLE = {
  body: { pattern: 'quadrado', color: '#000000', gradient: 'nenhum', color2: '#0b5d8a', angle: 180 },
  background: { color: '#ffffff', transparent: false, around: false }, // around: a cor vai também em volta da moldura
  eyes: { border: 'quadrado', center: 'quadrado', sameColor: true, borderColor: '#000000', centerColor: '#000000' },
  frame: { style: 'nenhuma', text: 'Escaneie aqui', font: 'gabarito', textSize: 1, color: '#000000', textColor: '#ffffff' },
  logo: null,
  margin: 2,
  level: 'auto',
};

export const DEFAULT_LOGO = { size: 0.25, gap: 1, clear: 'retangulo', color: '#000000', ratio: 1, name: '' };

const merge = (base, extra) => ({
  ...base,
  ...extra,
  body: { ...base.body, ...extra?.body },
  background: { ...base.background, ...extra?.background },
  eyes: { ...base.eyes, ...extra?.eyes },
  frame: { ...base.frame, ...extra?.frame },
});

/** Completa um estilo salvo por uma versão anterior com os valores que faltarem. */
export const fillStyle = (s) => {
  const out = merge(DEFAULT_STYLE, s || {});
  if (out.logo) out.logo = { ...DEFAULT_LOGO, ...out.logo };
  return out;
};

/** O mesmo estilo com a frase da moldura no idioma do editor. */
export const speak = (s) => ({ ...s, frame: { ...s.frame, text: t(s.frame.text) } });
const make = (s) => merge(DEFAULT_STYLE, s);

/**
 * Modelos prontos. Aplicar um deles nunca mexe no link nem na logo.
 * `wall` é só a cor de trás na galeria; não entra no QR.
 */
export const MODELS = [
  { id: 'classico', label: 'Clássico', wall: '#ffe53b', style: make({}) },
  {
    id: 'safra', label: 'Safra', wall: '#26703a',
    style: make({
      body: { pattern: 'arredondado', color: '#6fae43', gradient: 'linear', color2: '#26703a', angle: 175 },
      eyes: { border: 'gota', center: 'arredondado', sameColor: false, borderColor: '#dd8a00', centerColor: '#dd8a00' },
    }),
  },
  {
    id: 'azulejo', label: 'Azulejo', wall: '#8fbcf0',
    style: make({
      body: { pattern: 'petalas', color: '#12479c' },
      eyes: { border: 'flor', center: 'flor', sameColor: false, borderColor: '#12479c', centerColor: '#0c2f69' },
    }),
  },
  {
    id: 'cafe', label: 'Cafezinho', wall: '#c9a77c',
    style: make({
      body: { pattern: 'fluido', color: '#4a2412' },
      eyes: { border: 'circulo', center: 'circulo', sameColor: true },
      background: { color: '#fbf3e6' },
      frame: { style: 'xicara', text: 'Cardápio', font: 'lobster', color: '#4a2412', textColor: '#fbf3e6' },
    }),
  },
  {
    id: 'feira', label: 'Feira', wall: '#ffb521',
    style: make({
      body: { pattern: 'mosaico', color: '#b3161b' },
      eyes: { border: 'recorte', center: 'recorte', sameColor: false, borderColor: '#b3161b', centerColor: '#0d5e3a' },
      frame: { style: 'etiqueta', text: 'Peça por aqui', font: 'permanent-marker', color: '#0d5e3a', textColor: '#ffe14d' },
    }),
  },
  {
    id: 'mar', label: 'Beira-mar', wall: '#7ecfd6',
    style: make({
      body: { pattern: 'linhas', color: '#046a83', gradient: 'linear', color2: '#0b2f5e', angle: 200 },
      eyes: { border: 'balaoDentro', center: 'balaoDentro', sameColor: true },
    }),
  },
  {
    id: 'cinema', label: 'Sessão da tarde', wall: '#d5382e',
    style: make({
      body: { pattern: 'suave', color: '#1b1b1b' },
      eyes: { border: 'suave', center: 'suave', sameColor: false, borderColor: '#1b1b1b', centerColor: '#c4261d' },
      frame: { style: 'claquete', text: 'Veja o trailer', font: 'bebas-neue', color: '#1b1b1b', textColor: '#ffffff' },
    }),
  },
  {
    id: 'festa', label: 'Festa', wall: '#f7a8c4',
    style: make({
      body: { pattern: 'bolhas', color: '#a3123f', gradient: 'radial', color2: '#5b1466' },
      eyes: { border: 'flor', center: 'sol', sameColor: false, borderColor: '#5b1466', centerColor: '#a3123f' },
      frame: { style: 'fita', text: 'Confirme presença', font: 'pacifico', color: '#a3123f', textColor: '#ffffff' },
    }),
  },
  {
    id: 'rotulo', label: 'Rótulo', wall: '#e6d6b4',
    style: make({
      body: { pattern: 'pontos', color: '#14432f' },
      eyes: { border: 'circulo', center: 'circulo', sameColor: false, borderColor: '#14432f', centerColor: '#a8531c' },
      frame: { style: 'redonda', text: 'Conheça a origem', font: 'roboto-slab', color: '#14432f', textColor: '#ffffff' },
    }),
  },
];

/** O que aparece na primeira vez, para a pessoa já ver do que a ferramenta é capaz. */
export const FIRST_STYLE = MODELS.find((m) => m.id === 'safra').style;
