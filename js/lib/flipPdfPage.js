// Mirrors a PDF page's drawing (left-right, top-bottom, or both) without turning it into a picture: the page's content is wrapped in a mirror transform around its center, so text stays sharp and selectable. h and v are in the page's own axes.
import { pushGraphicsState, popGraphicsState, concatTransformationMatrix } from '../vendor/pdf-lib.esm.min.js';

export function flipPdfPage(doc, page, h, v) {
  if (!h && !v) return;
  const { x, y, width, height } = page.getMediaBox(), cx = x + width / 2, cy = y + height / 2;
  const start = doc.context.register(doc.context.contentStream([pushGraphicsState(), concatTransformationMatrix(h ? -1 : 1, 0, 0, v ? -1 : 1, h ? 2 * cx : 0, v ? 2 * cy : 0)]));
  const end = doc.context.register(doc.context.contentStream([popGraphicsState()]));
  page.node.normalize(); // makes the page's content a list, which the wrap needs
  if (!page.node.wrapContentStreams(start, end)) throw new Error('Could not flip this page');
}
