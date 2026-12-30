// Finds nights where loud snoring stopped, and started again with a gasp, several times.
// It is strict on purpose: it only says what was heard, and never what it means.
const LOUD = 0.5;                       // 20 dB above the room
const SHORTEST = 10000, LONGEST = 90000;  // ms of quiet between the snoring and the gasp
const TIMES = 5, SHARE = 0.3;           // this many in one night, and at least this part of all such stops

// gaps are the night's own { from, to }: a stop the microphone missed any part of never counts.
export function breathFlag(moments, gaps = []) {
  // A faint noise does not end a stop. Faint snoring or talking does.
  const list = moments.filter(m => m.level >= LOUD || m.label === 'snore' || m.label === 'talk').sort((a, b) => a.at - b.at), times = [];
  let stops = 0;
  for (let i = 1; i < list.length; i++) {
    const before = list[i - 1], moment = list[i];
    if (before.label !== 'snore' || moment.label !== 'snore' || before.level < LOUD || moment.level < LOUD) continue;
    const stopped = before.at + before.length * 1000, restarted = moment.at + (moment.lead || 0) * 1000, quiet = restarted - stopped;
    if (quiet < SHORTEST || quiet > LONGEST || gaps.some(g => g.from < restarted && g.to > stopped)) continue;
    stops++;
    if (moment.gasp) times.push({ stopped, restarted, moment });
  }
  return { times, show: times.length >= TIMES && times.length >= stops * SHARE };
}
