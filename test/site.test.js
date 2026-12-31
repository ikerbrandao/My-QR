// O que só existe no site: a página inicial, a doação e o que a Cloudflare manda junto.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CSP } from '../src/server.js';
import { fillStyle } from '../web/js/style.js';
import { AMOUNTS, PIX, cupStyle, pixText } from '../web/home/support.js';
import { scan, web } from './helpers.js';

const file = (p) => fs.readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');
const { homepage } = JSON.parse(file('package.json'));

test('o endereço do site é o mesmo em todo lugar', () => {
  for (const p of ['README.md', 'README.en.md', '.github/FUNDING.yml', 'web/index.html', 'web/js/share.js']) {
    const found = [...file(p).matchAll(/https:\/\/[\w-]+\.pages\.dev/g)].map((m) => m[0]);
    assert.ok(found.length, `${p} não aponta para o site`);
    assert.deepEqual([...new Set(found)], [homepage], p);
  }
});

test('a Cloudflare publica só a pasta web, no projeto do endereço', () => {
  const config = JSON.parse(file('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(config.pages_build_output_dir, 'web');
  assert.equal(`https://${config.name}.pages.dev`, homepage);
});

test('o site segue a mesma regra de segurança do servidor local', () => {
  assert.equal(file('web/_headers').match(/Content-Security-Policy: (.+)/)[1], CSP);
});

test('todo arquivo citado nas páginas existe', () => {
  for (const page of ['index.html', 'editor.html', '404.html']) {
    for (const [, p] of file(`web/${page}`).matchAll(/(?:href|src)="(\/[^"#]*)"/g)) {
      const at = { '/': '/index.html', '/editor': '/editor.html' }[p] || p;
      assert.ok(fs.existsSync(web(at.slice(1))), `${page}: ${p}`);
    }
  }
});

test('a xícara do Pix abre em qualquer valor', async () => {
  // Sem chave, a página esconde a doação. Aqui vale uma de exemplo, para o desenho ser testado assim mesmo.
  const to = PIX.key ? PIX : { key: '7f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', name: 'Nome de Exemplo', city: 'Porto Velho' };
  for (const { value } of AMOUNTS) {
    const text = pixText(value, to);
    assert.ok(text, 'os dados do Pix em web/home/support.js não conferem');
    assert.equal(/54\d\d[\d.]+5802BR/.test(text), value > 0, `valor ${value}`);
    assert.equal((await scan(fillStyle(cupStyle()), text)).passed, 3, `valor ${value}`);
  }
});
