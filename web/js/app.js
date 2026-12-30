import { FORMATS, SIZES, download, exportFile, printSize } from './export.js';
import { fontNow, loadFont } from './fonts.js';
import { fileName, readLink } from './link.js';
import { logoFromFile, logoFromIcon } from './logo.js';
import { BODY } from './qr/body.js';
import { BORDER, CENTER } from './qr/eyes.js';
import { FRAMES } from './qr/frames.js';
import { ICONS } from './qr/icons.js';
import { buildMatrix } from './qr/matrix.js';
import { move, rrect, toD } from './qr/path.js';
import { buildScene } from './qr/scene.js';
import { FONTS } from './qr/text.js';
import { findFix, testReading } from './reading.js';
import { svgBody, toSVG } from './render/svg.js';
import { canRedo, canUndo, load, patch, redoStyle, setLink, setOutput, setSaved, setStyle, state, subscribe, undoStyle } from './store.js';
import { DEFAULT_STYLE, MODELS } from './style.js';
import { contrast, darkenTo, hexOf, luminance, rgbOf } from './color.js';
import { colorField, setColorSources } from './ui/colorpicker.js';
import { block, group, segmented, slider, textField, tiles, toggle } from './ui/controls.js';
import { h, icon } from './ui/dom.js';

const $ = (s) => document.querySelector(s);
const EXAMPLE = 'https://seusite.com.br';
const DESK = '#dfe3e5';
const GROUNDS = [{ id: DESK, label: 'Mesa' }, { id: '#ffffff', label: 'Papel branco' }, { id: '#c9a77c', label: 'Papel kraft' }, { id: '#1c1c1c', label: 'Preto' }];
const SHOTS = ['De perto', 'De longe', 'Torto e na sombra']; // na ordem de check.js

let picked = DESK;
/** Onde o QR vai ser colado. Um QR transparente não tem mesa: o padrão dele é papel branco. */
const ground = () => (state.style.background.transparent && picked === DESK ? '#ffffff' : picked);
let link = { url: '', show: '' };
let scene = null;

const usesText = (style) => FRAMES[style.frame.style]?.text && style.frame.text.trim() !== '';
const target = () => link.url || EXAMPLE;

// ---------- avisos rápidos ----------

let toastTimer = 0;
function toast(message, action) {
  const box = $('.toast');
  box.replaceChildren(message, ...(action ? [h('button', { type: 'button', onclick: () => { action.run(); box.classList.remove('on'); } }, action.label)] : []));
  box.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), action ? 7000 : 3200);
}

// ---------- miniaturas ----------

