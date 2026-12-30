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

// No navegador, o servidor já entrega a página marcada com o idioma certo.
if (typeof document !== 'undefined') setLang(document.documentElement.lang.slice(0, 2));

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

export const number = (v, options) => Number(v).toLocaleString(langTag(), options);
