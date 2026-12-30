import { t } from './i18n/index.js';

const SCHEMES = /^(https?:\/\/|mailto:|tel:|sms:|geo:|whatsapp:|wifi:|bitcoin:|[a-z][a-z0-9+.-]*:\/\/)/i;

// Serviços que recebem a visita antes de mandar para o site de verdade.
const MIDDLEMEN = /(^|\.)(qr\.io|qr\.codes|bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rebrand\.ly|encurtador\.com\.br|l\.ead\.me|me-qr\.com|qrco\.de|qrfy\.io|qrs\.ly|scnv\.io|flowcode\.com|shorturl\.at)$/i;

/**
 * Interpreta o que a pessoa colou.
 * Devolve { url, show, note?, error? }; `url` vazio quando ainda não dá para usar.
 */
export function readLink(raw) {
  const text = raw.trim();
  if (!text) return { url: '', show: '' };
  const typed = SCHEMES.test(text) ? text : `https://${text}`;
  if (/\s/.test(typed)) return { url: '', show: '', error: t('O link tem um espaço no meio. Confira se colou só o endereço.') };
  if (!/^https?:/i.test(typed)) return { url: typed, show: typed };
  let u;
  try {
    u = new URL(typed);
  } catch {
    return { url: '', show: '', error: t('Esse endereço não parece um site. Exemplo: meusite.com.br') };
  }
  const local = u.hostname === 'localhost' || /^[\d.]+$/.test(u.hostname) || u.hostname.startsWith('[');
  if (!local && !/\.[a-z\d-]{2,}$/i.test(u.hostname)) {
    return { url: '', show: '', error: t('Falta o final do endereço. Exemplo: meusite.com.br') };
  }
  // new URL põe uma barra no fim do domínio; sem ela o QR fica um pouco mais simples.
  const bare = u.pathname === '/' && !u.search && !u.hash && !typed.endsWith('/');
  const url = bare ? u.href.slice(0, -1) : u.href;
  const show = pretty(/(^|\.)xn--/.test(u.hostname) ? typed : url); // açaí.com.br, e não xn--…
  if (MIDDLEMEN.test(u.hostname)) {
    return { url, show, note: t('{site} é um redirecionador: a visita passa por ele antes do site. Para ir direto, cole o endereço final.', { site: u.hostname }) };
  }
  return { url, show };
}

function pretty(url) {
  let s = url.replace(/^https?:\/\/(www\.)?/i, '');
  try {
    s = decodeURI(s);
  } catch { /* fica como está */ }
  return s;
}

/** "Promoção 2026!" vira "promocao-2026", para nomes de arquivo. */
export const slug = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
