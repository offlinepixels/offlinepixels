// Saves an image with its border (see borderCanvas for the spec), at full size.
import { canvasToBlob } from './canvasToBlob.js';
import { borderCanvas } from './borderCanvas.js';

export function borderImageToBlob(img, type, quality, spec) {
  return canvasToBlob(borderCanvas(img, spec), type, quality);
}
