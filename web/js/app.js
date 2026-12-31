import { FORMATS, SIZES, download, exportFile, exportSheet, printSize } from './export.js';
import { fontNow, loadFont } from './fonts.js';
import { KINDS, buildContent } from './content.js';
import { LANGS, getLang, number, t, translatePage } from './i18n/index.js';
import { onSite } from './keep.js';
import { decodeText, readList } from './list.js';
import { slug } from './link.js';
import { logoAgain, logoFromFile, logoFromIcon } from './logo.js';
import { BODY } from './qr/body.js';
import { BORDER, CENTER } from './qr/eyes.js';
import { FRAMES } from './qr/frames.js';
import { ICONS } from './qr/icons.js';
import { buildMatrix } from './qr/matrix.js';
import { move, rrect, toD } from './qr/path.js';
import { buildScene } from './qr/scene.js';
import { FONTS } from './qr/text.js';
import { PLACES, drawPlace, drawSheet, loadPhoto } from './places.js';
import { findFix, testReading } from './reading.js';
import { STICKERS, plan, sheets } from './render/sheet.js';
import { svgBody, toSVG } from './render/svg.js';
import { isShared, packStyle, packWork, readShared, sameStyle, updateCommand } from './share.js';
import { canRedo, canUndo, load, openWork, patch, redoStyle, setKind, setLangChoice, setOutput, setSaved, setStyle, setValue, state, subscribe, undoStyle } from './store.js';
import { DEFAULT_STYLE, MODELS, speak } from './style.js';
import { contrast, darkenTo, hexOf, luminance, rgbOf } from './color.js';
import { colorField, setColorSources } from './ui/colorpicker.js';
import { block, group, segmented, slider, tabBar, textField, tiles, toggle } from './ui/controls.js';
import { h, icon } from './ui/dom.js';
import { askForm } from './ui/goal.js';
import { popup } from './ui/popup.js';
import { shareButton } from './ui/share.js';
import { zip } from './zip.js';

const $ = (s) => document.querySelector(s);
const EXAMPLE = 'https://seusite.com.br';
const DESK = '#dfe3e5';
const GROUNDS = [{ id: DESK, label: 'Mesa' }, { id: '#ffffff', label: 'Papel branco' }, { id: '#c9a77c', label: 'Papel kraft' }, { id: '#1c1c1c', label: 'Preto' }];
const SHOTS = ['De perto', 'De longe', 'Torto e na sombra']; // na ordem de check.js

let picked = DESK;
let view = 'qr'; // só o QR, um dos lugares de places.js ou a folha A4
/** Onde o QR vai ser colado. Quem não escolheu fica com o material comum de cada lugar. */
function ground() {
  if (picked !== DESK) return picked;
  if (PLACES[view]) return PLACES[view].paper;
  // Um QR transparente não tem mesa: o padrão dele é papel branco.
  return view === 'folha' || state.style.background.transparent ? '#ffffff' : DESK;
}

let content = buildContent('link');
let at = 0; // qual linha da lista está na prévia
let scene = null;

const valuesNow = () => state.values[state.kind] || {};
const usesText = (style) => FRAMES[style.frame.style]?.text && style.frame.text.trim() !== '';
const target = () => content.text || EXAMPLE;
/** O estilo de uma linha da lista: {nome} na frase vira o nome dela. */
const styleFor = (item, style = state.style) => ({ ...style, frame: { ...style.frame, text: style.frame.text.replace(/\{(nome|name)\}/gi, item?.name ?? '') } });
const styleNow = () => styleFor(content.item);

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
const modules = (v) => t(v === 1 ? '{n} módulo' : '{n} módulos', { n: number(v) });
const framed = () => st().frame.style !== 'nenhuma';
const row = (...kids) => block({ class: 'row' }, ...kids);

/** A frase que combina com o tipo de conteúdo, se a pessoa ainda não escreveu a dela. */
function phraseFor(kind) {
  const { text } = st().frame;
  const stock = Object.values(KINDS).flatMap((k) => [k.call, t(k.call)]);
  return stock.includes(text) ? t(KINDS[kind].call) : text;
}

function framePane() {
  const hasText = () => FRAMES[st().frame.style]?.text;
  const words = group('Frase');
  const inner = block({},
    textField({ label: 'Texto', placeholder: 'Sem frase', get: () => st().frame.text, set: (v) => patch('frame', { text: v }, 'frame.text') }),
    block({ when: () => state.kind === 'lista' && !/\{(nome|name)\}/i.test(st().frame.text) },
      h('button', { type: 'button', class: 'btn', onclick: () => patch('frame', { text: t('{nome}') }) }, t('Escrever o nome de cada link'))),
    block({ when: () => state.kind === 'lista' && /\{(nome|name)\}/i.test(st().frame.text) }, h('p', { class: 'hint' }, t('Cada QR code sai com o nome da linha dele no lugar de {nome}.'))),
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
    tiles({ title: 'Moldura', size: 'l', options: list(FRAMES, frameArt), get: () => st().frame.style, set: (v) => patch('frame', { style: v, text: phraseFor(state.kind) }) }),
    block({ when: framed }, colors),
    textBlock);
}

