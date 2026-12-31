import { t } from '../i18n/index.js';
import { h } from './dom.js';

// Todo rótulo que chega aqui está em português e sai no idioma do editor.

let uid = 0;
const nextId = () => `c${++uid}`;

/** Grupo com título; `value` mostra ao lado o nome da opção escolhida. */
export function group(title, ...children) {
  const value = h('span', { class: 'group-value' });
  const el = h('section', { class: 'group' }, h('h2', {}, t(title), value), ...children);
  el.setValue = (text) => { value.textContent = t(text); };
  return el;
}

/**
 * Grade de opções visuais. Funciona como um grupo de rádio: setas mudam a escolha.
 * options: [{ id, label, art }] com `art` em SVG.
 */
export function tiles({ title, options, get, set, size = 'm' }) {
  const wrap = group(title);
  const list = h('div', { class: `tiles tiles-${size}`, role: 'radiogroup', 'aria-label': t(title) });
  const buttons = options.map((o) => h('button', {
    type: 'button', class: 'tile', role: 'radio', title: t(o.label), 'aria-label': t(o.label), html: o.art,
    onclick: () => set(o.id),
    onpointerenter: () => wrap.setValue(o.label),
    onpointerleave: () => sync(),
  }));
  list.append(...buttons);
  wrap.append(list);
  list.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = (buttons.indexOf(document.activeElement) + step + options.length) % options.length;
    set(options[i].id);
    buttons[i].focus();
  });
  function sync() {
    const cur = get();
    const found = options.findIndex((o) => o.id === cur);
    options.forEach((o, i) => {
      buttons[i].setAttribute('aria-checked', String(i === found));
      buttons[i].tabIndex = i === Math.max(0, found) ? 0 : -1;
    });
    wrap.setValue(options[found]?.label ?? '');
  }
  wrap.sync = sync;
  return wrap;
}

/** Botões lado a lado para poucas opções de texto. */
export function segmented({ label, options, get, set }) {
  const name = nextId();
  const inputs = options.map((o) => h('input', { type: 'radio', name, value: String(o.id), onchange: () => set(o.id) }));
  const el = h('fieldset', { class: 'seg' }, h('legend', {}, t(label)),
    h('div', { class: 'seg-row' }, options.map((o, i) => h('label', {}, inputs[i], h('span', {}, t(o.label))))));
  el.sync = () => inputs.forEach((inp, i) => { inp.checked = options[i].id === get(); });
  return el;
}

export function slider({ label, min, max, step, get, set, format = String }) {
  const id = nextId();
  const out = h('output', { for: id });
  const input = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), oninput: () => set(Number(input.value)) });
  const el = h('div', { class: 'field slider' }, h('label', { for: id }, t(label)), out, input);
  el.sync = () => {
    input.value = String(get());
    input.style.setProperty('--fill', `${((get() - min) / (max - min)) * 100}%`);
    out.textContent = format(get());
    input.setAttribute('aria-valuetext', format(get()));
  };
  return el;
}

/** Liga e desliga. `note` devolve a explicação que fica embaixo do rótulo, já traduzida. */
export function toggle({ label, note, get, set }) {
  const id = nextId();
  const input = h('input', { type: 'checkbox', role: 'switch', id, onchange: () => set(input.checked) });
  const name = h('label', { for: id }, t(label));
  const says = note && h('p', { id: `${id}-note` });
  if (note) input.setAttribute('aria-describedby', says.id);
  const el = h('div', { class: 'toggle' }, input, note ? h('div', {}, name, says) : name);
  el.sync = () => {
    input.checked = get();
    if (note) says.textContent = note();
  };
  return el;
}

export function textField({ label, get, set, maxlength = 40, placeholder = '' }) {
  const id = nextId();
  const input = h('input', { type: 'text', id, maxlength: String(maxlength), placeholder: t(placeholder), autocomplete: 'off', oninput: () => set(input.value) });
  const el = h('div', { class: 'field' }, h('label', { for: id }, t(label)), input);
  el.sync = () => { if (input.value !== get()) input.value = get(); };
  return el;
}

/** Abas: setas trocam. items: [{ id, label }]. `panel` é o id do que elas mostram. */
export function tabBar(el, { label, items, panel, select }) {
  el.setAttribute('role', 'tablist');
  el.setAttribute('aria-label', t(label));
  const buttons = items.map((it, i) => h('button', {
    type: 'button', role: 'tab', id: `tab-${it.id}`, 'aria-controls': panel, onclick: () => select(it.id),
    onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = (i + step + items.length) % items.length;
      select(items[next].id);
      buttons[next].focus();
    },
  }, t(it.label)));
  el.append(...buttons);
  el.sync = (now) => {
    items.forEach((it, i) => {
      buttons[i].setAttribute('aria-selected', String(it.id === now));
      buttons[i].tabIndex = it.id === now ? 0 : -1;
    });
    document.getElementById(panel)?.setAttribute('aria-labelledby', `tab-${now}`);
  };
}

/** Junta controles, repassa o sync e mostra ou esconde conforme `when`. */
export function block({ when, class: cls = 'block' } = {}, ...children) {
  const el = h('div', { class: cls }, ...children);
  el.sync = () => {
    if (when) el.hidden = !when();
    if (!el.hidden) children.flat().forEach((c) => c?.sync?.());
  };
  return el;
}
