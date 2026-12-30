// Teste de leitura: o QR pronto passa por três situações e um leitor de verdade
// (ZXing) tenta abrir cada uma. Só usa arrays de pixels, então roda igual no
// navegador e nos testes em Node.

const OPTIONS = { formats: ['QRCode'], tryHarder: true, tryInvert: true, tryRotate: true, maxNumberOfSymbols: 1 };

const at = (img, x, y, c) => {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  if (x0 < 0 || y0 < 0 || x0 >= img.width - 1 || y0 >= img.height - 1) return -1;
  const [fx, fy] = [x - x0, y - y0];
  const i = (y0 * img.width + x0) * 4 + c;
  const j = i + img.width * 4;
  const d = img.data;
  return (d[i] * (1 - fx) + d[i + 4] * fx) * (1 - fy) + (d[j] * (1 - fx) + d[j + 4] * fx) * fy;
};

/** Reduz pela média da área, como uma câmera longe do cartaz. */
export function shrink(img, width) {
  const k = img.width / width;
  if (k <= 1) return img;
  const height = Math.round(img.height / k);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [x0, x1] = [Math.floor(x * k), Math.min(img.width, Math.ceil((x + 1) * k))];
      const [y0, y1] = [Math.floor(y * k), Math.min(img.height, Math.ceil((y + 1) * k))];
      const sum = [0, 0, 0];
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * img.width + xx) * 4;
          sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2];
        }
      }
      const n = (x1 - x0) * (y1 - y0);
      const o = (y * width + x) * 4;
      data[o] = sum[0] / n; data[o + 1] = sum[1] / n; data[o + 2] = sum[2] / n; data[o + 3] = 255;
    }
  }
  return { data, width, height };
}

/** Foto na mão: papel girado, foco imperfeito, menos contraste e sombra de um lado. */
export function handheld(img, blur) {
  const a = (8 * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const width = Math.round(img.width * c + img.height * s) + 8;
  const height = Math.round(img.width * s + img.height * c) + 8;
  const data = new Uint8ClampedArray(width * height * 4);
  const taps = [[0, 0], [blur, 0], [-blur, 0], [0, blur], [0, -blur], [blur * 0.7, blur * 0.7], [-blur * 0.7, blur * 0.7], [blur * 0.7, -blur * 0.7], [-blur * 0.7, -blur * 0.7]];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [dx, dy] = [x - width / 2, y - height / 2];
      const [sx, sy] = [dx * c + dy * s + img.width / 2, -dx * s + dy * c + img.height / 2];
      const light = 0.62 + 0.3 * (x / width);
      const o = (y * width + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (const [tx, ty] of taps) {
          const v = at(img, sx + tx, sy + ty, ch);
          sum += v < 0 ? 200 : v;
        }
        data[o + ch] = (35 + (sum / taps.length) * 0.82) * light;
      }
      data[o + 3] = 255;
    }
  }
  return { data, width, height };
}

/** Pixels por módulo com que a imagem deve ser desenhada antes do teste. */
export const TEST_SCALE = 8;

/**
 * `img` é { data, width, height } em RGBA opaco, com TEST_SCALE pixels por módulo.
 * Devolve { ok, passed, spare, views }: se leu, em quantas das três situações, quanto
 * da correção de erro sobrou (0 a 1) e a imagem de cada situação, com o resultado.
 */
export async function checkImage(img, read, expected) {
  const tries = [
    () => img,
    () => shrink(img, Math.round((img.width / TEST_SCALE) * 3)),
    () => handheld(shrink(img, Math.round((img.width / TEST_SCALE) * 5)), 1.6),
  ];
  const results = [];
  const views = [];
  for (const make of tries) {
    const view = make();
    const [hit] = await read(view, OPTIONS);
    const good = hit && hit.text === expected ? hit : null;
    results.push(good);
    views.push({ img: view, ok: Boolean(good) });
  }
  const passed = results.filter(Boolean).length;
  let spare = null;
  try {
    spare = JSON.parse(results[0].extra).UEC ?? null;
  } catch { /* o leitor nem sempre informa */ }
  return { ok: Boolean(results[0]), passed, spare, views };
}
