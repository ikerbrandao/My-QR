import { bounds, circle, map, move, poly, rotate, rrect } from './path.js';

/**
 * Cada moldura recebe:
 *   S  lado da área do QR (já com a margem), em módulos
 *   u  unidade proporcional (S/33), para a moldura manter o peso em QRs densos
 *   ink cor da moldura; bg cor do fundo ou null quando transparente
 *   say(larg, alt) → caminho da frase centrado em (0,0), ou null se não há frase
 * e devolve o tamanho total, a posição do QR e o que desenhar antes dele.
 * Vazios são recortes (evenodd), nunca tinta branca: o fundo transparente funciona.
 */

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Tom de sombra da fita. Em cor quase preta, clareia: escurecer sumiria com a dobra. */
function shade(hex, k) {
  const rgb = channels(hex);
  const dark = Math.max(...rgb) < 48;
  const mix = dark ? (v) => v + (255 - v) * (k === 'aba' ? 0.3 : 0.14) : (v) => v * (k === 'aba' ? 0.72 : 0.42);
  return '#' + rgb.map((v) => Math.round(mix(v)).toString(16).padStart(2, '0')).join('');
}

const fillBg = (bg, path) => (bg ? [{ path, fill: bg }] : []);
const put = (path, x, y, fill) => (path ? [{ path: move(path, x, y), fill, rule: 'nonzero' }] : []);

function label(atTop) {
  return ({ S, u, ink, tint, bg, say }) => {
    const t = 1.3 * u;
    const text = say(S * 0.9, 3.6 * u);
    const band = text ? 6.6 * u : t;
    const [W, H] = [S + 2 * t, S + t + band];
    const y = atTop ? band : t;
    const hole = rrect(t, y, S, S, 1.5 * u);
    return {
      w: W, h: H, x: t, y,
      items: [
        ...fillBg(bg, hole),
        { path: [...rrect(0, 0, W, H, 2.7 * u), ...hole], fill: ink },
        ...put(text, W / 2, atTop ? band / 2 : H - band / 2, tint),
      ],
    };
  };
}

function balloon(atTop) {
  return ({ S, u, ink, tint, bg, say }) => {
    const t = 1.1 * u;
    const text = say(S * 0.86, 3.5 * u);
    const [gap, tall, tip] = text ? [1.9 * u, 6.4 * u, 1.7 * u] : [0, 0, 0];
    const W = S + 2 * t;
    const box = W + gap;
    const H = box + tall;
    const y = atTop ? tall + gap : 0;
    const by = atTop ? 0 : box;
    const c = W / 2;
    const hole = rrect(t, y + t, S, S, 1.3 * u);
    const base = atTop ? by + tall - 0.1 * u : by + 0.1 * u;
    const point = atTop ? by + tall + tip : by - tip;
    return {
      w: W, h: H, x: t, y: y + t,
      items: [
        ...fillBg(bg, hole),
        { path: [...rrect(0, y, W, W, 2.4 * u), ...hole], fill: ink },
        ...(text ? [
          { path: rrect(0, by, W, tall, 1.6 * u), fill: ink },
          { path: poly([[c - 1.9 * u, base], [c, point], [c + 1.9 * u, base]]), fill: ink },
        ] : []),
        ...put(text, c, by + tall / 2, tint),
      ],
    };
  };
}

