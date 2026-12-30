// The plain words behind the tooltips, the steps, and the list of buttons.
// [modes, CSS selector, name, what it does]
export const TIPS = [
  ['car beat hum lyrics', '#go', 'Record', 'Starts recording. Tap it again to stop, whenever you like.'],
  ['car beat hum lyrics', '#sr-undo', 'Undo last take', 'Removes the take you just made. Press again to bring it back.'],
  ['car beat hum lyrics', '.card header .play', 'Play', 'Plays your recording exactly as you made it.'],
  ['car beat hum lyrics', '.save-sound', 'Save sound', 'Saves this recording as a WAV sound file.'],
  ['car beat hum lyrics', '.delete', 'Delete', 'Deletes this recording for good.'],
  ['car', '#sr-range', 'Pitch range', 'Low end zooms in on deep sounds, where engine shakes are. Full range shows everything.'],
  ['car', '#sr-rpm', 'RPM', 'For cars: engine speed while you record. Draws lines on the chart, so you can see which noises come from the engine.'],
  ['car', '#sr-spot', 'Phone held at', 'Use the same spot every time, so recordings can be compared.'],
  ['car', '.fix input', 'What fixed it', 'Fill this in later, once you know what the problem was.'],
  ['beat hum', '#sr-count', 'Count-in', 'Speed of the four clicks before recording. Higher is faster. Leave it empty for no clicks.'],
  ['beat hum lyrics', '.check:has(#sr-metronome)', 'Click while recording', 'Keeps clicking so you stay on the beat. Wear headphones, or the clicks get recorded too.'],
  ['hum lyrics', '#sr-backing', 'Beat behind it', 'One of your beats, played while you record. Wear headphones.'],
  ['lyrics', '#sr-bars', 'Length', 'Until I stop records as long as you like. Or pick a number of bars, and it stops by itself. One bar is four beats.'],
  ['lyrics', '.check:has(#sr-typing)', 'Type my words out', 'Turns what you say into text while you record.'],
  ['lyrics', '#sr-speech-local', 'Keep it on this computer', 'Downloads speech to text, so your voice is not sent out.'],
  ['beat', '.card .beat > .hits select', 'Kick, Snare, Hat, Bass, Huh, Click', 'What each sound was heard as. Tap one to change it, and the page learns your sound for next time. A hummed mmm is a bass note. A tongue click is Click. Skip leaves it out.'],
  ['beat', '.forget', 'Forget my sounds', 'Clears what the page learned from your fixes, for a new voice or a fresh start.'],
  ['beat', '.lock', 'Lock settings', 'Keeps these slider positions for every new take.'],
  ['beat', '.reset', 'Reset to defaults', 'Puts all sliders back on their default marks.'],
  ['beat hum', '.turn', 'Turn it into', 'Plays your recording as drums only, a guitar, a piano, a whistle and more. Switch any time, even while it plays. Your recording stays as it is.'],
  ['beat', '.beat .play:not(.loop)', 'Play beat', 'Plays your beat with the sound you picked.'],
  ['beat', '.loop', 'Loop', 'Repeats the beat until you stop it.'],
  ['beat', '.add-layer', 'Record a layer', 'Records more sounds on top while this beat plays. Wear headphones.'],
  ['beat', '.layer button', 'Earlier, Later', 'Moves the layer a small step if it lands off the beat.'],
  ['hum', '.card .beat > .hits button', 'Notes', 'The notes you hummed or whistled. Tap one to move it up or down, or remove it.'],
  ['hum', '.with', 'With the beat', 'Plays your beat under the tune.'],
  ['hum', '.beat .play', 'Play tune', 'Plays your tune on the instrument you picked.'],
  ['beat hum', '.main [type=number]', 'Tempo', 'Speed of the music. Higher is faster.'],
  ['beat hum', '.snap', 'Snap to the beat', 'Moves each sound exactly onto the beat. Turn it off to keep your own timing.'],
  ['lyrics', '.with-drums', 'Play with the beat', 'Plays your voice and the beat together.'],
  ['lyrics', '.earlier, .later', 'Words earlier, Words later', 'Moves all the words if they land in the wrong bar.'],
  ['lyrics', '.copy', 'Copy lyrics', 'Copies your lyrics, one bar per line.'],
  ['beat hum lyrics', '.wav', 'Save audio', 'Saves a sound file you can play anywhere or drop into a music app.'],
  ['beat hum', '.midi', 'Save MIDI', 'Saves only the notes, not the sound. A music app like GarageBand or FL Studio plays them with any instrument.']
];

export const STEPS = {
  car: ['Say what it is and where you hold the phone. For a car, add the RPM and the gear.', 'Press Record and hold still near the sound. Tap Stop when you have it.',
    'Look at the chart: low sounds are at the bottom, brighter is louder.', 'Press Save sound to keep it as a file. Record again later, and the two charts appear side by side.'],
  beat: ['Press Record and wait for four clicks.', 'Beatbox as long as you like, then tap Stop.',
    'Under Turn it into, pick Drums, 808 drums, or an instrument. Then press Play.', 'A hit has the wrong name? Tap it and fix it. The page learns your sounds, so the next take comes out better.', 'Leave the beat playing while you move the sliders or change sounds, and hear it change.', 'Press Save audio or Save MIDI to use it in a music app.'],
  hum: ['Pick a beat to hum over, or No beat.', 'Press Record and wait for four clicks.', 'Hum one clear note at a time, like doo doo doo, or whistle a tune. Tap Stop when you are done.',
    'Under Turn it into, pick an instrument or drums. Then press Play.', 'A note is wrong? Tap it, then move it up or down.'],
  lyrics: ['Make a beat in Beat mode first, then pick it here.', 'Put on headphones and choose a length.', 'Want your words typed out for you? Tick Type my words out.', 'Press Record, wait for four clicks, and rap or sing. Tap Stop when you are done.',
    'Fix or write the words, one line per bar.', 'Press Play with the beat to hear it all together.']
};
