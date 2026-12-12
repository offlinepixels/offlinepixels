// Why: files can reach a tool without the picker (handed over from the home page, or the example picture), and the tool must react as if they were chosen.
export function setInputFiles(input, files) {
  const picked = new DataTransfer();
  for (const f of input.multiple ? files : files.slice(0, 1)) picked.items.add(f);
  input.files = picked.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