function ribbon(atTop) {
  return ({ S, u, ink, tint, bg, say }) => {
    const t = 1 * u;
    const e = 3 * u; // quanto a fita passa de cada lado
    const [tall, drop] = [6 * u, 1.3 * u];
    const text = say(S * 0.88, 3.4 * u);
    const W = S + 2 * t + 2 * e;
    const [over, r] = [0.7 * u, 1.2 * u];
    const H = S + 2 * t + tall - over + drop;
    const y = atTop ? H - S - 2 * t : 0;
    const by = atTop ? drop : S + 2 * t - over;
    const hole = rrect(e + t, y + t, S, S, 0.5 * u);
    const [l, k] = [e - 0.9 * u, e + 1.7 * u];
    const ty = atTop ? by - drop : by + drop;
    const edge = atTop ? by : by + tall;
    const tail = poly([[0, ty], [k, ty], [k, ty + tall], [0, ty + tall], [1.5 * u, ty + tall / 2]]);
    const fold = poly([[l, edge], [k, edge], [k, atTop ? edge - drop : edge + drop]]);
    const flip = (p) => map(p, (x, yy) => [W - x, yy]);
    return {
      w: W, h: H, x: e + t, y: y + t,
      items: [
        ...fillBg(bg, hole),
        { path: [...rrect(e, y, S + 2 * t, S + 2 * t, atTop ? [0, 0, r, r] : [r, r, 0, 0]), ...hole], fill: ink },
        { path: [...tail, ...flip(tail)], fill: shade(ink, 'aba') },
        { path: [...fold, ...flip(fold)], fill: shade(ink, 'dobra') },
        { path: rrect(l, by, W - 2 * l, tall, 0), fill: ink },
        ...put(text, W / 2, by + tall / 2, tint),
      ],
    };
  };
}

function border({ S, u, ink, bg }) {
  const t = 1.2 * u;
  const W = S + 2 * t;
  const hole = rrect(t, t, S, S, 1.5 * u);
  return { w: W, h: W, x: t, y: t, items: [...fillBg(bg, hole), { path: [...rrect(0, 0, W, W, 2.7 * u), ...hole], fill: ink }] };
}

function phone({ S, u, ink, tint, bg, say }) {
  const t = 1.5 * u;
  const text = say(S * 0.74, 3 * u);
  const [top, foot] = [4.4 * u, 4.2 * u];
  const below = text ? 8 * u : 3 * u;
  const above = 2.4 * u;
  const W = S + 2 * t;
  const screen = above + S + below;
  const H = top + screen + foot;
  const hole = rrect(t, top, S, screen, 0.7 * u);
  const c = W / 2;
  return {
    w: W, h: H, x: t, y: top + above,
    items: [
      ...fillBg(bg, hole),
      {
        path: [
          ...rrect(0, 0, W, H, 5 * u), ...hole,
          ...rrect(c - 3 * u, top / 2 - 0.35 * u, 6 * u, 0.7 * u, 0.35 * u),
          ...circle(c, H - foot / 2, 1.15 * u),
        ],
        fill: ink,
      },
      ...(text ? [{ path: rrect(t + S * 0.07, top + above + S + 0.6 * u, S * 0.86, 5.4 * u, 2.7 * u), fill: ink }] : []),
      ...put(text, c, top + above + S + 3.3 * u, tint),
    ],
  };
}

function clapper(args) {
  const { u, ink } = args;
  const board = label(false)(args);
  const [W, tall, gap, tilt] = [board.w, 3.6 * u, 0.6 * u, 0.16];
  // Faixa com listras diagonais; `lean` inclina para um lado ou outro. Só as partes cheias
  // são desenhadas: recortar as vazadas de um retângulo deixaria um fio na borda inclinada.
  const strip = (lean) => {
    const cuts = [[0, 0]];
    const [step, bar] = [4.4 * u, 2.2 * u];
    for (let x = 2.4 * u; x + bar + Math.abs(lean) < W; x += step) {
      const [a, b] = lean > 0 ? [x + lean, x] : [x, x - lean];
      cuts.push([a, b], [a + bar, b + bar]);
    }
    cuts.push([W, W]);
    return cuts.flatMap(([a, b], i) => (i % 2 ? [] : poly([[a, 0], [cuts[i + 1][0], 0], [cuts[i + 1][1], tall], [b, tall]])));
  };
  const arm = rotate(move(strip(-1.9 * u), 0, -tall), -tilt);
  const b = bounds(arm);
  const [dx, dy] = [-b.x, -b.y];
  const low = dy + tall + gap;
  return {
    w: W + dx, h: low + board.h, x: board.x + dx, y: board.y + low,
    items: [
      { path: move(arm, dx, dy), fill: ink },
      { path: move(strip(1.9 * u), dx, dy), fill: ink },
      ...board.items.map((it) => ({ ...it, path: move(it.path, dx, low) })),
    ],
  };
}

