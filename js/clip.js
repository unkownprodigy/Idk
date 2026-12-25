// Saving what is on the screen: a photo, or a clip of the ride with its sound.
import { tap } from './audio.js';

const claude = window.claude?.use?.('downloads').catch(() => null);
const KINDS = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const kind = () => typeof MediaRecorder !== 'undefined' && KINDS.find(k => MediaRecorder.isTypeSupported(k));
export const canRecord = () => !!kind() && !!HTMLCanvasElement.prototype.captureStream;

let running = null;
export const recording = () => running && (performance.now() - running.from) / 1000;
// done(file) once it has stopped, by stop() or by itself after `most` seconds.
export function record(canvas, most, done) {
  if (running) return;
  const type = kind(), stream = canvas.captureStream(30), sound = tap(), parts = [];
  for (const t of sound?.getAudioTracks() || []) stream.addTrack(t);
  const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 });
  r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  r.onstop = () => {
    clearTimeout(running?.timer);
    running = null;
    stream.getVideoTracks().forEach(t => t.stop());
    done(parts.length ? new File(parts, `rearbound-clip.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type: type.split(';')[0] }) : null);
  };
  r.start(500);
  running = { r, from: performance.now(), timer: setTimeout(stop, most * 1000) };
}
export function stop() { if (running?.r.state !== 'inactive') running?.r.stop(); }

// Must be called from a tap. Returns what to tell him.
export async function keep(file) {
  try {
    if (window.claude) {
      const d = await claude;
      if (!d) return 'Saving isn\'t available here';
      await d.save({ filename: file.name, data: file });
      return 'Saved';
    }
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [file] }); return ''; }
    const a = document.createElement('a'), url = URL.createObjectURL(file);
    Object.assign(a, { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'Saved to your downloads';
  } catch (e) { return e?.name === 'AbortError' ? '' : 'That didn\'t save. Try again'; }
}
