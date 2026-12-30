import { suite } from './suite.js';
import { MODELS } from '../web/js/style.js';

const byId = Object.fromEntries(MODELS.map((m) => [m.id, m.style]));
suite('modelo', Object.keys(byId), (k) => byId[k]);
