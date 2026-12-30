import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { banner } from '../src/banner.js';
import { createServer, listen } from '../src/server.js';

let server;
let port;
let home;

before(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'myqr-'));
  process.env.MYQR_HOME = home;
  server = createServer({ version: 'teste' });
  port = await listen(server, 0);
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await fs.rm(home, { recursive: true, force: true });
});

const call = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, fail) => {
  const req = http.request({ host: '127.0.0.1', port, path: url, method, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
    let text = '';
    res.on('data', (c) => { text += c; });
    res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', fail);
  req.end(body);
});

test('entrega a página e os arquivos com o tipo certo', async () => {
  const page = await call('/?link=x');
  assert.equal(page.status, 200);
  assert.match(page.text, /My QR/);
  assert.match((await call('/js/app.js')).headers['content-type'], /javascript/);
  assert.equal((await call('/vendor/zxing/zxing_reader.wasm')).headers['content-type'], 'application/wasm');
  assert.equal((await call('/nada.js')).status, 404);
});

test('não sai da pasta web', async () => {
  for (const p of ['/../package.json', '/%2e%2e/src/server.js', '/..%2f..%2fetc%2fpasswd', '/js']) {
    assert.equal((await call(p)).status, 404, p);
  }
  assert.equal((await call('/%')).status, 400);
});

test('guarda e devolve os estilos', async () => {
  assert.equal((await call('/api/dados')).text, '{}');
  const body = JSON.stringify({ link: 'https://a.co', saved: [] });
  assert.equal((await call('/api/dados', { method: 'PUT', body })).status, 200);
  assert.equal((await call('/api/dados')).text, body);
  assert.equal((await call('/api/dados', { method: 'PUT', body: '[1]' })).status, 400);
  assert.equal((await call('/api/dados', { method: 'PUT', body: '{ruim' })).status, 400);
  assert.equal((await call('/api/dados')).text, body);
});

test('recusa outros sites', async () => {
  assert.equal((await call('/api/dados', { headers: { Host: 'malicioso.com' } })).status, 403);
  assert.equal((await call('/api/dados', { method: 'PUT', headers: { Origin: 'https://malicioso.com' }, body: '{}' })).status, 403);
});

test('porta ocupada: usa a próxima', async () => {
  const other = createServer();
  const got = await listen(other, port);
  assert.ok(got > port);
  other.close();
});

test('comando: ajuda, versão e erro claro', async () => {
  const bin = fileURLToPath(new URL('../bin/myqr.js', import.meta.url));
  const run = (...args) => new Promise((ok) => execFile(process.execPath, [bin, ...args], (err, out, errOut) => ok({ code: err?.code ?? 0, text: out + errOut })));
  assert.match((await run('--ajuda')).text, /myqr https:\/\//);
  assert.match((await run('--versao')).text, /^\d+\.\d+\.\d+/);
  const bad = await run('--nada');
  assert.equal(bad.code, 1);
  assert.match(bad.text, /--ajuda/);
  assert.equal((await run('--porta', 'abc')).code, 1);
});

test('a marca do terminal só aparece onde há cores', () => {
  const lines = ['My QR 1.0.0', 'Abra', 'Ctrl+C'];
  assert.equal(banner(lines, { isTTY: false }), '\n  My QR 1.0.0\n  Abra\n  Ctrl+C\n');
  const color = banner(lines, { isTTY: true, hasColors: () => true });
  assert.match(color, /█/);
  for (const l of lines) assert.ok(color.includes(l));
});
