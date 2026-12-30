// Opens the microphone with its clean-up switched off (clean-up eats echoes) and hands every piece of sound to onPart.
// Returns the sample rate, whether the browser kept any clean-up on, a name for the microphone, and close().
export async function openMic(onPart, onLost) {
  const ctx = new AudioContext();
  let stream;
  const close = () => { stream?.getTracks().forEach(t => t.stop()); if (ctx.state !== 'closed') ctx.close(); };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    await ctx.resume();
    const code = `registerProcessor('clap-tap', class extends AudioWorkletProcessor {
      constructor() { super(); this.all = new Float32Array(1024); this.n = 0; }
      process(inputs) {
        const part = inputs[0][0];
        if (part) { this.all.set(part, this.n); this.n += part.length; if (this.n >= 1024) { this.port.postMessage(this.all.slice()); this.n = 0; } }
        return true;
      }
    });`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    const tap = new AudioWorkletNode(ctx, 'clap-tap', { channelCount: 1, channelCountMode: 'explicit' });
    tap.port.onmessage = e => onPart(e.data);
    ctx.createMediaStreamSource(stream).connect(tap);
    // Safari only runs what leads to the speakers; the tap itself puts out silence
    tap.connect(ctx.destination);
    const track = stream.getAudioTracks()[0], got = track.getSettings?.() || {};
    track.addEventListener('ended', onLost);
    return { rate: ctx.sampleRate, processed: [got.echoCancellation, got.noiseSuppression, got.autoGainControl].some(v => v && v !== 'none'), mic: track.label || '', close };
  } catch (err) { close(); throw err; }
}
