// Wires the start and end of a part of a video or song: typed times, "Start here" and "End here" from where it is playing, and "Play the part", which stops at the end. Used by the video tools that work on a part.
// ids: { start, end, setstart, setend, playpart, cliplen }; returns { reset(duration, end) } to call when a new file is picked.
export function partPicker(media, ids, onChange = () => {}) {
  const $ = id => document.getElementById(ids[id]), s = $('start'), e = $('end');
  let duration = 0, playing = false;
  const secs = x => `${(Math.round(x * 10) / 10).toFixed(1)} s`;
  const set = (which, value) => {
    if (which) $(which).value = Math.max(0, Math.min(duration, value)).toFixed(1);
    if (+e.value <= +s.value) {
      if (which === 'end') s.value = Math.max(0, +e.value - 1).toFixed(1);
      else e.value = Math.min(duration, +s.value + 1).toFixed(1);
    }
    $('cliplen').textContent = `Part: ${secs(Math.max(0, +e.value - +s.value))} of ${secs(duration)}`;
    onChange();
  };
  for (const which of ['start', 'end']) $(which).addEventListener('change', () => { if (!duration) return; set(which, +$(which).value || 0); media.currentTime = +$(which).value; });
  $('setstart').addEventListener('click', () => duration && set('start', media.currentTime));
  $('setend').addEventListener('click', () => duration && set('end', media.currentTime));
  $('playpart').addEventListener('click', () => { if (!duration) return; media.currentTime = +s.value; playing = true; media.play(); });
  media.addEventListener('pause', () => { playing = false; });
  media.addEventListener('timeupdate', () => { if (playing && media.currentTime >= +e.value) media.pause(); });
  return {
    reset(length, endAt = length) {
      duration = length;
      for (const box of [s, e]) box.max = length.toFixed(1);
      s.value = '0.0'; e.value = Math.min(length, endAt).toFixed(1);
      set();
    },
  };
}
