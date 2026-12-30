// PDF vetorial mínimo: caminhos, gradientes, a imagem da logo e folhas com várias cópias.

const num = (v) => String(Math.round(v * 10000) / 10000);
const rgb = (hex) => [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const PT = 72 / 2.54; // pontos por centímetro
const names = (list, tag) => list.map((id, i) => `/${tag}${i} ${id} 0 R`).join(' ');
const trace = (path) => path.map(([c, ...n]) => (c === 'Z' ? 'h' : `${n.map(num).join(' ')} ${{ M: 'm', L: 'l', C: 'c' }[c]}`)).join('\n');

/** Guarda os objetos do arquivo; `add` devolve o número de cada um. */
function newFile(rasterize) {
  const objects = []; // cada um: { dict, stream? }
  const add = (dict, stream) => objects.push({ dict, stream }) && objects.length;
  const pictures = new Map(); // a mesma logo entra uma vez só, mesmo em 500 QR codes
  async function picture(src) {
    if (!pictures.has(src)) {
      const px = await rasterize(src, 1200);
      const count = px.width * px.height;
      const color = new Uint8Array(count * 3);
      const alpha = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        color.set(px.data.subarray(i * 4, i * 4 + 3), i * 3);
        alpha[i] = px.data[i * 4 + 3];
      }
      const base = `/Type /XObject /Subtype /Image /Width ${px.width} /Height ${px.height} /BitsPerComponent 8 /Filter /FlateDecode`;
      const mask = add(`${base} /ColorSpace /DeviceGray`, await deflate(alpha));
      pictures.set(src, add(`${base} /ColorSpace /DeviceRGB /SMask ${mask} 0 R`, await deflate(color)));
    }
    return pictures.get(src);
  }
  return { objects, add, picture };
}

/** Desenha a cena em módulos, com o y para baixo. Devolve os comandos e os recursos. */
async function paint(scene, file) {
  const shadings = [];
  const images = [];
  const fills = [];
  const ops = [];
  for (const it of scene.items) {
    if (it.image) {
      images.push(await file.picture(it.image));
      ops.push(`q ${num(it.w)} 0 0 ${num(-it.h)} ${num(it.x)} ${num(it.y + it.h)} cm /Im${images.length - 1} Do Q`);
      continue;
    }
    const star = it.rule === 'nonzero' ? '' : '*';
    if (typeof it.fill === 'string') {
      ops.push(`${rgb(it.fill)} rg`, trace(it.path), `f${star}`);
      continue;
    }
    const f = it.fill;
    let i = fills.indexOf(f);
    if (i < 0) {
      i = fills.push(f) - 1;
      const coords = f.type === 'radial' ? [f.cx, f.cy, 0, f.cx, f.cy, f.r] : [f.x1, f.y1, f.x2, f.y2];
      shadings.push(file.add(`/ShadingType ${f.type === 'radial' ? 3 : 2} /ColorSpace /DeviceRGB /Coords [${coords.map(num).join(' ')}]`
        + ` /Extend [true true] /Function << /FunctionType 2 /Domain [0 1] /N 1 /C0 [${rgb(f.stops[0])}] /C1 [${rgb(f.stops[1])}] >>`));
    }
    ops.push('q', trace(it.path), `W${star} n /Sh${i} sh Q`);
  }
  return { ops: ops.join('\n'), resources: `/Shading << ${names(shadings, 'Sh')} >> /XObject << ${names(images, 'Im')} >>` };
}

/** Um QR numa página do tamanho dele. `rasterize(src, larguraEmPx)` devolve { width, height, data } em RGBA. */
export async function toPDF(scene, { widthCm = 10, rasterize } = {}) {
  const file = newFile(rasterize);
  const k = (widthCm * PT) / scene.w;
  const { ops, resources } = await paint(scene, file);
  return finish(file, [{ w: scene.w * k, h: scene.h * k, ops: `${num(k)} 0 0 ${num(-k)} 0 ${num(scene.h * k)} cm\n${ops}`, resources }]);
}

/**
 * Folhas para recortar. pages: [{ stamps: [{ scene, x, y, w }], cuts: [[x1, y1, x2, y2]] }],
 * tudo em centímetros a partir do canto de cima. Cada desenho entra uma vez no arquivo.
 */
export async function toSheetPDF(pages, { paper, rasterize } = {}) {
  const file = newFile(rasterize);
  const forms = new Map();
  const out = [];
  for (const { stamps, cuts } of pages) {
    const used = [];
    const ops = [];
    for (const { scene, x, y, w } of stamps) {
      if (!forms.has(scene)) {
        const { ops: body, resources } = await paint(scene, file);
        forms.set(scene, file.add(`/Type /XObject /Subtype /Form /BBox [0 0 ${num(scene.w)} ${num(scene.h)}] /Resources << ${resources} >> /Filter /FlateDecode`, await deflate(new TextEncoder().encode(body))));
      }
      const id = forms.get(scene);
      if (!used.includes(id)) used.push(id);
      const k = (w * PT) / scene.w;
      ops.push(`q ${num(k)} 0 0 ${num(-k)} ${num(x * PT)} ${num((paper.h - y) * PT)} cm /Fx${used.indexOf(id)} Do Q`);
    }
    ops.push('0.3 w 0 0 0 RG', ...cuts.map(([x1, y1, x2, y2]) => `${num(x1 * PT)} ${num((paper.h - y1) * PT)} m ${num(x2 * PT)} ${num((paper.h - y2) * PT)} l S`));
    out.push({ w: paper.w * PT, h: paper.h * PT, ops: ops.join('\n'), resources: `/XObject << ${names(used, 'Fx')} >>` });
  }
  return finish(file, out);
}

async function finish({ objects, add }, pages) {
  const enc = new TextEncoder();
  const tree = objects.length + pages.length * 2 + 1;
  const kids = [];
  for (const { w, h, ops, resources } of pages) {
    const content = add('/Filter /FlateDecode', await deflate(enc.encode(ops)));
    kids.push(add(`/Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${num(w)} ${num(h)}] /Contents ${content} 0 R /Resources << ${resources} >>`));
  }
  add(`/Type /Pages /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] /Count ${kids.length}`);
  const catalog = add(`/Type /Catalog /Pages ${tree} 0 R`);

  const parts = [];
  let size = 0;
  const write = (chunk) => {
    const b = typeof chunk === 'string' ? enc.encode(chunk) : chunk;
    parts.push(b);
    size += b.length;
  };
  write('%PDF-1.4\n');
  const offsets = objects.map(({ dict, stream }, i) => {
    const at = size;
    write(`${i + 1} 0 obj\n<< ${dict}${stream ? ` /Length ${stream.length}` : ''} >>\n`);
    if (stream) { write('stream\n'); write(stream); write('\nendstream\n'); }
    write('endobj\n');
    return at;
  });
  const xref = size;
  write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  write(`trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
