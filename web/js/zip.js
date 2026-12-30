// ZIP sem compressão: PNG e JPG já vêm comprimidos, e assim não precisa de biblioteca.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const pack = (...fields) => {
  const out = new DataView(new ArrayBuffer(fields.reduce((s, [size]) => s + size, 0)));
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) out.setUint16(at, value, true);
    else out.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(out.buffer);
};

/** files: [{ name, blob }]. Lê um de cada vez, para uma lista grande não encher a memória. */
export async function zip(files, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const [parts, index] = [[], []];
  let at = 0;
  for (const { name, blob } of files) {
    const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
    const title = new TextEncoder().encode(name);
    // 0x0800: o nome está em UTF-8.
    const about = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, blob.size], [4, blob.size], [2, title.length], [2, 0]];
    parts.push(pack([4, 0x04034b50], ...about), title, blob);
    index.push(pack([4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), title);
    at += 30 + title.length + blob.size;
  }
  const size = index.reduce((s, b) => s + b.length, 0);
  return new Blob([...parts, ...index, pack([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0])], { type: 'application/zip' });
}
