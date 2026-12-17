// Adds the bottom tab bar, and fills this tool's file input without the picker: with files handed over from the home page drop box, the files picked before a reload, or the example picture.
import { track } from '../lib/track.js';
import { takeStashedFiles } from '../lib/takeStashedFiles.js';
import { setInputFiles } from '../lib/setInputFiles.js';
import { addExampleButton } from '../lib/addExampleButton.js';
import { showRelatedCards } from '../lib/showRelatedCards.js';
import { addTabBar } from '../lib/addTabBar.js';
import { showVersion } from '../lib/showVersion.js';
import { keepForTab } from '../lib/keepForTab.js';
import { takeKept } from '../lib/takeKept.js';
import { recordResults } from '../lib/recordResults.js';
import { showRecent } from '../lib/showRecent.js';
import { addSendToDevice } from '../lib/addSendToDevice.js';
import { addStartOver } from '../lib/addStartOver.js';
import { addLocks } from '../lib/addLocks.js';
import { keepFields } from '../lib/keepFields.js';
import { syncQuality } from '../lib/syncQuality.js';
import { warnInAppBrowser } from '../lib/warnInAppBrowser.js';

const input = document.querySelector('input[type=file]');
addTabBar();
warnInAppBrowser();
showRelatedCards();
showVersion();
// The beta quest is over; clear its old progress from visitors' browsers.
try { localStorage.removeItem('quest'); } catch { /* storage is off */ }
syncQuality();
addLocks();
keepFields();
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
// Visit statistics for what people do on a tool page (counts and types only, see track.js).
if (input) input.addEventListener('change', () => { const f = [...input.files]; if (f.length) track('files_picked', { count: f.length, types: [...new Set(f.map(x => x.type || 'unknown'))].join(' ') }); });
document.addEventListener('click', e => {
  const t = e.target.closest('#go, #save, a[download], .zipall, .relatedgrid a');
  if (!t) return;
  if (t.matches('#go, #save')) track('tool_run', { button: t.id === 'save' ? 'save_changes' : 'main', files: input?.files.length || 0 });
  else if (t.matches('.zipall')) track('file_download', { kind: 'zip' });
  else if (t.matches('a[download]')) track('file_download', { kind: 'single' });
  else track('related_tool_click', { to: new URL(t.href).pathname.replace(/\//g, '') });
});
if (out) {
  recordResults(out);
  showRecent(out);
  if ('RTCPeerConnection' in window) addSendToDevice(out);
}
