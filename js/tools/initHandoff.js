// Adds the bottom tab bar, and fills this tool's file input without the picker: with files handed over from the home page drop box, the files and results from before a reload, or the example picture.
import { takeStashedFiles } from '../lib/takeStashedFiles.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { addExampleButton } from '../lib/addExampleButton.js';
import { addTabBar } from '../lib/addTabBar.js';
import { showVersion } from '../lib/showVersion.js';
import { countToolUse } from '../lib/countToolUse.js';
import { keepForTab } from '../lib/keepForTab.js';
import { takeKept } from '../lib/takeKept.js';
import { watchResults } from '../lib/watchResults.js';
import { showKeptResults } from '../lib/showKeptResults.js';
import { addSendToDevice } from '../lib/addSendToDevice.js';

const input = document.querySelector('input[type=file]');
addTabBar();
showVersion();
countToolUse();
if (input) {
  addExampleButton(input);
  // Tools that keep their own list (Merge PDF, Create ZIP) empty the input after reading it and save their list themselves.
  input.addEventListener('change', () => { if (input.files.length) keepForTab('page', input.files).catch(() => {}); });
  let files = await takeStashedFiles().catch(() => []);
  const handed = files.length > 0;
  if (!handed) files = await takeKept('page').catch(() => []);
  if (files.length) setInputFiles(input, files);
  if (handed) await keepForTab('out', []).catch(() => {}); // new files from the home page replace results kept from before
}
const out = document.getElementById('out');
if (out) {
  const kept = await takeKept('out').catch(() => []);
  if (kept.length && !out.querySelector('a[download]')) showKeptResults(out, kept);
  watchResults(out);
  if ('RTCPeerConnection' in window) addSendToDevice(out);
}
