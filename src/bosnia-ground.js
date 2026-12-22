// The ground of the Bosnia map (src/bosnia.js): one sheet of watercolour paper with the country on it. Everything is painted
// once onto a canvas and then only moved about, so a phone can drag it smoothly (the wobble and the washes are computed here;
// SVG filters would be worked out again at every step). The country is there twice: as a pencil sketch, and painted in the
// colours of its towns' seasons. The painted one shows only round the towns, further out the more words are learned there.
import { GEO } from './maps/geo.js';
import { smoothPath } from './sketch.js';

const { W0, N1, kx, sc } = GEO.proj;
export const at = (lon, lat) => [(lon - W0) * kx * sc, (N1 - lat) * sc];      // a place on the map, in its own units (Bosnia is about 900 wide and 880 high)
const INK = '#3b352f', PAPER = '#fffaf0', LAND = '#f1e8d3', SAND = '#fbf3e0';

// ---------- the hand: soft noise, a wobble, and dice that always fall the same ----------
export const dice = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const GRID = 64, lattice = (() => { const r = dice(11); return Float32Array.from({ length: GRID * GRID }, r); })();
function noise(x, y, per = GRID) {      // 0 to 1; repeats after `per` cells
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), m = (a) => ((a % per) + per) % per;
  const a = m(i), b = m(i + 1), c = m(j) * GRID, d = m(j + 1) * GRID, q = lattice[a + c], w = lattice[a + d];
  return (q + (lattice[b + c] - q) * s) * (1 - t) + (w + (lattice[b + d] - w) * s) * t;
}
const wob = ([x, y], k = 1) => [x + ((noise(x / 44, y / 44) - 0.5) * 8 + (noise(x / 11 + 7, y / 11) - 0.5) * 2.2) * k, y + ((noise(x / 44 + 31, y / 44 + 5) - 0.5) * 8 + (noise(x / 11, y / 11 + 19) - 0.5) * 2.2) * k];
// long straight pieces are cut up first, so they wobble too
const fine = (pts, step = 9) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[i + 1]; o.push(a); if (!b) break; const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let k = 1; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return o; };
const poly = (pts, close) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (close) p.closePath(); return p; };

