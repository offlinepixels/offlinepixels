// Saves a pdf-lib document as a Blob ready for a download link.
export async function pdfToBlob(doc) {
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
