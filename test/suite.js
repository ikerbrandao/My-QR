import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildContent } from '../web/js/content.js';
import { fillStyle } from '../web/js/style.js';
import { scan } from './helpers.js';

const LINKS = [
  'https://a.co',
  'https://loja.exemplo.com.br/produtos/adubos/orgânicos?origem=embalagem&lote=20261230',
];

/** Toda opção visual precisa ser lida nas três situações, com link curto e longo. */
export function suite(name, ids, make, links = LINKS) {
  for (const id of ids) {
    test(`${name}: ${id}`, async () => {
      for (const link of links) {
        const r = await scan(fillStyle(make(id)), link);
        assert.equal(r.passed, 3, `${link} passou em ${r.passed} de 3`);
      }
    });
  }
}

// Pix e contato enchem o QR muito mais que um link, e aí aparecem falhas que ele esconde.
const DENSE = [
  buildContent('pix', { key: '11.222.333/0001-81', name: 'Padaria São José', city: 'Belém', amount: '9,90' }).text,
  buildContent('contato', { name: 'Maria da Silva', company: 'Sítio Bom Jesus', phone: '69987654321', email: 'maria@exemplo.com.br' }).text,
];
export const dense = (name, ids, make) => suite(`${name}, conteúdo denso`, ids, make, DENSE);
