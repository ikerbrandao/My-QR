// PDF vetorial mínimo: caminhos, gradientes e a imagem da logo.

const num = (v) => String(Math.round(v * 10000) / 10000);
const rgb = (hex) => [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ');

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * `widthCm` é a largura da página. `rasterize(src, larguraEmPx)` devolve
 * { width, height, data } em RGBA; só é chamado quando a logo é uma imagem.
 */
export async function toPDF(scene, { widthCm = 10, rasterize } = {}) {
  const enc = new TextEncoder();
  const objects = []; // cada um: { dict, stream? }
  const add = (dict, stream) => objects.push({ dict, stream }) && objects.length;
  const k = ((widthCm / 2.54) * 72) / scene.w;
  const [W, H] = [scene.w * k, scene.h * k];

  const catalog = add('');
  const pages = add('');
  const page = add('');
  const shadings = [];
  const images = [];
  const fills = [];
  const ops = [`${num(k)} 0 0 ${num(-k)} 0 ${num(H)} cm`];

  const trace = (path) => path.map(([c, ...n]) => (c === 'Z' ? 'h' : `${n.map(num).join(' ')} ${{ M: 'm', L: 'l', C: 'c' }[c]}`)).join('\n');

  for (const it of scene.items) {
    if (it.image) {
      const px = await rasterize(it.image, 1200);
      const count = px.width * px.height;
      const color = new Uint8Array(count * 3);
      const alpha = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        color.set(px.data.subarray(i * 4, i * 4 + 3), i * 3);
        alpha[i] = px.data[i * 4 + 3];
      }
      const base = `/Type /XObject /Subtype /Image /Width ${px.width} /Height ${px.height} /BitsPerComponent 8 /Filter /FlateDecode`;
      const mask = add(`${base} /ColorSpace /DeviceGray`, await deflate(alpha));
      images.push(add(`${base} /ColorSpace /DeviceRGB /SMask ${mask} 0 R`, await deflate(color)));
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
      shadings.push(add(`/ShadingType ${f.type === 'radial' ? 3 : 2} /ColorSpace /DeviceRGB /Coords [${coords.map(num).join(' ')}]`
        + ` /Extend [true true] /Function << /FunctionType 2 /Domain [0 1] /N 1 /C0 [${rgb(f.stops[0])}] /C1 [${rgb(f.stops[1])}] >>`));
    }
    ops.push('q', trace(it.path), `W${star} n /Sh${i} sh Q`);
  }

  const content = add('/Filter /FlateDecode', await deflate(enc.encode(ops.join('\n'))));
  const names = (list, tag) => list.map((id, i) => `/${tag}${i} ${id} 0 R`).join(' ');
  objects[catalog - 1].dict = `/Type /Catalog /Pages ${pages} 0 R`;
  objects[pages - 1].dict = `/Type /Pages /Kids [${page} 0 R] /Count 1`;
  objects[page - 1].dict = `/Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Contents ${content} 0 R`
    + ` /Resources << /Shading << ${names(shadings, 'Sh')} >> /XObject << ${names(images, 'Im')} >> >>`;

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
