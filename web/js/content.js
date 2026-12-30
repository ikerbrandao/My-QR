// O que vai dentro do QR code. Cada tipo diz o que perguntar e monta o texto que o
// celular entende sozinho: nenhum depende de um serviço no meio.
import { getLang, t } from './i18n/index.js';
import { readLink, slug } from './link.js';
import { MAX_ITEMS, readList } from './list.js';

const digits = (s) => s.replace(/\D/g, '');
const DDD = '(?:1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])';
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim();
const need = (field, what) => ({ text: '', error: t('Falta {campo}.', { campo: t(what) }), missing: true, field });
const wrong = (field, error) => ({ text: '', error, field });

/** Telefone com código do país. Sem o +, um número brasileiro com DDD ganha o 55. */
export function readPhone(raw) {
  const d = digits(raw);
  if (raw.trim().startsWith('+')) return d.length >= 8 && d.length <= 15 ? d : null;
  if (getLang() !== 'pt') return null;
  if (new RegExp(`^55${DDD}\\d{8,9}$`).test(d)) return d;
  const local = d.replace(/^0/, '');
  return new RegExp(`^${DDD}\\d{8,9}$`).test(local) ? `55${local}` : null;
}

export function showPhone(d) {
  const m = /^55(\d\d)(\d{4,5})(\d{4})$/.exec(d);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${d}`;
}
const phoneError = () => (getLang() === 'pt'
  ? 'Escreva o telefone com DDD, como (11) 98765-4321. De outro país, comece com +.'
  : t('Escreva o telefone com + e o código do país.'));

function whatsapp({ phone = '', message = '' }) {
  if (!phone.trim()) return need('phone', 'o telefone');
  const d = readPhone(phone);
  if (!d) return wrong('phone', phoneError());
  const words = message.trim();
  // Um número de fora fica como a pessoa separou: cada país tem o seu jeito.
  const show = d.startsWith('55') ? showPhone(d) : phone.trim().replace(/\s+/g, ' ');
  return {
    text: `https://wa.me/${d}${words ? `?text=${encodeURIComponent(words)}` : ''}`,
    show, file: `whatsapp-${d}`,
    says: t(words ? 'Abre a conversa com {quem}, com a mensagem escrita.' : 'Abre a conversa com {quem}.', { quem: show }),
  };
}

// ---------- Pix ----------

const mod11 = (nums, weights) => {
  const r = nums.reduce((s, v, i) => s + v * weights[i], 0) % 11;
  return r < 2 ? 0 : 11 - r;
};
export function isCPF(d) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const n = [...d].map(Number);
  return mod11(n.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]) === n[9] && mod11(n.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === n[10];
}
/** Aceita também o CNPJ com letras, que vale desde julho de 2026. */
export function isCNPJ(s) {
  if (!/^[\dA-Z]{12}\d\d$/.test(s) || /^(\d)\1+$/.test(s)) return false;
  const n = [...s].map((c) => c.charCodeAt(0) - 48);
  const w = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return mod11(n.slice(0, 12), w.slice(1)) === n[12] && mod11(n.slice(0, 13), w) === n[13];
}

/** Descobre o tipo da chave e a escreve como o Banco Central pede. */
export function readPixKey(raw) {
  const s = raw.trim();
  const d = digits(s);
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)) return { key: s.toLowerCase(), type: 'chave aleatória' };
  if (s.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 77 ? { key: s.toLowerCase(), type: 'e-mail' } : null;
  if (!/^[\dA-Za-z\s().+/-]+$/.test(s)) return null;
  const mobile = new RegExp(`^(55)?(${DDD}9\\d{8})$`).exec(d);
  if (s.startsWith('+')) return mobile?.[1] ? { key: `+${d}`, type: 'telefone' } : null;
  const company = s.replace(/[\s./-]/g, '').toUpperCase();
  if (isCNPJ(company)) return { key: company, type: 'CNPJ' };
  if (/[a-z]/i.test(s)) return null;
  const person = isCPF(d);
  // Escrito com pontos é CPF. Se não confere, é erro de digitação, nunca um celular.
  if (/^\d{3}\.\d{3}\.\d{3}/.test(s)) return person ? { key: d, type: 'CPF' } : null;
  const typedAsPhone = /[()\s]/.test(s) || d.length === 13;
  if (person && mobile && !typedAsPhone) return { twin: true };
  if (person && !(mobile && typedAsPhone)) return { key: d, type: 'CPF' };
  return mobile ? { key: `+55${mobile[2]}`, type: 'telefone' } : null;
}

/** A chave como a pessoa a escreveria, para conferir com os olhos. */
export function showPixKey({ key, type }) {
  if (type === 'telefone') return showPhone(key.slice(1));
  if (type === 'CPF') return key.replace(/(\d{3})(\d{3})(\d{3})(\d\d)/, '$1.$2.$3-$4');
  if (type === 'CNPJ') return key.replace(/(..)(...)(...)(....)(..)/, '$1.$2.$3/$4-$5');
  return key;
}

