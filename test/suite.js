import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillStyle } from '../web/js/style.js';
import { scan } from './helpers.js';

const LINKS = [
  'https://a.co',
  'https://loja.exemplo.com.br/produtos/adubos/orgânicos?origem=embalagem&lote=20261230',
];

/** Toda opção visual precisa ser lida nas três situações, com link curto e longo. */
export function suite(name, ids, make) {
  for (const id of ids) {
    test(`${name}: ${id}`, async () => {
      for (const link of LINKS) {
        const r = await scan(fillStyle(make(id)), link);
        assert.equal(r.passed, 3, `${link} passou em ${r.passed} de 3`);
      }
    });
  }
}
