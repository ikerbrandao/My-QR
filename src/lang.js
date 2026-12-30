import fs from 'node:fs';
import path from 'node:path';
import { pickLang, setLang } from '../web/js/i18n/index.js';
import { dataDir } from './server.js';

function saved() {
  try {
    return JSON.parse(fs.readFileSync(path.join(dataDir(), 'dados.json'), 'utf8')).lang;
  } catch {
    return null;
  }
}

/** Idioma do terminal: o escolhido no editor, ou o do sistema. */
export function useSystemLang() {
  const { MYQR_LANG, LC_ALL, LC_MESSAGES, LANG } = process.env;
  const system = [LC_ALL, LC_MESSAGES, LANG].filter((v) => v && !/^(C|POSIX)(\.|$)/.test(v));
  setLang(pickLang([MYQR_LANG, saved(), ...system, Intl.DateTimeFormat().resolvedOptions().locale]));
}
