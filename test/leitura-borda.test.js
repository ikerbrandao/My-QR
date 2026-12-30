import { suite } from './suite.js';
import { BORDER } from '../web/js/qr/eyes.js';

suite('borda do canto', Object.keys(BORDER), (k) => ({ eyes: { border: k } }));
