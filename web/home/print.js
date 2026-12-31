// Desenha um QR code da página inicial com o mesmo motor do editor.
import { contrast } from '../js/color.js';
import { loadFont } from '../js/fonts.js';
import { FRAMES } from '../js/qr/frames.js';
import { buildScene } from '../js/qr/scene.js';
import { svgBody } from '../js/render/svg.js';

/** Devolve a função que põe o desenho pronto num <svg>, com marcas de corte em volta se `crop`. */
export async function print(style, text, { crop = false } = {}) {
  const font = FRAMES[style.frame.style]?.text ? await loadFont(style.frame.font) : null;
  const scene = buildScene(style, text, font);
  const { w, h } = scene;
  const [gap, len] = [Math.max(w, h) * 0.03, Math.max(w, h) * 0.05];
  const marks = [[0, 0, -1, -1], [w, 0, 1, -1], [0, h, -1, 1], [w, h, 1, 1]]
    .map(([x, y, sx, sy]) => `M${x + sx * gap} ${y}h${sx * len}M${x} ${y + sy * gap}v${sy * len}`).join('');
  const out = crop ? gap + len : 0;
  return (svg) => {
    svg.setAttribute('viewBox', `${-out} ${-out} ${w + out * 2} ${h + out * 2}`);
    svg.innerHTML = `${crop ? `<path class="marks" d="${marks}"/>` : ''}<g class="stamp">${svgBody(scene)}</g>`;
  };
}

export const inkOver = (color) => (contrast('#ffffff', color) >= 4.5 ? '#ffffff' : '#000000');
