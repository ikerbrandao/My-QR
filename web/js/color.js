export const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s);

/** Aceita "#abc", "abc", "#aabbcc" e "aabbcc"; devolve "#aabbcc" ou null. */
export function toHex(s) {
  const t = s.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(t)) return '#' + [...t].map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(t) ? `#${t}` : null;
}

export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hexOf = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

export function hsvOf(hex) {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max];
}

export function hexOfHsv(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return hexOf([f(5), f(3), f(1)]);
}

export function luminance(hex) {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Escurece mantendo o matiz até alcançar o contraste pedido com o fundo. */
export function darkenTo(hex, bg, ratio) {
  const [h, s, v] = hsvOf(hex);
  for (let k = 1; k > 0; k -= 0.04) {
    const c = hexOfHsv(h, s, v * k);
    if (contrast(c, bg) >= ratio) return c;
  }
  return '#000000';
}

/** Cores principais de uma imagem RGBA, da mais presente para a menos. */
export function palette({ data }, limit = 6) {
  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const id = (data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4);
    const b = bins.get(id) || [0, 0, 0, 0];
    b[0] += data[i]; b[1] += data[i + 1]; b[2] += data[i + 2]; b[3]++;
    bins.set(id, b);
  }
  const list = [...bins.values()].sort((a, b) => b[3] - a[3]).map(([r, g, b, n]) => ({ rgb: [r / n, g / n, b / n], n }));
  const total = list.reduce((s, c) => s + c.n, 0);
  const picked = [];
  for (const c of list) {
    if (picked.length >= limit || c.n < total * 0.004) break;
    const twin = picked.find((p) => Math.hypot(...p.rgb.map((v, i) => v - c.rgb[i])) < 52);
    if (twin) twin.n += c.n;
    else picked.push({ ...c });
  }
  return picked.map((c) => hexOf(c.rgb)).filter((c) => contrast(c, '#ffffff') > 1.15);
}
