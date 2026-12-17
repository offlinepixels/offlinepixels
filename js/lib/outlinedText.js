// Writes one line of text with an optional outline around the letters (drawn under the fill, so the letters keep their shape). stroke is the outline width as a share of the font size.
export function outlinedText(ctx, text, x, y, size, stroke, color) {
  if (stroke > 0) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.lineWidth = Math.max(1, size * stroke * 2); ctx.strokeStyle = color;
    ctx.strokeText(text, x, y);
    ctx.restore();
  }
  ctx.fillText(text, x, y);
}
