import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { afterEach, test } from 'node:test';
import { KINDS, buildContent, crc16, isCNPJ, isCPF, pixCode, readMoney, readPhone, readPixKey } from '../web/js/content.js';
import { setLang } from '../web/js/i18n/index.js';
import { decodeText, readList } from '../web/js/list.js';
import { fillStyle } from '../web/js/style.js';
import { zip } from '../web/js/zip.js';
import { scan } from './helpers.js';

afterEach(() => setLang('pt'));

test('Pix: igual ao exemplo do manual do Banco Central', () => {
  const code = pixCode({ key: '123e4567-e12b-12d1-a456-426655440000', name: 'Fulano de Tal', city: 'BRASILIA' });
  assert.equal(code, '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D');
  assert.equal(crc16('123456789'), '29B1');
});

test('Pix: reconhece o tipo da chave e recusa a errada', () => {
  const type = (s) => readPixKey(s)?.type;
  assert.deepEqual(readPixKey('529.982.247-25'), { key: '52998224725', type: 'CPF' });
  assert.deepEqual(readPixKey('11.222.333/0001-81'), { key: '11222333000181', type: 'CNPJ' });
  assert.deepEqual(readPixKey('12.ABC.345/01DE-35'), { key: '12ABC34501DE35', type: 'CNPJ' });
  assert.deepEqual(readPixKey('(11) 98765-4321'), { key: '+5511987654321', type: 'telefone' });
  assert.deepEqual(readPixKey('+55 11 98765-4321'), { key: '+5511987654321', type: 'telefone' });
  assert.deepEqual(readPixKey('Loja@Exemplo.com.br'), { key: 'loja@exemplo.com.br', type: 'e-mail' });
  assert.equal(type('123E4567-E12B-12D1-A456-426655440000'), 'chave aleatória');
  for (const bad of ['529.982.247-26', '11.222.333/0001-82', '1234', 'loja@', 'abc', '111.111.111-11', '+1 555 123 4567', '52998224726', '(20) 98765-4321']) assert.equal(readPixKey(bad), null, bad);
  assert.ok(isCPF('52998224725') && isCNPJ('11222333000181'));
});

test('Pix: um número que serve de CPF e de celular pede para a pessoa escolher', () => {
  let twin = '';
  for (let i = 0; !twin; i++) {
    const d = `119${String(80000000 + i)}`;
    if (isCPF(d)) twin = d;
  }
  assert.equal(readPixKey(twin).twin, true);
  assert.equal(readPixKey(`(${twin.slice(0, 2)}) ${twin.slice(2)}`).type, 'telefone');
  assert.equal(readPixKey(twin.replace(/(\d{3})(\d{3})(\d{3})(\d\d)/, '$1.$2.$3-$4')).type, 'CPF');
});

test('Pix: valores escritos de vários jeitos', () => {
  const cases = { 10: '10.00', '10,5': '10.50', '25,90': '25.90', '1.234,56': '1234.56', '1,234.56': '1234.56', '1.234': '1234.00', 'R$ 7': '7.00', '0,01': '0.01' };
  for (const [raw, value] of Object.entries(cases)) assert.equal(readMoney(raw), value, raw);
  for (const bad of ['0', 'abc', '1,2,3', '-5', '10,999.9.9']) assert.equal(readMoney(bad), null, bad);
});

test('Pix: tira acentos, corta o nome longo e avisa o que falta', () => {
  const ok = buildContent('pix', { key: 'a@b.co', name: 'Açougue São João da Boa Vista Ltda', city: 'São João del-Rei', amount: '12,50', about: 'Ração' });
  assert.match(ok.text, /5925Acougue Sao Joao da Boa V6015Sao Joao del-Re/);
  assert.match(ok.text, /540512\.50/);
  assert.match(ok.text, /0205Racao/);
  assert.equal(crc16(ok.text.slice(0, -4)), ok.text.slice(-4));
  assert.match(ok.says, /12,50/);
  assert.match(buildContent('pix', { key: '11987654321', name: 'A', city: 'B' }).note, /telefone \(11\) 98765-4321/);
  assert.ok(buildContent('pix', { key: 'a@b.co' }).missing);
  assert.match(buildContent('pix', { key: 'a@b.co', name: 'A', city: 'B', about: 'x'.repeat(80) }).error, /cabe em até/);
});

test('WhatsApp: põe o 55, aceita outros países e escreve a mensagem', () => {
  assert.equal(readPhone('(11) 98765-4321'), '5511987654321');
  assert.equal(readPhone('011 3456-7890'), '551134567890');
  assert.equal(readPhone('+351 912 345 678'), '351912345678');
  assert.equal(readPhone('98765-4321'), null);
  assert.equal(buildContent('whatsapp', { phone: '11987654321', message: 'Olá! Quero 2 & 3' }).text, 'https://wa.me/5511987654321?text=Ol%C3%A1!%20Quero%202%20%26%203');
  setLang('en');
  assert.equal(readPhone('11987654321'), null);
});