function bag({ S, u, ink, tint, bg, say }) {
  const t = 1.8 * u;
  const text = say(S * 0.86, 3.4 * u);
  const [top, foot] = [2.6 * u, text ? 6.6 * u : 2.4 * u];
  const hoop = 6.4 * u;
  const W = S + 2 * t;
  const H = hoop + top + S + foot;
  const c = W / 2;
  const [ro, ri] = [6.2 * u, 4.9 * u];
  const arch = (r, y) => rrect(c - r, y, r * 2, hoop * 3, [r, r, 0, 0]);
  // A alça é um arco: metade de cima do anel, cortada na boca da sacola.
  const cut = (p) => map(p, (x, y) => [x, Math.min(y, hoop + 0.2 * u)]);
  const hole = rrect(t, hoop + top, S, S, 0.9 * u);
  return {
    w: W, h: H, x: t, y: hoop + top,
    items: [
      { path: [...cut(arch(ro, 0)), ...cut(arch(ri, 1.3 * u))], fill: ink },
      ...fillBg(bg, hole),
      { path: [...rrect(0, hoop, W, H - hoop, [0.6 * u, 0.6 * u, 2.6 * u, 2.6 * u]), ...hole], fill: ink },
      ...put(text, c, H - foot / 2, tint),
    ],
  };
}

function clipboard(args) {
  const { u, ink, S } = args;
  const body = label(false)(args);
  const [lift, pad] = [2.2 * u, 2.4 * u];
  const H = body.h + pad;
  const t = body.x;
  const c = body.w / 2;
  const hole = rrect(t, lift + pad + t, S, S, 1.5 * u);
  const text = body.items.at(-1).rule === 'nonzero' ? [body.items.at(-1)] : [];
  return {
    w: body.w, h: lift + H, x: t, y: lift + pad + t,
    items: [
      ...fillBg(args.bg, hole),
      { path: [...rrect(0, lift, body.w, H, 2.7 * u), ...hole], fill: ink },
      // Prendedor com um vão em volta para se destacar da prancheta.
      { path: rrect(c - 7 * u, 0, 14 * u, 4.6 * u, [2.2 * u, 2.2 * u, 0.8 * u, 0.8 * u]), fill: args.tint },
      { path: [...rrect(c - 6.4 * u, 0.6 * u, 12.8 * u, 3.4 * u, [1.6 * u, 1.6 * u, 0.4 * u, 0.4 * u]), ...circle(c, 2.1 * u, 0.7 * u)], fill: ink },
      ...text.map((it) => ({ ...it, path: move(it.path, 0, lift + pad) })),
    ],
  };
}

function mug({ S, u, ink, tint, bg, say }) {
  const t = 1.7 * u;
  const text = say(S * 0.72, 3.3 * u);
  const [steam, foot] = [7.2 * u, text ? 6.8 * u : 2.6 * u];
  const W = S + 2 * t;
  const H = steam + t + S + foot;
  const hole = rrect(t, steam + t, S, S, 0.9 * u);
  const [hx, hw, hh] = [W - 1 * u, 7.4 * u, S * 0.56];
  const hy = steam + S * 0.2;
  const handle = [...rrect(hx, hy, hw, hh, [0, 5 * u, 5 * u, 0]), ...rrect(hx, hy + 2 * u, hw - 2 * u, hh - 4 * u, [0, 3.2 * u, 3.2 * u, 0])];
  const wisp = (x) => {
    const [w, a, b] = [0.55 * u, 0.6 * u, steam - 1.3 * u];
    const m = (a + b) / 2;
    const d = 1.5 * u;
    return [['M', x - w, a], ['C', x - w - d, m - d, x - w + d, m, x - w, b], ['C', x - w, b + w, x + w, b + w, x + w, b],
      ['C', x + w + d, m, x + w - d, m - d, x + w, a], ['C', x + w, a - w, x - w, a - w, x - w, a], ['Z']];
  };
  const c = W / 2;
  return {
    w: hx + hw, h: H, x: t, y: steam + t,
    items: [
      { path: [-6, 0, 6].flatMap((d) => wisp(c + d * u)), fill: ink },
      { path: handle, fill: ink },
      ...fillBg(bg, hole),
      { path: [...rrect(0, steam, W, H - steam, [0.8 * u, 0.8 * u, 6.5 * u, 6.5 * u]), ...hole], fill: ink },
      ...put(text, c, H - foot / 2, tint),
    ],
  };
}

