// Keeps nights, the loud moments in them and their sounds in this browser (IndexedDB sleep-recorder), and what the visitor taught it (localStorage sleep-learned). Sounds sit in a store of their own, so a whole night opens without reading any of them.
const LEARNED = 'sleep-learned';

function connect() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('sleep-recorder', 1);
    open.onupgradeneeded = () => {
      const db = open.result;
      db.createObjectStore('nights', { keyPath: 'id', autoIncrement: true });
      db.createObjectStore('moments', { keyPath: 'id', autoIncrement: true }).createIndex('night', 'night');
      db.createObjectStore('sounds');   // key: the moment's id
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
}

// The connection is opened for each job: an iPhone may drop one that stays open through the night.
// The job returns a request (its result is the answer) or a function that gives the answer at the end.
async function once(stores, mode, job) {
  const db = await connect();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let answer;
      tx.oncomplete = () => resolve(typeof answer === 'function' ? answer() : answer?.result);
      tx.onabort = () => reject(tx.error || new Error('The change was not saved.'));
      answer = job(...[].concat(stores).map(name => tx.objectStore(name)));
    });
  } finally { db.close(); }
}
const isFull = err => err?.name === 'QuotaExceededError' || err?.inner?.name === 'QuotaExceededError';
async function run(...job) {
  try { return await once(...job); }
  catch (err) {
    if (isFull(err)) throw Object.assign(new Error('This phone has no room left for more sounds. Delete an old night to make room.'), { name: 'DiskFull' });
    return once(...job);   // a dropped connection works again on the second try
  }
}

export async function openNight(start, tags = []) {
  navigator.storage?.persist?.().catch(() => {});   // asks the browser not to clear the nights by itself; not waited for, since some browsers ask the visitor
  const night = { start, end: null, beat: start, gaps: [], levels: [], tags, watch: { restarts: 0 } };
  night.id = await run('nights', 'readwrite', nights => nights.add(night));
  return night;
}
export const saveNight = night => run('nights', 'readwrite', nights => nights.put(night));
export const listNights = async () => (await run('nights', 'readonly', nights => nights.getAll())).sort((a, b) => b.start - a.start);

// Resolves to the moment as saved, without its samples: { ...moment, id, kept }. kept says whether the sound is there to play.
// When only the sound does not fit, the moment is still marked and full is true.
export async function addMoment({ samples, ...moment }) {
  const add = sound => {
    const row = { ...moment, kept: !!sound };
    return run(['moments', 'sounds'], 'readwrite', (moments, sounds) => {
      const added = moments.add(row);
      if (sound) added.onsuccess = () => sounds.put(sound, added.result);
      return added;
    }).then(id => ({ ...row, id }));
  };
  try { return await add(samples); }
  catch (err) {
    if (err.name !== 'DiskFull' || !samples) throw err;
    return { ...await add(null), full: true };
  }
}
export const saveMoment = ({ samples, full, ...moment }) => run('moments', 'readwrite', moments => moments.put(moment));
export const getMoments = async night => (await run('moments', 'readonly', moments => moments.index('night').getAll(night))).sort((a, b) => a.at - b.at);
export const getSound = id => run('sounds', 'readonly', sounds => sounds.get(id)).then(sound => sound || null);

export const deleteMoment = id => run(['moments', 'sounds'], 'readwrite', (moments, sounds) => { moments.delete(id); sounds.delete(id); });
// Starred sounds outlive their night: only deleteMoment, asked for by hand, removes one
function clear(moments, sounds, night) {
  const all = moments.index('night').getAll(night);
  all.onsuccess = () => all.result.forEach(m => { if (!m.starred) { moments.delete(m.id); sounds.delete(m.id); } });
}
export const deleteNight = id => run(['nights', 'moments', 'sounds'], 'readwrite', (nights, moments, sounds) => { nights.delete(id); clear(moments, sounds, id); });
export const listStarred = async () => (await run('moments', 'readonly', moments => moments.getAll())).filter(m => m.starred).sort((a, b) => b.at - a.at);

// Only the newest 7 nights keep their sounds. An older one keeps its dates, tags and summary, and its starred sounds.
// A try of under an hour does not use up one of the 7. summarize(night, moments) fills in a summary that is missing.
export async function tidyNights(summarize, keep = 7) {
  let full = 0;
  for (const night of await listNights()) {
    if (night.end === null || night.tidied) continue;
    const { id, start, end, tags = [] } = night, summary = night.summary || summarize(night, await getMoments(id));
    if (full < keep) {
      if (end - start >= 3600000) full++;
      if (!night.summary) await saveNight({ ...night, summary });
      continue;
    }
    await run(['nights', 'moments', 'sounds'], 'readwrite', (nights, moments, sounds) => { nights.put({ id, start, end, tags, summary, tidied: true }); clear(moments, sounds, id); });
  }
}

// A night still open at page load was cut off by a crash, an empty battery or a closed tab. It ends where it was last known alive,
// with a gap marked there. Only call this when no other tab is recording. Resolves to the nights it closed.
export async function closeCutNights() {
  const cut = (await listNights()).filter(night => night.end === null);
  for (const night of cut) {
    const last = (await getMoments(night.id)).reduce((top, m) => Math.max(top, m.at + m.length * 1000), night.start);
    night.end = Math.max(night.beat || night.start, last);
    night.gaps.push({ from: Math.min(night.watch?.since || night.end, night.end), to: night.end, why: 'cut' });   // since: the microphone was already out then
    await saveNight(night);
  }
  return cut;
}

export function readLearned() {
  try { const saved = JSON.parse(localStorage.getItem(LEARNED)); return Array.isArray(saved) ? saved : []; } catch { return []; }
}
// false when this browser would not keep it
export function saveLearned(learned) {
  try { if (learned.length) localStorage.setItem(LEARNED, JSON.stringify(learned)); else localStorage.removeItem(LEARNED); return true; } catch { return false; }
}
