import qrcode from '../../vendor/qrcode.js';

qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)];

const LEVELS = ['L', 'M', 'Q', 'H'];

function encode(text, level) {
  try {
    const qr = qrcode(0, level);
    qr.addData(text, 'Byte');
    qr.make();
    return qr;
  } catch {
    return null; // não coube nesse nível de correção
  }
}

const cache = new Map();

/**
 * Monta a matriz do QR. `level` pode ser L, M, Q, H ou 'auto'.
 * No automático, `wanted` é o ponto de partida; se couber um nível mais alto
 * sem aumentar a quantidade de módulos, ele é usado (correção de graça).
 */
export function buildMatrix(text, level = 'auto', wanted = 'M') {
  const id = `${level}|${wanted}|${text}`;
  if (!cache.has(id)) {
    if (cache.size > 24) cache.clear();
    cache.set(id, compute(text, level, wanted));
  }
  return cache.get(id);
}

function compute(text, level, wanted) {
  const start = LEVELS.indexOf(level === 'auto' ? wanted : level);
  let qr = null;
  let used = null;
  for (let i = start; i >= 0 && !qr; i--) {
    qr = encode(text, LEVELS[i]);
    used = i;
  }
  if (!qr) return null;
  if (level === 'auto') {
    for (let i = used + 1; i < LEVELS.length; i++) {
      const better = encode(text, LEVELS[i]);
      if (!better || better.getModuleCount() !== qr.getModuleCount()) break;
      qr = better;
      used = i;
    }
  }
  const n = qr.getModuleCount();
  const cells = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => qr.isDark(y, x)));
  return { n, cells, level: LEVELS[used] };
}

/** Os três cantos 7×7 são desenhados à parte. */
export const inFinder = (x, y, n) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
