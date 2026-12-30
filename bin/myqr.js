#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { banner } from '../src/banner.js';
import { openBrowser } from '../src/open.js';
import { useSystemLang } from '../src/lang.js';
import { createServer, dataDir, listen } from '../src/server.js';
import { checkUpdate, hush, install, packageOf } from '../src/update.js';
import { getLang, t } from '../web/js/i18n/index.js';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const DEFAULT_PORT = 4747;

useSystemLang();

const HELP = getLang() === 'pt' ? `
My QR ${version}: QR codes com a sua cara, que abrem direto o seu link.

  myqr                       abre o editor no navegador
  myqr https://meusite.com   abre já com o link preenchido
  myqr estilo.myqr           abre um arquivo que você recebeu

Opções
  -p, --porta <número>   porta local (padrão ${DEFAULT_PORT})
      --nao-abrir        só mostra o endereço, sem abrir o navegador
      --atualizar        instala a última versão
  -v, --versao           mostra a versão
  -h, --ajuda            mostra esta ajuda

Seus estilos ficam em ${dataDir()}
` : `
My QR ${version}: QR codes with your look that open your link directly.

  myqr                       opens the editor in the browser
  myqr https://mysite.com    opens with the link filled in
  myqr style.myqr            opens a file someone sent you

Options
  -p, --port <number>    local port (default ${DEFAULT_PORT})
      --no-open          only shows the address, without opening the browser
      --update           installs the latest version
  -v, --version          shows the version
  -h, --help             shows this help

Your styles are in ${dataDir()}
`;

function readArgs() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        porta: { type: 'string', short: 'p' }, port: { type: 'string' },
        'nao-abrir': { type: 'boolean' }, 'no-open': { type: 'boolean' },
        atualizar: { type: 'boolean' }, update: { type: 'boolean' },
        versao: { type: 'boolean', short: 'v' }, version: { type: 'boolean' },
        ajuda: { type: 'boolean', short: 'h' }, help: { type: 'boolean' },
      },
    });
  } catch {
    console.error(t('Não entendi essa opção. Veja as que existem com: myqr --ajuda'));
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

if (values.atualizar || values.update) {
  let next;
  try {
    next = await checkUpdate(version, { fresh: true });
  } catch {
    console.error(t('Não consegui falar com o GitHub. Confira a internet e tente de novo.'));
    process.exit(1);
  }
  if (!next) {
    console.log(t('Você já está na última versão, a {versao}.', { versao: version }));
    process.exit(0);
  }
  console.log(t('Instalando a versão {versao}…', { versao: next.version }));
  const code = await install(packageOf(next.version));
  console.log(t(code ? 'A instalação não terminou. O npm explica o motivo acima.' : 'Pronto. Digite myqr para abrir.'));
  process.exit(code);
}

const port = Number(values.porta ?? values.port ?? DEFAULT_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(t('A porta precisa ser um número entre 1 e 65535.'));
  process.exit(1);
}

const [given] = positionals;
let file = null;
if (/\.myqr$/i.test(given || '')) {
  try {
    file = fs.readFileSync(given);
  } catch {
    console.error(t('Não consegui abrir o arquivo {nome}.', { nome: given }));
    process.exit(1);
  }
}

/** Endereço da página. Um arquivo vai antes para o servidor, que o entrega a ela uma vez. */
async function address(p) {
  if (file) {
    await fetch(`http://127.0.0.1:${p}/api/arquivo`, { method: 'PUT', body: file });
    return `http://localhost:${p}/?abrir`;
  }
  return `http://localhost:${p}/${given ? `?link=${encodeURIComponent(given)}` : ''}`;
}

async function show(url, note) {
  const opened = !(values['nao-abrir'] || values['no-open']) && await openBrowser(url);
  console.log(banner([`My QR ${version}`, `${t(opened ? 'Aberto no navegador:' : 'Abra no navegador:')} ${url}`, note]));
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
  await show(await address(port), t('Ele já estava rodando em outro terminal.'));
} else {
  const server = createServer({ version, news: { check: () => checkUpdate(version), hush } });
  const used = await listen(server, port).catch((e) => {
    console.error(t('Não consegui abrir uma porta local: {motivo}', { motivo: e.message }));
    process.exit(1);
  });
  await show(await address(used), t('Para encerrar, aperte Ctrl+C.'));
  checkUpdate(version).then((next) => {
    if (next) console.log(`  ${t('Saiu a versão {versao}. Para instalar: myqr --atualizar', { versao: next.version })}\n`);
  }).catch(() => {});
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      server.closeAllConnections?.();
    });
  }
}
