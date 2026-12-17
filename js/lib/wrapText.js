// Breaks text into lines that fit a width with the canvas's current font, keeping the line breaks people typed.
export function wrapText(ctx, text, width) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines.filter((l, i, a) => l || (i > 0 && i < a.length - 1));
}
