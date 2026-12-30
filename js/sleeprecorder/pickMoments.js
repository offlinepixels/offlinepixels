// Picks the moments behind the three morning buttons: the loudest, the funniest sleep talk, all snoring.

// The loudest moment of the night, with or without its sound kept, or null
export const loudest = moments => moments.reduce((best, m) => !best || m.level > best.level ? m : best, null);

// The liveliest talk that can still be played, or null. The louder one wins a tie.
export const funniestTalk = moments => moments.filter(m => m.label === 'talk' && m.samples)
  .reduce((best, m) => !best || (m.lively || 0) > (best.lively || 0) || (m.lively || 0) === (best.lively || 0) && m.level > best.level ? m : best, null);

// Every snoring moment, in the order they happened
export const snoring = moments => moments.filter(m => m.label === 'snore').sort((a, b) => a.at - b.at);
