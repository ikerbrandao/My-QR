import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KINDS } from '../web/js/content.js';
import { cleanStyle, isShared, packStyle, packWork, readShared, sameStyle } from '../web/js/share.js';
import { DEFAULT_LOGO, MODELS, fillStyle } from '../web/js/style.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const festa = MODELS.find((m) => m.id === 'festa').style;
const file = (data) => JSON.stringify({ tipo: 'myqr', versao: 1, estilo: {}, ...data });

test('arquivo de estilo: volta igual, com a logo, e sem o conteúdo', () => {
  for (const m of MODELS) {
    const got = readShared(packStyle(m.label, m.style));
    assert.deepEqual(got.style, m.style, m.id);
    assert.deepEqual([got.name, got.work, got.saved, got.lost], [m.label, null, [], false]);
  }
  const own = fillStyle({ ...festa, logo: { src: PNG, name: 'marca.png', size: 0.3, gap: 2, clear: 'circulo', mask: { bits: '1' }, colors: ['#ff0000'] } });
  assert.deepEqual(readShared(packStyle('x', own)).style.logo, { src: PNG, name: 'marca.png', size: 0.3, gap: 2, clear: 'circulo' });
  const icon = { ...festa, logo: { ...DEFAULT_LOGO, icon: 'link', color: '#112233' } };
  assert.equal(readShared(packStyle('x', icon)).style.logo.icon, 'link');
  assert.ok(sameStyle(icon, { ...icon, logo: { ...icon.logo, mask: null, ratio: 3 } }) && !sameStyle(icon, festa));
});

test('arquivo com tudo: leva o que está na tela e mais nada', () => {
  const state = {
    kind: 'wifi', style: festa, output: { format: 'a4', size: 4000, sticker: 7 }, saved: [{ id: '1', name: 'Loja', style: festa }],
    values: { wifi: { ssid: 'Casa', password: 'segredo-da-casa', hidden: true, security: 'WEP' }, pix: { key: 'minha-chave@pix.com' } },
  };
  const text = packWork(state);
  assert.ok(isShared(text) && !text.includes('minha-chave'));
  const got = readShared(text);
  assert.deepEqual(got.work, { kind: 'wifi', values: state.values.wifi, output: state.output });
  assert.deepEqual(got.saved, [{ name: 'Loja', style: festa }]);
  assert.ok(!packStyle('x', festa).includes('segredo'));
  for (const kind of Object.keys(KINDS)) assert.equal(readShared(packWork({ ...state, kind, saved: [] })).work.kind, kind);
});

test('arquivo estranho: nada entra sem conferir', () => {
  for (const bad of ['', '{', 'null', '[]', '{"tipo":"outro"}', '{"tipo":"myqr"}', 'Mesa 1; a.co']) assert.throws(() => readShared(bad), /não é do My QR/, bad);
  assert.throws(() => readShared(file({ versao: 2 })), /myqr --atualizar/);
  assert.ok(!isShared('Mesa 1; a.co') && !isShared('{"tipo":"outro"}'));

  const got = readShared(file({
    nome: { a: 1 },
    estilo: {
      body: { pattern: 'constructor', color: '"><img src=x>', angle: 1e9, gradient: 'linear' }, eyes: { border: '__proto__', center: 7 },
      frame: { style: 'fita', text: 'a'.repeat(999), font: '../../x', textSize: 'NaN' }, logo: { src: 'https://site.com/rastreio.png' }, margin: -4, level: 'Z',
    },
    conteudo: { tipo: 'lista', valores: { rows: ['x'], outro: 'y' } }, saida: { format: 'toString', size: 9, sticker: null }, salvos: [null, { nome: 'B' }],
  }));
  const D = cleanStyle({});
  assert.deepEqual(got.style, { ...D, body: { ...D.body, gradient: 'linear', angle: 360 }, frame: { ...D.frame, style: 'fita', text: 'a'.repeat(40) }, margin: 0 });
  assert.deepEqual(got.work, { kind: 'lista', values: { rows: '' }, output: { format: 'png', size: 2000, sticker: 5 } });
  assert.deepEqual(got.saved.map((s) => s.name), ['Estilo 1', 'B']);
  assert.equal(got.lost, true);
  assert.equal(readShared(file({ conteudo: { tipo: 'constructor' } })).work, null);
});
