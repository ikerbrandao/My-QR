// Onde o trabalho fica guardado. Com o comando myqr há um servidor local, que grava num
// arquivo do computador. No site não há servidor nenhum: fica no navegador de quem usa,
// no IndexedDB, porque o localStorage não aguenta as logos.

/** O servidor local marca a página que entrega. Sem a marca, ela veio do site. */
export const onSite = typeof document !== 'undefined' && !('local' in document.documentElement.dataset);

const file = {
  async read() {
    return (await fetch('/api/dados')).json();
  },
  async write(text, leaving) {
    const r = await fetch('/api/dados', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text, keepalive: leaving });
    if (!r.ok) throw new Error(r.status);
  },
};

let opening = null;
const open = () => (opening ??= new Promise((ok, fail) => {
  const r = indexedDB.open('myqr', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('dados');
  r.onsuccess = () => {
    r.result.onclose = () => { opening = null; };
    ok(r.result);
  };
  r.onerror = () => fail(r.error);
}));

async function inBrowser(mode, run) {
  const tx = (await open()).transaction('dados', mode);
  return new Promise((ok, fail) => {
    const r = run(tx.objectStore('dados'));
    tx.oncomplete = () => ok(r.result);
    tx.onabort = () => fail(tx.error);
    tx.commit?.(); // sem esperar o próximo passo: a página pode estar fechando
  });
}
const browser = {
  read: async () => JSON.parse(await inBrowser('readonly', (box) => box.get('trabalho')) || '{}'),
  write: (text) => inBrowser('readwrite', (box) => box.put(text, 'trabalho')),
};

export const { read, write } = onSite ? browser : file;

// No site, o idioma escolhido vale para todas as páginas e precisa ser lido antes de desenhar.
const LANG = 'myqr-idioma';
export function savedLang() {
  try {
    return localStorage.getItem(LANG);
  } catch {
    return null;
  }
}
export const saveLang = (id) => localStorage.setItem(LANG, id);
