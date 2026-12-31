import { onSite, savedLang } from '../keep.js';
import { en } from './en.js';

// O texto em português é a própria chave. Um idioma novo é um arquivo como en.js e
// uma linha em cada uma destas listas.
const WORDS = { pt: {}, en };
export const LANGS = { pt: 'Português', en: 'English' };
const TAGS = { pt: 'pt-BR', en: 'en' };

let lang = 'pt';
export const getLang = () => lang;
export const langTag = () => TAGS[lang];
export const setLang = (id) => { if (WORDS[id]) lang = id; };

/** Primeiro idioma da lista que o My QR fala; inglês para quem não lê nenhum deles. */
export function pickLang(wanted) {
  for (const w of wanted) {
    const id = String(w || '').slice(0, 2).toLowerCase();
    if (WORDS[id]) return id;
  }
  return 'en';
}

/** Traduz e preenche: t('Baixado: {nome}', { nome }). */
export function t(text, values) {
  const s = WORDS[lang][text] ?? text;
  return values ? s.replace(/\{(\w+)\}/g, (all, k) => (k in values ? values[k] : all)) : s;
}

/** Os textos que já vêm no HTML: data-t diz qual atributo traduzir, ou o conteúdo. */
export function translatePage() {
  for (const el of document.querySelectorAll('[data-t]')) {
    const attr = el.dataset.t;
    if (attr) el.setAttribute(attr, t(el.getAttribute(attr)));
    else el.textContent = t(el.textContent);
  }
}

// O servidor local já entrega a página marcada com o idioma certo. No site, quem escolhe é ela.
if (typeof document !== 'undefined') {
  const page = document.documentElement;
  if (onSite) page.lang = pickLang([savedLang(), ...navigator.languages]);
  setLang(page.lang.slice(0, 2));
}

export const number = (v, options) => Number(v).toLocaleString(langTag(), options);
