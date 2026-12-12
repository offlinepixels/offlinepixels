// Draws one pdf.js page onto a new canvas at the given DPI (72 DPI is the PDF's own size).
export async function renderPdfPage(page, dpi) {
  const viewport = page.getViewport({ scale: dpi / 72 });
  const c = document.createElement('canvas');
  c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height);
  await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
  return c;
}