function shapePane() {
  const clear = { get: () => st().background.transparent, set: (v) => patch('background', { transparent: v }) };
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
      block({ when: () => !framed() }, toggle({ label: 'Fundo transparente', ...clear })),
      block({ when: framed }, toggle({ label: 'Fundo do QR code transparente', ...clear })),
      block({ when: () => !st().background.transparent, class: 'row' }, color('Cor do fundo', 'background', 'color')),
      block({ when: () => st().background.transparent }, h('p', { class: 'hint' }, t('Em “Ver sobre”, acima da prévia, escolha onde ele vai ser colado. O teste de leitura usa esse fundo.'))),
      slider({ label: 'Margem em volta do código', min: 0, max: 6, step: 1, get: () => st().margin, set: (v) => setStyle({ ...st(), margin: v }, 'margin'), format: modules })),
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
    h('label', { for: 'logo-file', class: 'btn' }, t('Trocar')),
    h('button', { type: 'button', class: 'btn-icon', title: t('Tirar a logo'), 'aria-label': t('Tirar a logo'), onclick: () => setStyle({ ...st(), logo: null }) }, icon('trash')));
  const empty = h('label', { for: 'logo-file', class: 'dropzone' }, icon('upload'), h('span', {}, h('strong', {}, t('Escolher imagem')), h('small', {}, t('Ou arraste para a página, ou cole com Ctrl+V. PNG, JPG, SVG ou WebP.'))));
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
          toast(t('O contorno precisa de uma logo com fundo transparente.'));
          settings.sync();
        } else set({ clear: v });
      },
    }),
    block({ when: () => st().logo.clear !== 'nada' },
      slider({ label: 'Folga em volta', min: 0, max: 3, step: 0.5, get: () => st().logo.gap, set: (v) => set({ gap: v }, 'logo.gap'), format: modules })),
    block({ class: 'row', when: () => Boolean(st().logo.icon) }, color('Cor do ícone', 'logo', 'color')),
    block({ when: () => st().logo.colors?.length > 0 },
      h('button', { type: 'button', class: 'btn', onclick: dressLikeLogo }, t('Usar as cores da logo no QR'))));
  settings.append(inner);
  settings.sync = inner.sync;
  const icons = tiles({
    title: 'Ou um ícone pronto', size: 's', options: list(Object.fromEntries(Object.entries(ICONS).filter(([, o]) => !o.lang || o.lang === getLang())), iconArt),
    get: () => st().logo?.icon,
    set: async (id) => {
      const logo = await logoFromIcon(id, st().logo?.icon ? st().logo.color : st().body.color);
      const old = st().logo;
      setStyle({ ...st(), logo: old?.icon ? { ...logo, size: old.size, gap: old.gap, clear: old.clear } : logo });
    },
  });
  const removeIcon = block({ when: () => Boolean(st().logo?.icon) }, h('button', { type: 'button', class: 'btn', onclick: () => setStyle({ ...st(), logo: null }) }, t('Tirar o ícone')));
  return block({ class: 'stack' }, upload, block({ when: () => Boolean(st().logo) }, settings), icons, removeIcon);
}

/** Cor de trás de um estilo salvo: um tom claro da cor principal dele. */
const wash = (style) => hexOf(rgbOf(style.body.color).map((v) => v * 0.28 + 255 * 0.72));

