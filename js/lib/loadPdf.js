// Opens a user-picked PDF with pdf-lib, with a plain error for locked or broken files.
import { PDFDocument } from '../vendor/pdf-lib.esm.min.js';

export async function loadPdf(file) {
  try { return await PDFDocument.load(await file.arrayBuffer()); }
  catch (e) { throw new Error(/encrypt/i.test(e.message) ? `${file.name} is password protected` : `Could not read ${file.name} as a PDF`); }
}
