// Adds the bottom tab bar, and fills this tool's file input without the picker: with files handed over from the home page drop box, or with the example picture.
import { takeStashedFiles } from '../lib/takeStashedFiles.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { addExampleButton } from '../lib/addExampleButton.js';
import { addTabBar } from '../lib/addTabBar.js';
import { countToolUse } from '../lib/countToolUse.js';

const input = document.querySelector('input[type=file]');
addTabBar();
countToolUse();
if (input) {
  addExampleButton(input);
  const files = await takeStashedFiles().catch(() => []);
  if (files.length) setInputFiles(input, files);
}