function sign(args) {
  const { u, ink } = args;
  const body = label(false)(args);
  const lift = 7.6 * u;
  const c = body.w / 2;
  const [knob, w] = [1.25 * u, 0.32 * u];
  const cord = (dx) => poly([[c - w, knob], [c + w, knob], [c + dx + w * 1.4, lift + 0.4 * u], [c + dx - w * 1.4, lift + 0.4 * u]]);
  return {
    w: body.w, h: lift + body.h, x: body.x, y: lift + body.y,
    items: [
      { path: cord(-body.w * 0.33), fill: ink },
      { path: cord(body.w * 0.33), fill: ink },
      { path: circle(c, knob, knob), fill: ink },
      ...body.items.map((it) => ({ ...it, path: move(it.path, 0, lift) })),
    ],
  };
}

function round({ S, u, ink, tint, bg, say }) {
  const inner = (S / 2) * Math.SQRT2 * 0.985;
  const text = say(inner * 1.5, 2.9 * u);
  const band = text ? 5.4 * u : 1.4 * u;
  const R = inner + band;
  const mid = inner + band / 2;
  const hole = circle(R, R, inner);
  // Dobra a frase ao longo da parte de baixo do anel.
  const bent = text && map(text, (x, y) => [R + Math.sin(x / mid) * (mid + y), R + Math.cos(x / mid) * (mid + y)]);
  return {
    w: R * 2, h: R * 2, x: R - S / 2, y: R - S / 2,
    disc: { x: R, y: R, r: inner - 0.9 * u },
    items: [
      ...fillBg(bg, hole),
      { path: [...circle(R, R, R), ...hole], fill: ink },
      ...(bent ? [{ path: bent, fill: tint, rule: 'nonzero' }] : []),
    ],
  };
}

/** Olho de QR em miniatura, para a pílula com ícone. */
function badge(x, y, r, disc, ink) {
  const k = r * 0.2;
  const eye = (cx, cy) => [...rrect(cx - 1.5 * k, cy - 1.5 * k, 3 * k, 3 * k, 0.5 * k), ...rrect(cx - 0.8 * k, cy - 0.8 * k, 1.6 * k, 1.6 * k, 0.2 * k)];
  const d = 1.9 * k;
  return [
    { path: circle(x, y, r), fill: disc },
    { path: [...eye(x - d, y - d), ...eye(x + d, y - d), ...eye(x - d, y + d), ...rrect(x + 0.6 * k, y + 0.6 * k, 1.2 * k, 1.2 * k, 0), ...rrect(x + 2.1 * k, y + 2.1 * k, 1.2 * k, 1.2 * k, 0)], fill: ink },
  ];
}

/**
 * Frase separada do QR. `ring` põe a borda em volta do código; `box` é o que
 * segura a frase: 'barra', 'pilula', 'icone' ou null para a frase sem fundo.
 */
