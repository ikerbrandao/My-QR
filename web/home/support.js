// Como apoiar o My QR. Sem nenhuma forma preenchida, a parte de doação não aparece.
import { buildContent } from '../js/content.js';
import { t } from '../js/i18n/index.js';
import { MODELS } from '../js/style.js';

/** Quem recebe. A chave fica pública: use uma aleatória, criada no app do banco. */
export const PIX = { key: '4d658c22-7941-41ac-81db-3f48c2ba5eea', name: 'Iker M P Brandao', city: 'Sao Jose dos' };
/** Usuário do GitHub Sponsors, para quem apoia de fora do Brasil. */
export const SPONSORS = 'ikerbrandao';

export const AMOUNTS = [
  { value: 5, label: 'Um cafezinho' },
  { value: 15, label: 'Com pão de queijo' },
  { value: 30, label: 'Café da manhã' },
  { value: 0, label: 'Você escolhe' },
];

/** O texto do QR code, que é o mesmo do Pix Copia e Cola. Com valor 0, quem paga escolhe. */
export const pixText = (value, to = PIX) => buildContent('pix', { ...to, amount: value ? String(value) : '', about: 'Apoio ao My QR' }).text;

export function cupStyle() {
  const { style } = MODELS.find((m) => m.id === 'cafe');
  return { ...style, frame: { ...style.frame, text: t('Valeu!') } };
}