function modelsPane() {
  const art = (style) => {
    if (usesText(style) && !fontNow(style.frame.font)) loadFont(style.frame.font).then(() => queue(drawModels)).catch(() => {});
    const s = buildScene(styleFor(content.item, style), target(), fontNow(style.frame.font));
    return s ? toSVG(s) : '';
  };
  const withLogo = (style) => ({ ...style, logo: st().logo });
  const mine = group('Meus estilos');
  const ready = group('Modelos prontos');
  const mineGrid = h('div', { class: 'models' });
  const readyGrid = h('div', { class: 'models' });
  const nameInput = h('input', { type: 'text', maxlength: '40', placeholder: t('Nome do estilo'), 'aria-label': t('Nome do estilo') });
  const form = h('form', { class: 'save-form', onsubmit: (e) => {
    e.preventDefault();
    const name = nameInput.value.trim() || t('Estilo {n}', { n: state.saved.length + 1 });
    setSaved([{ id: crypto.randomUUID(), name, style: st() }, ...state.saved]);
    nameInput.value = '';
    toast(t('Estilo “{nome}” salvo', { nome: name }));
  } }, nameInput, h('button', { type: 'submit', class: 'btn' }, t('Salvar estilo atual')));
  mine.append(form, mineGrid, h('button', { type: 'button', class: 'text-btn', onclick: pickFile }, t('Abrir um estilo que recebi')));
  ready.append(readyGrid);

  let picks = []; // [botão, estilo], para marcar o que está em uso
  // `apply` é lido no clique: a logo pode ter mudado depois que o cartão foi desenhado.
  const card = (label, style, wall, { onRemove, apply = () => style } = {}) => {
    const id = `modelo-${picks.length}`;
    const pick = h('button', { type: 'button', id, class: 'model-pick', style: `--wall:${wall}`, html: art(style), 'aria-label': t('Usar o estilo {nome}', { nome: label }), onclick: () => { setStyle(apply()); stamp(); } });
    picks.push([pick, JSON.stringify(style)]);
    return h('div', { class: 'model' }, pick, h('label', { for: id }, label), onRemove && h('button', { type: 'button', class: 'model-del', title: t('Apagar {nome}', { nome: label }), 'aria-label': t('Apagar {nome}', { nome: label }), onclick: onRemove }, icon('close')));
  };
  const markCurrent = () => {
    const now = JSON.stringify(st());
    for (const [b, style] of picks) b.setAttribute('aria-pressed', String(style === now));
  };

  let drawn = '';
  function drawModels() {
    const { logo } = st();
    const seen = [target(), content.item?.name, state.saved.map((s) => s.id).join(), logo && JSON.stringify([logo.name, logo.size, logo.gap, logo.clear, logo.color]), Object.keys(FONTS).filter(fontNow).join()].join('|');
    if (seen === drawn) return markCurrent();
    drawn = seen;
    picks = [];
    mine.style.order = state.saved.length ? '-1' : '';
    mineGrid.replaceChildren(...state.saved.map((s) => card(s.name, s.style, wash(s.style), { onRemove: () => {
      const before = state.saved;
      setSaved(before.filter((x) => x.id !== s.id));
      toast(t('“{nome}” apagado', { nome: s.name }), { label: t('Desfazer'), run: () => setSaved(before) });
    } })));
    readyGrid.replaceChildren(...MODELS.map((m) => {
      const apply = () => withLogo(speak(m.style));
      return card(t(m.label), apply(), m.wall, { apply });
    }));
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

function selectTab(id) {
  tab = id;
  panes[id] ??= TABS.find((x) => x.id === id).build();
  const pane = $('.pane');
  if (pane.firstChild !== panes[id]) {
    pane.replaceChildren(panes[id]);
    pane.scrollTop = 0;
  }
  $('.tabs').sync(id);
  panes[id].sync();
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
  const style = styleNow();
  if (usesText(style) && !fontNow(style.frame.font)) loadFont(style.frame.font).then(refresh).catch(() => toast(t('A fonte da frase não carregou. Recarregue a página.')));
  scene = buildScene(style, target(), fontNow(style.frame.font));
  const paper = $('.paper');
  paper.classList.toggle('example', !content.text || !scene);
  if (!scene) return;
  const stage = $('.stage');
  // Num lugar, a cor escolhida vai no material; em volta dele fica sempre a mesa.
  const around = view === 'qr' ? ground() : DESK;
  stage.style.setProperty('--ground', around);
  stage.classList.toggle('dark', luminance(around) < 0.2);
  el.toggleAttribute('hidden', view !== 'qr');
  $('.place').hidden = view === 'qr';
  // A folha de uma lista desenha dezenas de QR codes: espera o controle parar.
  if (view === 'folha' && content.items) return queue(paintPlace);
  if (view !== 'qr') return paintPlace();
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
}

const cm = (v) => `${number(v, { maximumFractionDigits: 1 })} cm`;
/** Menor largura impressa em que uma câmera comum ainda separa os módulos. */
const leastCm = () => Math.max(2, Math.ceil(scene.w * 0.05 * 2) / 2);
/** Troca a logo por um endereço curto, para o navegador não ler a imagem inteira de novo. */
const light = (s) => ({ ...s, items: s.items.map((it) => (it.image ? { ...it, image: blobFor(it.image) } : it)) });

/** As cenas que vão para a folha: a mesma repetida ou uma de cada linha da lista. */
function sheetScenes(limit = Infinity, style = st()) {
  if (!content.items || content.items.length < 2) return [scene];
  return content.items.slice(0, limit).map((it) => buildScene(styleFor(it, style), it.url, fontNow(style.frame.font))).filter(Boolean);
}

function paintPlace() {
  if (view === 'qr' || !scene) return;
  const style = styleNow();
  const box = $('.place');
  const note = $('.view-note');
  let drawn;
  if (view === 'folha') {
    const { sticker } = state.output;
    const list = sheetScenes(plan(sticker, scene.h / scene.w).each).map(light);
    box.innerHTML = drawSheet(sheets(list, sticker).pages[0], ground());
    drawn = sticker;
  } else {
    const call = t(KINDS[state.kind].call);
    const show = content.item?.name || content.show || 'seusite.com.br';
    // Não repete no cartaz a frase que já está na moldura.
    const said = usesText(style) && style.frame.text.trim() === call;
    const { cm: width, print } = drawPlace(view, {
      scene: light(scene), paper: ground(), accent: style.body.color, back: style.background.transparent ? null : style.background.color,
      big: said ? show : call, small: said ? '' : show,
    });
    if (box.firstChild?.tagName !== 'CANVAS') box.replaceChildren(h('canvas', { role: 'img' }));
    const wide = Math.min(box.clientWidth, box.clientHeight * 1.25) * devicePixelRatio;
    print(box.firstChild, Math.min(1400, Math.max(400, Math.ceil(wide / 50) * 50)))
      .catch(() => toast(t('A foto do produto não carregou. Recarregue a página.')));
    drawn = width;
  }
  const small = drawn < leastCm();
  note.classList.toggle('bad', small);
  note.textContent = small
    ? t('Com {largura} ficaria pequeno. Este QR pede pelo menos {minimo}.', { largura: cm(drawn), minimo: cm(leastCm()) })
    : t('Com {largura} de largura, dá para ler a uns {distancia}.', { largura: cm(drawn), distancia: drawn >= 9.5 ? `${number(drawn / 10, { maximumFractionDigits: 1 })} m` : `${Math.round(drawn) * 10} cm` });
}

/** Embaixo da prévia: em que lugar ver, e qual linha da lista. */
function buildViews() {
  const options = [{ id: 'qr', label: 'Só o QR' }, ...Object.entries(PLACES).map(([id, p]) => ({ id, label: p.label })), { id: 'folha', label: 'Folha A4' }];
  const pick = segmented({ label: 'Ver em uso', options, get: () => view, set: (v) => { view = v; refresh(); } });
  const step = (d) => { at = (at + d + content.items.length) % content.items.length; readContent(); refresh(); };
  const where = h('span');
  const walk = h('div', { class: 'walk' },
    h('button', { type: 'button', class: 'btn-icon', title: t('Anterior'), 'aria-label': t('Anterior'), onclick: () => step(-1) }, '‹'), where,
    h('button', { type: 'button', class: 'btn-icon', title: t('Próximo'), 'aria-label': t('Próximo'), onclick: () => step(1) }, '›'));
  const el = $('.views');
  el.append(pick, walk, h('p', { class: 'view-note' }));
  el.sync = () => {
    pick.sync();
    // A folha só faz sentido para quem vai baixar uma.
    pick.querySelectorAll('label').item(options.length - 1).hidden = state.output.format !== 'a4';
    walk.hidden = !(content.items?.length > 1);
    if (!walk.hidden) where.textContent = t('{nome}, {i} de {n}', { nome: content.item.name, i: at + 1, n: content.items.length });
    if (view === 'qr') $('.view-note').textContent = '';
  };
}

/** Responde à escolha de um modelo: o QR novo assenta na mesa como um carimbo. */
function stamp() {
  const el = $('#preview');
  el.classList.remove('stamp');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('stamp')));
}

