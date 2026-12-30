import { bevel, circle, poly, polar, rotate, rrect } from './path.js';
import { diamond, flower, heart, hexagon, plus, star } from './body.js';

// Os cantos são desenhados como o de cima à esquerda, com centro em (0,0).
// Os outros dois são espelhos, para uma ponta sempre apontar para fora; `upright`
// marca os desenhos que têm lado certo e não podem virar de cabeça para baixo.

// Uma borda redonda demais com uma ponta só engana o leitor sobre onde fica o canto, e
// o erro cresce com o QR. Os raios daqui são os maiores que passam com um Pix completo.
const ring = (outer, inner) => [...rrect(-3.5, -3.5, 7, 7, outer), ...rrect(-2.5, -2.5, 5, 5, inner)];
const wobble = (h, pts) => poly(pts.map(([x, y]) => [x * h, y * h]));

export const BORDER = {
  quadrado: { label: 'Quadrado', draw: () => ring(0, 0) },
  suave: { label: 'Quinas suaves', draw: () => ring(1.1, 0.5) },
  arredondado: { label: 'Arredondado', draw: () => ring(2.2, 1.4) },
  circulo: { label: 'Círculo', draw: () => ring(3.5, 2.5) },
  gota: { label: 'Ponta para fora', draw: () => ring([0, 2, 2, 2], 1.7) },
  gotaDentro: { label: 'Ponta para dentro', draw: () => ring([2.2, 2.2, 0, 2.2], [1.4, 1.4, 0, 1.4]) },
  balao: { label: 'Gota para fora', draw: () => ring([0, 2.6, 2.6, 2.6], 2.3) },
  balaoDentro: { label: 'Gota para dentro', draw: () => ring([3, 3, 0, 3], [2.1, 2.1, 0, 2.1]) },
  folha: { label: 'Folha', draw: () => ring([0, 3, 0, 3], [0, 2.1, 0, 2.1]) },
  folhaCruzada: { label: 'Folha cruzada', draw: () => ring([2.2, 0, 2.2, 0], [1.5, 0, 1.5, 0]) },
  umCanto: { label: 'Um canto redondo', draw: () => ring([3, 0, 0, 0], [2.1, 0, 0, 0]) },
  olho: { label: 'Olho', draw: () => ring([0, 3.5, 0, 3.5], 2.3) },
  olhoPonta: { label: 'Olho com ponta', draw: () => ring([0, 2.9, 0, 2.9], [2, 2, 0, 2]) },
  janela: { label: 'Quadrado com círculo', draw: () => ring(0, 2.2) },
  chanfrado: { label: 'Chanfrado', draw: () => [...bevel(-3.5, -3.5, 7, 7, 1.5), ...bevel(-2.5, -2.5, 5, 5, 1)] },
  selo: { label: 'Selo', draw: () => [...polar((t) => 3.5 + 0.16 * Math.cos(16 * t), 128), ...circle(0, 0, 2.5)] },
  flor: { label: 'Flor', draw: () => [...flower(4.2, 0.2), ...rrect(-2.5, -2.5, 5, 5, 1.2)] },
  catavento: {
    label: 'Cata-vento',
    draw: () => [0, 1, 2, 3].flatMap((i) => rotate(rrect(-3.5, -3.5, 5.85, 1, 0.5), (i * Math.PI) / 2)),
  },
  contas: {
    label: 'Contas',
    draw: () => Array.from({ length: 6 }, (_, i) => [[i - 3, -3], [3, i - 3], [3 - i, 3], [-3, 3 - i]])
      .flat().flatMap(([x, y]) => circle(x, y, 0.5)),
  },
  recorte: {
    label: 'Recorte à mão',
    draw: () => [
      ...wobble(3.5, [[-1.03, -0.96], [-0.1, -1.04], [0.97, -1.01], [1.04, 0.1], [0.98, 1.03], [-0.15, 0.97], [-0.98, 1.02], [-0.96, 0.05]]),
      ...wobble(2.5, [[-0.96, -1.03], [0.2, -0.95], [1.02, -0.99], [0.95, 0.95], [0.05, 1.03], [-1.03, 0.96]]),
    ],
  },
};

// Sem linhas ou contas soltas aqui: um centro com vãos some para o leitor.
const box = (r) => rrect(-1.5, -1.5, 3, 3, r);

export const CENTER = {
  quadrado: { label: 'Quadrado', draw: () => box(0) },
  suave: { label: 'Quinas suaves', draw: () => box(0.45) },
  arredondado: { label: 'Arredondado', draw: () => box(0.88) },
  circulo: { label: 'Círculo', draw: () => box(1.5) },
  gota: { label: 'Ponta para fora', draw: () => box([0, 1, 1, 1]) },
  gotaDentro: { label: 'Ponta para dentro', draw: () => box([1, 1, 0, 1]) },
  balao: { label: 'Gota para fora', draw: () => box([0, 1.5, 1.5, 1.5]) },
  balaoDentro: { label: 'Gota para dentro', draw: () => box([1.5, 1.5, 0, 1.5]) },
  folha: { label: 'Folha', draw: () => box([0, 1.4, 0, 1.4]) },
  folhaCruzada: { label: 'Folha cruzada', draw: () => box([1.4, 0, 1.4, 0]) },
  chanfrado: { label: 'Chanfrado', draw: () => bevel(-1.5, -1.5, 3, 3, 0.65) },
  hexagono: { label: 'Hexágono', draw: () => hexagon(1.7) },
  losango: { label: 'Losango', draw: () => diamond(1.95) },
  estrela: { label: 'Estrela', upright: true, draw: () => star(2, 1.1) },
  brilho: { label: 'Brilho', draw: () => star(2.05, 1.25, 4) },
  sol: { label: 'Sol', draw: () => polar((t) => 1.58 + 0.17 * Math.cos(12 * t), 96) },
  flor: { label: 'Flor', draw: () => flower(1.85, 0.3) },
  coracao: { label: 'Coração', upright: true, draw: () => heart(1.72) },
  cruz: { label: 'Cruz', draw: () => plus(1.6, 0.9) },
  xis: { label: 'Xis', draw: () => rotate(plus(1.8, 0.68), Math.PI / 4) },
  contas: { label: 'Contas', draw: () => [...rrect(-1, -1, 2, 2, 0), ...[-1, 0, 1].flatMap((y) => [-1, 0, 1].flatMap((x) => circle(x, y, 0.5)))] },
  recorte: { label: 'Recorte à mão', draw: () => wobble(1.5, [[-1.05, -0.95], [0.1, -1.06], [1.02, -0.97], [0.96, 0.15], [1.05, 1], [-0.1, 0.95], [-0.97, 1.04]]) },
};
