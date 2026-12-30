import { KINDS } from './content.js';
import { DEFAULT_STYLE, FIRST_STYLE, fillStyle, speak } from './style.js';

const listeners = new Set();
let undo = [];
let redo = [];
let lastTag = null;
let lastAt = 0;
let saveTimer = 0;
let onSaveError = () => {};

export const state = {
  lang: null, // null enquanto a pessoa não escolhe: vale o do navegador
  kind: 'link',
  values: {}, // { link: { url }, pix: { key, name… } }
  style: DEFAULT_STYLE,
  saved: [], // { id, name, style }
  output: { format: 'png', size: 2000, sticker: 5 },
};

const emit = (what) => listeners.forEach((fn) => fn(what));
export const subscribe = (fn) => listeners.add(fn);

const payload = () => JSON.stringify({ versao: 1, ...(state.lang && { lang: state.lang }), kind: state.kind, values: state.values, style: state.style, saved: state.saved, output: state.output });
const put = (extra) => fetch('/api/dados', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: payload(), ...extra });

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => flush().catch(onSaveError), 500);
}

/** Grava já, e reclama se o My QR não estiver mais rodando no terminal. */
async function flush() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  const r = await put();
  if (!r.ok) throw new Error(r.status);
}

export async function setLangChoice(lang) {
  const before = state.lang;
  state.lang = lang;
  try {
    await flush();
  } catch (e) {
    state.lang = before;
    throw e;
  }
}

export async function load(onError) {
  onSaveError = onError;
  const r = await fetch('/api/dados');
  const d = await r.json();
  state.lang = d.lang || null;
  if (KINDS[d.kind]) state.kind = d.kind;
  if (d.values && typeof d.values === 'object') state.values = d.values;
  else if (typeof d.link === 'string') state.values = { link: { url: d.link } }; // versões que só tinham link
  state.style = d.style ? fillStyle(d.style) : speak(FIRST_STYLE);
  if (Array.isArray(d.saved)) state.saved = d.saved.map((s) => ({ ...s, style: fillStyle(s.style) }));
  if (d.output) state.output = { ...state.output, ...d.output };
  addEventListener('pagehide', () => {
    if (saveTimer) put({ keepalive: true }).catch(() => {});
  });
}

export function setKind(kind) {
  state.kind = kind;
  persist();
  emit('content');
}

export function setValue(field, value) {
  state.values = { ...state.values, [state.kind]: { ...state.values[state.kind], [field]: value } };
  persist();
  emit('content');
}

export function setOutput(patch) {
  state.output = { ...state.output, ...patch };
  persist();
  emit('output');
}

export function setSaved(saved) {
  state.saved = saved;
  persist();
  emit('saved');
}

/** Um passo do histórico. Com `all`, ele guarda também o conteúdo e o formato do arquivo. */
const snapshot = (all) => ({ style: state.style, ...(all && { work: { kind: state.kind, values: state.values, output: state.output } }) });
function remember(all) {
  undo.push(snapshot(all));
  if (undo.length > 100) undo.shift();
}

/** Abre um trabalho que veio num arquivo. Os conteúdos dos outros tipos ficam como estavam. */
export function openWork({ kind, values, output, style }) {
  remember(true);
  redo = [];
  lastTag = null;
  Object.assign(state, { kind, output, style, values: { ...state.values, [kind]: values } });
  persist();
  emit('work');
}

/**
 * Troca o estilo e guarda o anterior no histórico. Mudanças seguidas com a mesma
 * `tag` (arrastar um controle, digitar a frase) viram um passo só no desfazer.
 */
export function setStyle(next, tag = null) {
  const now = Date.now();
  if (!tag || tag !== lastTag || now - lastAt > 900) {
    remember(false);
  }
  redo = [];
  [lastTag, lastAt] = [tag, now];
  state.style = next;
  persist();
  emit('style');
}

/** Altera um grupo do estilo: patch('body', { color: '#000000' }). */
export function patch(group, values, tag) {
  const cur = state.style[group];
  setStyle({ ...state.style, [group]: { ...cur, ...values } }, tag);
}

function travel(from, to) {
  if (!from.length) return;
  const { style, work } = from.pop();
  to.push(snapshot(Boolean(work)));
  Object.assign(state, { style }, work);
  lastTag = null;
  persist();
  emit(work ? 'work' : 'style');
}
export const undoStyle = () => travel(undo, redo);
export const redoStyle = () => travel(redo, undo);
export const canUndo = () => undo.length > 0;
export const canRedo = () => redo.length > 0;
