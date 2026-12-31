// A página inicial do site. O comando myqr não passa por ela: abre direto no editor.
import { LANGS, getLang, t, translatePage } from '../js/i18n/index.js';
import { saveLang } from '../js/keep.js';
import { h } from '../js/ui/dom.js';
import { PIX, SPONSORS } from './support.js';

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STAY = 2600; // quanto cada modelo fica na parede, em milissegundos

translatePage();
const other = Object.keys(LANGS).find((id) => id !== getLang());
$('.top-links')?.prepend(h('button', { type: 'button', lang: other, onclick: () => { try { saveLang(other); location.reload(); } catch { /* o navegador não guarda nada */ } } }, LANGS[other]));

// A foto tem palavras impressas, e o README tem uma página em cada idioma.
if (getLang() !== 'pt') {
  $('.uses img')?.setAttribute('src', '/home/uso-en.webp');
  $('.foot a')?.setAttribute('href', 'https://github.com/ikerbrandao/My-QR/blob/main/README.en.md#install');
}

/** Os modelos do editor passando na parede, até a pessoa escolher um. */
async function hang() {
  const { MODELS, speak } = await import('../js/style.js');
  const { print, inkOver } = await import('./print.js');
  const wall = $('.wall');
  const pads = MODELS.map((m) => h('button', { type: 'button', role: 'radio', class: 'wall-pick', title: t(m.label), 'aria-label': t(m.label), style: `--c:${m.wall}`, onclick: () => { stop(); show(m); } }));
  $('.walls').append(...pads);

  let now = MODELS.find((m) => m.id === 'safra');
  async function show(m) {
    now = m;
    const draw = await print(speak(m.style), location.origin, { crop: true });
    if (now !== m) return; // a pessoa já escolheu outro enquanto a fonte baixava
    draw($('.print svg'));
    wall.style.setProperty('--wall', m.wall);
    wall.style.setProperty('--on', inkOver(m.wall));
    pads.forEach((p, i) => p.setAttribute('aria-checked', MODELS[i] === m));
  }
  const timer = still ? 0 : setInterval(() => { if (!document.hidden) show(MODELS[(MODELS.indexOf(now) + 1) % MODELS.length]).catch(() => {}); }, STAY);
  const stop = () => clearInterval(timer);
  await show(now);
}

/** Só carrega o que falta quando a pessoa chega perto. */
function near(el, run) {
  const eye = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    run();
  }, { rootMargin: '600px' });
  eye.observe(el);
}

if ($('.wall')) hang();
if ($('#apoie') && (PIX.key || SPONSORS)) {
  $('#apoie').hidden = false;
  $('.top-support').hidden = false;
  near($('#apoie'), async () => (await import('./ways.js')).showWays());
  // A parte estava escondida quando o navegador procurou o endereço com #apoie.
  if (location.hash === '#apoie') $('#apoie').scrollIntoView();
}