function buildGround() {
  const list = h('div', { class: 'ground-list', role: 'radiogroup', 'aria-label': t('Ver sobre') });
  const buttons = GROUNDS.map((g) => h('button', { type: 'button', class: 'ground-pick', role: 'radio', title: t(g.label), 'aria-label': t(g.label), style: `--c:${g.id}`, onclick: () => { picked = g.id; refresh(); } }));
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
  el.append(h('span', { 'aria-hidden': 'true' }, t('Ver sobre')), list);
  el.sync = () => GROUNDS.forEach((g, i) => {
    const on = g.id === ground();
    buttons[i].hidden = g.id === DESK && (view !== 'qr' || st().background.transparent);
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
      h('figcaption', {}, t(SHOTS[i]), h('span', { class: 'sr' }, `: ${t(ok ? 'leu' : 'não leu')}`)));
  }));
}

/** Enquanto a tela mostra só o exemplo: o que fazer para ter o seu. */
function whatIsMissing() {
  if (content.missing) return content.error;
  if (content.error) return t('Corrija o que está em destaque para gerar o seu.');
  return t(state.kind === 'lista' ? 'Cole os links para gerar os seus.' : 'Cole o link para gerar o seu.');
}

async function judge() {
  const id = ++testId;
  const current = () => id === testId;
  if (!content.text || !scene) showShots();
  if (!content.text) {
    return showVerdict('vazio', [h('strong', {}, `${t('Este é só um exemplo.')} `), whatIsMissing()]);
  }
  if (!scene) return showVerdict('falha', [h('strong', {}, `${t('Conteúdo longo demais.')} `), t('Um QR code guarda até uns 2.900 caracteres.')]);
  const style = styleNow();
  const { text } = content;
  try {
    if (usesText(style)) await loadFont(style.frame.font);
    const r = await testReading(style, text, ground());
    if (!current()) return;
    showShots(r.views);
    if (r.level === 'boa') return showVerdict('boa', [h('strong', {}, `${t('Leitura boa.')} `), content.says]);
    const title = `${t(r.level === 'falha' ? 'Não lê.' : 'Leitura no limite.')} `;
    const why = r.inverted ? 'Parte dos celulares não lê módulos claros em fundo escuro.' : r.pale ? 'As cores têm pouco contraste com este fundo.' : r.level === 'falha' ? 'O teste não conseguiu abrir este QR code.' : 'Pode falhar de longe, com pouca luz ou papel torto.';
    showVerdict(r.level, [h('strong', {}, title), t(why)]);
    const fix = await findFix(style, text, ground(), current);
    if (!current() || !fix) return;
    // O ajuste foi testado com o nome desta linha; a frase guardada continua com {nome}.
    const apply = () => setStyle({ ...fix.style, frame: { ...fix.style.frame, text: st().frame.text } });
    showVerdict(r.level, [h('strong', {}, title), t(fix.why)], h('button', { type: 'button', class: 'btn', onclick: apply }, t(fix.label)));
  } catch (e) {
    if (current()) showVerdict('limite', [t('O teste de leitura não rodou. Escaneie com o celular antes de usar.')]);
    console.error(e);
  }
}

// ---------- saída ----------

const outUI = {};
let making = null; // { stop } enquanto um lote é gerado

