// Builds a download link for a Blob; files never leave the browser.
export function downloadLink(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.textContent = name;
  return a;
}
