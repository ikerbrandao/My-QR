import { BODY } from './body.js';
import { BORDER, CENTER } from './eyes.js';
import { FRAMES } from './frames.js';
import { ICONS } from './icons.js';
import { buildMatrix, inFinder } from './matrix.js';
import { move, parse, rect } from './path.js';
import { textPath } from './text.js';

/** Caixa da logo em módulos, centrada no QR. A área cresce com o tamanho, não a largura. */
export function logoBox(logo, n) {
  if (!logo) return null;
  const ratio = logo.ratio || 1;
  const side = logo.size * n;
  let [w, h] = [side * Math.sqrt(ratio), side / Math.sqrt(ratio)];
  const fit = Math.min(1, (n * 0.62) / w, (n * 0.62) / h);
  w *= fit;
  h *= fit;
  return { x: (n - w) / 2, y: (n - h) / 2, w, h };
}

/** Diz quais módulos saem de cena para a logo ficar limpa. */
function clearing(logo, box) {
  if (!box || logo.clear === 'nada') return () => false;
  const g = logo.gap;
  if (logo.clear === 'circulo') {
    const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
    const r = Math.max(box.w, box.h) / 2 + g + 0.25;
    return (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r;
  }
  if (logo.clear === 'contorno' && logo.mask) {
    const { cols, rows, bits } = logo.mask;
    const [cw, ch] = [box.w / cols, box.h / rows];
    return (x, y) => {
      // Algum pedaço opaco da logo encosta neste módulo, contando a folga?
      const c0 = Math.max(0, Math.floor((x - g - box.x) / cw));
      const c1 = Math.min(cols - 1, Math.floor((x + 1 + g - box.x) / cw));
      const r0 = Math.max(0, Math.floor((y - g - box.y) / ch));
      const r1 = Math.min(rows - 1, Math.floor((y + 1 + g - box.y) / ch));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (bits[r * cols + c] === '1') return true;
      return false;
    };
  }
  return (x, y) => x + 0.65 > box.x - g && x + 0.35 < box.x + box.w + g
    && y + 0.65 > box.y - g && y + 0.35 < box.y + box.h + g;
}

function bodyFill(body, x, y, side) {
  if (body.gradient === 'nenhum') return body.color;
  const [cx, cy] = [x + side / 2, y + side / 2];
  const stops = [body.color, body.color2];
  if (body.gradient === 'radial') return { type: 'radial', cx, cy, r: (side / 2) * 1.25, stops };
  const a = (body.angle * Math.PI) / 180;
  const half = ((Math.abs(Math.sin(a)) + Math.abs(Math.cos(a))) * side) / 2;
  const [dx, dy] = [Math.sin(a) * half, -Math.cos(a) * half];
  return { type: 'linear', x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy, stops };
}

const speckle = (x, y) => {
  const v = Math.sin(x * 91.7 + y * 47.3) * 24634.6345;
  return v - Math.floor(v) > 0.5;
};

/**
 * Transforma link + estilo numa lista de desenhos em unidades de módulo.
 * Devolve null se o link for grande demais para caber num QR.
 */
export function buildScene(style, link, font = null) {
  const m = buildMatrix(link, style.level, style.logo ? 'H' : 'M');
  if (!m) return null;
  const { n, cells } = m;
  const frame = FRAMES[style.frame.style] || FRAMES.nenhuma;
  const quiet = style.frame.style.startsWith('redonda') ? Math.max(2, style.margin) : style.margin;
  const S = n + quiet * 2;
  const bg = style.background.transparent ? null : style.background.color;

  const outer = frame.draw
    ? frame.draw({
      S, u: S / 33, bg,
      ink: style.frame.color,
      tint: style.frame.textColor,
      say: (w, h) => textPath(font, style.frame.text, w, h, style.frame.textSize),
    })
    : { w: S, h: S, x: 0, y: 0, items: bg ? [{ path: rect(0, 0, S, S), fill: bg }] : [] };

  const fillAround = frame.draw && bg && style.background.around;
  const items = [...(fillAround ? [{ path: rect(0, 0, outer.w, outer.h), fill: bg }] : []), ...outer.items];
  const [ox, oy] = [outer.x + quiet, outer.y + quiet];
  const box = logoBox(style.logo, n);
  const cleared = clearing(style.logo, box);
  const on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && cells[y][x] && !inFinder(x, y, n) && !cleared(x, y);
  const body = BODY[style.body.pattern] || BODY.quadrado;
  const fill = outer.disc
    ? bodyFill(style.body, outer.disc.x - outer.disc.r, outer.disc.y - outer.disc.r, outer.disc.r * 2)
    : bodyFill(style.body, ox, oy, n);

  if (outer.disc) {
    // Módulos soltos que só completam o círculo; ficam fora da margem do QR.
    const pad = Math.ceil(outer.disc.r - n / 2);
    const N = n + pad * 2;
    const deco = (x, y) => {
      const [qx, qy] = [x - pad, y - pad];
      if (qx >= -quiet && qy >= -quiet && qx < n + quiet && qy < n + quiet) return false;
      return Math.hypot(Math.abs(x + 0.5 - N / 2) + 0.5, Math.abs(y + 0.5 - N / 2) + 0.5) < outer.disc.r && speckle(x, y);
    };
    items.push({ path: move(body.draw(deco, N), ox - pad, oy - pad), fill });
  }
  items.push({ path: move(body.draw(on, n), ox, oy), fill });

  const { eyes } = style;
  const border = BORDER[eyes.border] || BORDER.quadrado;
  const center = CENTER[eyes.center] || CENTER.quadrado;
  const corners = [[3.5, 3.5, 1, 1], [n - 3.5, 3.5, -1, 1], [3.5, n - 3.5, 1, -1]];
  const place = ({ draw, upright }) => corners
    .flatMap(([x, y, sx, sy]) => move(draw(), ox + x, oy + y, upright ? 1 : sx, upright ? 1 : sy));
  items.push({ path: place(border), fill: eyes.sameColor ? fill : eyes.borderColor });
  items.push({ path: place(center), fill: eyes.sameColor ? fill : eyes.centerColor, rule: 'nonzero' });

  if (box) {
    const [x, y] = [ox + box.x, oy + box.y];
    const icon = style.logo.icon && ICONS[style.logo.icon];
    if (icon) {
      const [x0, y0, x1] = icon.box;
      const k = box.w / (x1 - x0);
      items.push({ path: move(parse(icon.path), x - x0 * k, y - y0 * k, k), fill: style.logo.color, rule: 'nonzero' });
    } else if (style.logo.src) {
      items.push({ image: style.logo.src, x, y, w: box.w, h: box.h });
    }
  }
  return { w: outer.w, h: outer.h, n, level: m.level, items: items.filter((it) => it.image || it.path.length) };
}

