// Why: video tools can work with two engines: the browser's own (light, nothing to download) and the full one (ffmpeg, about 10 MB once, more files and browsers). This puts the choice above the main button and remembers it across the video tools, so people can switch whenever they like.
export function addEngineChoice() {
  const go = document.getElementById('go'), spot = go.closest('.sidego') || go;
  const select = Object.assign(document.createElement('select'), { id: 'engine' });
  select.append(new Option('Built-in (light, nothing to download)', 'light'), new Option('Full engine (ffmpeg, about 10 MB once)', 'full'));
  try { select.value = localStorage.getItem('videoEngine') === 'full' ? 'full' : 'light'; } catch { /* storage is off */ }
  const note = Object.assign(document.createElement('p'), { className: 'foldnote' });
  const say = () => {
    note.textContent = select.value === 'full'
      ? 'Works with more file types (AVI, WMV, FLV...) and in more browsers, but is slower. Your browser keeps the engine after the first download.'
      : 'Uses the video chip in this device: fast, with nothing extra to download. If it cannot do a job, the page offers the full engine.';
  };
  select.addEventListener('input', () => { say(); try { localStorage.setItem('videoEngine', select.value); } catch { /* storage is off */ } });
  const label = Object.assign(document.createElement('label'), { className: 'enginerow' });
  label.append('Engine ', select);
  spot.before(label, note); say();
  return () => select.value;
}