// ---------- the geography ----------
const rings = (d) => d.split('M').slice(1).map((r) => { const p = r.match(/-?[\d.]+,-?[\d.]+/g).map((s) => s.split(',').map(Number)); return [...p, p[0]]; });
const BORDER = rings(GEO.paths.BIH)[0];
// the seven great rivers of the song, from source to mouth (lon, lat); where a river is the border it follows the border's own line
const edge = (a, b) => { const p = a < b ? BORDER.slice(a, b + 1) : BORDER.slice(b, a + 1).reverse(); return p.filter((_, i) => i % 2 === 0); };
const RIVERS = [
  { w: 6.4, pts: edge(104, 178) },                                                                                      // Sava
  { w: 4.4, pts: [...[[16.17, 44.49], [16.1, 44.57], [15.98, 44.7], [15.95, 44.775], [15.872, 44.815], [15.86, 44.87], [15.95, 44.91], [16.09, 44.88], [16.155, 44.886], [16.2, 44.96], [16.33, 45.02]].map((p) => at(...p)), ...edge(90, 104)] },      // Una
  { w: 3.6, pts: [[16.92, 44.41], [16.8, 44.48], [16.777, 44.535], [16.7, 44.62], [16.667, 44.765], [16.72, 44.87], [16.7, 44.975], [16.52, 45.03], [16.4, 45.06]].map((p) => at(...p)) },      // Sana
  { w: 4.4, pts: [[17.72, 43.93], [17.588, 43.94], [17.45, 44.057], [17.4, 44.143], [17.3, 44.27], [17.268, 44.342], [17.2, 44.43], [17.17, 44.53], [17.148, 44.62], [17.2, 44.7], [17.191, 44.775], [17.29, 44.9], [17.42, 45.02], [17.49, 45.1]].map((p) => at(...p)) },      // Vrbas
  { w: 4.8, pts: [[18.268, 43.82], [18.33, 43.88], [18.27, 43.95], [18.178, 43.989], [18.12, 44.12], [17.98, 44.14], [17.905, 44.2], [17.9, 44.31], [18.04, 44.427], [18.14, 44.46], [18.1, 44.55], [18.12, 44.65], [18.087, 44.735], [18.2, 44.87], [18.3, 44.957], [18.42, 45.0], [18.466, 45.06]].map((p) => at(...p)) },      // Bosna
  { w: 5.4, pts: [...[[18.845, 43.35], [18.775, 43.43], [18.775, 43.506], [18.83, 43.6], [18.978, 43.667], [19.14, 43.71], [19.29, 43.783], [19.32, 43.88], [19.42, 43.94]].map((p) => at(...p)), ...edge(214, 180)] },      // Drina
  { w: 4.6, pts: [[18.56, 43.27], [18.43, 43.35], [18.31, 43.42], [18.2, 43.5], [18.08, 43.55], [17.962, 43.652], [17.85, 43.69], [17.762, 43.66], [17.7, 43.57], [17.76, 43.45], [17.808, 43.343], [17.82, 43.24], [17.73, 43.135], [17.65, 43.054], [17.54, 43.02], [17.45, 43.02]].map((p) => at(...p)) },      // Neretva
];
// the mountains, by their names (lon, lat, how big): Kozara, Grmeč, Klekovača, Šator, Dinara, Kamešnica, Manjača, Čemernica, Vitorog, Cincar, Raduša,
// Vlašić, Vranica, Borja, Ozren, Konjuh, Majevica, Zvijezda, Čvrsnica, Čabulja, Vran, Prenj, Velež, Bitovnja, Bjelašnica, Treskavica, Zelengora, Maglić, Jahorina, Romanija, Devetak, Javor, Bjelasnica, Leotar
const PEAKS = [[16.88, 44.99, 17], [17.04, 44.97, 14], [16.4, 44.7, 18], [16.55, 44.63, 16], [16.5, 44.42, 21], [16.64, 44.35, 17], [16.32, 44.46, 15], [16.56, 44.16, 20], [16.44, 44.09, 17], [16.72, 44.0, 15], [16.82, 43.76, 18], [16.97, 43.68, 15], [17.02, 44.66, 15], [17.32, 44.54, 16], [17.03, 44.14, 19], [17.08, 43.93, 21], [16.94, 44.05, 15],
  [17.56, 43.84, 16], [17.62, 44.3, 20], [17.77, 44.33, 16], [17.76, 43.98, 22], [17.9, 43.93, 17], [17.6, 44.59, 14], [17.72, 44.68, 13], [18.28, 44.64, 15], [18.4, 44.55, 13], [18.56, 44.3, 17], [18.68, 44.24, 14], [18.86, 44.62, 15], [19.0, 44.56, 13], [18.44, 44.16, 14], [17.56, 43.62, 23], [17.44, 43.7, 17], [17.56, 43.46, 16], [17.26, 43.74, 15],
  [17.9, 43.54, 23], [18.02, 43.5, 18], [18.05, 43.33, 18], [18.16, 43.27, 14], [17.98, 43.8, 14], [18.22, 43.7, 21], [18.35, 43.6, 20], [18.5, 43.42, 20], [18.62, 43.36, 17], [18.68, 43.27, 25], [18.6, 43.72, 19], [18.72, 43.88, 18], [18.86, 43.93, 15], [19.02, 43.99, 16], [19.0, 44.13, 15], [19.14, 44.07, 13], [18.12, 42.94, 16], [18.27, 42.88, 13], [18.42, 42.76, 15], [18.42, 43.06, 14]];
// the sea lies behind all the lands, so its inner edge may be rough: it runs under Croatia, Herzegovina, Montenegro and Albania
const SEA = [[9, 46.6], [13.5, 45.75], [14.6, 45.42], [15.35, 44.7], [16.3, 43.95], [17.2, 43.4], [17.9, 43.05], [18.9, 42.72], [19.4, 42.35], [19.9, 41.4], [20.3, 39.6], [9, 39.6]].map((p) => at(...p));

