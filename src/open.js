import { spawn } from 'node:child_process';
import fs from 'node:fs';

function isWSL() {
  if (process.platform !== 'linux') return false;
  try {
    return /microsoft/i.test(fs.readFileSync('/proc/version', 'utf8'));
  } catch {
    return false;
  }
}

/** Abre o endereço no navegador padrão. Resolve false se não achou como. */
export function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]]
      : isWSL() ? ['explorer.exe', [url]]
        : ['xdg-open', [url]];
  return new Promise((ok) => {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.once('error', () => ok(false));
    child.once('spawn', () => {
      child.unref();
      ok(true);
    });
  });
}
