import { canvasBlob, loadImage, toCanvas } from './render/canvas.js';
import { toPDF, toSheetPDF } from './render/pdf.js';
import { PAPER, sheets } from './render/sheet.js';
import { toSVG } from './render/svg.js';

export const FORMATS = {
  png: { label: 'PNG', raster: true },
  svg: { label: 'SVG', hint: 'Vetor: imprime em qualquer tamanho e abre no Illustrator, Figma e Canva.' },
  pdf: { label: 'PDF', hint: 'Vetor em página de 10 cm, pronto para mandar à gráfica.' },
  jpg: { label: 'JPG', raster: true },
  a4: { label: 'Folha A4', sheet: true },
};
export const SIZES = [1000, 2000, 4000];

/** Lado impresso a 300 dpi, em centímetros. */
export const printSize = (px) => Math.floor((px / 300) * 2.54);

async function rasterize(src, width) {
  const img = await loadImage(src);
  const k = Math.min(1, width / Math.max(img.naturalWidth, img.naturalHeight)) || 1;
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)];
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height);
}

/**
 * Uma logo em SVG entra no arquivo como desenho, não como imagem dentro de imagem,
 * que o Illustrator e o Canva não abrem.
 */
function inlineVectorLogo(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  for (const image of doc.querySelectorAll('image')) {
    const m = /^data:image\/svg\+xml[^,]*,(.*)$/s.exec(image.getAttribute('href'));
    if (!m) continue;
    const logo = new DOMParser().parseFromString(decodeURIComponent(m[1]), 'image/svg+xml').documentElement;
    if (logo.nodeName !== 'svg') continue;
    logo.querySelectorAll('script, foreignObject').forEach((el) => el.remove());
    for (const el of [logo, ...logo.querySelectorAll('*')]) {
      for (const a of [...el.attributes]) if (/^on/i.test(a.name)) el.removeAttribute(a.name);
    }
    for (const k of ['x', 'y', 'width', 'height']) logo.setAttribute(k, image.getAttribute(k));
    image.replaceWith(doc.importNode(logo, true));
  }
  return new XMLSerializer().serializeToString(doc);
}

export async function exportFile(scene, format, size, title) {
  if (format === 'svg') {
    const svg = toSVG(scene, { size: 1000, title });
    return new Blob([svg.includes('data:image/svg+xml') ? inlineVectorLogo(svg) : svg], { type: 'image/svg+xml' });
  }
  if (format === 'pdf') return toPDF(scene, { rasterize });
  const canvas = await toCanvas(scene, size, { background: format === 'jpg' ? '#ffffff' : null });
  return format === 'jpg' ? canvasBlob(canvas, 'image/jpeg', 0.95) : canvasBlob(canvas, 'image/png');
}

/** Folhas A4 em PDF, com adesivos de `size` cm de largura. */
export const exportSheet = (scenes, size) => toSheetPDF(sheets(scenes, size).pages, { paper: PAPER, rasterize });

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
