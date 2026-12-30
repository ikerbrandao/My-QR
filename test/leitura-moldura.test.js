import { suite } from './suite.js';
import { FRAMES } from '../web/js/qr/frames.js';

suite('moldura', Object.keys(FRAMES), (k) => ({ frame: { style: k, color: '#14432f' }, body: { pattern: 'arredondado' } }));
