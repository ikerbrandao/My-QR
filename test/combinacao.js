import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRAMES } from '../web/js/qr/frames.js';
import { MODELS, fillStyle } from '../web/js/style.js';
import { scan } from './helpers.js';

/**
 * A moldura escura perto do código atrapalha o leitor quando os cantos são claros,
 * então cada modelo precisa ser lido dentro de todas as molduras. Dividido em partes
 * para rodar em paralelo.
 */
export function combine(part, parts) {
  MODELS.forEach(({ id, style }, i) => {
    if (i % parts !== part) return;
    test(`modelo ${id} em todas as molduras`, async () => {
      const failed = [];
      for (const frame of Object.keys(FRAMES)) {
        const s = fillStyle({ ...style, frame: { ...style.frame, style: frame } });
        const { passed } = await scan(s, 'https://exemplo.com.br/safra');
        if (passed < 3) failed.push(`${frame} (${passed} de 3)`);
      }
      assert.deepEqual(failed, []);
    });
  });
}