const svg = (viewBox, body) => `<svg viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;
const MINI = ['0111010', '1100011', '0101110', '1111001', '0010111', '1101100', '0111010'];
const list = (set, art) => Object.entries(set).map(([id, o]) => ({ id, label: o.label, art: art(o, id) }));

const bodyArt = (o) => svg('-.3 -.3 7.6 7.6', `<path fill-rule="evenodd" d="${toD(o.draw((x, y) => MINI[y]?.[x] === '1', 7))}"/>`);
const borderArt = (o) => svg('-4.5 -4.5 9 9', `<path fill-rule="evenodd" d="${toD(o.draw())}"/>`);
const centerArt = (o) => svg('-2.7 -2.7 5.4 5.4', `<path d="${toD(o.draw())}"/>`);
const iconArt = (o) => {
  const [x0, y0, x1, y1] = o.box;
  const side = Math.max(x1 - x0, y1 - y0);
  return svg(`${(x0 + x1 - side) / 2} ${(y0 + y1 - side) / 2} ${side} ${side}`, `<path d="${o.path}"/>`);
};

function frameArt(o) {
  const S = 25;
  const { n, cells } = buildMatrix('QR', 'L');
  const qr = BODY.quadrado.draw((x, y) => Boolean(cells[y]?.[x]), n);
  const f = o.draw
    ? o.draw({ S, u: S / 33, ink: '#000000', tint: '#ffffff', bg: '#ffffff', say: (w, hh) => rrect(-w * 0.36, -hh * 0.3, w * 0.72, hh * 0.6, hh * 0.3) })
    : { w: S, h: S, x: 0, y: 0, items: [{ path: rrect(0, 0, S, S, 0), fill: '#ffffff' }] };
  const side = Math.max(f.w, f.h);
  return svg(`${(f.w - side) / 2} ${(f.h - side) / 2} ${side} ${side}`, svgBody({ items: [...f.items, { path: move(qr, f.x + 2, f.y + 2), fill: '#9aa2a7' }] }));
}

// ---------- painéis ----------

const st = () => state.style;
const color = (label, grp, key) => colorField({ label, get: () => st()[grp][key], set: (v) => patch(grp, { [key]: v }, `${grp}.${key}`) });
const row = (...kids) => block({ class: 'row' }, ...kids);

function framePane() {
  const hasFrame = () => st().frame.style !== 'nenhuma';
  const hasText = () => FRAMES[st().frame.style]?.text;
  const words = group('Frase');
  const inner = block({},
    textField({ label: 'Texto', placeholder: 'Sem frase', get: () => st().frame.text, set: (v) => patch('frame', { text: v }, 'frame.text') }),
    tiles({
      title: 'Fonte', size: 'font',
      options: Object.entries(FONTS).map(([id, label]) => ({ id, label, art: `<span style="font-family:'frase-${id}'">${label}</span>` })),
      get: () => st().frame.font, set: (v) => patch('frame', { font: v }),
    }),
    slider({ label: 'Tamanho da frase', min: 0.5, max: 1, step: 0.05, get: () => st().frame.textSize, set: (v) => patch('frame', { textSize: v }, 'frame.textSize'), format: (v) => `${Math.round(v * 100)}%` }));
  words.append(inner);
  const textBlock = block({ when: hasText }, words);
  words.sync = inner.sync;
  const tint = block({ when: () => hasText() && !FRAMES[st().frame.style].loose, class: 'bare' }, color('Frase', 'frame', 'textColor'));
  const colors = group('Cores da moldura');
  const colorRow = row(color('Moldura', 'frame', 'color'), tint);
  colors.append(colorRow);
  colors.sync = colorRow.sync;
  return block({ class: 'stack' },
    tiles({ title: 'Moldura', size: 'l', options: list(FRAMES, frameArt), get: () => st().frame.style, set: (v) => patch('frame', { style: v }) }),
    block({ when: hasFrame }, colors),
    textBlock);
}

function shapePane() {
  const section = (title, ...kids) => {
    const g = group(title);
    const inner = block({}, ...kids);
    g.append(inner);
    g.sync = inner.sync;
    return g;
  };
  return block({ class: 'stack' },
    tiles({ title: 'Forma dos módulos', options: list(BODY, bodyArt), get: () => st().body.pattern, set: (v) => patch('body', { pattern: v }) }),
    section('Cor dos módulos',
      segmented({ label: 'Preenchimento', options: [{ id: 'nenhum', label: 'Cor única' }, { id: 'linear', label: 'Degradê linear' }, { id: 'radial', label: 'Degradê radial' }], get: () => st().body.gradient, set: (v) => patch('body', { gradient: v }) }),
      row(color('Cor', 'body', 'color'), block({ class: 'bare', when: () => st().body.gradient !== 'nenhum' }, color('Segunda cor', 'body', 'color2'))),
      block({ when: () => st().body.gradient === 'linear' },
        slider({ label: 'Direção do degradê', min: 0, max: 360, step: 5, get: () => st().body.angle, set: (v) => patch('body', { angle: v }, 'body.angle'), format: (v) => `${v}°` }))),
    section('Fundo',
      toggle({ label: 'Fundo transparente', get: () => st().background.transparent, set: (v) => patch('background', { transparent: v }) }),
      block({ when: () => !st().background.transparent, class: 'row' }, color('Cor do fundo', 'background', 'color')),
      block({ when: () => st().background.transparent }, h('p', { class: 'hint' }, 'Em “Ver sobre”, acima da prévia, escolha onde ele vai ser colado. O teste de leitura usa esse fundo.')),
      slider({ label: 'Margem em volta do código', min: 0, max: 6, step: 1, get: () => st().margin, set: (v) => setStyle({ ...st(), margin: v }, 'margin'), format: (v) => (v === 1 ? '1 módulo' : `${v} módulos`) })),
    section('Correção de erro',
      segmented({
        label: 'Quanto do código pode estar coberto ou sujo e ainda ler',
        options: [{ id: 'auto', label: 'Automática' }, { id: 'L', label: '7%' }, { id: 'M', label: '15%' }, { id: 'Q', label: '25%' }, { id: 'H', label: '30%' }],
        get: () => st().level, set: (v) => setStyle({ ...st(), level: v }),
      })));
}

function cornersPane() {
  const colors = group('Cor dos cantos');
  const inner = block({},
    toggle({ label: 'Mesma cor dos módulos', get: () => st().eyes.sameColor, set: (v) => patch('eyes', { sameColor: v }) }),
    block({ class: 'row', when: () => !st().eyes.sameColor }, color('Borda', 'eyes', 'borderColor'), color('Centro', 'eyes', 'centerColor')));
  colors.append(inner);
  colors.sync = inner.sync;
  return block({ class: 'stack' },
    tiles({ title: 'Borda dos cantos', options: list(BORDER, borderArt), get: () => st().eyes.border, set: (v) => patch('eyes', { border: v }) }),
    tiles({ title: 'Centro dos cantos', options: list(CENTER, centerArt), get: () => st().eyes.center, set: (v) => patch('eyes', { center: v }) }),
    colors);
}

async function useLogoFile(file) {
  try {
    const logo = await logoFromFile(file);
    const old = st().logo;
    setStyle({ ...st(), logo: old ? { ...logo, size: old.icon ? logo.size : old.size, gap: old.gap, clear: old.clear === 'contorno' && !logo.mask ? 'retangulo' : old.clear } : logo });
    selectTab('logo');
  } catch (e) {
    toast(e.message);
  }
}

/** Distribui as cores da logo: a mais escura nos módulos, outra nos cantos. */
function dressLikeLogo() {
  const { logo, background } = st();
  const bg = background.transparent ? ground() : background.color;
  const byDark = [...logo.colors].sort((a, b) => contrast(b, bg) - contrast(a, bg));
  const main = darkenTo(byDark[0], bg, 4.5);
  const vivid = logo.colors.find((c) => c !== byDark[0]) || byDark[0];
  setStyle({
    ...st(),
    body: { ...st().body, color: main, gradient: 'nenhum' },
    eyes: { ...st().eyes, sameColor: false, borderColor: darkenTo(vivid, bg, 1.8), centerColor: darkenTo(vivid, bg, 1.8) },
    frame: { ...st().frame, color: main, textColor: '#ffffff' },
  });
}

function logoPane() {
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif', class: 'sr', id: 'logo-file', onchange: () => { if (file.files[0]) useLogoFile(file.files[0]); file.value = ''; } });
  const upload = group('Sua logo');
  const name = h('strong');
  const thumb = h('img', { alt: '' });
  const current = h('div', { class: 'logo-now' }, thumb, name,
    h('label', { for: 'logo-file', class: 'btn' }, 'Trocar'),
    h('button', { type: 'button', class: 'btn-icon', title: 'Tirar a logo', 'aria-label': 'Tirar a logo', onclick: () => setStyle({ ...st(), logo: null }) }, icon('trash')));
  const empty = h('label', { for: 'logo-file', class: 'dropzone' }, icon('upload'), h('span', {}, h('strong', {}, 'Escolher imagem'), h('small', {}, 'Ou arraste para a página, ou cole com Ctrl+V. PNG, JPG, SVG ou WebP.')));
  upload.append(file, current, empty);
  upload.sync = () => {
    const { logo } = st();
    const own = Boolean(logo?.src);
    current.hidden = !own;
    empty.hidden = own;
    if (own) {
      name.textContent = logo.name;
      if (thumb.getAttribute('src') !== logo.src) thumb.src = logo.src;
    }
  };
  const set = (values, tag) => patch('logo', values, tag);
  const settings = group('Ajuste da logo');
  const inner = block({},
    slider({ label: 'Tamanho', min: 0.1, max: 0.4, step: 0.01, get: () => st().logo.size, set: (v) => set({ size: v }, 'logo.size'), format: (v) => `${Math.round(v * 100)}%` }),
    segmented({
      label: 'Espaço limpo atrás da logo',
      options: [{ id: 'retangulo', label: 'Retângulo' }, { id: 'circulo', label: 'Círculo' }, { id: 'contorno', label: 'Contorno' }, { id: 'nada', label: 'Nenhum' }],
      get: () => st().logo.clear,
      set: (v) => {
        if (v === 'contorno' && !st().logo.mask) {
          toast('O contorno precisa de uma logo com fundo transparente.');
          settings.sync();
        } else set({ clear: v });
      },
    }),
    block({ when: () => st().logo.clear !== 'nada' },
      slider({ label: 'Folga em volta', min: 0, max: 3, step: 0.5, get: () => st().logo.gap, set: (v) => set({ gap: v }, 'logo.gap'), format: (v) => `${String(v).replace('.', ',')} ${v === 1 ? 'módulo' : 'módulos'}` })),
    block({ class: 'row', when: () => Boolean(st().logo.icon) }, color('Cor do ícone', 'logo', 'color')),
    block({ when: () => st().logo.colors?.length > 0 },
      h('button', { type: 'button', class: 'btn', onclick: dressLikeLogo }, 'Usar as cores da logo no QR')));
  settings.append(inner);
  settings.sync = inner.sync;
  const icons = tiles({
    title: 'Ou um ícone pronto', size: 's', options: list(ICONS, iconArt),
    get: () => st().logo?.icon,
    set: async (id) => {
      const logo = await logoFromIcon(id, st().logo?.icon ? st().logo.color : st().body.color);
      const old = st().logo;
      setStyle({ ...st(), logo: old?.icon ? { ...logo, size: old.size, gap: old.gap, clear: old.clear } : logo });
    },
  });
  const removeIcon = block({ when: () => Boolean(st().logo?.icon) }, h('button', { type: 'button', class: 'btn', onclick: () => setStyle({ ...st(), logo: null }) }, 'Tirar o ícone'));
  return block({ class: 'stack' }, upload, block({ when: () => Boolean(st().logo) }, settings), icons, removeIcon);
}

/** Cor de trás de um estilo salvo: um tom claro da cor principal dele. */
const wash = (style) => hexOf(rgbOf(style.body.color).map((v) => v * 0.28 + 255 * 0.72));

function modelsPane() {
  const art = (style) => {
    if (usesText(style) && !fontNow(style.frame.font)) loadFont(style.frame.font).then(() => queue(drawModels)).catch(() => {});
    const s = buildScene(style, target(), fontNow(style.frame.font));
    return s ? toSVG(s) : '';
  };
  const withLogo = (style) => ({ ...style, logo: st().logo });
  const mine = group('Meus estilos');
  const ready = group('Modelos prontos');
  const mineGrid = h('div', { class: 'models' });
  const readyGrid = h('div', { class: 'models' });
  const nameInput = h('input', { type: 'text', maxlength: '40', placeholder: 'Nome do estilo', 'aria-label': 'Nome do estilo' });
  const form = h('form', { class: 'save-form', onsubmit: (e) => {
    e.preventDefault();
    const name = nameInput.value.trim() || `Estilo ${state.saved.length + 1}`;
    setSaved([{ id: crypto.randomUUID(), name, style: st() }, ...state.saved]);
    nameInput.value = '';
    toast(`Estilo “${name}” salvo`);
  } }, nameInput, h('button', { type: 'submit', class: 'btn' }, 'Salvar estilo atual'));
  mine.append(form, mineGrid);
  ready.append(readyGrid);

  let picks = []; // [botão, estilo], para marcar o que está em uso
  const card = (label, style, wall, onRemove) => {
    const pick = h('button', { type: 'button', class: 'model-pick', style: `--wall:${wall}`, html: art(style), 'aria-label': `Usar o estilo ${label}`, onclick: () => { setStyle(style); stamp(); } });
    picks.push([pick, JSON.stringify(style)]);
    return h('div', { class: 'model' }, pick, h('span', {}, label), onRemove && h('button', { type: 'button', class: 'model-del', title: `Apagar ${label}`, 'aria-label': `Apagar ${label}`, onclick: onRemove }, icon('close')));
  };
  const markCurrent = () => {
    const now = JSON.stringify(st());
    for (const [b, style] of picks) b.setAttribute('aria-pressed', String(style === now));
  };

  let drawn = '';
  function drawModels() {
    const { logo } = st();
    const seen = [target(), state.saved.map((s) => s.id).join(), logo && JSON.stringify([logo.name, logo.size, logo.gap, logo.clear, logo.color]), Object.keys(FONTS).filter(fontNow).join()].join('|');
    if (seen === drawn) return markCurrent();
    drawn = seen;
    picks = [];
    mine.style.order = state.saved.length ? '-1' : '';
    mineGrid.replaceChildren(...state.saved.map((s) => card(s.name, s.style, wash(s.style), () => {
      const before = state.saved;
      setSaved(before.filter((x) => x.id !== s.id));
      toast(`“${s.name}” apagado`, { label: 'Desfazer', run: () => setSaved(before) });
    })));
    readyGrid.replaceChildren(...MODELS.map((m) => card(m.label, withLogo(m.style), m.wall)));
    return markCurrent();
  }
  const el = h('div', { class: 'stack' }, ready, mine);
  el.sync = () => { markCurrent(); queue(drawModels); };
  return el;
}

// Junta redesenhos pesados que chegam em sequência.
const queued = new Map();
function queue(fn, wait = 120) {
  clearTimeout(queued.get(fn));
  queued.set(fn, setTimeout(fn, wait));
}

const TABS = [
  { id: 'modelos', label: 'Modelos', build: modelsPane },
  { id: 'moldura', label: 'Moldura', build: framePane },
  { id: 'forma', label: 'Forma', build: shapePane },
  { id: 'cantos', label: 'Cantos', build: cornersPane },
  { id: 'logo', label: 'Logo', build: logoPane },
];
let tab = 'modelos';
const panes = {};

function selectTab(id, focus) {
  tab = id;
  const t = TABS.find((x) => x.id === id);
  panes[id] ??= t.build();
  const pane = $('.pane');
  if (pane.firstChild !== panes[id]) {
    pane.replaceChildren(panes[id]);
    pane.scrollTop = 0;
  }
  pane.setAttribute('aria-labelledby', `tab-${id}`);
  document.querySelectorAll('.tabs [role=tab]').forEach((b) => {
    const on = b.dataset.id === id;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  panes[id].sync();
}

function buildTabs() {
  $('.tabs').append(...TABS.map((t, i) => h('button', {
    type: 'button', role: 'tab', id: `tab-${t.id}`, 'data-id': t.id, onclick: () => selectTab(t.id),
    onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) selectTab(TABS[(i + step + TABS.length) % TABS.length].id, true);
    },
  }, t.label)));
}

// ---------- prévia ----------

const blobs = new Map();
/** Endereço curto para a logo, para não copiar a imagem inteira a cada redesenho. */
function blobFor(src) {
  if (!blobs.has(src)) {
    for (const url of blobs.values()) if (url) URL.revokeObjectURL(url);
    blobs.clear();
    blobs.set(src, null);
    fetch(src).then((r) => r.blob()).then((b) => { blobs.set(src, URL.createObjectURL(b)); refresh(); }).catch(() => {});
  }
  return blobs.get(src) || src;
}

function paintPreview() {
  const el = $('#preview');
  const style = st();
  if (usesText(style) && !fontNow(style.frame.font)) loadFont(style.frame.font).then(refresh).catch(() => toast('A fonte da frase não carregou. Recarregue a página.'));
  scene = buildScene(style, target(), fontNow(style.frame.font));
  const paper = $('.paper');
  paper.classList.toggle('example', !link.url || !scene);
  if (!scene) return;
  const { w, h: tall } = scene;
  const [gap, len] = [w * 0.014, w * 0.034];
  const rim = gap + len;
  el.setAttribute('viewBox', `${-rim} ${-rim} ${w + rim * 2} ${tall + rim * 2}`);
  // Marcas de corte: mostram até onde vai o arquivo baixado.
  el.querySelector('.marks').setAttribute('d', [[0, -1], [w, 1]].flatMap(([x, sx]) => [[0, -1], [tall, 1]]
    .map(([y, sy]) => `M${x + sx * gap} ${y}h${sx * len}M${x} ${y + sy * gap}v${sy * len}`)).join(''));
  el.querySelector('g').innerHTML = svgBody({ items: scene.items.filter((it) => !it.image) });
  const pic = scene.items.find((it) => it.image);
  const img = el.lastElementChild;
  if (pic) {
    const src = blobFor(pic.image);
    if (img.getAttribute('href') !== src) img.setAttribute('href', src);
    for (const [k, v] of Object.entries({ x: pic.x, y: pic.y, width: pic.w, height: pic.h })) img.setAttribute(k, v);
  } else img.removeAttribute('href');
  const stage = $('.stage');
  stage.style.setProperty('--ground', ground());
  stage.classList.toggle('dark', luminance(ground()) < 0.2);
}

/** Responde à escolha de um modelo: o QR novo assenta na mesa como um carimbo. */
function stamp() {
  const el = $('#preview');
  el.classList.remove('stamp');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('stamp')));
}

function buildGround() {
  const list = h('div', { class: 'ground-list', role: 'radiogroup', 'aria-label': 'Ver sobre' });
  const buttons = GROUNDS.map((g) => h('button', { type: 'button', class: 'ground-pick', role: 'radio', title: g.label, 'aria-label': g.label, style: `--c:${g.id}`, onclick: () => { picked = g.id; refresh(); } }));
  list.append(...buttons);
  list.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const open = buttons.filter((b) => !b.hidden);
    const next = open[(open.indexOf(document.activeElement) + step + open.length) % open.length];
    next.click();
    next.focus();
  });
  const el = $('.ground');
  el.append(h('span', { 'aria-hidden': 'true' }, 'Ver sobre'), list);
  el.sync = () => GROUNDS.forEach((g, i) => {
    const on = g.id === ground();
    buttons[i].hidden = g.id === DESK && st().background.transparent;
    buttons[i].setAttribute('aria-checked', String(on));
    buttons[i].tabIndex = on ? 0 : -1;
  });
}

// ---------- leitura ----------

let testId = 0;
function showVerdict(kind, text, action) {
  const box = $('.verdict');
  box.dataset.kind = kind;
  const mark = { boa: 'check', limite: 'alert', falha: 'fail' }[kind];
  box.replaceChildren(...[mark && icon(mark), h('p', {}, ...text), action].filter(Boolean));
}

/** Mostra as três imagens que o leitor tentou abrir, com o resultado de cada uma. */
function showShots(views = []) {
  const box = $('.shots');
  box.hidden = !views.length;
  box.replaceChildren(...views.map(({ img, ok }, i) => {
    const full = h('canvas', { width: img.width, height: img.height });
    full.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    const shot = h('canvas', { width: 128, height: 128 });
    const g = shot.getContext('2d');
    g.fillStyle = i === 2 ? '#8d9194' : ground();
    g.fillRect(0, 0, 128, 128);
    const k = ([128, 62, 150][i]) / Math.max(img.width, img.height);
    g.drawImage(full, 64 - (img.width * k) / 2, 64 - (img.height * k) / 2, img.width * k, img.height * k);
    return h('figure', { class: ok ? 'read' : 'missed' }, h('div', {}, shot, icon(ok ? 'check' : 'close')),
      h('figcaption', {}, SHOTS[i], h('span', { class: 'sr' }, ok ? ': leu' : ': não leu')));
  }));
}

async function judge() {
  const id = ++testId;
  const current = () => id === testId;
  if (!link.url || !scene) showShots();
  if (!link.url) return showVerdict('vazio', [h('strong', {}, 'Este é só um exemplo. '), link.error ? 'Complete o link para gerar o seu.' : 'Cole o link para gerar o seu.']);
  if (!scene) return showVerdict('falha', [h('strong', {}, 'Link longo demais. '), 'Um QR code guarda até uns 2.900 caracteres.']);
  const style = st();
  try {
    if (usesText(style)) await loadFont(style.frame.font);
    const r = await testReading(style, link.url, ground());
    if (!current()) return;
    showShots(r.views);
    if (r.level === 'boa') return showVerdict('boa', [h('strong', {}, 'Leitura boa. '), link.note ? 'Abre ' : 'Abre direto ', h('span', { title: link.url }, link.show.length > 64 ? `${link.show.slice(0, 63)}…` : link.show)]);
    const title = r.level === 'falha' ? 'Não lê. ' : 'Leitura no limite. ';
    const why = r.inverted ? 'Parte dos celulares não lê módulos claros em fundo escuro.' : r.pale ? 'As cores têm pouco contraste com este fundo.' : r.level === 'falha' ? 'O teste não conseguiu abrir este QR code.' : 'Pode falhar de longe, com pouca luz ou papel torto.';
    showVerdict(r.level, [h('strong', {}, title), why]);
    const fix = await findFix(style, link.url, ground(), current);
    if (!current() || !fix) return;
    showVerdict(r.level, [h('strong', {}, title), fix.why], h('button', { type: 'button', class: 'btn', onclick: () => setStyle(fix.style) }, fix.label));
  } catch (e) {
    if (current()) showVerdict('limite', ['O teste de leitura não rodou. Escaneie com o celular antes de usar.']);
    console.error(e);
  }
}

// ---------- saída ----------

const cm = (v) => `${String(Math.ceil(v * 2) / 2).replace('.', ',')} cm`;
const outUI = {};

function buildOut() {
  const pick = (label, options, get, set) => segmented({ label, options, get, set });
  outUI.format = pick('Formato', Object.entries(FORMATS).map(([id, f]) => ({ id, label: f.label })), () => state.output.format, (format) => setOutput({ format }));
  outUI.size = pick('Largura', SIZES.map((s) => ({ id: s, label: `${s} px` })), () => state.output.size, (size) => setOutput({ size }));
  outUI.hint = h('p', { class: 'out-hint' });
  outUI.copy = h('button', { type: 'button', class: 'btn', title: 'Copiar imagem', 'aria-label': 'Copiar imagem', onclick: copyImage }, icon('copy'), 'Copiar imagem');
  outUI.save = h('button', { type: 'button', class: 'btn-main', onclick: saveFile }, icon('download'), h('span'));
  $('.out').append(outUI.format, outUI.size, h('div', { class: 'out-actions' }, outUI.copy, outUI.save), outUI.hint);
}

function syncOut() {
  const { format, size } = state.output;
  const f = FORMATS[format];
  outUI.format.sync();
  outUI.size.sync();
  outUI.size.hidden = !f.raster;
  const least = scene ? `Imprima com pelo menos ${cm(Math.max(2, scene.w * 0.05))}` : '';
  const tall = scene ? Math.round((size * scene.h) / scene.w) : size;
  outUI.hint.textContent = f.raster ? `${size} × ${tall} px. ${least}. Impresso, fica nítido até ${printSize(size)} cm.` : `${f.hint} ${least}.`;
  outUI.save.lastChild.textContent = `Baixar ${f.label}`;
  outUI.save.disabled = outUI.copy.disabled = !link.url || !scene;
}

async function freshScene() {
  if (usesText(st())) await loadFont(st().frame.font);
  return buildScene(st(), link.url, fontNow(st().frame.font));
}

async function saveFile() {
  const { format, size } = state.output;
  outUI.save.disabled = true;
  try {
    const name = `${fileName(link.url)}.${format}`;
    download(await exportFile(await freshScene(), format, size, link.url), name);
    toast(`Baixado: ${name}`);
  } catch (e) {
    toast(`Não deu para gerar o arquivo. ${e.message}`);
  } finally {
    syncOut();
  }
}

async function copyImage() {
  try {
    // O Safari exige a promessa dentro do ClipboardItem.
    const blob = freshScene().then((s) => exportFile(s, 'png', 1000));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast('Imagem copiada');
  } catch {
    toast('O navegador não deixou copiar. Use o botão de baixar.');
  }
}

// ---------- link ----------

function applyLink(raw) {
  link = readLink(raw);
  const input = $('#link');
  const note = $('#link-note');
  input.toggleAttribute('aria-invalid', Boolean(link.error));
  note.classList.toggle('bad', Boolean(link.error));
  note.textContent = link.error || link.note
    || (link.url.length > 150 ? 'Link longo deixa o QR mais denso. Um endereço curto lê melhor em tamanho pequeno.' : '');
}

// ---------- montagem ----------

let frame = 0;
function refresh() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    paintPreview();
    panes[tab]?.sync();
    $('.ground').sync();
    history.undo.disabled = !canUndo();
    history.redo.disabled = !canRedo();
    syncOut();
    queue(judge, 260);
  });
}

const history = {};
function buildHistory() {
  history.undo = h('button', { type: 'button', class: 'btn-icon', title: 'Desfazer (Ctrl+Z)', 'aria-label': 'Desfazer', onclick: undoStyle }, icon('undo'));
  history.redo = h('button', { type: 'button', class: 'btn-icon', title: 'Refazer (Ctrl+Shift+Z)', 'aria-label': 'Refazer', onclick: redoStyle }, icon('redo'));
  const reset = h('button', { type: 'button', class: 'btn-quiet', onclick: () => { setStyle(DEFAULT_STYLE); toast('Aparência zerada', { label: 'Desfazer', run: undoStyle }); } }, 'Recomeçar');
  $('.history').append(history.undo, history.redo, reset);
}

const typing = (el) => el?.matches?.('input[type=text], textarea');
const imageIn = (data) => [...(data?.files || [])].find((f) => f.type.startsWith('image/'));

function bindPage() {
  const input = $('#link');
  input.addEventListener('input', () => { applyLink(input.value); setLink(input.value); });
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || typing(e.target)) return;
    const key = e.key.toLowerCase();
    if (key === 'z') { e.preventDefault(); (e.shiftKey ? redoStyle : undoStyle)(); }
    if (key === 'y') { e.preventDefault(); redoStyle(); }
  });
  addEventListener('paste', (e) => {
    const file = imageIn(e.clipboardData);
    if (file) { e.preventDefault(); useLogoFile(file); return; }
    if (typing(e.target)) return;
    const text = e.clipboardData.getData('text/plain').trim();
    if (!text) return;
    input.value = text;
    applyLink(text);
    setLink(text);
    input.focus();
  });
  const drop = $('.drop');
  const dragging = (e) => e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', (e) => { if (dragging(e)) drop.hidden = false; });
  addEventListener('dragover', (e) => { if (dragging(e)) e.preventDefault(); });
  drop.addEventListener('dragleave', () => { drop.hidden = true; });
  addEventListener('drop', (e) => {
    if (!dragging(e)) return;
    e.preventDefault();
    drop.hidden = true;
    const file = e.dataTransfer.files[0];
    if (file) useLogoFile(file);
  });
}

function suggestedColors() {
  const s = st();
  const used = [s.body.color, s.body.gradient !== 'nenhum' && s.body.color2, !s.eyes.sameColor && s.eyes.borderColor, !s.eyes.sameColor && s.eyes.centerColor,
    s.frame.style !== 'nenhuma' && s.frame.color, !s.background.transparent && s.background.color].filter(Boolean);
  const brand = ICONS[s.logo?.icon]?.brand;
  return [{ title: 'Da marca', colors: brand ? [brand] : [] }, { title: 'Da logo', colors: s.logo?.colors || [] }, { title: 'Neste QR', colors: [...new Set(used)] }];
}

async function start() {
  for (const id of Object.keys(FONTS)) {
    document.fonts.add(new FontFace(`frase-${id}`, `url(/fonts/frase/${id}.ttf)`, { display: 'swap' }));
  }
  buildTabs();
  buildGround();
  buildHistory();
  buildOut();
  bindPage();
  setColorSources(suggestedColors);
  let warned = false;
  try {
    await load(() => {
      if (!warned) toast('O My QR foi fechado no terminal. Você ainda pode baixar, mas os estilos não serão salvos.');
      warned = true;
    });
  } catch {
    toast('Não consegui abrir seus estilos salvos. Rode myqr de novo no terminal.');
  }
  const input = $('#link');
  const given = new URLSearchParams(location.search).get('link');
  if (given) {
    window.history.replaceState(null, '', '/');
    setLink(given);
  }
  input.value = state.link;
  applyLink(state.link);
  subscribe(refresh);
  selectTab('modelos');
  refresh();
  if (!state.link) input.focus();
}

start();
