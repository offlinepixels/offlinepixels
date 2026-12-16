// Sizes the box around a text label the same way for the PDF and for the on-screen preview, so what people see is where the label lands.
export function labelBox(textWidth, size) {
  const pad = size * 0.4;
  return { pad, w: textWidth + 2 * pad, h: size * 0.93 + 2 * pad, base: pad + size * 0.21 };
}
