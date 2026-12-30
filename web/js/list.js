import { readLink, slug } from './link.js';

export const MAX_ITEMS = 500;
const looksLikeLink = (s) => /^(https?:\/\/|mailto:|tel:)/i.test(s) || /^[a-z0-9à-ü-]+(\.[a-z0-9à-ü-]+)+([/?#:]|$)/i.test(s);

/** Separa "nome; link" ou "link; nome". Uma linha só com o link não tem nome. */
function split(line) {
  const cells = line.split('\t').map((c) => c.trim()).filter(Boolean);
  const pairs = cells.length > 1 ? [[cells[0], cells[1]]] : [];
  for (const sep of [';', ',']) {
    const [i, j] = [line.indexOf(sep), line.lastIndexOf(sep)];
    if (i > 0) pairs.push([line.slice(0, i).trim(), line.slice(i + 1).trim()], [line.slice(0, j).trim(), line.slice(j + 1).trim()]);
  }
  for (const [a, b] of pairs) {
    if (looksLikeLink(b) && !looksLikeLink(a)) return { name: a, url: b };
    if (looksLikeLink(a) && b && !looksLikeLink(b) && /[\t;]/.test(line)) return { name: b, url: a };
  }
  return { name: '', url: line.trim() };
}

/**
 * Lê a lista colada. Devolve { items: [{ name, url, file }], bad: [números das linhas], cut },
 * com `cut` no número da primeira linha que não coube.
 * Um cabeçalho de planilha ("nome", "link") é ignorado sem reclamar.
 */
export function readList(text) {
  const items = [];
  const bad = [];
  const used = new Set();
  let cut = 0;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || cut) return;
    if (items.length >= MAX_ITEMS) { cut = i + 1; return; }
    const cell = split(line.replace(/"/g, ''));
    const r = readLink(cell.url);
    if (!r.url) {
      const title = !items.length && !bad.length && /\b(link|url|site|endere[cç]o|address)\b/i.test(line);
      if (!title) bad.push(i + 1);
      return;
    }
    const base = slug(cell.name || r.show.replace(/[?#].*$/, '')) || 'code';
    let file = base;
    for (let n = 2; used.has(file); n++) file = `${base}-${n}`;
    used.add(file);
    items.push({ name: cell.name || r.show, url: r.url, file });
  });
  return { items, bad, cut };
}

/** O Excel em português salva CSV na codificação antiga do Windows, e não em UTF-8. */
export function decodeText(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}