// O fundo de quem exporta é o que fica atrás do desenho todo: com moldura, só o que está em
// volta dela. O do QR code, dentro da moldura, muda em Forma.
const isClear = () => st().background.transparent || (framed() && !st().background.around);
const setClear = (on) => patch('background', framed() ? { around: !on, ...(!on && { transparent: false }) } : { transparent: on });
function clearNote() {
  const { transparent } = st().background;
  if (state.output.format === 'jpg') return t('O JPG não aceita transparência. Para tirar o fundo, escolha PNG.');
  if (!framed()) return t(transparent ? 'Cole sobre uma cor clara, para o celular conseguir ler.' : 'Tira a cor que fica atrás do QR code, para colar sobre uma arte ou foto.');
  if (transparent) return t('Cole sobre uma cor clara. Para ter de volta o fundo do QR code, vá em Forma.');
  return t(isClear() ? 'Só em volta da moldura. O fundo do QR code continua com a cor dele.' : 'A cor do fundo do QR code vai também em volta da moldura.');
}

function buildOut() {
  const pick = (label, options, get, set) => segmented({ label, options, get, set });
  outUI.format = pick('Formato', Object.entries(FORMATS).map(([id, f]) => ({ id, label: f.label })), () => state.output.format, (format) => {
    // Escolher a folha já mostra a folha; sair dela devolve a prévia comum.
    if (format === 'a4') view = 'folha';
    else if (view === 'folha') view = 'qr';
    setOutput({ format });
  });
  outUI.size = pick('Largura em pixels', SIZES.map((s) => ({ id: s, label: String(s) })), () => state.output.size, (size) => setOutput({ size }));
  outUI.sticker = pick('Largura em centímetros', STICKERS.map((s) => ({ id: s, label: String(s) })), () => state.output.sticker, (sticker) => setOutput({ sticker }));
  outUI.clear = toggle({ label: 'Fundo transparente', note: clearNote, get: isClear, set: setClear });
  outUI.hint = h('p', { class: 'export-hint' });
  outUI.copy = h('button', { type: 'button', class: 'btn', onclick: copyImage }, t('Copiar imagem'));
  outUI.stop = h('button', { type: 'button', class: 'btn', onclick: () => { making.stop = true; } }, t('Parar'));
  outUI.save = h('button', { type: 'button', class: 'btn-main', onclick: saveFile });
  outUI.box = h('div', { class: 'export', id: 'export', popover: 'auto', role: 'dialog', 'aria-label': t('Exportar') },
    outUI.format, outUI.size, outUI.sticker, outUI.clear, outUI.hint, h('div', { class: 'export-actions' }, outUI.copy, outUI.stop, outUI.save));
  outUI.open = h('button', { type: 'button', class: 'btn-main' }, icon('download'), h('span'));
  popup(outUI.open, outUI.box);
  $('.export-open').append(outUI.open);
}

function outHint(f, size) {
  if (!scene) return '';
  const least = t('Imprima com pelo menos {largura}.', { largura: cm(leastCm()) });
  if (f.sheet) {
    const { sticker } = state.output;
    const { each, h: tall } = plan(sticker, scene.h / scene.w);
    const count = Math.max(1, content.items?.length || 1);
    const what = count > 1
      ? t('Um de cada, {n} por folha, com marcas de corte.', { n: each })
      : t('{n} por folha, de {largura} × {altura}, com marcas de corte.', { n: each, largura: number(sticker), altura: cm(tall) });
    return `${what} ${sticker < leastCm() ? least : t('Imprima em tamanho real, sem ajustar à página.')}`;
  }
  if (!f.raster) return `${t(f.hint)} ${least}`;
  return `${size} × ${Math.round((size * scene.h) / scene.w)} px. ${least} ${t('Impresso, fica nítido até {n} cm.', { n: printSize(size) })}`;
}


function syncOut() {
  const { format, size } = state.output;
  const f = FORMATS[format];
  outUI.format.sync();
  outUI.size.sync();
  outUI.sticker.sync();
  outUI.clear.sync();
  // Fora de uso, a largura fica apagada em vez de sumir: a janela não muda de tamanho sob o cursor.
  outUI.size.hidden = Boolean(f.sheet);
  outUI.size.disabled = !f.raster;
  outUI.sticker.hidden = !f.sheet;
  outUI.hint.textContent = content.text ? outHint(f, size) : whatIsMissing();
  const count = content.items?.length || 1;
  outUI.open.lastChild.textContent = making?.says || t('Exportar');
  outUI.save.textContent = making?.says || (f.sheet ? t('Baixar folha') : count > 1 ? t('Baixar {n} em {formato}', { n: count, formato: f.label }) : t('Baixar {formato}', { formato: f.label }));
  outUI.save.disabled = outUI.copy.disabled = !content.text || !scene || Boolean(making);
  outUI.copy.hidden = Boolean(making);
  outUI.stop.hidden = !making;
}

async function freshScene() {
  const style = styleNow();
  if (usesText(style)) await loadFont(style.frame.font);
  return buildScene(style, content.text, fontNow(style.frame.font));
}

