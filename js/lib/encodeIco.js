// Makes a multi-size .ico (16, 32, 48, and 256 pixels) from a canvas, centered on a square with transparent edges.
import { squareCanvas } from './squareCanvas.js';
import { canvasToBlob } from './canvasToBlob.js';
import { buildIco } from './buildIco.js';

export async function encodeIco(canvas) {
  return buildIco(await Promise.all([16, 32, 48, 256].map(async size => ({ size, blob: await canvasToBlob(squareCanvas(canvas, size), 'image/png') }))));
}
