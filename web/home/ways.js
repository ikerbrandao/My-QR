// As formas de apoiar: o Pix na xícara, o GitHub Sponsors e a estrela.
import { t } from '../js/i18n/index.js';
import { h, icon } from '../js/ui/dom.js';
import { print } from './print.js';
import { AMOUNTS, PIX, SPONSORS, cupStyle, pixText } from './support.js';

const $ = (s) => document.querySelector(s);
const money = (value) => (value ? `R$ ${value}` : t('Outro valor'));

let timer = 0;
function toast(message) {
  const box = $('.toast');
  box.textContent = message;
  box.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove('on'), 3200);
}

function pixWay() {
  let text = '';
  async function pour({ value }) {
    text = pixText(value);
    const mine = text;
    const draw = await print(cupStyle(), text);
    if (mine === text) draw($('.cup svg'));
  }
  const pick = (a, i) => h('label', {},
    h('input', { type: 'radio', name: 'valor', checked: i === 0, onchange: () => pour(a) }),
    h('span', {}, h('strong', {}, money(a.value)), h('small', {}, t(a.label))));
  const code = h('input', { type: 'text', readOnly: true, class: 'sr', tabIndex: -1, 'aria-hidden': 'true' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      code.value = text;
      code.select();
      document.execCommand('copy');
    }
    toast(t('Código copiado. Agora cole no app do banco, em Pix Copia e Cola.'));
  };
  pour(AMOUNTS[0]);
  return [
    h('fieldset', { class: 'amounts' }, h('legend', { class: 'sr' }, t('Valor do Pix')), ...AMOUNTS.map(pick)),
    h('button', { type: 'button', class: 'cta', onclick: copy }, icon('copy'), t('Copiar código Pix')), code,
    h('p', {}, t('Ou aponte a câmera do app do banco para a xícara. O Pix vai para {nome}.', { nome: PIX.name.replaceAll(' ', '\u00a0') })),
  ];
}

export function showWays() {
  const link = (href, text, props) => h('a', { href, target: '_blank', rel: 'noopener', ...props }, text);
  $('.support-ways').append(
    ...(PIX.key ? pixWay() : []),
    SPONSORS && link(`https://github.com/sponsors/${SPONSORS}`, t('Apoiar de fora do Brasil, pelo GitHub'), { class: PIX.key ? 'cta second' : 'cta' }),
    h('p', {}, link('https://github.com/ikerbrandao/My-QR', t('Sem grana agora? Uma estrela no GitHub também ajuda'))),
  );
  if (!PIX.key) $('.cup').hidden = true;
}
