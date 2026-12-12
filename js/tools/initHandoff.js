// Fills this tool's file input without the picker: with files handed over from the home page drop box, or with the example picture.
import { takeStashedFiles } from '../lib/takeStashedFiles.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { addExampleButton } from '../lib/addExampleButton.js';

const input = document.querySelector('input[type=file]');
if (input) {
  addExampleButton(input);
  const files = await takeStashedFiles().catch(() => []);
  if (files.length) setInputFiles(input, files);
}
