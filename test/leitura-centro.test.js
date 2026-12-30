import { suite } from './suite.js';
import { CENTER } from '../web/js/qr/eyes.js';

suite('centro do canto', Object.keys(CENTER), (k) => ({ eyes: { center: k } }));
