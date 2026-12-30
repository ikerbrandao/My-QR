import * as opentype from '../vendor/opentype.js';
import { FONTS } from './qr/text.js';

const ready = new Map();
const loading = new Map();

/** Fonte da frase já carregada, ou null enquanto baixa. */
export const fontNow = (id) => ready.get(id) || null;

export function loadFont(id) {
  const key = FONTS[id] ? id : 'gabarito';
  if (!loading.has(key)) {
    loading.set(key, fetch(`/fonts/frase/${key}.ttf`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => { const f = opentype.parse(b); ready.set(key, f); return f; })
      .catch((e) => { loading.delete(key); throw e; }));
  }
  return loading.get(key);
}
