// Writes down the speech in a playing video or audio element with Chrome's speech recognition, asked to run on the device only (processLocally): the sound is never sent to a speech server. The element plays at normal speed into the recognizer; recognition restarts by itself after pauses.
// onText(line, at) gets each finished phrase and the time (seconds) it began; onHeard(words) gets the phrase being heard right now.
// Returns { done, stop }: done resolves when the media ends or stop() is called.
let graph = null; // one audio graph per element: the browser lets an element be wired up only once

export function transcribeMedia(media, { lang, listen = false }, onText, onHeard = () => {}) {
  const Recognition = window.SpeechRecognition;
  graph ??= (() => {
    const ctx = new AudioContext(), source = ctx.createMediaElementSource(media), stream = ctx.createMediaStreamDestination();
    source.connect(stream);
    return { ctx, source, stream, speakers: false };
  })();
  // Hear it or not: the recognizer always gets the sound, the speakers only when asked.
  if (listen !== graph.speakers) { listen ? graph.source.connect(graph.ctx.destination) : graph.source.disconnect(graph.ctx.destination); graph.speakers = listen; }
  let stopped = false, recognizer = null, phraseStart = null;
  const track = graph.stream.stream.getAudioTracks()[0];
  const begin = () => {
    recognizer = new Recognition();
    Object.assign(recognizer, { lang, continuous: true, interimResults: true, processLocally: true });
    recognizer.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript.trim();
        phraseStart ??= Math.max(0, media.currentTime - 1.5);
        if (e.results[i].isFinal) { if (text) onText(text, phraseStart); phraseStart = null; onHeard(''); }
        else onHeard(text);
      }
    };
    recognizer.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') fail(new Error(e.error === 'language-not-supported' ? 'This browser says it cannot write this language down on the device. Built-in browsers (like the one in VS Code) do not have the speech engine; open this page in Chrome on a computer. In Chrome, try again so it can get its speech pack for this language.' : `Speech recognition stopped: ${e.error}.`)); };
    // Recognition ends by itself after long pauses: start it again while the media still plays.
    recognizer.onend = () => { if (!stopped && !media.ended) begin(); };
    recognizer.start(track);
  };
  let fail, finish;
  // Afterwards the element plays out loud again when played by hand.
  const speakersBack = () => { if (!graph.speakers) { graph.source.connect(graph.ctx.destination); graph.speakers = true; } };
  const done = new Promise((ok, no) => { finish = () => { speakersBack(); ok(); }; fail = e => { stopped = true; media.pause(); recognizer?.abort(); speakersBack(); no(e); }; });
  (async () => {
    try {
      await graph.ctx.resume();
      begin();
      media.onended = () => { stopped = true; setTimeout(() => { recognizer?.stop(); finish(); }, 1500); };
      await media.play();
    } catch (e) { fail(e); }
  })();
  return { done, stop: () => { stopped = true; media.pause(); recognizer?.stop(); setTimeout(finish, 800); } };
}
