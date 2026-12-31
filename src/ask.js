import readline from 'node:readline';

/** Dá para conversar? Num script, numa tarefa agendada ou com a saída num arquivo, não há quem responda. */
export const canAsk = ({ input = process.stdin, output = process.stdout } = {}) => Boolean(input.isTTY && output.isTTY);

/**
 * Menu no terminal: setas ou o número escolhem, Enter confirma. A primeira opção já vem
 * marcada, e Esc fica com a última. Resolve com a posição, ou null se a pessoa apertar Ctrl+C.
 */
export function choose(options, hint, { input = process.stdin, output = process.stdout } = {}) {
  let at = 0;
  const bold = (s) => (output.hasColors?.() ? `\x1b[1m${s}\x1b[0m` : s);
  const draw = () => {
    for (const [i, o] of options.entries()) output.write(`  ${i === at ? bold(`› ${i + 1}. ${o}`) : `  ${i + 1}. ${o}`}\n`);
    output.write(`\n  ${hint}\n`);
  };
  return new Promise((ok) => {
    const finish = (answer) => {
      input.off('keypress', onKey);
      input.off('end', onEnd);
      input.setRawMode(false);
      input.pause();
      output.write('\n');
      ok(answer);
    };
    const move = (to) => {
      at = (to + options.length) % options.length;
      readline.moveCursor(output, 0, -(options.length + 2));
      readline.clearScreenDown(output);
      draw();
    };
    const onKey = (text, key) => {
      if (key.ctrl && key.name === 'c') finish(null);
      else if (key.name === 'return' || key.name === 'enter') finish(at);
      else if (key.name === 'escape') finish(options.length - 1);
      else if (key.name === 'up') move(at - 1);
      else if (key.name === 'down' || key.name === 'tab') move(at + 1);
      else if (options[text - 1]) move(text - 1);
    };
    const onEnd = () => finish(options.length - 1);
    readline.emitKeypressEvents(input);
    input.setRawMode(true);
    input.on('keypress', onKey);
    input.on('end', onEnd);
    draw();
    input.resume();
  });
}