test('Wi-Fi e contato: escapam o que confundiria o celular', () => {
  assert.equal(buildContent('wifi', { ssid: 'Café; "Bom"', password: 'a:b,c\\d12' }).text, 'WIFI:T:WPA;S:Café\\; \\"Bom\\";P:a\\:b\\,c\\\\d12;;');
  assert.equal(buildContent('wifi', { ssid: 'Praça', security: 'nopass', password: 'resto', hidden: true }).text, 'WIFI:T:nopass;S:Praça;H:true;;');
  assert.match(buildContent('wifi', { ssid: 'x', password: '123' }).error, /8/);
  const card = buildContent('contato', { name: 'Maria  da Silva', company: 'Sol, Lua; Cia', phone: '11987654321', email: 'm@x.co', site: 'x.com.br' }).text;
  assert.equal(card, 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Silva;Maria da;;;\r\nFN:Maria da Silva\r\nORG:Sol\\, Lua\\; Cia\r\nTEL;TYPE=CELL:+5511987654321\r\nEMAIL:m@x.co\r\nURL:https://x.com.br\r\nEND:VCARD');
  assert.ok(buildContent('contato', { name: 'Maria' }).missing);
});

test('cada tipo de conteúdo é lido de volta igual, com acentos e tudo', async () => {
  const cases = {
    link: { url: 'exemplo.com.br/ação' }, whatsapp: { phone: '11987654321', message: 'Olá, vi o cartaz' },
    pix: { key: '11.222.333/0001-81', name: 'Padaria São José', city: 'Belém', amount: '9,90' },
    wifi: { ssid: 'Pousada Maré', password: 'maré-cheia-2026' },
    contato: { name: 'João Conceição', company: 'Açaí & Cia', role: 'Sócio', phone: '91987654321', email: 'joao@exemplo.com.br', site: 'exemplo.com.br' },
    lista: { rows: 'a.co\nb.co' },
  };
  assert.deepEqual(Object.keys(cases), Object.keys(KINDS));
  for (const [kind, values] of Object.entries(cases)) {
    const { text, says, file } = buildContent(kind, values);
    assert.ok(text && says && file, kind);
    assert.equal((await scan(fillStyle({}), text)).passed, 3, kind);
  }
});

test('lista: nome antes ou depois do link, cabeçalho, repetidos e linhas ruins', () => {
  const { items, bad } = readList('nome;link\nMesa 1;exemplo.com.br/m/1\nexemplo.com.br/m/2\tMesa 2\n\nhttps://x.co/a,b\nMesa 1, x.co/3\nsem link aqui\n"Loja";"https://x.co/?a=1;b=2"');
  assert.deepEqual(items.map((i) => [i.name, i.url, i.file]), [
    ['Mesa 1', 'https://exemplo.com.br/m/1', 'mesa-1'], ['Mesa 2', 'https://exemplo.com.br/m/2', 'mesa-2'],
    ['x.co/a,b', 'https://x.co/a,b', 'x-co-a-b'], ['Mesa 1', 'https://x.co/3', 'mesa-1-2'], ['Loja', 'https://x.co/?a=1;b=2', 'loja'],
  ]);
  assert.deepEqual(bad, [7]);
  const big = Array.from({ length: 600 }, (_, i) => `x.co/${i}`).join('\n');
  assert.equal(readList(big).items.length, 500);
  assert.match(buildContent('lista', { rows: big }).note, /linha 501/);
  assert.equal(decodeText(Uint8Array.from([0x43, 0x61, 0x66, 0xe9]).buffer), 'Café');
  assert.equal(decodeText(new TextEncoder().encode('\ufeffCafé').buffer), 'Café');
});

test('o ZIP abre num programa de verdade', { skip: process.platform === 'win32' }, async () => {
  const files = [{ name: 'maçã.txt', blob: new Blob(['olá']) }, { name: 'b.bin', blob: new Blob([new Uint8Array(5000).map((_, i) => i)]) }];
  const bytes = Buffer.from(await (await zip(files)).arrayBuffer());
  const check = "import sys,io,zipfile;z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()));print(z.testzip(),z.namelist(),z.read('maçã.txt').decode())";
  const out = execFileSync('python3', ['-I', '-X', 'utf8', '-c', check], { input: bytes }).toString();
  assert.equal(out.trim(), "None ['maçã.txt', 'b.bin'] olá");
});
