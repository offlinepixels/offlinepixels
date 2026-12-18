// Adds or removes a PDF's password with AES-256 encryption, using the pdf-lib fork that can encrypt (the site's main pdf-lib cannot).
import { PDFDocument, PDFDict, PDFName } from '../vendor/pdf-lib-crypt.esm.min.js';

// lock: { password, allowPrint, allowCopy, allowEdit }. Unlocking needs the password the PDF already has ('' for PDFs that only block printing or copying).
export async function lockPdf(bytes, { lock, password = '', allowPrint = true, allowCopy = true, allowEdit = true }) {
  if (lock) {
    let doc;
    try { doc = await PDFDocument.load(bytes, { updateMetadata: false }); }
    catch (e) { throw new Error(/encrypt|password/i.test(e.message) ? 'This PDF already has a password. Unlock it first.' : 'Could not read this file as a PDF.'); }
    // The owner password is random and never shown: nobody can lift the limits below, only open the file with the password.
    const owner = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
    doc.encrypt({
      userPassword: password, ownerPassword: owner,
      permissions: { printing: allowPrint ? 'highResolution' : false, copying: allowCopy, contentAccessibility: true, modifying: allowEdit, annotating: allowEdit, fillingForms: true, documentAssembly: allowEdit },
    });
    return doc.save();
  }
  // A first look without decrypting tells whether there is anything to remove (once decrypted, the document no longer says it was encrypted).
  let probe;
  try { probe = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }); }
  catch { throw new Error('Could not read this file as a PDF.'); }
  if (!probe.isEncrypted) throw new Error('This PDF has no password or limits to remove.');
  let doc;
  try { doc = await PDFDocument.load(bytes, { password, updateMetadata: false }); }
  catch (e) {
    if (/password|decrypt|encrypt/i.test(e.message)) throw new Error(password ? 'That password is not right for this PDF.' : 'This PDF needs its password to open. Type it in.');
    throw new Error('Could not read this file as a PDF.');
  }
  // The pages are decrypted now. Drop what is left of the old lock, so no reader tries to decrypt them a second time:
  // the lock settings, the old file index that points at them (kept as raw bytes), and the old packed object streams (their objects were unpacked on loading).
  delete doc.context.trailerInfo.Encrypt;
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    const d = obj instanceof PDFDict ? obj : obj.dict instanceof PDFDict ? obj.dict : null;
    const name = k => d?.get(PDFName.of(k));
    const staleIndex = !d && obj.data instanceof Uint8Array && new TextDecoder('latin1').decode(obj.data.subarray(0, 4096)).includes('/Encrypt');
    if (staleIndex || name('Type') === PDFName.of('ObjStm') || name('Type') === PDFName.of('XRef') || (name('Filter') === PDFName.of('Standard') && name('O'))) doc.context.delete(ref);
  }
  return doc.save();
}
