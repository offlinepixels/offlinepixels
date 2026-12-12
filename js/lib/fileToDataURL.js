// Reads a File as a data: URI (Base64) without uploading it.
export function fileToDataURL(file) {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => fail(new Error(`Could not read ${file.name}`));
    r.readAsDataURL(file);
  });
}