async function saveFile() {
  const { format, size, sticker } = state.output;
  outUI.save.disabled = true;
  try {
    if (usesText(st())) await loadFont(st().frame.font);
    const many = content.items?.length > 1;
    if (many && !FORMATS[format].sheet) return await saveMany(content.items, format, size);
    const name = `qr-${many ? t('lista') : content.file}${FORMATS[format].sheet ? `-${t('folha')}.pdf` : `.${format}`}`;
    // O título fica no arquivo SVG. Senha de Wi-Fi e chave Pix não vão nele.
    const title = many || content.text.startsWith('http') ? content.text : content.says;
    download(FORMATS[format].sheet ? await exportSheet(sheetScenes(), sticker) : await exportFile(await freshScene(), format, size, title), name);
    outUI.box.hidePopover();
    toast(t('Baixado: {arquivo}', { arquivo: name }));
  } catch (e) {
    toast(t('Não deu para gerar o arquivo. {motivo}', { motivo: e.message }));
  } finally {
    syncOut();
  }
}

/** Gera e testa um por um, com o estilo do momento do clique, e entrega num ZIP. */
async function saveMany(items, format, size) {
  const [style, backdrop] = [st(), ground()];
  const job = { stop: false };
  making = job;
  syncOut();
  const files = [];
  const weak = [];
  try {
    for (const [i, item] of items.entries()) {
      job.says = t('Gerando {i} de {n}', { i: i + 1, n: items.length });
      outUI.save.textContent = outUI.open.lastChild.textContent = job.says;
      await new Promise((ok) => { setTimeout(ok); });
      if (job.stop) return toast(t('Parado. Nada foi baixado.'));
      const own = styleFor(item, style);
      const drawn = buildScene(own, item.url, fontNow(style.frame.font));
      if (!drawn || (await testReading(own, item.url, backdrop)).level !== 'boa') weak.push(item.name);
      if (drawn) files.push({ name: `${item.file}.${format}`, blob: await exportFile(drawn, format, size, item.url) });
    }
    const name = `qr-${t('lista')}.zip`;
    download(await zip(files), name);
    outUI.box.hidePopover();
    if (!weak.length) toast(t('Baixado: {arquivo}, com {n} QR codes. Todos passaram no teste de leitura.', { arquivo: name, n: files.length }));
    else toast(t('Baixado: {arquivo}. Confira com o celular antes de usar: {nomes}.', { arquivo: name, nomes: weak.length > 4 ? `${weak.slice(0, 4).join(', ')}… (${weak.length})` : weak.join(', ') }), { label: t('Entendi'), run: () => {} });
  } finally {
    making = null;
  }
}

async function copyImage() {
  try {
    // O Safari exige a promessa dentro do ClipboardItem.
    const blob = freshScene().then((s) => exportFile(s, 'png', 1000));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    outUI.box.hidePopover();
    toast(t('Imagem copiada'));
  } catch {
    toast(t('O navegador não deixou copiar. Use o botão de baixar.'));
  }
}

// ---------- conteúdo ----------

let form = null;

function readContent() {
  content = buildContent(state.kind, valuesNow(), at);
  if (content.items && at >= content.items.length) at = 0;
  const note = $('#link-note');
  const bad = Boolean(content.error && !content.missing);
  note.classList.toggle('bad', bad);
  note.textContent = bad ? content.error : content.note;
  form.sync(content);
}

/** Mostra os campos do tipo atual, preenchidos com o que estava guardado. */
function showForm() {
  form = askForm(state.kind, { all: valuesNow, get: (id) => valuesNow()[id], set: setValue });
  $('.ask').replaceChildren(form);
  $('.kinds').sync(state.kind);
  readContent();
}

function pickKind(kind) {
  if (kind === state.kind) return;
  const text = phraseFor(kind);
  at = 0;
  setKind(kind);
  // Só mexe no estilo, e no desfazer, quando a frase está à vista.
  if (usesText(st()) && text !== st().frame.text) patch('frame', { text });
  showForm();
}

/** Um link vai para Link; vários, um por linha, vão para Lista. */
function takeText(text) {
  const many = readList(text).items.length > 1;
  pickKind(many ? 'lista' : 'link');
  setValue(many ? 'rows' : 'url', many ? text : text.trim());
  showForm();
  form.focusFirst();
}

// ---------- compartilhar ----------

/** O nome do estilo na tela, se ele for um dos salvos ou dos prontos. */
const styleName = () => state.saved.find((s) => sameStyle(s.style, st()))?.name
  || t(MODELS.find((m) => sameStyle({ ...speak(m.style), logo: st().logo }, st()))?.label || '');

function give(text, name) {
  const file = `${name}.myqr`;
  // Um tipo neutro: com o de JSON, há navegador que troca o final do nome.
  download(new Blob([text], { type: 'application/octet-stream' }), file);
  toast(t('Baixado: {arquivo}. Para abrir, solte na página do My QR.', { arquivo: file }), { label: t('Entendi'), run: () => {} });
}

function sendStyle(typed) {
  const name = typed.trim() || t('Meu estilo');
  give(packStyle(name, st()), slug(name) || t('estilo'));
}

function sendAll(withSaved) {
  const name = content.items?.length > 1 ? t('lista') : content.text && content.file;
  give(packWork({ ...state, saved: withSaved ? state.saved : [] }), name || t('meu-qr'));
}

