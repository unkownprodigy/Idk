// What goes into a link to a friend: a wrap and a park, each as a short text.
// ---------------------------------------------------------------- a picture of 128 x 64 in sixteen colours, as a short text
export const W = 128, H = 64, INKS = [null, '#f4f4f1', '#0b0c0e', '#7d8288', '#d2161e', '#ff6a1a', '#ffc21e', '#c3ea2c', '#1f9a48', '#19c8e0', '#1f5fd0', '#6a33c4', '#ff3f9c', '#7a4a2a', '#e7c79c', '#ff2d55'];
export function pack(px) { // runs of one colour: up to sixteen in a byte
  let out = ''; for (let i = 0; i < px.length;) { let n = 1; while (n < 16 && px[i + n] === px[i]) n++; out += String.fromCharCode(px[i] | n - 1 << 4); i += n; }
  return btoa(out).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpack(text) {
  if (typeof text !== 'string' || text.length > 12000 || /[^\w-]/.test(text)) return null; let s; try { s = atob(text.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  const px = new Uint8Array(W * H); let at = 0; for (const c of s) { const b = c.charCodeAt(0), n = (b >> 4) + 1; if (at + n > px.length) return null; px.fill(b & 15, at, at + n); at += n; } return at === px.length ? px : null;
}

// A park as a short text: empty squares in a row are counted.
export const trim = code => code.replace(/(?:\.0)+/g, m => `_${m.length / 2}-`);
export const fill = text => text.length > 400 ? '' : text.replace(/_(\d{1,3})-/g, (_, n) => '.0'.repeat(Math.min(144, +n)));
