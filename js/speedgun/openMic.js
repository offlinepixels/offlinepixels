// Opens the microphone with every voice clean-up off, since that would treat a car as noise, and hands on its sound.
const TAP = `registerProcessor('street-tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.part = new Float32Array(2048); this.at = 0; }
  process(inputs) {
    const heard = inputs[0][0];
    if (heard) for (const v of heard) { this.part[this.at++] = v; if (this.at === 2048) { this.port.postMessage(this.part); this.at = 0; } }
    return true;
  }
});`;

// Call from a tap. onSound(samples, rate); onLost() if the phone takes the microphone away. wanted() is false once the visitor moved on.
export async function openMic({ onSound, onLost, wanted }) {
  let ctx, stream, timer;
  const close = () => { clearInterval(timer); stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); ctx?.close().catch(() => {}); };
  try {
    ctx = new AudioContext();   // made during the tap, so the browser lets it run
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    await ctx.resume();
    const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (!wanted()) throw new Error('stopped');
    const source = ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, 'street-tap', { channelCount: 1, channelCountMode: 'explicit' });
    let heard = Date.now();
    tap.port.onmessage = ({ data }) => { heard = Date.now(); onSound(data, ctx.sampleRate); };
    source.connect(tap); tap.connect(ctx.destination);   // keeps it running; its output is silent
    stream.getAudioTracks()[0].onended = onLost;
    timer = setInterval(() => { if (ctx.state !== 'running' || Date.now() - heard > 4000) onLost(); }, 1000);
    return { close() { tap.port.onmessage = null; close(); } };
  } catch (err) { close(); throw err; }
}