let G = null;      // (worked out once: the lines with their wobble, as paths)
const geo = () => (G ||= (() => {
  const land = (k) => rings(GEO.paths[k]).map((r) => fine(r).map((p) => wob(p)));
  const near = ['HRV', 'SVN', 'SRB', 'MNE', 'KOS', 'ALB'].map((k) => ({ k, rings: land(k) })), bih = fine(BORDER).map((p) => wob(p));
  const path = (rs) => { const p = new Path2D(); for (const r of rs) p.addPath(poly(r, true)); return p; };
  return { near: near.map((c) => ({ ...c, path: path(c.rings) })), bih, bihPath: poly(bih, true), sea: poly(SEA, true),
    rivers: RIVERS.map((r) => ({ w: r.w, pts: fine(curve(r.pts), 7).map((p) => wob(p, 0.55)) })) };
})());
// a soft curve through a river's points
const curve = (pts, m = 6) => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < m; k++) { const t = k / m, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } } o.push(pts[pts.length - 1]); return o; };

// ---------- the tools ----------
// a line of ink: heavier here, lighter there, as a pen leaves it
function inked(c, pts, w, col, seed = 0, vary = 0.5) {
  c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; let s = seed * 13;
  for (let i = 0; i < pts.length - 1; i += 2) { const e = Math.min(i + 2, pts.length - 1); s += 0.32; c.lineWidth = w * (1 - vary + noise(s, seed) * 2 * vary); c.beginPath(); c.moveTo(...pts[i]); for (let k = i + 1; k <= e; k++) c.lineTo(...pts[k]); c.stroke(); }
}
// a river widens on its way
function river(c, pts, w, col) { c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; const n = pts.length; for (let i = 0; i < n - 1; i++) { c.lineWidth = w * (0.32 + 0.68 * Math.sqrt(i / n)); c.beginPath(); c.moveTo(...pts[i]); c.lineTo(...pts[i + 1]); c.stroke(); } }
// uneven paint: a tile of cloudy noise in one colour, `lo` to `hi` opaque
const tiles = {};
function mottle(c, rgb, lo, hi, cell = 32) {
  const key = [rgb, lo, hi, cell].join(), N = 256;
  const t = tiles[key] ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N), per = N / cell;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const v = noise(i / cell, j / cell, per) * 0.55 + noise((i / cell) * 2, (j / cell) * 2, per * 2) * 0.28 + noise((i / cell) * 4, (j / cell) * 4, per * 4) * 0.17, a = Math.max(0, Math.min(1, (v - 0.28) / 0.44)); im.data[k] = rgb[0]; im.data[k + 1] = rgb[1]; im.data[k + 2] = rgb[2]; im.data[k + 3] = 255 * (lo + (hi - lo) * a); }
    x.putImageData(im, 0, 0); return cv; })();
  return c.createPattern(t, 'repeat');
}
// the outline of a dab of paint
export const blob = (r, x, y, R, k = 0.16, m = 13) => new Path2D(smoothPath(Array.from({ length: m }, (_, i) => { const a = (i / m) * Math.PI * 2, q = R * (1 - k + r() * k * 2); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })));

// a mountain: two slopes and a few strokes of shade on the side away from the light
function peak(c, x, y, s, r, painted) {
  const h = s * (1.02 + r() * 0.25), top = [x + s * (r() - 0.5) * 0.2, y - h], L = [x - s, y + r() * 2], R = [x + s * (0.92 + r() * 0.2), y + 1 + r() * 2], ml = [x - s * 0.46, y - h * 0.5 + r() * 2], mr = [x + s * 0.4, y - h * 0.56 - r() * 2];
  if (painted) {
    c.fillStyle = painted.lit; c.globalAlpha = 0.62; c.fill(new Path2D(smoothPath([L, ml, top, [x + s * 0.1, y - h * 0.3], [x + s * 0.02, y + 2]])));
    c.fillStyle = painted.shade; c.globalAlpha = 0.5; c.fill(new Path2D(smoothPath([top, mr, R, [x + s * 0.3, y + 3], [x + s * 0.02, y - h * 0.3]]))); c.globalAlpha = 1;
    if (s > 18) { c.fillStyle = '#fffdf6'; c.fill(new Path2D(smoothPath([top, [x - s * 0.3, y - h * 0.68], [x - s * 0.1, y - h * 0.6], [x + s * 0.06, y - h * 0.7], [x + s * 0.24, y - h * 0.66]]))); }
  }
  const col = painted ? '#5d5348' : '#a89d8a'; inked(c, fine([L, ml, top], 5), 1.7, col, s, 0.4); inked(c, fine([top, mr, R], 5), 2.1, col, s + 3, 0.4);
  for (let i = 1; i < 5; i++) { const t = i / 5, a = [top[0] + (R[0] - top[0]) * t - 1, top[1] + (R[1] - top[1]) * t + 2]; c.lineWidth = 1; c.strokeStyle = col; c.beginPath(); c.moveTo(...a); c.lineTo(a[0] - s * 0.16, a[1] + h * (0.2 + (1 - t) * 0.22)); c.stroke(); }
}

