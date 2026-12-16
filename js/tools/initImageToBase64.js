// Wires the image-to-base64 page: read the file as a data URI and fill ready-to-paste snippets.
import { fileToDataURL } from '../lib/fileToDataURL.js';
import { formatBytes } from '../lib/formatBytes.js';
import { wireCopyButtons } from '../lib/wireCopyButtons.js';
import { addShrinkButtons } from '../lib/addShrinkButtons.js';

const $ = id => document.getElementById(id);
wireCopyButtons();
addShrinkButtons($('out'));

$('file').addEventListener('change', async () => {
  const file = $('file').files[0]; if (!file) return;
  const uri = await fileToDataURL(file), isImg = file.type.startsWith('image/');
  $('uri').value = uri;
  $('raw').value = uri.slice(uri.indexOf(',') + 1);
  $('html').value = isImg ? `<img src="${uri}" alt="">` : `<a href="${uri}" download="${file.name}">${file.name}</a>`;
  $('css').value = `background-image: url("${uri}");`;
  $('info').textContent = `${file.name}: ${formatBytes(file.size)} file, ${formatBytes(uri.length)} as text.`;
  $('img').hidden = !isImg; if (isImg) $('img').src = uri;
  $('out').hidden = false;
});
