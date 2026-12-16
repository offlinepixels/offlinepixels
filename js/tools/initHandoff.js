// Adds the bottom tab bar, and fills this tool's file input without the picker: with files handed over from the home page drop box, the files picked before a reload, or the example picture.
import { takeStashedFiles } from '../lib/takeStashedFiles.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { addExampleButton } from '../lib/addExampleButton.js';
import { showRelatedCards } from '../lib/showRelatedCards.js';
import { addTabBar } from '../lib/addTabBar.js';
import { showVersion } from '../lib/showVersion.js';
import { countToolUse } from '../lib/countToolUse.js';
import { keepForTab } from '../lib/keepForTab.js';
import { takeKept } from '../lib/takeKept.js';
import { recordResults } from '../lib/recordResults.js';
import { showRecent } from '../lib/showRecent.js';
import { addSendToDevice } from '../lib/addSendToDevice.js';
import { addStartOver } from '../lib/addStartOver.js';
import { addLocks } from '../lib/addLocks.js';
import { syncQuality } from '../lib/syncQuality.js';

const input = document.querySelector('input[type=file]');
addTabBar();
showRelatedCards();
showVersion();
countToolUse();
syncQuality();
addLocks();
if (input) {
  addExampleButton(input);
  addStartOver(input, document.getElementById('out'));
  // Tools that keep their own list (Merge PDF, Create ZIP) empty the input after reading it and save their list themselves.
  input.addEventListener('change', () => { if (input.files.length) keepForTab('page', input.files).catch(() => {}); });
  let files = await takeStashedFiles().catch(() => []);
  if (!files.length) files = await takeKept('page').catch(() => []);
  if (files.length) setInputFiles(input, files);
}
// Results of this visit show in #out; files made on earlier visits show under it in "Your recent files".
const out = document.getElementById('out');
if (out) {
  recordResults(out);
  showRecent(out);
  if ('RTCPeerConnection' in window) addSendToDevice(out);
}