const picker = h('input', { type: 'file', accept: '.myqr,.json,.txt', hidden: true, onchange: () => { if (picker.files[0]) openFile(picker.files[0]); picker.value = ''; } });
const pickFile = () => picker.click();

/** Abre um .myqr. O estilo recebido também fica em Meus estilos, para não se perder. */
async function openShared(source) {
  try {
    const got = readShared(source);
    let { lost } = got;
    const added = [];
    const kept = (style) => [...state.saved, ...added].find((x) => sameStyle(x.style, style))?.style;
    const whole = async (style) => {
      if (kept(style)) return kept(style);
      try {
        return { ...style, logo: style.logo && await logoAgain(style.logo) };
      } catch {
        lost = true;
        return { ...style, logo: null };
      }
    };
    const style = await whole(got.style);
    for (const s of got.work ? got.saved : [got]) {
      const own = await whole(s.style);
      if (!kept(own)) added.push({ id: crypto.randomUUID(), name: s.name, style: own });
    }
    if (got.work) openWork({ ...got.work, style });
    else setStyle(style);
    if (added.length) setSaved([...added, ...state.saved]);
    selectTab('modelos');
    $('.pane').scrollTop = 0; // onde ficam Meus estilos
    stamp();
    const says = lost ? t('Aberto, mas falta uma parte que esta versão não conhece. Tente depois de {comando}.', { comando: updateCommand() })
      : got.work ? t('Tudo aberto. É só continuar de onde parou.') : t('Estilo “{nome}” aberto e guardado em Meus estilos.', { nome: got.name });
    toast(says, { label: t('Desfazer'), run: () => {
      undoStyle();
      setSaved(state.saved.filter((s) => !added.some((a) => a.id === s.id)));
    } });
  } catch (e) {
    toast(e.message);
  }
}

/** Um arquivo solto, colado ou escolhido: do My QR, uma lista de links ou a logo. */
async function openFile(file) {
  const ours = /\.(myqr|json)\b/i.test(file.name);
  if (!ours && !/\.(csv|tsv|txt)$/i.test(file.name)) return useLogoFile(file);
  const text = decodeText(await file.arrayBuffer());
  return ours || isShared(text) ? openShared(text) : takeText(text);
}

// ---------- montagem ----------

let frame = 0;
function refresh() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (view === 'folha' && state.output.format !== 'a4') view = 'qr';
    paintPreview();
    panes[tab]?.sync();
    $('.ground').sync();
    $('.views').sync();
    history.undo.disabled = !canUndo();
    history.redo.disabled = !canRedo();
    syncOut();
    queue(judge, 260);
  });
}

const history = {};
function buildHistory() {
  history.undo = h('button', { type: 'button', class: 'btn-icon', title: t('Desfazer (Ctrl+Z)'), 'aria-label': t('Desfazer'), onclick: undoStyle }, icon('undo'));
  history.redo = h('button', { type: 'button', class: 'btn-icon', title: t('Refazer (Ctrl+Shift+Z)'), 'aria-label': t('Refazer'), onclick: redoStyle }, icon('redo'));
  const reset = h('button', { type: 'button', class: 'btn-quiet', onclick: () => { setStyle(speak(DEFAULT_STYLE)); toast(t('Aparência zerada'), { label: t('Desfazer'), run: undoStyle }); } }, t('Recomeçar'));
  const share = shareButton({ now: () => ({ name: styleName(), takes: KINDS[state.kind].takes, saved: state.saved.length > 0 }), sendStyle, sendAll, pickFile });
  document.body.append(picker);
  $('.history').append(history.undo, history.redo, reset, share);
}

const typing = (el) => el?.matches?.('input[type=text], textarea');
const imageIn = (data) => [...(data?.files || [])].find((f) => f.type.startsWith('image/'));

function bindPage() {
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || typing(e.target)) return;
    const key = e.key.toLowerCase();
    if (key === 'z') { e.preventDefault(); (e.shiftKey ? redoStyle : undoStyle)(); }
    if (key === 'y') { e.preventDefault(); redoStyle(); }
  });
  addEventListener('paste', (e) => {
    const text = e.clipboardData.getData('text/plain');
    const file = imageIn(e.clipboardData) || e.clipboardData.files[0];
    // O Excel manda uma foto junto com as células, e aí vale o texto. O Finder manda o nome do arquivo.
    if (file && (!text.trim() || text.trim() === file.name)) { e.preventDefault(); openFile(file); return; }
    if (isShared(text)) { e.preventDefault(); openShared(text); return; }
    // No campo de link, uma lista colada perderia as quebras de linha.
    const listInLink = state.kind === 'link' && e.target.id === 'link' && readList(text).items.length > 1;
    if (!text.trim() || (typing(e.target) && !listInLink)) return;
    e.preventDefault();
    takeText(text);
  });
  const drop = $('.drop');
  const dragging = (e) => e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', (e) => {
    if (!dragging(e)) return;
    drop.hidden = false;
    for (const box of document.querySelectorAll(':popover-open')) box.hidePopover();
  });
  addEventListener('dragover', (e) => { if (dragging(e)) e.preventDefault(); });
  drop.addEventListener('dragleave', () => { drop.hidden = true; });
  addEventListener('drop', (e) => {
    if (!dragging(e)) return;
    e.preventDefault();
    drop.hidden = true;
    if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
  });
}

