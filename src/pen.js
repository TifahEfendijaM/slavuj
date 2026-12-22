// Handwriting: a word in Caveat appears the way a pen would write it, letter after letter and stroke after stroke, and
// the pen is the nightingale's own feather. The strokes traced here are never drawn themselves: fat lines along them
// uncover the font's real letters. A letter that is not traced is simply uncovered from left to right.
import { smoothPath, FEATHER } from './sketch.js';

// the way the pen goes for each letter: x y x y ... from the start of the letter and the line it stands on, in hundredths of the type size (| lifts the pen)
const STROKES = {
  a: '42 31 33 35 23 28 13 11 17 5 28 11 39 25 40 28 39 20 42 10 48 7', b: '33 63 25 43 18 26 16 14 24 23 33 30 43 31 46 24 40 14 30 7 21 4',
  c: '34 25 35 32 30 36 21 29 15 16 15 7 21 4 29 7 37 13', d: '34 27 28 31 19 25 13 13 16 5 26 10 36 21|50 61 43 41 38 24 36 11 37 2',
  e: '17 20 29 21 36 28 37 33 30 36 20 29 14 16 15 7 22 4 30 7 34 11', f: '42 52 46 59 42 63 34 59 25 42 17 22 12 5 11 -8|19 28 27 29 36 31',
  g: '38 29 30 36 21 30 13 19 15 11 22 10 32 19 38 28 34 15 29 1 24 -11 18 -16 12 -12 9 -7', h: '30 62 23 42 15 21 13 8 22 19 33 27 41 29 43 23 42 13 44 9 48 10',
  i: '19 29 15 17 13 5|26 51 23 46', j: '20 34 19 22 15 6 9 -9 1 -18 -5 -15 -7 -11|27 55 25 51', k: '35 63 26 42 17 21 12 4|41 32 27 24 22 21 28 12 34 5 42 4',
  l: '32 62 25 42 17 22 13 10 13 3', m: '19 35 20 30 15 18 13 7 20 15 29 24 37 28 37 22 32 8 41 16 50 23 55 22 55 11 57 6 61 6', n: '21 33 20 26 14 8 24 19 36 27 42 27 42 15 44 6',
  o: '34 34 23 29 14 16 14 7 20 5 30 11 37 23 38 31 32 34', p: '23 39 18 26 11 5 6 -19|15 18 24 28 33 30 39 25 37 16 28 9 19 8', r: '22 36 18 24 14 6|15 13 22 22 31 29 42 31',
  s: '35 28 40 33 35 38 25 33 16 24 19 15 28 8 28 3 20 2 12 5', t: '31 52 23 37 16 19 15 8 20 4 29 6 35 11|13 38 25 38 40 40', u: '21 33 16 20 15 9 19 6 29 12 37 24 39 32 36 20 35 10 37 3',
  v: '15 32 18 19 20 9 27 16 38 30', z: '13 33 24 33 34 32 33 25 20 15 7 5 20 5 39 7', y: '17 36 17 22 19 9 25 7|38 33 28 9 19 -10 9 -17 -4 -15', w: '18 34 15 20 17 7 27 15 36 32 33 15 38 8 49 17 56 29',
  x: '17 32 22 19 30 8 40 2|38 32 24 19 10 5', q: '39 35 30 35 18 25 13 14 18 11 29 18 38 29 33 9 26 -6 25 -19', '-': '13 21 24 21 34 21',
  B: '34 62 22 34 11 4|34 63 47 64 55 55 48 40 36 31 25 30 42 30 53 21 49 7 38 -3 26 -5 18 0', J: '25 63 34 65 42 65 37 48 26 16 15 -9 5 -17 -4 -14', K: '36 62 23 34 11 -1|65 60 45 47 27 33 34 12 42 1 49 -1',
  L: '38 65 23 38 13 14 15 0 25 -3 43 3', M: '8 -1 22 25 40 60 44 60 41 38 35 14 37 6 46 15 60 41 75 65 79 62 74 38 68 1', N: '12 -5 22 23 37 58 41 60 42 40 46 11 51 -1 58 9 67 40 72 69',
  P: '32 61 21 34 11 0|30 63 46 63 57 52 51 35 40 26 23 23', S: '57 49 64 60 57 66 42 62 27 48 20 34 27 24 42 14 45 3 36 -2 23 0 16 7', T: '40 55 32 27 23 -1|20 57 40 60 62 57', V: '28 65 25 37 23 9 26 0 34 9 49 40 65 64',
};
const MARKED = { č: ['c', '27 55 35 47 46 55'], ć: ['c', '44 56 36 47'], š: ['s', '28 59 36 51 46 59'], ž: ['z', '23 55 31 47 43 55'], đ: ['d', '32 50 53 50'] };      // a letter, then its mark
const strokesOf = (ch) => { const m = MARKED[ch], s = m ? STROKES[m[0]] + '|' + m[1] : STROKES[ch]; return s ? s.split('|').map((q) => { const v = q.split(' '), p = []; for (let i = 0; i < v.length; i += 2) p.push([v[i] * 10, v[i + 1] * -10]); return p; }) : null; };
export const FAT = 124;      // how fat the uncovering lines are (the letters' own strokes are about 90)

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, into) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); into?.append(e); return e; };
let serial = 0;

