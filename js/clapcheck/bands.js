// The three parts of the sound that get their own reading. The gaps between them keep one part from leaking into the next.
// skip: the first moments after the clap, in seconds, which are the hands and not the room.
// least: how many decibels of clear fall a reading needs. Low sound wobbles more, so it needs more.
export const BANDS = [
  { key: 'low', from: 100, to: 300, skip: 0.03, frame: 0.04, least: 17 },
  { key: 'middle', from: 500, to: 2000, skip: 0.02, frame: 0.02, least: 13 },
  { key: 'high', from: 3000, to: 8000, skip: 0.02, frame: 0.02, least: 13 }
];