function detached({ atTop = false, ring = true, box = 'barra' }) {
  return ({ S, u, ink, tint, bg, say }) => {
    const t = ring ? 1.2 * u : 0;
    const icon = box === 'icone';
    const text = say(S * (icon ? 0.66 : 0.86), box ? 3.3 * u : 3.8 * u);
    const [gap, tall] = text ? [box ? 1.2 * u : 1.6 * u, box ? 6 * u : 4.6 * u] : [0, 0];
    const W = S + 2 * t;
    const y = atTop ? tall + gap : 0;
    const by = atTop ? 0 : W + gap;
    const hole = rrect(t, y + t, S, S, ring ? 1.4 * u : 0);
    const items = [...fillBg(bg, hole)];
    if (ring) items.push({ path: [...rrect(0, y, W, W, 2.4 * u), ...hole], fill: ink });
    if (text && box) items.push({ path: rrect(0, by, W, tall, box === 'barra' ? 1 * u : tall / 2), fill: ink });
    if (text && icon) items.push(...badge(tall / 2, by + tall / 2, tall / 2 - 0.6 * u, tint, ink));
    items.push(...put(text, icon ? (W + tall * 0.8) / 2 : W / 2, by + tall / 2, box ? tint : ink));
    return { w: W, h: W + gap + tall, x: t, y: y + t, items };
  };
}

/** Círculo de borda fina com a frase reta embaixo. */
function roundCaption({ S, u, ink, bg, say }) {
  const inner = (S / 2) * Math.SQRT2 * 0.985;
  const R = inner + 0.8 * u;
  const text = say(R * 1.7, 4.4 * u);
  const hole = circle(R, R, inner);
  return {
    w: R * 2, h: R * 2 + (text ? 7 * u : 0), x: R - S / 2, y: R - S / 2,
    disc: { x: R, y: R, r: inner - 0.7 * u },
    items: [...fillBg(bg, hole), { path: [...circle(R, R, R), ...hole], fill: ink }, ...put(text, R, R * 2 + 4.3 * u, ink)],
  };
}

// `text`: aceita frase. `loose`: a frase não tem fundo e usa a cor da moldura.
export const FRAMES = {
  nenhuma: { label: 'Sem moldura', text: false },
  borda: { label: 'Borda', text: false, draw: border },
  etiqueta: { label: 'Etiqueta embaixo', text: true, draw: label(false) },
  etiquetaTopo: { label: 'Etiqueta em cima', text: true, draw: label(true) },
  balao: { label: 'Balão embaixo', text: true, draw: balloon(false) },
  balaoTopo: { label: 'Balão em cima', text: true, draw: balloon(true) },
  fita: { label: 'Fita embaixo', text: true, draw: ribbon(false) },
  fitaTopo: { label: 'Fita em cima', text: true, draw: ribbon(true) },
  pilula: { label: 'Pílula', text: true, draw: detached({ box: 'pilula' }) },
  pilulaIcone: { label: 'Pílula com ícone', text: true, draw: detached({ box: 'icone' }) },
  barra: { label: 'Barra embaixo', text: true, draw: detached({}) },
  barraTopo: { label: 'Barra em cima', text: true, draw: detached({ atTop: true }) },
  tarja: { label: 'Tarja embaixo, sem borda', text: true, draw: detached({ ring: false }) },
  tarjaTopo: { label: 'Tarja em cima, sem borda', text: true, draw: detached({ ring: false, atTop: true }) },
  legenda: { label: 'Frase solta embaixo', text: true, loose: true, draw: detached({ box: null }) },
  legendaTopo: { label: 'Frase solta em cima', text: true, loose: true, draw: detached({ box: null, atTop: true }) },
  redonda: { label: 'Redonda', text: true, draw: round },
  redondaLegenda: { label: 'Redonda com frase embaixo', text: true, loose: true, draw: roundCaption },
  celular: { label: 'Celular', text: true, draw: phone },
  claquete: { label: 'Claquete', text: true, draw: clapper },
  sacola: { label: 'Sacola', text: true, draw: bag },
  prancheta: { label: 'Prancheta', text: true, draw: clipboard },
  placa: { label: 'Placa pendurada', text: true, draw: sign },
  xicara: { label: 'Xícara', text: true, draw: mug },
};