/** "1.234,56", "1,234.56", "10" e "10,5" viram centavos exatos: "1234.56". */
export function readMoney(raw) {
  const s = raw.replace(/r\$|\s/gi, '');
  const m = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const value = `${digits(m[1]).replace(/^0+(?=\d)/, '')}.${(m[2] || '').padEnd(2, '0')}`;
  return Number(value) > 0 && value.length <= 13 ? value : null;
}

export function crc16(s) {
  let crc = 0xffff;
  for (const c of s) {
    crc ^= c.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (id, value) => id + String(value.length).padStart(2, '0') + value;

/** "Pix copia e cola" estático, no padrão BR Code do Banco Central. */
export function pixCode({ key, name, city, amount = '', about = '', id = '***' }) {
  const body = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', key) + (about ? tlv('02', about) : ''))
    + tlv('52', '0000') + tlv('53', '986') + (amount ? tlv('54', amount) : '') + tlv('58', 'BR')
    + tlv('59', name) + tlv('60', city) + tlv('62', tlv('05', id)) + '6304';
  return body + crc16(body);
}

function pix({ key = '', name = '', city = '', amount = '', about = '' }) {
  if (!key.trim()) return need('key', 'a chave Pix');
  const k = readPixKey(key);
  if (!k) return wrong('key', t('Essa chave não confere. Vale CPF, CNPJ, celular com DDD, e-mail ou chave aleatória.'));
  if (k.twin) return wrong('key', t('Esse número vale como CPF e como celular. Escreva com pontos, se for CPF, ou com +55, se for celular.'));
  const [who, where, what] = [plain(name), plain(city), plain(about)];
  if (!who) return need('name', 'o nome de quem recebe');
  if (!where) return need('city', 'a cidade');
  const value = amount.trim() ? readMoney(amount) : '';
  if (value === null) return wrong('amount', t('Não entendi o valor. Exemplo: 25,90'));
  const room = 99 - 18 - 4 - k.key.length - 4;
  if (what.length > room) return wrong('about', t('A descrição cabe em até {n} letras.', { n: room }));
  const shortName = who.slice(0, 25).trim();
  const money = value && Number(value).toLocaleString(getLang() === 'pt' ? 'pt-BR' : 'en', { style: 'currency', currency: 'BRL' });
  return {
    text: pixCode({ key: k.key, name: shortName, city: where.slice(0, 15).trim(), amount: value, about: what }),
    show: name.trim(), file: `pix-${slug(shortName)}`,
    says: money ? t('Pix de {valor} para {quem}.', { valor: money, quem: shortName }) : t('Pix para {quem}. Quem paga escolhe o valor.', { quem: shortName }),
    note: `${t('Chave: {tipo} {chave}.', { tipo: t(k.type), chave: showPixKey(k) })} ${t('Antes de divulgar, escaneie com o app do banco e confira quem recebe.')}`,
  };
}

// ---------- Wi-Fi e contato ----------

const wifiSafe = (s) => s.replace(/([\\;,":])/g, '\\$1');

function wifi({ ssid = '', password = '', security = 'WPA', hidden = false }) {
  const net = ssid.trim();
  if (!net) return need('ssid', 'o nome da rede');
  const open = security === 'nopass';
  if (!open && !password) return need('password', 'a senha');
  if (security === 'WPA' && password.length < 8) return wrong('password', t('A senha dessa rede tem pelo menos 8 caracteres.'));
  return {
    text: `WIFI:T:${security};S:${wifiSafe(net)};${open ? '' : `P:${wifiSafe(password)};`}${hidden ? 'H:true;' : ''};`,
    show: net, file: `wifi-${slug(net)}`,
    says: t('Conecta na rede {rede}.', { rede: net }),
    note: open ? '' : t('A senha fica gravada no desenho: quem escaneia consegue ver.'),
  };
}

const cardSafe = (s) => s.trim().replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

function contact({ name = '', company = '', role = '', phone = '', email = '', site = '' }) {
  const full = name.trim().replace(/\s+/g, ' ');
  if (!full) return need('name', 'o nome');
  if (![phone, email, site].some((v) => v.trim())) return need('phone', 'um telefone, e-mail ou site');
  const d = phone.trim() ? readPhone(phone) : '';
  if (d === null) return wrong('phone', phoneError());
  if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return wrong('email', t('Esse e-mail parece incompleto.'));
  const web = site.trim() ? readLink(site) : null;
  if (web?.error) return wrong('site', web.error);
  const cut = full.lastIndexOf(' ');
  const [first, last] = cut < 0 ? [full, ''] : [full.slice(0, cut), full.slice(cut + 1)];
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${cardSafe(last)};${cardSafe(first)};;;`, `FN:${cardSafe(full)}`,
    company.trim() && `ORG:${cardSafe(company)}`, role.trim() && `TITLE:${cardSafe(role)}`, d && `TEL;TYPE=CELL:+${d}`,
    email.trim() && `EMAIL:${cardSafe(email)}`, web && `URL:${web.url}`, 'END:VCARD'];
  return {
    text: lines.filter(Boolean).join('\r\n'), show: full, file: `contato-${slug(full)}`,
    says: t('Salva o contato de {quem}.', { quem: full }),
  };
}

// ---------- links ----------

function link({ url = '' }) {
  const r = readLink(url);
  const show = r.show.length > 64 ? `${r.show.slice(0, 63)}…` : r.show;
  return {
    text: r.url, show: r.show, error: r.error, field: 'url', file: slug(r.show.replace(/[?#].*$/, '')),
    says: t(r.note ? 'Abre {site}' : 'Abre direto {site}', { site: show }),
    note: r.note || (r.url.length > 150 ? t('Link longo deixa o QR mais denso. Um endereço curto lê melhor em tamanho pequeno.') : ''),
  };
}

function many({ rows = '' }, at = 0) {
  const { items, bad, cut } = readList(rows);
  const skipped = bad.length ? t(bad.length === 1 ? 'A linha {linhas} ficou de fora: não achei um link nela.' : 'As linhas {linhas} ficaram de fora: não achei um link nelas.', { linhas: listed(bad) }) : '';
  if (!items.length) return { text: '', items, error: skipped, field: 'rows' };
  const now = items[Math.min(at, items.length - 1)];
  return { ...link({ url: now.url }), items, item: now, note: [cut && t('Cabem {n} por vez. Da linha {linha} em diante ficou de fora.', { n: MAX_ITEMS, linha: cut }), skipped].filter(Boolean).join(' ') };
}
const listed = (nums) => (nums.length > 6 ? `${nums.slice(0, 6).join(', ')}…` : nums.join(', '));

export const KINDS = {
  link: {
    label: 'Link', ask: 'Para onde o QR code leva?', call: 'Escaneie aqui', takes: 'o link', build: link,
    fields: [{ id: 'url', label: 'Link', placeholder: 'Cole o link do site', mode: 'url', big: true }],
  },
  whatsapp: {
    label: 'WhatsApp', ask: 'Quem recebe a mensagem?', call: 'Chame no WhatsApp', takes: 'o telefone e a mensagem', build: whatsapp,
    fields: [{ id: 'phone', label: 'Telefone com DDD', mode: 'tel' }, { id: 'message', label: 'Mensagem pronta (opcional)', max: 300 }],
  },
  pix: {
    label: 'Pix', ask: 'Quem recebe o Pix?', call: 'Pague com Pix', takes: 'a chave Pix e o nome de quem recebe', build: pix,
    fields: [
      { id: 'key', label: 'Chave Pix', wide: true }, { id: 'name', label: 'Nome de quem recebe' }, { id: 'city', label: 'Cidade' },
      { id: 'amount', label: 'Valor (opcional)', mode: 'decimal' }, { id: 'about', label: 'Descrição (opcional)', max: 60 },
    ],
  },
  wifi: {
    label: 'Wi-Fi', ask: 'Qual é a rede?', call: 'Conecte-se ao Wi-Fi', takes: 'o nome e a senha da rede', build: wifi,
    fields: [
      { id: 'ssid', label: 'Nome da rede', max: 32 }, { id: 'password', label: 'Senha', max: 63, when: (v) => v.security !== 'nopass' },
      { id: 'security', label: 'Segurança', wide: true, options: [{ id: 'WPA', label: 'WPA (a comum)' }, { id: 'WEP', label: 'WEP' }, { id: 'nopass', label: 'Sem senha' }] },
      { id: 'hidden', label: 'Rede oculta', wide: true, toggle: true },
    ],
  },
  contato: {
    label: 'Contato', ask: 'De quem é o contato?', call: 'Salve o contato', takes: 'os dados do contato', build: contact,
    fields: [
      { id: 'name', label: 'Nome' }, { id: 'phone', label: 'Telefone com DDD', mode: 'tel' }, { id: 'company', label: 'Empresa' }, { id: 'role', label: 'Cargo' },
      { id: 'email', label: 'E-mail', mode: 'email' }, { id: 'site', label: 'Site', mode: 'url', max: 300 },
    ],
  },
  lista: {
    label: 'Lista', ask: 'Quais são os links?', call: 'Escaneie aqui', takes: 'a lista de links', build: many,
    fields: [{ id: 'rows', label: 'Links', rows: 5, wide: true, max: 200000, placeholder: 'Um link por linha. Ou cole duas colunas da planilha: nome e link.' }],
  },
};

/**
 * Devolve { text, show, file, says, note?, error?, missing? }. `text` vazio quando
 * ainda falta algo; `missing` separa o que falta preencher do que está errado.
 */
export function buildContent(kind, values = {}, at = 0) {
  const r = (KINDS[kind] || KINDS.link).build(values, at);
  return { show: '', file: 'code', says: '', note: '', ...r };
}