// ---------- the two pictures of the country ----------
const SEASON = {      // the paints of each season: the land, the trees on it, the sunny and the shaded side of a mountain, and the rim where the paint dried
  summer: { land: ['#fbd96b', '#f6c94f', '#fae08a', '#efd45f', '#cfd86a'], tree: '#7f9f3f', lit: '#fbe7a4', shade: '#b98c4e', rim: '#c98a1e' },
  autumn: { land: ['#f6ad55', '#f0924a', '#f8c574', '#e97f3f', '#fad596'], tree: '#c0491f', lit: '#fbd79c', shade: '#a9593c', rim: '#b4531f' },
  winter: { land: ['#d5e6f5', '#bcd6ee', '#eaf3fa', '#a9c9e6', '#dbe8f3'], tree: '#4f8580', lit: '#fbfdff', shade: '#7f9fc4', rim: '#5f8fc0' },
  spring: { land: ['#a6d97c', '#86c66a', '#c4e58c', '#9ad077', '#dcec98'], tree: '#3f8f4c', lit: '#dcedaa', shade: '#669a68', rim: '#4f9a4a' },
};
const seasonAt = (towns, x, y) => { let b = 1e9, s = 'spring'; for (const t of towns) { const d = (t.rx - x) ** 2 + (t.ry - y) ** 2; if (d < b) { b = d; s = t.season; } } return s; };

function lines(c, painted, towns) {      // what is drawn on the land, in both pictures: rivers, mountains, the outline
  const g = geo(), r = dice(5);
  c.save(); c.clip(g.bihPath);
  for (const v of g.rivers) { if (painted) river(c, v.pts, v.w + 2.4, '#fffaf0'); river(c, v.pts, v.w, painted ? '#2f9fb4' : '#a9c3cb'); }
  c.restore();
  for (const [lon, lat, s] of [...PEAKS].sort((a, b) => b[1] - a[1])) { const [x, y] = at(lon, lat); peak(c, x, y, s, r, painted && SEASON[seasonAt(towns, x, y)]); }
}
function outline(c) { const { bih } = geo(); inked(c, bih.map(([x, y]) => [x + 3.4, y - 2.6]), 1.5, '#9c9384', 3, 0.5); inked(c, bih, 4.6, INK, 1, 0.42); }

// the painted country, on its own sheet: dabs of wet paint in the seasons' colours, trees, and everything drawn on it
function painting(cam, towns) {
  const k = cam.u * cam.px, B = { x: 24, y: 6, w: 940, h: 912 }, cv = document.createElement('canvas'); cv.width = Math.ceil(B.w * k); cv.height = Math.ceil(B.h * k);
  const c = cv.getContext('2d'), g = geo(), r = dice(23); c.setTransform(k, 0, 0, k, -B.x * k, -B.y * k);
  c.save(); c.clip(g.bihPath); c.fillStyle = '#f7e3a0'; c.fillRect(B.x, B.y, B.w, B.h); c.lineWidth = 1.3;
  for (let i = 0; i < 360; i++) { const x = B.x + r() * B.w, y = B.y + r() * B.h, s = SEASON[seasonAt(towns, x + (r() - 0.5) * 80, y + (r() - 0.5) * 80)], d = blob(r, x, y, 30 + r() * 42, 0.22), a = 0.36 + r() * 0.24; c.globalAlpha = a; c.fillStyle = s.land[Math.floor(r() * s.land.length)]; c.fill(d); if (i % 3 === 0) { c.globalAlpha = 0.13; c.strokeStyle = s.rim; c.stroke(d); } }
  c.globalAlpha = 1; c.fillStyle = mottle(c, [255, 253, 244], 0, 0.34); c.fillRect(B.x, B.y, B.w, B.h);
  for (let i = 0; i < 520; i++) { const x = B.x + r() * B.w, y = B.y + r() * B.h, s = SEASON[seasonAt(towns, x, y)], q = 2.2 + r() * 2.4; if (noise(x / 52, y / 52) < 0.47) continue; for (let n = 0; n < 3; n++) { c.globalAlpha = 0.3 + r() * 0.34; c.fillStyle = s.tree; c.fill(blob(r, x + (r() - 0.5) * 13, y + (r() - 0.5) * 6, q, 0.2, 7)); } }
  for (const [w, a] of [[24, 0.1], [12, 0.13], [5, 0.2]]) { c.globalAlpha = a; c.lineWidth = w; c.strokeStyle = '#a8641c'; c.stroke(g.bihPath); }      // (paint gathers at its edge as it dries)
  c.globalAlpha = 1; c.restore(); lines(c, true, towns); outline(c);
  return { cv, B, k };
}
// how far a town's paint has run: a ragged pool, and a few drops flung out round it
function pool(t, R, seed, drops) {
  const r = dice(seed * 31 + 3), p = new Path2D(), n = 9; p.addPath(blob(r, t.rx, t.ry, R * 0.74, 0.1, 13));
  for (let i = 0; i < n; i++) { const a = ((i + r() * 0.7) / n) * 6.283, d = R * (0.44 + r() * 0.16); p.addPath(blob(r, t.rx + Math.cos(a) * d, t.ry + Math.sin(a) * d, R * (0.36 + r() * 0.16), 0.14, 11)); }
  if (drops) for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = R * (1.03 + r() * 0.2) + 5; p.addPath(blob(r, t.rx + Math.cos(a) * d, t.ry + Math.sin(a) * d, 1.6 + r() * 4.2, 0.16, 7)); }
  return p;
}

