import { BORDER, CENTER } from '../web/js/qr/eyes.js';
import { dense } from './suite.js';

dense('borda do canto', Object.keys(BORDER), (k) => ({ eyes: { border: k } }));
dense('centro do canto', Object.keys(CENTER), (k) => ({ eyes: { center: k } }));
