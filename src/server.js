import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickLang } from '../web/js/i18n/index.js';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const MAX_BODY = 24 * 1024 * 1024;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
  '.jpg': 'image/jpeg', '.json': 'application/json',
};
// O site manda a mesma regra, em web/_headers.
export const CSP = [
  "default-src 'self'", "img-src 'self' data: blob:", "connect-src 'self' data:", "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'wasm-unsafe-eval'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

export const dataDir = () => process.env.MYQR_HOME || path.join(os.homedir(), '.myqr');
const dataFile = () => path.join(dataDir(), 'dados.json');

async function readData() {
  try {
    return await fs.readFile(dataFile(), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return '{}';
    throw e;
  }
}

// Quem digita myqr já quer o editor. A página inicial é só do site.
const PAGES = { '/': '/editor.html', '/editor': '/editor.html' };

/**
 * A página sai no idioma escolhido no editor ou, na falta dele, no do navegador, e com a
 * marca que diz que há um servidor local para guardar os estilos (web/js/keep.js).
 */
async function readPage(file, accept = '') {
  const saved = await readData().then((d) => JSON.parse(d).lang).catch(() => null);
  const lang = pickLang([saved, ...accept.split(',').map((s) => s.trim())]);
  return (await fs.readFile(file, 'utf8')).replace('<html lang="pt">', `<html lang="${lang}" data-local>`);
}

let writing = Promise.resolve();
/** Grava num arquivo ao lado e troca, para uma queda no meio não corromper os estilos. */
function writeData(text) {
  writing = writing.catch(() => {}).then(async () => {
    // Pode haver chave Pix e senha de Wi-Fi aqui: só o dono da conta lê.
    await fs.mkdir(dataDir(), { recursive: true, mode: 0o700 });
    const tmp = `${dataFile()}.${process.pid}.tmp`;
    await fs.writeFile(tmp, text, { mode: 0o600 });
    await fs.rename(tmp, dataFile());
  });
  return writing;
}

function readBody(req) {
  return new Promise((ok, fail) => {
    const parts = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        fail(Object.assign(new Error('grande demais'), { status: 413 }));
        req.destroy();
      } else parts.push(c);
    });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', fail);
  });
}

/** `news` cuida do aviso de versão nova: { check, hush }. */
export function createServer({ version = '0', news = null } = {}) {
  let parcel = ''; // o arquivo passado no comando, até a página buscar
  const server = http.createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, {
        'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP,
        'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const json = (status, value) => send(status, 'application/json; charset=utf-8', typeof value === 'string' ? value : JSON.stringify(value));
    try {
      // Só atende quem chama pelo endereço local. Sem isso, um site qualquer
      // poderia apontar um domínio para 127.0.0.1 e ler os estilos salvos.
      const { port } = server.address();
      const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
      if (!hosts.includes(req.headers.host)) return json(403, { erro: 'endereço não permitido' });
      const { origin } = req.headers;
      if (origin && !hosts.some((h) => origin === `http://${h}`)) return json(403, { erro: 'origem não permitida' });

      const { pathname } = new URL(req.url, 'http://local');
      if (pathname === '/api/ping') return json(200, { app: 'myqr', version });
      if (pathname === '/api/dados') {
        if (req.method === 'GET') return json(200, await readData());
        if (req.method === 'PUT') {
          const body = await readBody(req);
          const parsed = JSON.parse(body);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json(400, { erro: 'dados inválidos' });
          await writeData(body);
          return json(200, { ok: true });
        }
        return json(405, { erro: 'método não permitido' });
      }
      if (pathname === '/api/arquivo') {
        if (req.method === 'PUT') {
          parcel = await readBody(req);
          return json(200, { ok: true });
        }
        const text = parcel;
        if (req.method === 'GET') parcel = '';
        return send(200, 'text/plain; charset=utf-8', text);
      }
      if (pathname === '/api/novidade') {
        if (req.method === 'PUT') await news?.hush();
        return json(200, (req.method === 'GET' && await news?.check()) || {});
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { erro: 'método não permitido' });

      const file = path.join(WEB, decodeURIComponent(PAGES[pathname] || pathname));
      const type = TYPES[path.extname(file)];
      if (!file.startsWith(WEB + path.sep) || !type) return send(404, 'text/plain; charset=utf-8', 'Não encontrado');
      return send(200, type, await (path.extname(file) === '.html' ? readPage(file, req.headers['accept-language']) : fs.readFile(file)));
    } catch (e) {
      if (res.headersSent || res.destroyed) return res.destroy();
      if (e.code === 'ENOENT' || e.code === 'EISDIR') return send(404, 'text/plain; charset=utf-8', 'Não encontrado');
      if (e instanceof SyntaxError || e instanceof URIError) return json(400, { erro: 'pedido inválido' });
      return json(e.status || 500, { erro: e.message });
    }
  });
  return server;
}

/** Sobe na porta pedida; se estiver ocupada, tenta as seguintes. */
export function listen(server, port, tries = 20) {
  return new Promise((ok, fail) => {
    const attempt = (p, left) => {
      const onError = (e) => {
        server.off('listening', onListening);
        if ((e.code === 'EADDRINUSE' || e.code === 'EACCES') && left > 0) attempt(p + 1, left - 1);
        else fail(e);
      };
      const onListening = () => {
        server.off('error', onError);
        ok(server.address().port);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(p, '127.0.0.1');
    };
    attempt(port, tries);
  });
}
