import { hexOfHsv, hsvOf, toHex } from '../color.js';
import { t } from '../i18n/index.js';
import { h, icon } from './dom.js';

const BASIC = ['#000000', '#5b6166', '#ffffff', '#c4261d', '#e8590c', '#f5b014', '#26703a', '#046a83', '#12479c', '#5b1466', '#a3123f', '#4a2412'];

let open = null; // { get, set, anchor }
let hsv = [0, 0, 0];

const knob = h('div', { class: 'sv-knob' });
const area = h('div', { class: 'sv', tabindex: '0', role: 'slider', 'aria-label': t('Intensidade e brilho da cor') }, knob);
const hue = h('input', { type: 'range', class: 'hue', min: '0', max: '359', step: '1', 'aria-label': t('Matiz') });
const hex = h('input', { type: 'text', class: 'hex', 'aria-label': t('Código da cor'), maxlength: '7', spellcheck: 'false', autocomplete: 'off' });
const dropper = 'EyeDropper' in window && h('button', { type: 'button', class: 'btn-icon', title: t('Pegar uma cor da tela'), 'aria-label': t('Pegar uma cor da tela') }, icon('dropper'));
const swatches = h('div', { class: 'swatches' });
const pop = h('div', { class: 'picker', popover: 'auto', role: 'dialog', 'aria-label': t('Escolher cor') },
  area, hue, h('div', { class: 'picker-row' }, hex, dropper), swatches);

let sources = () => [];
/** `fn` devolve [{ title, colors }] com as cores sugeridas no momento. */
export const setColorSources = (fn) => { sources = fn; };

function paint(except) {
  const [hh, s, v] = hsv;
  area.style.setProperty('--hue', `hsl(${hh} 100% 50%)`);
  knob.style.left = `${s * 100}%`;
  knob.style.top = `${(1 - v) * 100}%`;
  const value = hexOfHsv(hh, s, v);
  knob.style.background = value;
  area.setAttribute('aria-valuetext', value);
  if (except !== hue) hue.value = String(Math.round(hh));
  if (except !== hex) hex.value = value;
  hex.removeAttribute('aria-invalid');
}

function choose(next, except) {
  hsv = next;
  paint(except);
  open?.set(hexOfHsv(...hsv));
}

function chooseHex(value, except) {
  const next = hsvOf(value);
  // Preto, branco e cinza não têm matiz: mantém o que estava no controle.
  if (next[1] === 0) next[0] = hsv[0];
  choose(next, except);
}

area.addEventListener('pointerdown', (e) => {
  area.setPointerCapture(e.pointerId);
  const drag = (ev) => {
    const r = area.getBoundingClientRect();
    const clamp = (x) => Math.max(0, Math.min(1, x));
    choose([hsv[0], clamp((ev.clientX - r.left) / r.width), 1 - clamp((ev.clientY - r.top) / r.height)]);
  };
  drag(e);
  area.addEventListener('pointermove', drag);
  area.addEventListener('lostpointercapture', () => area.removeEventListener('pointermove', drag), { once: true });
});
area.addEventListener('keydown', (e) => {
  const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (!d) return;
  e.preventDefault();
  const k = e.shiftKey ? 0.1 : 0.02;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  choose([hsv[0], clamp(hsv[1] + d[0] * k), clamp(hsv[2] + d[1] * k)]);
});
hue.addEventListener('input', () => choose([Number(hue.value), hsv[1], hsv[2]], hue));
hex.addEventListener('input', () => {
  const v = toHex(hex.value);
  if (v) chooseHex(v, hex);
  else hex.setAttribute('aria-invalid', 'true');
});
hex.addEventListener('blur', () => paint());
hex.addEventListener('keydown', (e) => { if (e.key === 'Enter') pop.hidePopover(); });
if (dropper) {
  dropper.addEventListener('click', async () => {
    try {
      chooseHex((await new window.EyeDropper().open()).sRGBHex.toLowerCase());
    } catch { /* a pessoa cancelou */ }
  });
}
pop.addEventListener('toggle', (e) => {
  if (e.newState === 'closed' && open) {
    open.anchor.setAttribute('aria-expanded', 'false');
    open = null;
  }
});

function show(target) {
  open = target;
  hsv = hsvOf(target.get());
  paint();
  swatches.replaceChildren(...[...sources(), { title: 'Básicas', colors: BASIC }].filter((s) => s.colors.length).map((s) => h('div', { class: 'swatch-set' },
    h('span', {}, t(s.title)),
    h('div', {}, s.colors.map((c) => h('button', { type: 'button', class: 'swatch', style: `--c:${c}`, title: c, 'aria-label': t('Usar {cor}', { cor: c }), onclick: () => chooseHex(c) }))))));
  if (!pop.isConnected) document.body.append(pop);
  pop.showPopover();
  target.anchor.setAttribute('aria-expanded', 'true');
  const a = target.anchor.getBoundingClientRect();
  const p = pop.getBoundingClientRect();
  const below = a.bottom + 6;
  pop.style.left = `${Math.max(8, Math.min(innerWidth - p.width - 8, a.left))}px`;
  pop.style.top = `${below + p.height > innerHeight - 8 ? Math.max(8, a.top - p.height - 6) : below}px`;
}

/** Campo de cor: mostra a amostra e o código, abre o seletor ao clicar. */
export function colorField({ label, get, set }) {
  const code = h('span', { class: 'color-code' });
  const chip = h('span', { class: 'color-chip' });
  const btn = h('button', { type: 'button', class: 'color-btn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, chip, h('span', { class: 'color-text' }, h('span', {}, t(label)), code));
  let wasOpen = false;
  // O popover fecha no pointerdown; sem isto, clicar de novo no campo o reabriria.
  btn.addEventListener('pointerdown', () => { wasOpen = open?.anchor === btn; });
  btn.addEventListener('click', () => { if (!wasOpen) show({ get, set, anchor: btn }); wasOpen = false; });
  btn.sync = () => {
    chip.style.setProperty('--c', get());
    code.textContent = get();
  };
  return btn;
}
