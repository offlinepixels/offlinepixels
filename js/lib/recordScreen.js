// Records the screen, a window, or a tab (picked in the browser's own share dialog), with the tab or computer sound and the microphone mixed in if asked, straight into an MP4 (H.264 and AAC) with the browser's own encoder, or with its built-in recorder where there is none. The file grows in memory as it records, so its size can be shown live.
// Returns { size(), seconds(), pause(), resume(), paused, stop() }; stop() resolves to { blob, ext }. onEnd is called if the sharing is stopped from the browser's own bar.
import { openMediabunny } from './openMediabunny.js';

const QUALITY = { sharp: 'QUALITY_HIGH', balanced: 'QUALITY_MEDIUM', small: 'QUALITY_LOW' };

export async function recordScreen({ fps = 30, tabSound = true, mic = false, quality = 'balanced' }, onEnd = () => {}) {
  const mb = await openMediabunny();
  let display;
  try {
    display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: fps } }, audio: tabSound, systemAudio: tabSound ? 'include' : 'exclude', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' });
  } catch (e) {
    // Some browsers turn down one of the options (the sound, most often): ask again with the plainest request.
    if (e.name !== 'NotSupportedError' && e.name !== 'TypeError' && e.name !== 'OverconstrainedError') throw e;
    display = await navigator.mediaDevices.getDisplayMedia({ video: true });
  }
  let micStream = null;
  if (mic) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(() => null);
  const screen = display.getVideoTracks()[0], { width = 1920, height = 1080 } = screen.getSettings();
  // Two sounds (tab and microphone) are mixed into one track.
  const sounds = [...display.getAudioTracks(), ...(micStream?.getAudioTracks() || [])];
  let mixer = null, sound = sounds[0] || null;
  if (sounds.length > 1) {
    mixer = new AudioContext(); const into = mixer.createMediaStreamDestination();
    for (const t of sounds) mixer.createMediaStreamSource(new MediaStream([t])).connect(into);
    sound = into.stream.getAudioTracks()[0];
  }
  const even = n => Math.max(2, Math.round(n / 2) * 2);
  const stopAll = () => { [...display.getTracks(), ...(micStream?.getTracks() || [])].forEach(t => t.stop()); mixer?.close(); };
  const vcodec = 'VideoEncoder' in window ? await mb.getFirstEncodableVideoCodec(['avc', 'vp9'], { width: even(width), height: even(height) }).catch(() => null) : null;
  // No video encoder for web pages here: the browser's own recorder makes the file instead (often WebM, which the page can turn into MP4).
  if (!vcodec) return mediaRecorder(display, screen, sound, { width, height, fps, quality }, stopAll, onEnd);
  const mp4 = vcodec === 'avc', acodec = sound ? await mb.getFirstEncodableAudioCodec(mp4 ? ['aac', 'opus'] : ['opus']) : null;
  // The file is put together from the pieces the writer sends, each with its place in the file.
  let bytes = new Uint8Array(8 << 20), length = 0;
  const target = new mb.StreamTarget(new WritableStream({ write({ data, position }) {
    const end = position + data.byteLength;
    if (end > bytes.length) { const grown = new Uint8Array(Math.max(end, bytes.length * 2)); grown.set(bytes.subarray(0, length)); bytes = grown; }
    bytes.set(data, position); length = Math.max(length, end);
  } }));
  const output = new mb.Output({ format: mp4 ? new mb.Mp4OutputFormat() : new mb.WebMOutputFormat(), target });
  const video = new mb.MediaStreamVideoTrackSource(screen, { codec: vcodec, bitrate: mb[QUALITY[quality]], keyFrameInterval: 2, sizeChangeBehavior: 'contain' }, { frameRate: fps });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = sound && acodec ? new mb.MediaStreamAudioTrackSource(sound, { codec: acodec, bitrate: 128000 }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  let started = performance.now(), pausedAt = 0, pausedFor = 0, finished = null;
  const stop = () => finished ||= (async () => {
    await output.finalize(); stopAll();
    return { blob: new Blob([bytes.subarray(0, length)], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', hasSound: !!audio };
  })();
  // Stopping from the browser's own "Stop sharing" bar ends the recording too.
  screen.addEventListener('ended', () => onEnd());
  Promise.race([video.errorPromise, audio?.errorPromise].filter(Boolean)).catch(e => onEnd(e));
  return {
    size: () => length,
    seconds: () => ((pausedAt || performance.now()) - started - pausedFor) / 1000,
    get paused() { return !!pausedAt; },
    pause() { if (pausedAt) return; video.pause(); audio?.pause(); pausedAt = performance.now(); },
    resume() { if (!pausedAt) return; video.resume(); audio?.resume(); pausedFor += performance.now() - pausedAt; pausedAt = 0; },
    stop, hasSound: !!audio, width, height, stream: display,
  };
}

// The fallback: MediaRecorder, built into every desktop browser. Same controls; the size counts the pieces it hands over each second.
function mediaRecorder(display, screen, sound, { width, height, fps, quality }, stopAll, onEnd) {
  if (!('MediaRecorder' in window)) { stopAll(); throw new Error('This browser cannot record the screen.'); }
  const mimeType = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const bits = { sharp: 0.12, balanced: 0.07, small: 0.035 }[quality] * width * height * fps;
  const rec = new MediaRecorder(new MediaStream([screen, ...(sound ? [sound] : [])]), { mimeType, videoBitsPerSecond: Math.round(bits), audioBitsPerSecond: 128000 });
  const chunks = []; let length = 0, started = performance.now(), pausedAt = 0, pausedFor = 0, finished = null;
  rec.ondataavailable = e => { if (e.data.size) { chunks.push(e.data); length += e.data.size; } };
  rec.start(1000);
  const stop = () => finished ||= new Promise(res => {
    rec.onstop = () => { stopAll(); const type = rec.mimeType || mimeType || 'video/webm', mp4 = type.includes('mp4'); res({ blob: new Blob(chunks, { type: type.split(';')[0] }), ext: mp4 ? 'mp4' : 'webm', hasSound: !!sound }); };
    if (rec.state === 'inactive') rec.onstop(); else rec.stop();
  });
  screen.addEventListener('ended', () => onEnd());
  rec.onerror = e => onEnd(e.error || new Error('The recording failed.'));
  return {
    size: () => length,
    seconds: () => ((pausedAt || performance.now()) - started - pausedFor) / 1000,
    get paused() { return !!pausedAt; },
    pause() { if (pausedAt) return; rec.pause(); pausedAt = performance.now(); },
    resume() { if (!pausedAt) return; rec.resume(); pausedFor += performance.now() - pausedAt; pausedAt = 0; },
    stop, hasSound: !!sound, width, height, stream: display,
  };
}
