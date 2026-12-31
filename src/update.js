import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir } from './server.js';

const REPO = 'ikerbrandao/My-QR';
const DAY = 24 * 60 * 60 * 1000;
const ROOT = fileURLToPath(new URL('..', import.meta.url));

const file = () => path.join(dataDir(), 'versao.json');
const parts = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v || '')?.slice(1).map(Number);

export function isNewer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  if (!x || !y) return false;
  const i = x.findIndex((v, j) => v !== y[j]);
  return i >= 0 && x[i] > y[i];
}

async function remember(values) {
  await fs.mkdir(dataDir(), { recursive: true, mode: 0o700 });
  await fs.writeFile(file(), JSON.stringify(values));
}
const recall = () => fs.readFile(file(), 'utf8').then(JSON.parse).catch(() => ({}));

export const updatesOff = () => Boolean(process.env.MYQR_SEM_AVISO || process.env.MYQR_NO_UPDATE);

/**
 * Pergunta ao GitHub, no máximo uma vez por dia, qual é a última versão. Nada sobre a
 * pessoa vai junto. Devolve { version, url } ou null. `fresh` ignora a memória e o
 * "agora não", e deixa passar o erro de rede.
 */
export async function checkUpdate(version, { fresh = false, get = fetch, now = Date.now() } = {}) {
  if (updatesOff() && !fresh) return null;
  const known = await recall();
  let { latest } = known;
  if (fresh || !(now - known.checkedAt < DAY)) {
    try {
      const r = await get(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(4000) });
      if (!r.ok && r.status !== 404) throw new Error(String(r.status));
      const tag = r.ok ? (await r.json()).tag_name : '';
      latest = parts(tag) ? tag.replace(/^v/, '') : '';
      await remember({ ...known, checkedAt: now, latest });
    } catch (e) {
      if (fresh) throw e;
    }
  }
  if (!isNewer(latest, version)) return null;
  if (!fresh && known.hushed === latest && now < known.hushedUntil) return null;
  return { version: latest, url: `https://github.com/${REPO}/releases/tag/v${latest}` };
}

/** Não fala desta versão por uns dias: uma semana no "Agora não" da página. */
export async function hush({ days = 7, now = Date.now() } = {}) {
  const known = await recall();
  await remember({ ...known, hushed: known.latest, hushedUntil: now + days * DAY });
}

/** Endereço de uma versão exata: com o de "latest", o npm poderia usar o que tem no cache. */
export const packageOf = (version) => `https://github.com/${REPO}/releases/download/v${version}/myqr.tgz`;

/** Este My QR foi instalado pelo npm, ou é uma cópia do código? */
export const isInstalled = () => path.basename(path.dirname(ROOT)) === 'node_modules';

/** Com o Node instalado para todos os usuários, só o administrador grava na pasta do npm. */
export async function needsAdmin() {
  if (process.platform === 'win32' || !isInstalled()) return false;
  return fs.access(path.dirname(ROOT), constants.W_OK).then(() => false, () => true);
}

/** A versão que está no disco agora, que depois de instalar não é mais a que está rodando. */
export const versionOnDisk = () => fs.readFile(path.join(ROOT, 'package.json'), 'utf8').then((s) => JSON.parse(s).version).catch(() => null);

/** Instala com o npm da pessoa. Resolve com o código de saída. */
export function install(url) {
  const win = process.platform === 'win32';
  return new Promise((ok) => {
    // No Windows o npm é um .cmd, que só abre pelo shell. O endereço só leva números de versão.
    const child = spawn(win ? 'npm.cmd' : 'npm', ['install', '-g', '--no-audit', '--no-fund', '--no-update-notifier', url], { stdio: 'inherit', shell: win });
    child.once('error', () => ok(1));
    child.once('exit', (code) => ok(code ?? 1));
  });
}

/** Roda de novo o mesmo comando, já na versão instalada, e espera. Resolve com o código de saída. */
export function reopen() {
  return new Promise((ok) => {
    const child = spawn(process.execPath, process.argv.slice(1), { stdio: 'inherit' });
    // O Ctrl+C chega aos dois: este espera o outro fechar, para o terminal só voltar no fim.
    process.on('SIGINT', () => {});
    process.on('SIGTERM', () => child.kill('SIGTERM'));
    child.once('error', () => ok(1));
    child.once('exit', (code) => ok(code ?? 0));
  });
}
