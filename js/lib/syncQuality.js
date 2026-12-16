// Why: PNG is lossless, so a quality slider does nothing for it. Hides the slider while PNG is the chosen format (Convert image does this itself for its many formats).
export function syncQuality() {
  const format = document.querySelector('main.tool select#format'), quality = document.getElementById('quality');
  if (!format || !quality || document.getElementById('qualityRow')) return;
  const row = quality.closest('label') || quality;
  const update = () => { row.hidden = /png/i.test(format.value); };
  format.addEventListener('change', update);
  update();
}
