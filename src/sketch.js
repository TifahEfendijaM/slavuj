// Hand-drawn shapes for the page around the game (the cards, the journal, the Bosnia map): paint splats, a brush stroke
// that works as a progress bar, a sketched ring. Plain SVG text, the same for the same seed. No three.js in here: the
// Bosnia map stays light. Their styles (.brush, .splat) are in index.html, shared by both pages.
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;      // (the player asked the system for less motion)
// the page round the game (easybosnian) has a menu of its own: whoever is in it with the keyboard is not pulled out when the game is ready
export const mayFocus = () => { try { const p = window.parent, a = p !== window && p.document.activeElement; return !a || a === p.document.body || a === window.frameElement; } catch (e) { return true; } };

export const random = (seed) => { let s = seed * 7919 + 17; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const n = (x) => +x.toFixed(1);
// a smooth line through these points (closed: back to the first one)
export function smoothPath(pts, closed = true) {
  const N = pts.length, at = (i) => (closed ? pts[(i + N) % N] : pts[Math.max(0, Math.min(N - 1, i))]); let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 0; i < (closed ? N : N - 1); i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  return d + (closed ? 'Z' : '');
}
const lump = (r, x, y, R, k = 0.2, m = 11) => smoothPath(Array.from({ length: m }, (_, i) => { const a = (i / m) * Math.PI * 2, q = R * (1 - k + r() * k * 2); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }));

// a splat of paint: a ragged blob, a few fingers and the drops flung out around it (viewBox -50..50)
export function splat(seed = 1, color = 'var(--yellow)', drops = 8) {
  const r = random(seed), pts = Array.from({ length: 17 }, (_, i) => { const a = (i / 17) * Math.PI * 2, q = 20 + r() * 6 + (r() < 0.32 ? 5 + r() * 9 : 0); return [Math.cos(a) * q, Math.sin(a) * q]; });
  let s = `<path d="${smoothPath(pts)}"/>`;
  for (let i = 0; i < drops; i++) { const a = r() * 6.283, q = 33 + r() * 14, R = 1 + r() * 3.2; s += `<path d="${lump(r, Math.cos(a) * q, Math.sin(a) * q, R, 0.14, 7)}"/>`; }
  return `<svg class="splat" viewBox="-50 -50 100 100" aria-hidden="true"><g fill="${color}">${s}</g></svg>`;
}

// a brush stroke that is also a progress bar: set --p (0 to 1) on the .brush element, the painted part follows
export function brushBar(seed = 1, color = 'var(--yellow)', p = 0) {
  const r = random(seed), edge = (y, j) => Array.from({ length: 15 }, (_, i) => [2 + (i / 14) * 196, y + (r() - 0.5) * j]);
  const body = (t, b, j) => { const up = edge(t, j), dn = edge(b, j).reverse(); return smoothPath([[0.5, (t + b) / 2 + (r() - 0.5) * 2], ...up, [199.5, (t + b) / 2 + (r() - 0.5) * 2], ...dn]); };
  let dry = ''; for (let i = 0; i < 6; i++) { const L = 14 + r() * 30, x = 10 + r() * (178 - L), y = 4.5 + r() * 5.4; dry += `<path d="M${n(x)} ${n(y)} q${n(L / 2)} ${n((r() - 0.5) * 1.6)} ${n(L)} 0"/>`; }      // (the paper showing between the bristles)
  return `<span class="brush" style="--p:${p}"><svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true"><path class="bed" d="${body(2.6, 11.4, 0.8)}"/><g class="fill"><path d="${body(1.7, 12.3, 1.5)}" fill="${color}"/><g class="dry">${dry}</g></g></svg></span>`;
}

// a sketched ring with a painted arc for progress p (0 to 1), radius r, centred on 0,0: goes inside another drawing
export function ring(seed, p, color, r = 46, w = 7) {
  const q = random(seed), arc = (k0, k1, R, j) => { const m = Math.max(3, Math.ceil((k1 - k0) * 22)); return smoothPath(Array.from({ length: m + 1 }, (_, i) => { const a = (k0 + (k1 - k0) * (i / m)) * Math.PI * 2 - Math.PI / 2, x = R + (q() - 0.5) * j; return [Math.cos(a) * x, Math.sin(a) * x]; }), false); };
  return `<g class="ring" fill="none" stroke-linecap="round"><path class="bed" d="${arc(0, 1, r, 0.9)}" stroke-width="${w}"/>${p > 0 ? `<path class="arc" pathLength="1" d="${arc(0, Math.min(p, 0.999), r, 1.3)}" stroke="${color}" stroke-width="${w}"/>` : ''}</g>`;
}

// the feather of the journal, painted up to --p (0 to 1) from its quill: the page's counter of words
export const FEATHER = 'M5 27 C 9 17, 15 9, 27 4 C 26 14, 20 22, 9 24 Z';

// one stroke of a wide brush, filling the box it is put in: ragged at both ends, the paper showing between a few of the hairs
export function broad(seed = 1, color = 'var(--yellow)', teeth = 11, depth = 9, hairs = 7) {
  const r = random(seed), W = 300, H = 60, end = (x, dir) => { const a = []; for (let i = 0; i < teeth; i++) { const q = x + dir * depth * (0.5 + 0.24 * Math.sin(i * (13 / teeth) + seed) + (r() - 0.5) * 0.5), y = 1 + (i / teeth) * (H - 2), h = (H - 2) / teeth; a.push([q - dir * r() * depth * 0.16, y + h * 0.1], [q, y + h * 0.5], [q - dir * r() * depth * 0.2, y + h * 0.9]); } return a; };
  const along = (y, a, b) => Array.from({ length: 7 }, (_, i) => [a + ((b - a) * (i + 0.5)) / 7, y + (r() - 0.5) * 1.6]), L = end(depth, -1).reverse(), R = end(W - depth, 1);
  const d = 'M' + [...L.slice(-1), ...along(1.6, depth, W - depth), ...R, ...along(H - 1.6, W - depth, depth), ...L.slice(0, -1)].map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z';
  let dry = ''; for (let i = 0; i < hairs; i++) { const l = 40 + r() * 120, x = 8 + r() * (W - l - 16), y = 5 + r() * (H - 10); dry += `<path d="M${n(x)} ${n(y)} q${n(l / 2)} ${n((r() - 0.5) * 3)} ${n(l)} ${n((r() - 0.5) * 2)}" stroke-width="${n(0.5 + r() * 0.9)}"/>`; }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${color}"/><g fill="none" stroke="var(--card)" stroke-linecap="round" opacity=".5">${dry}</g></svg>`;
}
