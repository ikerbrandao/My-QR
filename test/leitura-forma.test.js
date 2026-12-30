import { suite } from './suite.js';
import { BODY } from '../web/js/qr/body.js';

suite('forma', Object.keys(BODY), (k) => ({ body: { pattern: k } }));
