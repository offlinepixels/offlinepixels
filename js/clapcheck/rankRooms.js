// Puts the rooms in order for recording a voice, least echo first, by the newest check of each. Notes say when a place in the list is shaky.
export function rankRooms(rooms) {
  const list = rooms.map(room => ({ room, check: room.checks[room.checks.length - 1] })).sort((a, b) => a.check.middle.time - b.check.middle.time);
  const mics = list.map(x => x.check.mic).filter(Boolean);
  const usual = mics.sort((a, b) => mics.filter(m => m === b).length - mics.filter(m => m === a).length)[0];
  return list.map(({ room, check }) => {
    const notes = [];
    if (check.noisy) notes.push('It was noisy during this check.');
    if (check.unsure) notes.push('The claps did not agree well.');
    if (check.clipped) notes.push('The claps were too loud for the microphone.');
    if (check.processed) notes.push('The browser changed the sound, so it may read too dry.');
    if (check.mic && check.mic !== usual) notes.push('Measured with another microphone, so do not compare it with the others.');
    return { room, check, notes };
  });
}
