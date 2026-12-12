// Picks the output format: the user's choice, else the original if the browser can encode it, else JPG for HEIC photos and PNG for the rest.
import { extForType } from './extForType.js';
import { isHeic } from './isHeic.js';

export function outputType(file, chosen) {
  return chosen || (extForType(file.type) ? file.type : isHeic(file) ? 'image/jpeg' : 'image/png');
}