function suggestedColors() {
  const s = st();
  const used = [s.body.color, s.body.gradient !== 'nenhum' && s.body.color2, !s.eyes.sameColor && s.eyes.borderColor, !s.eyes.sameColor && s.eyes.centerColor,
    s.frame.style !== 'nenhuma' && s.frame.color, !s.background.transparent && s.background.color].filter(Boolean);
  const brand = ICONS[s.logo?.icon]?.brand;
  return [{ title: 'Da marca', colors: brand ? [brand] : [] }, { title: 'Da logo', colors: s.logo?.colors || [] }, { title: 'Neste QR', colors: [...new Set(used)] }];
}

// ---------- idioma e versão nova ----------

/** No site, quem guarda é o navegador, e ele pode recusar: janela anônima, dados bloqueados. */
const siteRefused = () => t('Este navegador não está deixando o site guardar nada. Você ainda pode criar e baixar.');

function buildBrandLinks() {
  const other = Object.keys(LANGS).find((id) => id !== getLang());
  $('.brand-links').prepend(h('button', {
    type: 'button', lang: other,
    onclick: async () => {
      try {
        await setLangChoice(other);
        location.reload();
      } catch {
        toast(onSite ? siteRefused() : t('O My QR foi fechado no terminal. Rode myqr de novo para trocar o idioma.'));
      }
    },
  }, LANGS[other]));
}

async function lookForNews() {
  const news = await fetch('/api/novidade').then((r) => r.json()).catch(() => ({}));
  if (!news.version) return;
  const command = updateCommand();
  const box = h('div', { class: 'news', id: 'news', popover: 'auto', role: 'dialog', 'aria-label': t('Versão nova') },
    h('p', {}, t('Para instalar, rode no terminal:')),
    h('div', { class: 'news-command' }, h('code', {}, command), h('button', {
      type: 'button', class: 'btn', onclick: () => navigator.clipboard.writeText(command).then(() => toast(t('Comando copiado'))).catch(() => {}),
    }, t('Copiar'))),
    h('div', { class: 'news-foot' }, h('a', { href: news.url, target: '_blank', rel: 'noopener' }, t('O que mudou')), h('button', {
      type: 'button', onclick: () => { box.hidePopover(); open.remove(); fetch('/api/novidade', { method: 'PUT' }).catch(() => {}); },
    }, t('Agora não'))));
  const open = h('button', { type: 'button', class: 'news-open', popovertarget: 'news' }, t('Versão {versao} disponível', { versao: news.version }));
  $('.brand-links').prepend(open);
  document.body.append(box);
  box.addEventListener('toggle', () => {
    const a = open.getBoundingClientRect();
    box.style.top = `${a.bottom + 8}px`;
    box.style.left = `${Math.max(12, Math.min(a.left, innerWidth - box.offsetWidth - 12))}px`;
  });
}

async function start() {
  for (const id of Object.keys(FONTS)) {
    document.fonts.add(new FontFace(`frase-${id}`, `url(/fonts/frase/${id}.ttf)`, { display: 'swap' }));
  }
  translatePage();
  buildBrandLinks();
  if (onSite) $('.goal h1').replaceChildren(h('a', { href: '/', title: t('Página inicial') }, $('.goal h1 img')));
  tabBar($('.kinds'), { label: 'O que o QR code guarda', items: Object.entries(KINDS).map(([id, k]) => ({ id, label: k.label })), panel: 'ask', select: pickKind });
  tabBar($('.tabs'), { label: 'Partes do QR code', items: TABS, panel: 'pane', select: selectTab });
  buildGround();
  buildViews();
  buildHistory();
  buildOut();
  bindPage();
  setColorSources(suggestedColors);
  let warned = false;
  try {
    await load(() => {
      if (!warned) toast(onSite ? siteRefused() : t('O My QR foi fechado no terminal. Você ainda pode baixar, mas os estilos não serão salvos.'));
      warned = true;
    });
  } catch {
    toast(onSite ? siteRefused() : t('Não consegui abrir seus estilos salvos. Rode myqr de novo no terminal.'));
  }
  const asked = new URLSearchParams(location.search);
  const given = asked.get('link');
  if (location.search) window.history.replaceState(null, '', location.pathname);
  if (given) {
    setKind('link');
    setValue('url', given);
  }
  showForm();
  subscribe((what) => {
    if (what === 'content') readContent();
    if (what === 'work') {
      at = 0;
      if (state.output.format === 'a4') view = 'folha';
      showForm();
    }
    refresh();
  });
  if (state.output.format === 'a4') view = 'folha';
  selectTab('modelos');
  refresh();
  if (!content.text) form.focusFirst();
  // A largura das letras só é certa com a fonte carregada.
  document.fonts.load('800 20px Gabarito').then(refresh);
  addEventListener('resize', () => queue(paintPlace));
  // As fotos ficam na memória: a prévia em uso abre na hora e continua sem o terminal.
  setTimeout(() => Object.keys(PLACES).forEach((id) => loadPhoto(id).catch(() => {})), 600);
  if (onSite) return;
  if (asked.has('abrir')) fetch('/api/arquivo').then((r) => r.text()).then((s) => s && openShared(s)).catch(() => {});
  lookForNews();
}

start();
