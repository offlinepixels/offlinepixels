// Wires MOV to MP4 (and other video formats): read what is inside the video, say whether it can just be copied into the new format (seconds, nothing lost) or must be re-encoded, show the size, then convert with progress and Stop. MP3 takes only the sound.
import { videoInfo } from '../lib/videoInfo.js';
import { convertVideo } from '../lib/convertVideo.js';
import { extractSound } from '../lib/extractSound.js';
import { formatBytes } from '../lib/formatBytes.js';
import { resultItem } from '../lib/resultItem.js';
import { fitsAsIs } from '../lib/fitsAsIs.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const NAMES = { avc: 'H.264', hevc: 'HEVC (H.265)', vp8: 'VP8', vp9: 'VP9', av1: 'AV1', aac: 'AAC', opus: 'Opus', mp3: 'MP3', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'Dolby AC-3', eac3: 'Dolby E-AC-3' };
const name = c => NAMES[c] || (c?.startsWith('pcm') ? 'uncompressed (PCM)' : c || 'unknown');
let file = null, info = null, job = null, srcUrl = null, outUrl = null;

const time = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };

// What will happen with the chosen settings: copy or re-encode, the bitrate, and about how big the file will be.
function plan() {
  const format = $('format').value;
  if (format === 'mp3') {
    const bitrate = +$('bitrate').value;
    return { format, bitrate, bytes: info.hasAudio ? bitrate * info.duration / 8 + 2048 : 0 };
  }
  const everywhere = $('how').value === 'everywhere';
  const ok = (kind, codec) => fitsAsIs(format, kind, codec, everywhere);
  const copyVideo = ok('video', info.videoCodec), copyAudio = !info.hasAudio || ok('audio', info.audioCodec);
  // Re-encoding: newer codecs squeeze more, so H.264 needs a little more to look the same.
  const newer = ['hevc', 'av1', 'vp9'].includes(info.videoCodec) && format === 'mp4' ? 1.5 : 1.05;
  const videoBitrate = Math.round(Math.min(0.1 * info.width * info.height * info.fps, info.videoBitrate * newer));
  const videoBytes = copyVideo ? info.videoBitrate * info.duration / 8 : videoBitrate * info.duration / 8;
  const audioBytes = !info.hasAudio ? 0 : copyAudio ? info.audioBitrate * info.duration / 8 : 160000 * info.duration / 8;
  return { format, everywhere, copyVideo, copyAudio, videoBitrate, bytes: copyVideo && copyAudio ? file.size : (videoBytes + audioBytes) * 1.01 };
}

function estimate() {
  if (!info) return;
  const p = plan(), mp3 = p.format === 'mp3';
  $('howrow').hidden = mp3; $('bitraterow').hidden = !mp3;
  $('go').textContent = mp3 ? 'Make MP3' : `Convert to ${p.format === 'webm' ? 'WebM' : 'MP4'}`;
  let detail, note = '';
  if (mp3) {
    detail = `MP3, ${p.bitrate / 1000} kbps, sound only, ${time(info.duration)}.`;
    if (!info.hasAudio) note = 'This video has no sound, so there is nothing to make an MP3 from.';
  } else if (p.copyVideo && p.copyAudio) {
    detail = `The ${name(info.videoCodec)} video${info.hasAudio ? ` and ${name(info.audioCodec)} sound are` : ' is'} copied as they are: ready in seconds, nothing lost.`;
    if (p.format === 'mp4' && info.videoCodec === 'hevc') note = 'This video is HEVC (H.265), which iPhones record. Macs, iPhones, and most newer phones and TVs play it, but some Windows PCs and older devices do not. For those, pick Make it play everywhere.';
  } else {
    const what = [!p.copyVideo && `the ${name(info.videoCodec)} video into ${p.format === 'webm' ? 'VP9' : 'H.264'}`, !p.copyAudio && `the ${name(info.audioCodec)} sound into ${p.format === 'webm' ? 'Opus' : 'AAC'}`].filter(Boolean).join(' and ');
    detail = `Re-encodes ${what}${p.copyVideo ? '; the video is copied as it is, so this is quick' : '. This takes a while for long videos'}.`;
  }
  $('estfrom').textContent = formatBytes(file.size);
  $('estto').textContent = mp3 && !info.hasAudio ? 'no sound' : `${p.bytes === file.size ? 'about the same, ' : p.copyVideo || mp3 ? 'about ' : 'up to about '}${formatBytes(p.bytes)}`;
  $('estdetail').textContent = detail;
  $('estnote').textContent = note; $('estnote').hidden = !note;
}
for (const id of ['format', 'how', 'bitrate']) $(id).addEventListener('input', estimate);

