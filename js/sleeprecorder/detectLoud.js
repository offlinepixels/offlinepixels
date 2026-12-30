// Finds the loud moments of a night, so only those are saved and hours of quiet are not.
// Works on 40 ms steps. The background is a low percentile of the last 45 s: snores and talk leave quiet between
// them, so they never become background, while a fan or rain does. Memory is fixed, however long it runs.
// open and stay are dB above the background; before, after, join, longest and learnSeconds are seconds.
// onMoment({ at, length, level, lead, samples }): lead is how many seconds come before the loud part.
// level() and a moment's level are 0..1, where 1 is 40 dB above the background; floor() is in dB below full scale.
export function detectLoud({ rate, onMoment, learnSeconds = 30, open = 8, stay = 6, before = 3, after = 1, join = 5, longest = 30, quietest = -80 }) {
  const step = Math.round(rate * 0.04), steps = seconds => Math.round(seconds * rate / step);
  const ring = new Int16Array(step * steps(longest + before + join + 2));   // the last sounds, written round and round
  const room = recentLevels(steps(45)), lately = recentLevels(steps(5));
  const five = new Float32Array(5).fill(-120), sorted = new Float32Array(5);

  // Leaves out rumble below about 80 Hz (traffic, a bumped bed) when judging loudness; the kept sound is whole
  const w = 2 * Math.PI * 80 / rate, a = Math.sin(w) * Math.SQRT1_2, c = Math.cos(w);
  const b0 = (1 + c) / 2 / (1 + a), a1 = -2 * c / (1 + a), a2 = (1 - a) / (1 + a);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;

  let sum = 0, filled = 0;          // the step being filled
  let total = 0, offset = null;     // samples so far, and the time in ms of sample 0
  let first = 0;                    // no moment may start before this sample
  let floor = quietest, now = -120, heard = 0;
  let moment = null;                // { start, begin, last, peak, floor }: places in samples, loudness in dB

  const share = db => Math.min(1, Math.max(0, db / 40));

  function push(samples, atMs) {
    if (offset === null || Math.abs(atMs - offset - total / rate * 1000) > 1000) {
      flush();   // sound is missing here: never join across it
      offset = atMs - total / rate * 1000;
    }
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i], y = b0 * (x - 2 * x1 + x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      sum += y * y;
      ring[total++ % ring.length] = Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
      if (++filled === step) {
        judge(10 * Math.log10(sum / step + 1e-12));
        sum = filled = 0;
      }
    }
  }

  function judge(db) {
    room.add(db);
    lately.add(db);
    five[heard++ % 5] = db;
    sorted.set(five);
    sorted.sort();
    now = sorted[2];   // passed by three of the last five steps, so a click or a clock tick is not a sound
    floor = Math.max(quietest, room.at(0.15));

    // Five even seconds well above the background are the new background: a fan came on, or rain grew
    if (lately.full() && lately.at(0.5) > floor + 4 && lately.at(0.9) - lately.at(0.1) < 5) {
      const even = lately.at(0.5), began = total - steps(5) * step;
      room.copy(lately);
      floor = Math.max(quietest, room.at(0.15));
      // What came just before is kept only if it was more than the new sound starting up
      if (moment && (moment.peak > even + 6 || began - moment.begin > 3 * rate)) finish(Math.min(moment.last, began));
      moment = null;
      first = total;
      return;
    }
    if (heard < steps(learnSeconds)) return;

    if (!moment && now >= floor + open) {
      const begin = Math.max(first, total - 4 * step);
      moment = { begin, start: Math.max(first, begin - before * rate), last: total, peak: now, floor };
    }
    if (!moment) return;
    if (now >= floor + stay) {
      moment.last = total;
      moment.peak = Math.max(moment.peak, now);
    }
    if (total - moment.last >= join * rate || total - moment.start >= longest * rate) finish(moment.last);
  }

  function finish(last) {
    const { start, begin, peak, floor: under } = moment;
    const end = Math.min(total, last + after * rate, start + longest * rate);
    moment = null;
    first = end;
    const samples = new Int16Array(end - start), from = start % ring.length;
    const head = ring.subarray(from, Math.min(ring.length, from + samples.length));
    samples.set(head);
    samples.set(ring.subarray(0, samples.length - head.length), head.length);
    onMoment({
      at: Math.round(offset + start / rate * 1000), length: samples.length / rate,
      level: share(peak - under), lead: (begin - start) / rate, samples
    });
  }

  // Hands over an open moment, and starts fresh after it. The learned background stays.
  function flush() {
    if (moment) finish(moment.last);
    first = total;
    five.fill(-120);
    now = -120;
  }

  return { push, flush, level: () => share(now - floor), floor: () => floor, learning: () => heard < steps(learnSeconds) };
}

// The last so many levels, counted in half dB boxes, so any percentile is quick
function recentLevels(size) {
  const list = new Uint8Array(size), boxes = new Uint16Array(256);
  let next = 0, count = 0;
  function put(box) {
    if (count === size) boxes[list[next]]--; else count++;
    list[next] = box;
    boxes[box]++;
    next = (next + 1) % size;
  }
  return {
    add: db => put(Math.max(0, Math.min(255, Math.round((db + 120) * 2)))),
    full: () => count === size,
    at(part) {
      let left = part * count, box = 0;
      while (box < 255 && (left -= boxes[box]) > 0) box++;
      return box / 2 - 120;
    },
    each(give) { for (let i = 0; i < count; i++) give(list[(next - count + i + size) % size]); },
    copy(other) { boxes.fill(0); next = count = 0; other.each(put); }
  };
}
