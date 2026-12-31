import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { canAsk, choose } from '../src/ask.js';
import { banner } from '../src/banner.js';
import { createServer, listen } from '../src/server.js';
import { checkUpdate, hush, isNewer } from '../src/update.js';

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

test('o comando abre direto no editor, com a marca de quem tem servidor local', async () => {
  for (const p of ['/', '/editor', '/?abrir']) {
    const { text } = await call(p, { headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
    assert.match(text, /<html lang="en" data-local>/, p);
    assert.match(text, /src="\/js\/app\.js"/, p);
  }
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

test('entrega uma vez só o arquivo passado no comando', async () => {
  assert.equal((await call('/api/arquivo', { method: 'PUT', headers: { Origin: 'https://malicioso.com' }, body: 'x' })).status, 403);
  assert.equal((await call('/api/arquivo', { method: 'PUT', body: '{"nome":"maçã"}' })).status, 200);
  assert.equal((await call('/api/arquivo')).text, '{"nome":"maçã"}');
  assert.equal((await call('/api/arquivo')).text, '');
});

test('porta ocupada: usa a próxima', async () => {
  const other = createServer();
  const got = await listen(other, port);
  assert.ok(got > port);
  other.close();
});

test('comando: ajuda, versão e erro claro', async () => {
  const bin = fileURLToPath(new URL('../bin/myqr.js', import.meta.url));
  const speak = (lang) => (...args) => new Promise((ok) => execFile(process.execPath, [bin, ...args], { env: { ...process.env, MYQR_LANG: lang } }, (err, out, errOut) => ok({ code: err?.code ?? 0, text: out + errOut })));
  const run = speak('pt');
  assert.match((await speak('en')('--help')).text, /opens the editor/);
  assert.match((await run('--ajuda')).text, /myqr https:\/\//);
  assert.match((await run('--versao')).text, /^\d+\.\d+\.\d+/);
  const bad = await run('--nada');
  assert.equal(bad.code, 1);
  assert.match(bad.text, /--ajuda/);
  assert.equal((await run('--porta', 'abc')).code, 1);
  const gone = await run('sumiu.myqr');
  assert.equal(gone.code, 1);
  assert.match(gone.text, /sumiu\.myqr/);
});

test('a marca do terminal só aparece onde há cores', () => {
  const lines = ['My QR 1.0.0', 'Abra', 'Ctrl+C'];
  assert.equal(banner(lines, { isTTY: false }), '\n  My QR 1.0.0\n  Abra\n  Ctrl+C\n');
  const color = banner(lines, { isTTY: true, hasColors: () => true });
  assert.match(color, /█/);
  for (const l of lines) assert.ok(color.includes(l));
});

test('versão nova: pergunta uma vez por dia, cala por uma semana e aguenta a falta de internet', async () => {
  assert.ok(isNewer('1.10.0', '1.9.9') && !isNewer('1.0.0', '1.0.0') && !isNewer('lixo', '1.0.0'));
  let asked = 0;
  const answer = (tag, status = 200) => async () => { asked++; return { ok: status === 200, status, json: async () => ({ tag_name: tag }) }; };
  const day = 24 * 60 * 60 * 1000;
  const at = (now, get) => checkUpdate('1.0.0', { now, get });
  assert.equal(await at(0, async () => { throw new Error('sem rede'); }), null);
  assert.equal(await at(1, answer('', 404)), null);
  assert.equal(await at(2, answer('v1.1.0')), null, 'lembra da resposta de hoje');
  assert.equal(asked, 1);
  assert.deepEqual(await at(2 * day, answer('v1.1.0')), { version: '1.1.0', url: 'https://github.com/ikerbrandao/My-QR/releases/tag/v1.1.0' });
  await hush({ now: 2 * day });
  assert.equal(await at(4 * day, answer('v1.1.0')), null);
  assert.equal((await at(5 * day + 1, answer('v1.2.0'))).version, '1.2.0', 'uma versão ainda mais nova fala');
  assert.equal((await at(10 * day, answer('v1.1.0'))).version, '1.1.0');
  await hush({ days: 1, now: 10 * day });
  assert.equal(await at(11 * day - 1, answer('v1.1.0')), null, '"mais tarde" espera um dia');
  assert.equal((await at(11 * day, answer('v1.1.0'))).version, '1.1.0', 'e pergunta de novo');
  assert.equal(await at(20 * day, answer('v9.9.9; rm -rf')), null);
  await assert.rejects(checkUpdate('1.0.0', { fresh: true, get: async () => { throw new Error('sem rede'); } }));
});

test('atualizar agora ou mais tarde: agora já vem marcado, e as teclas de sempre funcionam', async () => {
  const press = async (...keys) => {
    const raw = [];
    const input = Object.assign(new PassThrough(), { isTTY: true, setRawMode: (on) => raw.push(on) });
    const output = Object.assign(new PassThrough(), { isTTY: true });
    const answer = choose(['Agora', 'Mais tarde'], 'Enter', { input, output });
    for (const k of keys) input.write(k);
    const got = await answer;
    assert.deepEqual(raw, [true, false], 'devolve o terminal como estava');
    assert.match(String(output.read()), /› 1\. Agora\n {4}2\. Mais tarde\n/);
    return got;
  };
  assert.equal(await press('\r'), 0);
  assert.equal(await press('\x1b[B', '\r'), 1);
  assert.equal(await press('\x1b[B', '\x1b[A', '\r'), 0);
  assert.equal(await press('x', '9', '2', '\r'), 1);
  assert.equal(await press('\x1b'), 1);
  assert.equal(await press('\x03'), null);
  assert.ok(!canAsk({ input: { isTTY: true }, output: {} }) && !canAsk({ input: {}, output: { isTTY: true } }));
});

test('só o dono da conta lê os dados', { skip: process.platform === 'win32' }, async () => {
  await call('/api/dados', { method: 'PUT', body: '{}' });
  assert.equal((await fs.stat(path.join(home, 'dados.json'))).mode & 0o777, 0o600);
});
