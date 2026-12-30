// Copia para web/ tudo o que o app usa de terceiros, para ele funcionar
// sem internet e sem dependências em tempo de execução.
// Rode com `npm run vendor` depois de atualizar alguma devDependency.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import svgpath from 'svgpath';
import wawoff2 from 'wawoff2';

const r2 = (v) => Math.round(v * 100) / 100;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nm = (...p) => path.join(root, 'node_modules', ...p);
const web = (...p) => path.join(root, 'web', ...p);

const copies = [
  [nm('qrcode-generator/dist/qrcode.mjs'), web('vendor/qrcode.js')],
  [nm('opentype.js/dist/opentype.min.mjs'), web('vendor/opentype.js')],
  [nm('zxing-wasm/dist/es/share.js'), web('vendor/zxing/share.js')],
  [nm('zxing-wasm/dist/es/reader/index.js'), web('vendor/zxing/reader/index.js')],
  [nm('zxing-wasm/dist/reader/zxing_reader.wasm'), web('vendor/zxing/zxing_reader.wasm')],
  [nm('@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2'), web('fonts/gabarito.woff2')],
];
for (const [from, to] of copies) {
  await fs.mkdir(path.dirname(to), { recursive: true });
  const body = await fs.readFile(from, from.endsWith('js') ? 'utf8' : null);
  await fs.writeFile(to, typeof body === 'string' ? body.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n') : body);
}

// Fontes da frase da moldura. O opentype.js lê TTF, não woff2.
const fonts = [
  ['gabarito', 800], ['montserrat', 700], ['oswald', 600], ['bebas-neue', 400],
  ['archivo-black', 400], ['roboto-slab', 700], ['playfair-display', 700], ['abril-fatface', 400],
  ['lobster', 400], ['pacifico', 400], ['caveat', 700], ['permanent-marker', 400], ['special-elite', 400],
];
await fs.mkdir(web('fonts/frase'), { recursive: true });
for (const [name, weight] of fonts) {
  const woff2 = await fs.readFile(nm(`@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`));
  await fs.writeFile(web(`fonts/frase/${name}.ttf`), await wawoff2.decompress(woff2));
}

// Ícones prontos para o centro do QR (Phosphor, estilo fill). Os caminhos viram
// só M/L/C/Z absolutos porque SVG, canvas e PDF usam a mesma lista de comandos.
const icons = {
  link: ['link-bold', 'Link'], site: ['globe-simple-bold', 'Site'], local: ['map-pin-fill', 'Localização'],
  email: ['envelope-simple-fill', 'E-mail'], telefone: ['phone-fill', 'Telefone'], wifi: ['wifi-high-bold', 'Wi-Fi'],
  contato: ['identification-card-fill', 'Contato'], agenda: ['calendar-dots-fill', 'Agenda'],
  loja: ['storefront-fill', 'Loja'], carrinho: ['shopping-cart-simple-fill', 'Carrinho'],
  cardapio: ['fork-knife-fill', 'Cardápio'], cafe: ['coffee-fill', 'Café'], presente: ['gift-fill', 'Presente'],
  ingresso: ['ticket-fill', 'Ingresso'], play: ['play-fill', 'Vídeo'], musica: ['music-notes-fill', 'Música'],
  foto: ['camera-fill', 'Foto'], livro: ['book-open-fill', 'Livro'], formatura: ['graduation-cap-fill', 'Curso'],
  planta: ['plant-fill', 'Planta'], pata: ['paw-print-fill', 'Pet'], coracao: ['heart-fill', 'Coração'],
  estrela: ['star-fill', 'Estrela'], casa: ['house-fill', 'Casa'],
  whatsapp: ['whatsapp-logo-fill', 'WhatsApp'], instagram: ['instagram-logo-fill', 'Instagram'],
  facebook: ['facebook-logo-fill', 'Facebook'], youtube: ['youtube-logo-fill', 'YouTube'],
  tiktok: ['tiktok-logo-fill', 'TikTok'], linkedin: ['linkedin-logo-fill', 'LinkedIn'], x: ['x-logo-bold', 'X'],
  telegram: ['telegram-logo-fill', 'Telegram'], spotify: ['spotify-logo-fill', 'Spotify'],
  pinterest: ['pinterest-logo-fill', 'Pinterest'], pix: ['pix-logo-fill', 'Pix'], paypal: ['paypal-logo-fill', 'PayPal'],
  bitcoin: ['currency-btc-bold', 'Bitcoin'], github: ['github-logo-fill', 'GitHub'], googleplay: ['google-play-logo-fill', 'Google Play'],
  appstore: ['app-store-logo-fill', 'App Store'],
};
const brands = {
  whatsapp: '#25d366', instagram: '#e4405f', facebook: '#0866ff', youtube: '#ff0000', linkedin: '#0a66c2',
  telegram: '#26a5e4', spotify: '#1db954', pinterest: '#bd081c', pix: '#32bcad', paypal: '#003087', bitcoin: '#f7931a',
  appstore: '#0d96f6',
};
const out = {};
for (const [id, [file, label]] of Object.entries(icons)) {
  const weight = file.endsWith('-bold') ? 'bold' : 'fill';
  const svg = await fs.readFile(nm(`@phosphor-icons/core/assets/${weight}/${file}.svg`), 'utf8');
  const raw = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('');
  const cmds = [];
  let x = 0, y = 0;
  svgpath(raw).abs().unshort().unarc().iterate((s) => {
    const [c, ...n] = s;
    if (c === 'H') cmds.push(['L', (x = n[0]), y]);
    else if (c === 'V') cmds.push(['L', x, (y = n[0])]);
    else if (c === 'Q') {
      cmds.push(['C', x + (2 / 3) * (n[0] - x), y + (2 / 3) * (n[1] - y), n[2] + (2 / 3) * (n[0] - n[2]), n[3] + (2 / 3) * (n[1] - n[3]), n[2], n[3]]);
      [x, y] = [n[2], n[3]];
    } else {
      cmds.push([c, ...n]);
      if (n.length) [x, y] = n.slice(-2);
    }
  });
  // Caixa real do desenho, para o ícone ocupar todo o espaço da logo.
  const xs = [], ys = [];
  for (const c of cmds) for (let i = 1; i < c.length; i += 2) { xs.push(c[i]); ys.push(c[i + 1]); }
  const r = (v) => Math.round(v * 100) / 100;
  out[id] = {
    label,
    ...(brands[id] && { brand: brands[id] }),
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(r),
    path: cmds.map(([c, ...n]) => c + n.map(r).join(' ')).join(''),
  };
}

// Chamadas em texto para o centro, com cada linha esticada até a mesma largura.
const ttf = await fs.readFile(web('fonts/frase/gabarito.ttf'));
const gabarito = opentype.parse(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.length));
function stack(lines, x, y, width, gap) {
  let d = '';
  for (const line of lines) {
    const b = gabarito.getPath(line, 0, 0, 100).getBoundingBox();
    const k = width / (b.x2 - b.x1);
    const p = gabarito.getPath(line, x - b.x1 * k, y - b.y1 * k, 100 * k);
    let [px, py] = [0, 0];
    for (const c of p.commands) {
      if (c.type === 'Q') d += `C${[px + (2 / 3) * (c.x1 - px), py + (2 / 3) * (c.y1 - py), c.x + (2 / 3) * (c.x1 - c.x), c.y + (2 / 3) * (c.y1 - c.y), c.x, c.y].map((v) => v.toFixed(2)).join(' ')}`;
      else if (c.type === 'C') d += `C${[c.x1, c.y1, c.x2, c.y2, c.x, c.y].map((v) => v.toFixed(2)).join(' ')}`;
      else d += c.type + (c.type === 'Z' ? '' : `${c.x.toFixed(2)} ${c.y.toFixed(2)}`);
      if (c.type !== 'Z') [px, py] = [c.x, c.y];
    }
    y += (b.y2 - b.y1) * k + gap;
  }
  return { d, bottom: y - gap };
}
/** Texto entre quatro cantos de mira. */
function sight(lines, gap) {
  const text = stack(lines, 34, 0, 188, gap);
  const shift = (256 - text.bottom) / 2;
  const centered = stack(lines, 34, shift, 188, gap).d;
  const [a, b, t, l] = [0, 256, 16, 62];
  const corners = [
    [[a, a], [l, a], [l, t], [t, t], [t, l], [a, l]], [[b, a], [b, l], [b - t, l], [b - t, t], [b - l, t], [b - l, a]],
    [[b, b], [b - l, b], [b - l, b - t], [b - t, b - t], [b - t, b - l], [b, b - l]], [[a, b], [a, b - l], [t, b - l], [t, b - t], [l, b - t], [l, b]],
  ].map((c) => `M${c.map((p) => p.join(' ')).join('L')}Z`).join('');
  return { box: [0, 0, 256, 256], path: corners + centered };
}
// `lang`: em qual idioma do editor a chamada aparece na lista.
const CALLS = {
  escaneie: ['pt', 'Escaneie aqui', ['ESCANEIE', 'AQUI']], escaneieMira: ['pt', 'Escaneie aqui, com mira', ['ESCANEIE', 'AQUI'], 12],
  scan: ['en', 'Scan me', ['SCAN', 'ME']], scanMira: ['en', 'Scan me, com mira', ['SCAN', 'ME'], 12],
};
for (const [id, [lang, label, lines, gap]] of Object.entries(CALLS)) {
  const plain = gap ? null : stack(lines, 0, 0, 256, 14);
  out[id] = { label, lang, ...(gap ? sight(lines, gap) : { box: [0, 0, 256, r2(plain.bottom)], path: plain.d }) };
}
out.menuMira = { label: 'Menu, com mira', ...sight(['MENU'], 0) };
await fs.writeFile(web('js/qr/icons.js'), `// Gerado por scripts/vendor.mjs. Ícones: Phosphor (MIT).\nexport const ICONS = ${JSON.stringify(out, null, 1)};\n`);
// Ícones da interface.
const ui = {
  undo: 'arrow-u-up-left', redo: 'arrow-u-up-right', trash: 'trash', copy: 'copy', download: 'download-simple',
  dropper: 'eyedropper', check: 'check', alert: 'warning', fail: 'x-circle', close: 'x', upload: 'upload-simple',
  plus: 'plus', reset: 'arrow-counter-clockwise', share: 'share-network',
};
const uiOut = {};
for (const [id, file] of Object.entries(ui)) {
  const svg = await fs.readFile(nm(`@phosphor-icons/core/assets/bold/${file}-bold.svg`), 'utf8');
  uiOut[id] = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('');
}
await fs.writeFile(web('js/ui/icons.js'), `// Gerado por scripts/vendor.mjs. Ícones: Phosphor (MIT).\nexport const UI_ICONS = ${JSON.stringify(uiOut, null, 1)};\n`);
// Avisos de licença de tudo o que foi copiado.
const credits = [
  ['qrcode-generator', 'Codificação do QR'], ['zxing-wasm', 'Teste de leitura (ZXing-C++, Apache-2.0)'],
  ['opentype.js', 'Frase da moldura em contornos'], ['@phosphor-icons/core', 'Ícones'],
  ...fonts.map(([name]) => [`@fontsource/${name}`, 'Fonte']),
];
let notices = '# Licenças de terceiros\n\nGerado por `npm run vendor`.\n';
for (const [name, use] of credits) {
  const pkg = JSON.parse(await fs.readFile(nm(name, 'package.json'), 'utf8'));
  const file = (await fs.readdir(nm(name))).find((f) => /^licen[cs]e/i.test(f));
  const text = file ? (await fs.readFile(nm(name, file), 'utf8')).trim() : `Licença ${pkg.license}. Texto em https://www.npmjs.com/package/${name}`;
  notices += `\n## ${name} ${pkg.version}\n\n${use}. Licença: ${pkg.license}.\n\n\`\`\`text\n${text}\n\`\`\`\n`;
}
await fs.writeFile(path.join(root, 'THIRD_PARTY.md'), notices);
console.log('web/ atualizado');