$('files').addEventListener('change', async () => {
  file = $('files').files[0]; info = null; $('out').textContent = '';
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  if (!file) { $('stagehint').hidden = false; $('vview').hidden = true; return; }
  $('info').textContent = 'Reading the video...';
  if (!('VideoDecoder' in window)) { $('info').textContent = 'This browser cannot convert videos. Use a current Chrome, Edge, Safari, or Firefox.'; return; }
  try { info = await videoInfo(file); } catch (e) { $('info').textContent = /unsupported|format/i.test(e.message) ? 'This file type cannot be read here. MOV, MP4, WebM, and MKV work.' : e.message; return; }
  $('info').textContent = `${info.width} x ${info.height}, ${Math.round(info.fps)} fps, ${time(info.duration)}, ${name(info.videoCodec)} video${info.hasAudio ? `, ${name(info.audioCodec)} sound` : ', no sound'}, ${formatBytes(file.size)}`;
  srcUrl = URL.createObjectURL(file); $('srcvideo').src = srcUrl;
  $('stagehint').hidden = true; $('vview').hidden = false; $('outbox').hidden = true;
  estimate();
});

$('go').addEventListener('click', async () => {
  const out = $('out'); out.textContent = '';
  if (!info) { out.textContent = file ? $('info').textContent : 'Choose a video first.'; return; }
  const p = plan(), go = $('go'), started = performance.now(), label = $('progress').querySelector('span');
  if (p.format === 'mp3' && !info.hasAudio) { out.textContent = 'This video has no sound, so there is nothing to make an MP3 from.'; return; }
  if (p.format !== 'mp3' && !p.copyVideo && !info.canDecode) { out.textContent = `This browser cannot read the ${name(info.videoCodec)} video in this file, so it cannot re-encode it. Try Keep the video as it is, or another browser.`; return; }
  go.disabled = true; $('progress').hidden = false; $('bar').value = 0; label.textContent = 'Starting...';
  const progress = share => {
    $('bar').value = share;
    const spent = (performance.now() - started) / 1000, left = share > 0.05 ? spent / share - spent : 0;
    label.textContent = `${Math.round(share * 100)}%${left > 1 ? `, about ${time(left)} left` : ''}`;
  };
  try {
    const base = file.name.replace(/\.[^.]+$/, '');
    let blob, detail;
    if (p.format === 'mp3') {
      job = extractSound(file, { bitrate: p.bitrate }, progress);
      blob = await job.done; detail = `MP3, ${p.bitrate / 1000} kbps, ${time(info.duration)}`;
    } else {
      job = convertVideo(file, { format: p.format, everywhere: p.everywhere, videoBitrate: p.videoBitrate }, progress);
      const r = await job.done; blob = r.blob;
      detail = `${p.format === 'webm' ? 'WebM' : 'MP4'}, ${info.width} x ${info.height}, ${time(info.duration)}, ${r.copied ? 'copied, nothing lost' : 're-encoded'}${r.lostSound ? ', without sound (this browser cannot make it)' : ''}`;
    }
    const ext = p.format === 'webm' ? 'webm' : p.format;
    resultItem(out.appendChild(el('li')), blob, `${base}.${ext}`, `${detail}, ${formatBytes(blob.size)}, made in ${time((performance.now() - started) / 1000)}`, { from: file.size });
    if (outUrl) URL.revokeObjectURL(outUrl);
    outUrl = URL.createObjectURL(blob); $('outvideo').src = outUrl; $('outvideo').classList.toggle('audioonly', p.format === 'mp3');
    $('outbox').hidden = false; $('outcap').textContent = `${{ mp4: 'MP4', mp3: 'MP3', webm: 'WebM' }[ext]}, ${formatBytes(blob.size)}`;
  } catch (e) {
    out.textContent = /cancel|stopp?ed/i.test(e.message || e) ? 'Stopped.' : (e.message || String(e));
  }
  job = null; go.disabled = false; $('progress').hidden = true;
});
$('stop').addEventListener('click', () => job?.cancel());
