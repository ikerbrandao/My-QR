// O bloco amarelo: o que o QR code faz e os campos de cada tipo.
import { KINDS } from '../content.js';
import { t } from '../i18n/index.js';
import { segmented, toggle } from './controls.js';
import { h } from './dom.js';

function input(kind, f, id, { get, set }) {
  const props = {
    id, placeholder: f.placeholder ? t(f.placeholder) : null, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    maxlength: String(f.max || 2000), 'aria-describedby': 'link-note', oninput: (e) => set(f.id, e.target.value),
  };
  const el = f.rows ? h('textarea', { ...props, rows: String(f.rows) }) : h('input', { ...props, type: 'text', inputmode: f.mode || null });
  el.value = get(f.id) ?? '';
  return el;
}

/** Monta os campos de um tipo. `el.sync(resultado)` marca o campo com erro. */
export function askForm(kind, bind) {
  const { ask, fields } = KINDS[kind];
  const only = fields.length === 1; // com um campo só, a pergunta já é o rótulo dele
  const parts = fields.map((f) => {
    const id = only ? 'link' : `ask-${f.id}`;
    const get = () => bind.get(f.id);
    if (f.options) return { f, el: segmented({ label: f.label, options: f.options, get: () => get() ?? f.options[0].id, set: (v) => bind.set(f.id, v) }) };
    if (f.toggle) return { f, el: toggle({ label: f.label, get: () => Boolean(get()), set: (v) => bind.set(f.id, v) }) };
    const box = input(kind, f, id, bind);
    return { f, box, el: only ? box : h('div', { class: 'ask-field' }, h('label', { for: id }, t(f.label)), box) };
  });
  const el = h('div', { class: 'ask-form' },
    h(only ? 'label' : 'h2', { class: 'ask-title', for: only ? 'link' : null }, t(ask)),
    h('div', { class: 'ask-fields' }, parts.map(({ f, el: part }) => { part.classList.toggle('wide', Boolean(f.wide || only)); return part; })));
  el.sync = (result) => {
    for (const { f, box, el: part } of parts) {
      if (f.when) part.hidden = !f.when(bind.all());
      if (box) box.toggleAttribute('aria-invalid', Boolean(result.error && !result.missing && result.field === f.id));
      else part.sync();
    }
  };
  el.focusFirst = () => parts.find((p) => p.box)?.box.focus();
  return el;
}
