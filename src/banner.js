// A marca do My QR no terminal: o canto de um QR code, com dois módulos por caractere.
const CORNER = [
  '.........',
  '.#######.',
  '.#.....#.',
  '.#.###.#.',
  '.#.###.#.',
  '.#.###.#.',
  '.#.....#.',
  '.#######.',
  '.........',
];

/**
 * Põe as linhas de texto ao lado da marca. Sem cores (saída para arquivo, NO_COLOR ou
 * terminal antigo) devolve só o texto.
 */
export function banner(lines, stream = process.stdout) {
  if (!stream.isTTY || !stream.hasColors?.(256)) return `\n${lines.map((l) => `  ${l}`).join('\n')}\n`;
  const yellow = stream.hasColors(2 ** 24) ? '2;255;229;59' : '5;220';
  const rows = [];
  for (let y = 0; y < CORNER.length; y += 2) {
    const low = CORNER[y + 1];
    // A última linha é só a margem de baixo, então pinta meia altura.
    if (!low) rows.push(`\x1b[38;${yellow}m${'▀'.repeat(CORNER[y].length)}\x1b[0m`);
    else {
      const cells = [...CORNER[y]].map((c, x) => [' ', '▀', '▄', '█'][(c === '#') + 2 * (low[x] === '#')]).join('');
      rows.push(`\x1b[38;5;16;48;${yellow}m${cells}\x1b[0m`);
    }
  }
  const [title, ...rest] = lines;
  const text = ['', `\x1b[1m${title}\x1b[0m`, ...rest];
  return `\n${rows.map((r, i) => `  ${r}${text[i] ? `   ${text[i]}` : ''}`).join('\n')}\n`;
}