// Paints the sheet. cam: { x, y (the map units at its top left corner), u (px per unit), w, h (px), px (canvas pixels per px), bleed (no paper margin) };
// towns: [{ rx, ry (its place), season, r (how far its paint reaches, 0: none) }]; whole: every town is finished, so all of it is painted.
// Returns what the page needs later: the context, units() to draw in map units, spread(i, r, last) to let a town's paint run
// further, and done() to give back the memory of the painting when nothing more will be painted.
export function paintGround(cv, cam, towns, whole) {
  const c = cv.getContext('2d'), k = cam.u * cam.px, g = geo(), r = dice(77), W = cam.w / cam.u, H = cam.h / cam.u, X = cam.x, Y = cam.y;
  cv.width = Math.round(cam.w * cam.px); cv.height = Math.round(cam.h * cam.px);
  const units = () => c.setTransform(k, 0, 0, k, -X * k, -Y * k); units();
  c.fillStyle = PAPER; c.fillRect(X, Y, W, H);
  // the painted part ends in the strokes of a broad brush and leaves the paper bare round it (not on a phone, where the picture runs off the screen)
  if (!cam.bleed) { c.save(); c.clip(brushEdge(X, Y, W, H, cam.u)); }
  c.fillStyle = LAND; c.fillRect(X, Y, W, H);
  // the sea: long strokes of thin blue, one over the other
  c.save(); c.clip(g.sea); c.fillStyle = '#d3e7ec'; c.fillRect(X, Y, W, H);
  for (let y = Math.max(Y, -60), i = 0; y < Y + H + 30; y += 15 + r() * 9, i++) { const x0 = X - 20 + r() * 120, x1 = x0 + 260 + r() * 700, h = 11 + r() * 13, t = [], b = []; for (let q = 0; q <= 9; q++) { const x = x0 + ((x1 - x0) * q) / 9; t.push([x, y + (r() - 0.5) * 4]); b.unshift([x, y + h + (r() - 0.5) * 5]); } c.globalAlpha = 0.2 + r() * 0.24; c.fillStyle = ['#a8d0de', '#b9dbe6', '#9cc9da', '#c3e0e4'][i % 4]; c.fill(new Path2D(smoothPath([...t, ...b]))); }
  c.globalAlpha = 1; c.fillStyle = mottle(c, [255, 255, 255], 0, 0.42); c.fillRect(X, Y, W, H);
  c.lineJoin = 'round'; for (const n of g.near) { c.strokeStyle = '#5b9fb8'; for (const [w, a] of [[34, 0.1], [18, 0.14], [8, 0.2]]) { c.globalAlpha = a; c.lineWidth = w; c.stroke(n.path); } }      // (deeper along the coast)
  c.globalAlpha = 1; c.lineCap = 'round'; c.strokeStyle = '#3b352f'; c.lineWidth = 1.1;      // (short strokes of the pen away from every shore)
  for (const n of g.near) for (const q of n.rings) for (let i = 0; i < q.length; i += 1) { const [x, y] = q[i]; if (x < X - 40 || x > X + W || y < Y || y > Y + H + 40) continue; const l = 9 + r() * 17; c.globalAlpha = 0.12 + r() * 0.16; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.86, y + l * 0.5); c.moveTo(x, y); c.lineTo(x + l * 0.5, y - l * 0.29); c.stroke(); }
  c.globalAlpha = 1; c.restore();
  // the lands around, left almost bare
  for (const n of g.near) { c.fillStyle = LAND; c.fill(n.path); c.fillStyle = mottle(c, [206, 190, 156], 0, 0.24); c.fill(n.path); }
  for (const n of g.near) for (const q of n.rings) inked(c, q, 1.9, '#8f8574', 5, 0.45);
  // the country, first as a sketch
  c.fillStyle = SAND; c.fill(g.bihPath); c.fillStyle = mottle(c, [236, 208, 152], 0.03, 0.46); c.fill(g.bihPath);
  c.save(); c.clip(g.bihPath); c.strokeStyle = '#d9a860'; for (const [w, a] of [[30, 0.12], [16, 0.14]]) { c.globalAlpha = a; c.lineWidth = w; c.stroke(g.bihPath); } c.restore(); c.globalAlpha = 1;
  lines(c, null, towns); outline(c);
  // then its painted parts: first every pool with the darker rim where it dried, then their insides once more, so pools that met have no rims between them
  let paint = painting(cam, towns);
  const pour = (t, R, i, rim, drops = rim) => { c.save(); c.clip(pool(t, R, i + 1, drops)); c.drawImage(paint.cv, paint.B.x, paint.B.y, paint.cv.width / paint.k, paint.cv.height / paint.k); if (rim) { c.clip(g.bihPath); c.strokeStyle = SEASON[t.season].rim; c.lineWidth = 9; c.globalAlpha = 0.26; c.stroke(pool(t, R, i + 1)); c.lineWidth = 4; c.globalAlpha = 0.34; c.stroke(pool(t, R, i + 1)); } c.restore(); };
  if (whole) c.drawImage(paint.cv, paint.B.x, paint.B.y, paint.cv.width / paint.k, paint.cv.height / paint.k);
  else { towns.forEach((t, i) => t.r && pour(t, t.r, i, true)); towns.forEach((t, i) => t.r && pour(t, t.r - 3, i)); }
  if (!cam.bleed) c.restore();
  return { ctx: c, units,
    spread(i, R, last) { if (!paint) return; const t = towns[i]; units(); pour(t, R, i, true, last); pour(t, R - 3, i); towns.forEach((o, j) => { if (o !== t && o.r && Math.hypot(o.rx - t.rx, o.ry - t.ry) < o.r + R) pour(o, o.r - 3, j); }); },
    done() { if (paint) { paint.cv.width = 0; paint = null; } } };
}

// the edge of the painted part: the ends of broad strokes left and right, a gentle line above and below
function brushEdge(X, Y, W, H, u) {
  const r = dice(4), m = 15 / u, t = 26 / u, pts = [], rows = Math.max(6, Math.round((H * u) / 30));
  for (let i = 0; i <= 16; i++) pts.push([X + m * 2 + ((W - m * 4) * i) / 16, Y + m + r() * 9 / u]);
  for (let i = 0; i < rows; i++) { const y = Y + m + ((H - 2 * m) * (i + 0.5)) / rows, x = X + W - m - r() * t; pts.push([x, y - (8 / u)], [x + (r() * 5) / u, y + 8 / u]); }
  for (let i = 16; i >= 0; i--) pts.push([X + m * 2 + ((W - m * 4) * i) / 16, Y + H - m - r() * 9 / u]);
  for (let i = rows - 1; i >= 0; i--) { const y = Y + m + ((H - 2 * m) * (i + 0.5)) / rows, x = X + m + r() * t; pts.push([x, y + 8 / u], [x - (r() * 5) / u, y - 8 / u]); }
  return new Path2D(smoothPath(pts));
}
