// Why: the design tools can sign their files. Wires the Creator and Copyright boxes, remembers them in this browser only when asked, and returns a reader for the current values (copyright defaults to the year and the creator's name).
export function creatorFields(onChange) {
  const $ = id => document.getElementById(id), KEY = 'creator';
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) { $('artist').value = saved.artist || ''; $('copyright').value = saved.copyright || ''; $('keepcreator').checked = true; }
  } catch { /* storage is off */ }
  const year = new Date().getFullYear();
  const store = () => {
    try {
      if ($('keepcreator').checked) localStorage.setItem(KEY, JSON.stringify({ artist: $('artist').value.trim(), copyright: $('copyright').value.trim() }));
      else localStorage.removeItem(KEY);
    } catch { /* storage is off */ }
  };
  const hint = () => { $('copyright').placeholder = `© ${year} ${$('artist').value.trim() || 'your name'}`; };
  for (const id of ['artist', 'copyright']) $(id).addEventListener('input', () => { hint(); store(); onChange(); });
  $('keepcreator').addEventListener('change', store);
  hint();
  return () => {
    const artist = $('artist').value.trim();
    return { artist, copyright: $('copyright').value.trim() || (artist ? `© ${year} ${artist}` : '') };
  };
}
