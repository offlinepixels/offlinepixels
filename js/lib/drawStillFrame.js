// Draws the one picture an MP3 to MP4 video shows: the picture fitted to the frame (whole on a blurred copy of itself, whole on a color, or filling it), and the title and artist along the bottom if asked.
export function drawStillFrame(canvas, { picture = null, fit = 'blur', background = '#16161a', title = '', artist = '' }) {
  const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  x.fillStyle = background; x.fillRect(0, 0, W, H);
  // No picture: the color fades darker toward one corner, and the title sits large in the middle.
  if (!picture) {
    const shade = x.createLinearGradient(0, 0, W, H);
    shade.addColorStop(0, 'rgba(255,255,255,.14)'); shade.addColorStop(1, 'rgba(0,0,0,.45)');
    x.fillStyle = shade; x.fillRect(0, 0, W, H);
    const size = Math.round(Math.min(W, H) / 11), pad = Math.round(Math.min(W, H) / 12);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fit = (text, font) => { x.font = font; while (text.length > 1 && x.measureText(text).width > W - pad * 2) text = text.slice(0, -2) + '\u2026'; return text; };
    const lines = [[title, `700 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`, 1], [artist, `400 ${Math.round(size * 0.55)}px system-ui, -apple-system, "Segoe UI", sans-serif`, 0.85]].filter(l => l[0]);
    lines.forEach(([text, font, alpha], i) => { x.globalAlpha = alpha; x.fillText(fit(text, font), W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.3); });
    x.globalAlpha = 1;
    return;
  }
  if (picture) {
    const pw = picture.width, ph = picture.height, cover = Math.max(W / pw, H / ph), contain = Math.min(W / pw, H / ph);
    const draw = k => x.drawImage(picture, (W - pw * k) / 2, (H - ph * k) / 2, pw * k, ph * k);
    if (fit === 'fill') draw(cover);
    else {
      if (fit === 'blur') { x.save(); x.filter = `blur(${Math.round(Math.max(W, H) / 40)}px) brightness(0.6)`; draw(cover * 1.1); x.restore(); }
      draw(contain);
    }
  }
  if (!title && !artist) return;
  // Text sits on a dark band at the bottom so it reads on any picture.
  const size = Math.round(Math.min(W, H) / 18), pad = Math.round(size * 0.8), lines = [title, artist].filter(Boolean);
  const band = pad * 2 + size * 1.25 * lines.length;
  const fade = x.createLinearGradient(0, H - band * 1.6, 0, H);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.4, 'rgba(0,0,0,.55)'); fade.addColorStop(1, 'rgba(0,0,0,.75)');
  x.fillStyle = fade; x.fillRect(0, H - band * 1.6, W, band * 1.6);
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  lines.forEach((line, i) => {
    x.font = `${i === 0 && title ? 700 : 400} ${i === 0 && title ? size : Math.round(size * 0.75)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    let text = line;
    while (text.length > 1 && x.measureText(text).width > W - pad * 2) text = text.slice(0, -2) + '…';
    x.fillText(text, pad, H - pad - (lines.length - 1 - i) * size * 1.25);
  });
}
