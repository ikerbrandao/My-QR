#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { banner } from '../src/banner.js';
import { openBrowser } from '../src/open.js';
import { createServer, dataDir, listen } from '../src/server.js';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const DEFAULT_PORT = 4747;

const HELP = `
My QR ${version}: gera QR codes personalizados que apontam direto para o seu link.

  myqr                       abre o editor no navegador
  myqr https://meusite.com   abre já com o link preenchido

Opções
  -p, --porta <número>   porta local (padrão ${DEFAULT_PORT})
      --nao-abrir        só mostra o endereço, sem abrir o navegador
  -v, --versao           mostra a versão
  -h, --ajuda            mostra esta ajuda

Seus estilos ficam em ${dataDir()}
`;

function readArgs() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        porta: { type: 'string', short: 'p' }, port: { type: 'string' },
        'nao-abrir': { type: 'boolean' }, 'no-open': { type: 'boolean' },
        versao: { type: 'boolean', short: 'v' }, version: { type: 'boolean' },
        ajuda: { type: 'boolean', short: 'h' }, help: { type: 'boolean' },
      },
    });
  } catch {
    console.error(`Não entendi essa opção. Veja as que existem com: myqr --ajuda`);
    process.exit(1);
  }
}

const { values, positionals } = readArgs();
if (values.ajuda || values.help) {
  console.log(HELP);
  process.exit(0);
}
if (values.versao || values.version) {
  console.log(version);
  process.exit(0);
}

const port = Number(values.porta ?? values.port ?? DEFAULT_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('A porta precisa ser um número entre 1 e 65535.');
  process.exit(1);
}

const address = (p) => `http://localhost:${p}/${positionals[0] ? `?link=${encodeURIComponent(positionals[0])}` : ''}`;

async function show(url, note) {
  const opened = !(values['nao-abrir'] || values['no-open']) && await openBrowser(url);
  console.log(banner([`My QR ${version}`, `${opened ? 'Aberto no navegador:' : 'Abra no navegador:'} ${url}`, note]));
}

/** Já existe um My QR rodando nessa porta? */
async function alreadyRunning() {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(800) });
    return (await r.json()).app === 'myqr';
  } catch {
    return false;
  }
}

if (await alreadyRunning()) {
  await show(address(port), 'Ele já estava rodando em outro terminal.');
} else {
  const server = createServer({ version });
  const used = await listen(server, port).catch((e) => {
    console.error(`Não consegui abrir uma porta local: ${e.message}`);
    process.exit(1);
  });
  await show(address(used), 'Para encerrar, aperte Ctrl+C.');
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      server.closeAllConnections?.();
    });
  }
}
