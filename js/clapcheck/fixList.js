// What to try in this room, picked from its readings. Never promises how much a fix helps: checking again shows that.
export function fixList({ low, middle, high }) {
  const fixes = [], time = middle.time;
  const boomy = low.time > 0.5 && low.time > time * 1.4;
  const bright = high.time > 0.45 && high.time > time * 1.1;
  if (time < 0.4 && !boomy && !bright) return ['Nothing needs fixing. This room is ready for recording a voice.', 'Stay close to the microphone, about a hand away, and keep fans and fridges quiet.'];
  if (time >= 0.4 || bright) {
    fixes.push('Hang a thick blanket or a quilt on the bare wall you face when you talk. Keep it away from heaters and lamps.');
    fixes.push('Close the curtains, and lay a rug on a hard floor.');
  }
  if (boomy) {
    fixes.push('The low sound booms, so move out of the corner and away from the wall.');
    fixes.push('Add thick, heavy things: a sofa, a mattress, or a full bookshelf. A thin blanket does little for low sound.');
  } else if (time >= 0.6) fixes.push('Move out of the corner and away from bare walls.');
  if (time >= 0.6) fixes.push('Bring in soft furniture: a sofa, a bed, cushions, or clothes on a rack.');
  if (time >= 0.9) fixes.push('For a voice, try a smaller room full of soft things, such as a bedroom or a walk-in closet with the door open.');
  if (time >= 0.4) fixes.push('Talk closer to the microphone. It hears more of you and less of the room.');
  return fixes;
}
