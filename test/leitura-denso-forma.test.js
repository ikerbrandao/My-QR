import { BODY } from '../web/js/qr/body.js';
import { MODELS } from '../web/js/style.js';
import { dense } from './suite.js';

const byId = Object.fromEntries(MODELS.map((m) => [m.id, m.style]));
dense('forma', Object.keys(BODY), (k) => ({ body: { pattern: k } }));
dense('modelo', Object.keys(byId), (k) => byId[k]);