// Puts the word into `host`, unwritten. .at(t): how it looks t seconds after the pen started; .seconds: how long it writes.
// It is as high as the type size of the host asks for; its colour is the host's.
export function handwriting(host, word, { seconds = Math.min(2, 0.35 + word.length * 0.15), feather = true } = {}) {
  host.textContent = '';
  const id = 'hand' + ++serial, svg = el('svg', { class: 'hand', 'aria-hidden': 'true' }, host), mask = el('mask', { id, maskUnits: 'userSpaceOnUse' }, el('defs', {}, svg));
  const text = el('text', { x: 0, y: 0, 'font-size': 1000, fill: 'currentColor' }, svg); text.textContent = word;
  const wide = text.getComputedTextLength() || word.length * 400;
  svg.setAttribute('viewBox', `0 -900 ${Math.ceil(wide)} 1200`); svg.style.width = (wide / 1000).toFixed(3) + 'em';
  for (const [k, v] of Object.entries({ x: -200, y: -1000, width: wide + 400, height: 1400 })) mask.setAttribute(k, v);
  const lines = [], g = el('g', { fill: 'none', stroke: '#fff', 'stroke-width': FAT, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'visibility:hidden' }, mask);
  [...word].forEach((ch, i) => {
    if (ch === ' ') return;
    const x = text.getStartPositionOfChar(i).x, known = strokesOf(ch), w = text.getEndPositionOfChar(i).x - x;
    for (const pts of known || [[[-60, -250], [w + 60, -250]]]) {
      const p = el('path', { d: smoothPath(pts.map(([a, b]) => [a + x, b]), false) }, g); if (!known) { p.setAttribute('stroke-width', 1500); p.setAttribute('stroke-linecap', 'butt'); }
      lines.push({ p, len: p.getTotalLength(), a: pts[0], x });
    }
  });
  // each stroke takes as long as it is; lifting the pen to the next one takes a moment too
  let sum = 0; for (const l of lines) { l.t0 = sum; sum += l.len + 60; l.t1 = sum; sum += 130; }
  for (const l of lines) { l.t0 *= seconds / sum; l.t1 *= seconds / sum; l.p.style.strokeDasharray = `${l.len} ${l.len + 900}`; l.p.style.strokeDashoffset = l.len; }
  text.setAttribute('mask', `url(#${id})`);
  // the feather: its point is where the ink is
  const quill = feather && lines.length ? el('g', { class: 'quill' }, svg) : null;
  if (quill) quill.innerHTML = `<path d="${FEATHER}" class="vane"/><path d="M3.4 29.4 L20 11" class="shaft"/>`;
  let k = 0, last = -1, done = false;
  const hold = (x, y, tilt, up) => { quill.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - up).toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(36) translate(-3.4 -29.4)`); };
  return {
    svg, seconds,
    at(t) {
      if (t === last) return; last = t;
      if (t < 0) { svg.style.visibility = 'hidden'; return; } svg.style.visibility = '';
      while (k < lines.length && t >= lines[k].t1) { const l = lines[k]; l.p.style.visibility = 'visible'; l.p.style.strokeDashoffset = 0; k++; }
      if (k < lines.length) {
        const l = lines[k], f = Math.max(0, (t - l.t0) / (l.t1 - l.t0));
        if (f > 0) { l.p.style.visibility = 'visible'; l.p.style.strokeDashoffset = l.len * (1 - f); }
        if (quill) {
          const q = l.p.getPointAtLength(l.len * f);
          if (f > 0 || !k) hold(q.x, q.y, 4 + 9 * Math.sin(q.x * 0.011) - q.y * 0.008, 0);
          else { const b = lines[k - 1], from = b.p.getPointAtLength(b.len), u = Math.min(1, (t - b.t1) / Math.max(0.001, l.t0 - b.t1)), x = from.x + (q.x - from.x) * u; hold(x, from.y + (q.y - from.y) * u, 4 + 9 * Math.sin(x * 0.011) - q.y * 0.008, Math.sin(u * Math.PI) * 90); }      // (lifted)
          quill.style.opacity = Math.min(1, t * 9);
        }
      } else if (!done) {
        text.removeAttribute('mask');      // written: the letters stand on their own
        const u = Math.max(0, t - seconds) / 0.7;      // ... and the feather floats off
        if (quill && u < 1) { const l = lines[lines.length - 1], q = l.p.getPointAtLength(l.len); hold(q.x + 900 * u * u, q.y, 4 + 50 * u, 1100 * u); quill.style.opacity = 1 - u * u; }
        else { quill?.remove(); done = true; }
      }
    },
  };
}
