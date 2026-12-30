// The plain words for a room, from the ring time of the middle of the sound, where voices live.
export const WORDS = [
  { under: 0.25, word: 'Studio dry', say: 'Almost no echo. Great for recording a voice.' },
  { under: 0.4, word: 'Cozy', say: 'A little echo that most people will not notice. Good for recording a voice.' },
  { under: 0.6, word: 'Lived in', say: 'A normal furnished room. A voice is clear here, with some room around it.' },
  { under: 0.9, word: 'Lively', say: 'You can hear the room. A recorded voice will sound a bit far away.' },
  { under: 1.5, word: 'Echoey', say: 'The echo is easy to hear. Words start to blur together.' },
  { under: 2.5, word: 'Big hall', say: 'It rings like a hall or a stairwell. Lovely for singing, hard for talking.' },
  { under: Infinity, word: 'Cave', say: 'The sound hangs on for seconds. Talking gets lost in it.' }
];
export const roomWord = time => WORDS.findIndex(w => time < w.under);
