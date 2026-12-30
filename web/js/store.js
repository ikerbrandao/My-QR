import { DEFAULT_STYLE, FIRST_STYLE, fillStyle } from './style.js';

const listeners = new Set();
let undo = [];
let redo = [];
let lastTag = null;
let lastAt = 0;
let saveTimer = 0;
let onSaveError = () => {};

export const state = {
  link: '',
  style: DEFAULT_STYLE,
  saved: [], // { id, name, style }
  output: { format: 'png', size: 2000 },
};

const emit = (what) => listeners.forEach((fn) => fn(what));
export const subscribe = (fn) => listeners.add(fn);

const payload = () => JSON.stringify({ versao: 1, link: state.link, style: state.style, saved: state.saved, output: state.output });
const put = (extra) => fetch('/api/dados', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: payload(), ...extra });

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    saveTimer = 0;
    try {
      const r = await put();
      if (!r.ok) throw new Error(r.status);
    } catch {
      onSaveError();
    }
  }, 500);
}

export async function load(onError) {
  onSaveError = onError;
  const r = await fetch('/api/dados');
  const d = await r.json();
  if (typeof d.link === 'string') state.link = d.link;
  state.style = d.style ? fillStyle(d.style) : FIRST_STYLE;
  if (Array.isArray(d.saved)) state.saved = d.saved.map((s) => ({ ...s, style: fillStyle(s.style) }));
  if (d.output) state.output = { ...state.output, ...d.output };
  addEventListener('pagehide', () => {
    if (saveTimer) put({ keepalive: true }).catch(() => {});
  });
}

export function setLink(link) {
  state.link = link;
  persist();
  emit('link');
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

/**
 * Troca o estilo e guarda o anterior no histórico. Mudanças seguidas com a mesma
 * `tag` (arrastar um controle, digitar a frase) viram um passo só no desfazer.
 */
export function setStyle(next, tag = null) {
  const now = Date.now();
  if (!tag || tag !== lastTag || now - lastAt > 900) {
    undo.push(state.style);
    if (undo.length > 100) undo.shift();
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
  to.push(state.style);
  state.style = from.pop();
  lastTag = null;
  persist();
  emit('style');
}
export const undoStyle = () => travel(undo, redo);
export const redoStyle = () => travel(redo, undo);
export const canUndo = () => undo.length > 0;
export const canRedo = () => redo.length > 0;
