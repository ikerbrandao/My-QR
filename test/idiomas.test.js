import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { en } from '../web/js/i18n/en.js';
import { pickLang, setLang, t } from '../web/js/i18n/index.js';
import { web } from './helpers.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const code = [...files(web('js')), ...files(web('home')).filter((f) => f.endsWith('.js'))].filter((f) => !f.includes(`${path.sep}i18n${path.sep}`)).concat(path.join(root, 'bin/myqr.js')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');

/** Primeiro argumento da chamada que começa em `from`. */
function firstArg(text, from) {
  let [depth, quote] = [1, ''];
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === "'" || c === '`' || c === '"') quote = c;
    else if (c === '(') depth++;
    else if ((c === ')' && --depth === 0) || (c === ',' && depth === 1)) return text.slice(from, i);
  }
  return '';
}
const literals = (s) => [...s.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));

/** Tudo o que aparece na tela: o que passa por t() e os rótulos que os controles traduzem. */
export function wordsInCode() {
  const found = new Set();
  const add = (list) => { for (const w of list) if (/[A-Za-zÀ-ú]{2}/.test(w)) found.add(w); };
  // Num t(x === 'id' ? 'a' : 'b'), o que vem depois do === é um identificador.
  for (const m of code.matchAll(/(?<![\w.$])t\(/g)) add(literals(firstArg(code, m.index + 2).replace(/=== '[^']*'/g, '')));
  for (const m of code.matchAll(/(?:\b(?:"?label"?|title|placeholder|ask|call|takes|hint|why|where):\s*|(?:group|section|color|pick)\()(?:'([^']+)'|"([^"]+)")/g)) add([m[1] ?? m[2]]);
  for (const m of code.matchAll(/need\('\w+', '([^']+)'|key: [^,]+, type: '([^']+)'|frame: \{ style: '\w+', text: '([^']+)'/g)) add([m[1] ?? m[2] ?? m[3]]);
  for (const m of code.matchAll(/const (?:SHOTS|why) = [^;]*;/g)) add(literals(m[0].replace(/=== '[^']*'/g, '')));
  for (const page of ['index.html', 'editor.html', '404.html']) {
    // Uma etiqueta de cada vez: data-t="alt" traduz o atributo alt, e data-t sozinho, o texto.
    for (const [tag, attr, text] of fs.readFileSync(web(page), 'utf8').matchAll(/<[^>]*\bdata-t(?:="([\w-]+)")?>([^<]*)/g)) {
      add([attr ? tag.match(new RegExp(`\\b${attr}="([^"]+)"`))[1] : text]);
    }
  }
  return [...found];
}

test('inglês: nada fica sem tradução, e nada sobra', () => {
  const words = wordsInCode();
  assert.ok(words.length > 300, `só achei ${words.length} textos no código`);
  assert.deepEqual(words.filter((w) => !(w in en)), []);
  assert.deepEqual(Object.keys(en).filter((w) => !words.includes(w)), []);
});

test('inglês: os espaços {assim} são os mesmos', () => {
  const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
  for (const [pt, text] of Object.entries(en)) if (pt !== '{nome}' && !text.includes('{name}')) assert.equal(holes(text), holes(pt), pt);
});

test('escolhe o primeiro idioma conhecido', () => {
  assert.equal(pickLang(['pt-BR', 'en']), 'pt');
  assert.equal(pickLang([null, 'fr-FR', 'en-US;q=0.8']), 'en');
  assert.equal(pickLang(['ja']), 'en');
  setLang('en');
  assert.equal(t('Baixado: {arquivo}', { arquivo: 'a.png' }), 'Downloaded: a.png');
  assert.equal(t('texto que não existe'), 'texto que não existe');
  setLang('pt');
  assert.equal(t('Exportar'), 'Exportar');
});
