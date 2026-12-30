// Keeps a night of sound small enough for a phone: moments over the limit are still marked, just without sound.
const MOST = 90, WINDOW = 600000;   // at most 90 s of sound in any 10 minutes, about 140 MB in 8 hours
const OTHERS = 60;                  // the last 30 s are only for talking, so a snorer's own sleep talk still has room

// state is a plain object, {} for a new night, and is updated here. at is in ms, seconds is the clip's length.
export function keepSound(state, at, seconds, label) {
  const end = at + seconds * 1000, from = end - WINDOW;
  state.kept = (state.kept || []).filter(clip => clip.at + clip.seconds * 1000 > from && clip.at < end + WINDOW);
  const used = clips => clips.reduce((sum, clip) => sum + Math.min(clip.seconds, (clip.at + clip.seconds * 1000 - from) / 1000), 0);
  if (used(state.kept) + seconds > MOST) return false;
  if (label !== 'talk' && used(state.kept.filter(clip => clip.label !== 'talk')) + seconds > OTHERS) return false;
  state.kept.push({ at, seconds, label });
  return true;
}
