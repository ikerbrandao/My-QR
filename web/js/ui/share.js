// A janela "Compartilhar": mandar o estilo, levar tudo para outro computador, abrir um arquivo.
import { t } from '../i18n/index.js';
import { toggle } from './controls.js';
import { h, icon } from './dom.js';

/**
 * Botão com a janela dele. `now()` diz o que está na tela: { name, takes, saved }.
 * `sendStyle(nome)` e `sendAll(comEstilos)` baixam o arquivo; `pickFile()` abre um.
 */
export function shareButton({ now, sendStyle, sendAll, pickFile }) {
  let along = true;
  const name = h('input', { type: 'text', maxlength: '40', placeholder: t('Nome do estilo'), 'aria-label': t('Nome do estilo'), autocomplete: 'off' });
  const takes = h('p');
  const saved = toggle({ label: 'Levar também os estilos que salvei', get: () => along, set: (v) => { along = v; } });
  const done = (run) => { box.hidePopover(); run(); };
  const box = h('div', { class: 'share', id: 'share', popover: 'auto', role: 'dialog', 'aria-label': t('Compartilhar') },
    h('section', {},
      h('h2', {}, t('Mandar só o estilo')),
      h('p', {}, t('Cores, formas, moldura com a frase e logo. O seu conteúdo não vai: quem abrir põe o próprio.')),
      h('form', { class: 'save-form', onsubmit: (e) => { e.preventDefault(); done(() => sendStyle(name.value)); } }, name, h('button', { type: 'submit', class: 'btn' }, t('Baixar estilo')))),
    h('section', {},
      h('h2', {}, t('Continuar em outro computador')),
      takes, saved,
      h('button', { type: 'button', class: 'btn', onclick: () => done(() => sendAll(along)) }, t('Baixar tudo'))),
    h('section', { class: 'share-open' },
      h('h2', {}, t('Recebeu um arquivo?')),
      h('p', {}, t('Solte em qualquer lugar desta página.')),
      h('button', { type: 'button', class: 'btn', onclick: () => done(pickFile) }, t('Abrir arquivo'))));
  const button = h('button', { type: 'button', class: 'btn', popovertarget: 'share', title: t('Compartilhar') }, icon('share'), h('span', {}, t('Compartilhar')));
  box.addEventListener('beforetoggle', (e) => {
    if (e.newState !== 'open') return;
    const a = button.getBoundingClientRect();
    box.style.setProperty('--top', `${a.bottom + 8}px`);
    box.style.setProperty('--right', `${document.documentElement.clientWidth - a.right}px`);
    const n = now();
    name.value = n.name;
    takes.textContent = t('Leva o QR code como está, com {o_que}. Neste computador não precisa: o My QR já guarda tudo sozinho.', { o_que: t(n.takes) });
    saved.hidden = !n.saved;
    saved.sync();
  });
  document.body.append(box);
  return button;
}
