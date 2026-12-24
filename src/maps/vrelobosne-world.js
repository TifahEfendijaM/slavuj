// Vrelo Bosne (autumn): the springs of the river Bosna at the foot of Igman, near Ilidža. In the west the park: the great
// spring under the rock, its pond, the lake with two islands and wooden footbridges, the west pond with reeds, a brook from
// a little spring, the restaurant with its terrace over the water, the weir where the lake spills into the young river. From
// the park's gate the Velika aleja runs dead straight east under its plane trees (z = AZ), with lamps, benches, villas and a
// fijaker that drives its round once the town is alive, to the fountain, hotel and pavilion of Ilidža's spa park. South of it
// the Bosna flows away under the Roman bridge. Igman rises wooded in the north. x runs east, z south.
import { town, THREE, PAT, V, G, PAL, dynMesh, mat4, hipRoofGeo, gableRoofGeo, archBayGeo } from './townkit.js';
import * as small from './small.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, paintGeo, washMat, addHull, tag } from '../paper.js';
import { beast, moving } from '../fauna.js';
import { GY, WY, RY, WEIR_X, LAKE, WEST, ISLE, ISLET, BROOK, field, banks, within, surface } from './vrelobosne-water.js';

export { GY, WY, RY, surface };
export const AZ = 30, AX0 = 0, AX1 = 186;      // the avenue: its line, and the middles of the round places at its two ends
// the finale: the bird's way from the lily ([seconds, x, y, z]) and what the camera does meanwhile ([t0, t1, from, to, lookFrom, lookTo]). They stand here
// so that nothing is planted in their way
export const FLIGHT = [[2.5, -74, 13, -8], [5.5, -86, 6, -17], [8.5, -97, 9, -38], [11.5, -86, 5.5, -50], [14.2, -66, 13, -30], [16.5, -54, 6, -6], [18.8, -40, 5, 5], [21.2, -27, 7, 24], [23.6, 8, 5, AZ], [26.5, 66, 4.2, AZ]];
export const SHOTS = [
  [0, 7, [-44, 20, 40], [-50, 15, 36], [-70, 12, 0], [-84, 4, -14]],      // the lake, its island and bridges
  [7, 13.4, [-116, 9, -22], [-104, 7, -26], [-92, 6, -50], [-88, 3, -58]],      // the springs under the rock
  [13.4, 19, [-30, 9, -12], [-26, 7, 0], [-58, 2, -4], [-44, 1, 6]],      // swans, the weir
  [19, 22.4, [-52, 8, 44], [-40, 6, 46], [-36, 3, 26], [-20, 3, 30]],      // out through the gate
  [22.4, 26.5, [4, 3.4, AZ + 0.6], [12, 3.6, AZ - 0.4], [40, 4, AZ], [90, 4.4, AZ]],      // down the avenue
];
const sat = (x) => Math.min(1, Math.max(0, x)), step = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// a thin round stick from p to q; several shapes joined into one piece; an outline cut out of a board
const stick = (p, q, r, r2 = r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r2)); };
const one = (...list) => mergeGeometries(list.map(([g, m]) => { const x = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal') x.deleteAttribute(n); return x; }));
const cut = (list, depth) => { const s = new THREE.Shape(); list.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); };
// a bar from p to q, w wide and h high (level bars keep their upright side upright)
const beam = (p, q, w, h) => { const d = V(...q).sub(V(...p)), L = d.length(); return mat4((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(d.x, d.z), -Math.atan2(d.y, Math.hypot(d.x, d.z)), 0, [w, h, L]); };
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
// only the upper face of a flat shape (what lies under it is never seen): for leaves, of which there are many
const face = (g, ax) => { const x = g.index ? g.toNonIndexed() : g, P = x.attributes.position, N = x.attributes.normal, p = []; for (let i = 0; i < P.count; i += 3) if (N.getComponent(i, ax) > 0.9) for (let j = 0; j < 3; j++) p.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q; };
const MAPLE1 = face(small.MAPLE, 1), LEAF1 = face(small.LEAF, 1), TWIG = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), LUMP = new THREE.SphereGeometry(1, 8, 6), CLOD = new THREE.SphereGeometry(1, 6, 4);
// One skin over several round lumps ([x, y, z, rx, ry, rz], the first round the middle): as far out from the middle as the farthest of them reaches. A crown
// of five balls was five things for the bird, each inside the next, and it could come to stand on one of them within another; this is one thing
const blob = (lumps, n = 12, m = 8) => { const g = new THREE.SphereGeometry(1, n, m), P = g.attributes.position, d = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).normalize(); let best = 0.05;
    for (const [cx, cy, cz, rx, ry, rz] of lumps) { const ax = d.x / rx, ay = d.y / ry, az = d.z / rz, bx = cx / rx, by = cy / ry, bz = cz / rz, a = ax * ax + ay * ay + az * az, bb = ax * bx + ay * by + az * bz, disc = bb * bb - a * (bx * bx + by * by + bz * bz - 1); if (disc >= 0) best = Math.max(best, (bb + Math.sqrt(disc)) / a); }
    P.setXYZ(i, d.x * best, d.y * best, d.z * best); }
  g.computeVertexNormals(); return g; };
const balls = (l) => l.map(([x, y, z, k]) => [x, y, z, k, k * 0.8, k]);
const CROWNS = [[[0, 0, 0, 1], [0.62, -0.2, 0.12, 0.7], [-0.56, -0.12, 0.3, 0.72], [0.08, -0.16, -0.64, 0.7], [0.04, 0.44, 0.04, 0.64]], [[0, 0, 0, 1], [0.6, -0.1, -0.2, 0.72], [-0.5, -0.24, -0.34, 0.7], [-0.1, -0.14, 0.64, 0.72], [-0.1, 0.4, 0.1, 0.66]], [[0, 0, 0, 0.96], [0.5, 0.1, 0.4, 0.66], [-0.62, -0.2, 0.0, 0.7], [0.2, -0.2, -0.6, 0.7], [0.0, 0.5, -0.1, 0.6]]].map((l) => blob(balls(l)));
const LIPA_CROWN = blob(balls([[0, -0.1, 0, 1.0], [0.4, -0.34, 0.2, 0.72], [-0.42, -0.3, -0.16, 0.72], [0.0, 0.52, 0, 0.72], [0.0, 0.98, 0, 0.42]])), BUSH = blob([[0, 0, 0, 0.8, 0.64, 0.8], [0.55, -0.1, 0.38, 0.56, 0.46, 0.56], [-0.6, -0.08, -0.16, 0.6, 0.5, 0.6]], 10, 6);
// a slab of land (or of water) with the outline `ring` ([x, z]) and holes in it, its top at y = 0, `deep` thick
const slab = (ring, holes, deep) => { const s = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, z)))); return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).rotateX(Math.PI / 2); };
// a ribbon lying on the ground along a line of [x, z], `w` wide (a path, a road)
const ribbon = (way, w, closed = false) => {
  const c = new THREE.CatmullRomCurve3(way.map(([x, z]) => V(x, 0, z)), closed, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / 1.2)), p = [], ix = [];
  for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), t = c.getTangentAt(i / n), l = Math.hypot(t.x, t.z) || 1, ww = typeof w === 'function' ? w(i / n) : w; p.push(q.x - t.z / l * ww / 2, 0, q.z + t.x / l * ww / 2, q.x + t.z / l * ww / 2, 0, q.z - t.x / l * ww / 2); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; g.computeVertexNormals(); }
  return g;
};

// ---- Igman: where its foot runs, how high its rock face is there, and how the slope rises behind (t: metres in from the foot) ----
export const footZ = (x) => -64 - Math.max(0, x + 26) * 0.92 + Math.max(0, -152 - x) * 0.7;
const cliffH = (x) => 12.5 * step(-134, -122, x) * (1 - step(-50, -38, x));
const wave = (x, t) => Math.sin(x * 0.023 + 1.3) * Math.cos(t * 0.021 + x * 0.008) + 0.6 * Math.sin(x * 0.051 + t * 0.034);
const TS = [0, 1.6, 6, 13, 23, 37, 55, 77, 103, 135, 172, 214, 262, 320, 400], XS0 = -440, XS1 = 440, XN = 74;
const rise = (x, t) => (t <= 0 ? -1.1 : cliffH(x) * sat(t / 1.6) + 94 * (1 - Math.exp(-t / 112)) * (0.86 + 0.14 * Math.cos(x / 150)) + 9 * wave(x, t) * sat(t / 45));
// how high the slope really is at (x, t): between the corners of its drawing, as it is drawn
const slopeY = (x, t) => {
  const fx = sat((x - XS0) / (XS1 - XS0)) * XN, i = Math.min(XN - 1, Math.floor(fx)), u = fx - i; let j = 0; while (j < TS.length - 2 && TS[j + 1] < t) j++;
  const v = sat((t - TS[j]) / (TS[j + 1] - TS[j])), xa = XS0 + i * (XS1 - XS0) / XN, xb = XS0 + (i + 1) * (XS1 - XS0) / XN, a = rise(xa, TS[j]), b = rise(xb, TS[j]), c = rise(xb, TS[j + 1]), d = rise(xa, TS[j + 1]);
  return GY + (u + v <= 1 ? a + (b - a) * u + (d - a) * v : c + (d - c) * (1 - u) + (b - c) * (1 - v));
};
const MOUNT = (() => {
  const p = [], ix = [], W = XN + 1;
  for (let j = 0; j < TS.length; j++) for (let i = 0; i <= XN; i++) { const x = XS0 + i * (XS1 - XS0) / XN; p.push(x, GY + rise(x, TS[j]), footZ(x) - TS[j]); }
  for (let j = 0; j < TS.length - 1; j++) for (let i = 0; i < XN; i++) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; ix.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
})();

export function buildVreloBosneWorld(scene) {
  const k = town(scene, {
    seed: 1892, sun: [0.42, 0.4, 0.82], water: [0.5, 0.86],
    light: { shadow: [0.55, 0.53, 0.64], glow: [1.0, 0.84, 0.56], tint: [1.07, 0.98, 0.87], skyGlow: [0.98, 0.9, 0.74] },
    sky: ['#c6dbe6', '#94bcd2'], clouds: [[-190, 96, -210, 10], [60, 104, -250, 11], [230, 92, -120, 9], [250, 84, 120, 8], [-40, 90, 230, 9], [-240, 86, 90, 8]],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { STONE, STONE_D } = PAL;
  // the colours of autumn: gold, ochre, orange, russet, and the green that is still left
  const AUT = [['#e3aa35', '#a8731a'], ['#d97f2c', '#9a4c14'], ['#cfa63e', '#93761e'], ['#b9b04c', '#857f2a'], ['#d2602c', '#96391a'], ['#e6c04e', '#b08a22'], ['#a9a24a', '#6f6c28'], ['#c24a2a', '#84260f']];
  const GRASS = { tag: 'park', col: '#a5ad5e', bleed: '#788238', pat: PAT.grass };
  k.bigTags('jezero', 'vrelo', 'rijeka', 'planina', 'suma', 'stijena', 'aleja', 'staza', 'magla');
  k.lateTags('fenjer', 'klupa', 'platan', 'trska', 'lisce');
  const leafEmitters = [], animals = [];

  // ==================== THE LAND AND THE WATER ====================
  const rings = banks(), isles = rings.filter((r) => rings.some((m) => m !== r && within(r[0], m))), shores = rings.filter((r) => !isles.includes(r));
  A(slab([[-750, -750], [750, -750], [750, 750], [-750, 750]], shores, 2.4), 0, GY, 0, { ...GRASS, ink: true, edge: 50 });      // (as far as the eye reaches, with the ponds and the river cut out of it)
  isles.forEach((r) => A(slab(r, [], 2.4), 0, GY, 0, { tag: 'ostrvo', col: '#9fae5a', bleed: '#70823a', pat: PAT.grass, edge: 50, orb: 'ostrvo' }));
  // the water, each under its own banks. The brook lies a finger above the springs' pond, and that above the lake, so each shows in its own bed alone
  const WATER = { pat: PAT.water, hatch: 0, water: true, ink: false };
  box(127, 1, 108, -104.5, WY - 0.56, -18, { ...WATER, tag: 'jezero', col: '#58b09a', bleed: '#2f8474' });
  box(66, 1, 41, -95, WY - 0.53, -53.5, { ...WATER, tag: 'vrelo', col: '#5fbfae', bleed: '#2f8f84' });
  A(ribbon(BROOK.slice(0, -1).map(([x, z]) => [x, z]), 4.6), 0, WY, 0, { ...WATER, tag: 'potok', col: '#6cc0b4', bleed: '#3a9086', air: true, solid: true });
  box(390, 1, 150, WEIR_X + 195, RY - 0.5, 60, { ...WATER, tag: 'rijeka', col: '#5aa99a', bleed: '#2f7f74' });

  // ==================== IGMAN ====================
  A(MOUNT, 0, 0, 0, { tag: 'planina', col: '#a8844a', bleed: '#74562a', pat: PAT.grass, ink: false, hull: false });
  // the rock face over the springs ('stijena'): grey limestone in great blocks with cracks between them, in beds that step back as they rise;
  // its top lies back into the slope. Each corner has its own grey: paler where a block stands out, dark in the cracks, stained near the water
  {
    const Q = rng(77), q = (lo, hi) => lo + Q() * (hi - lo), ROWS = 6, X0 = -138, DX = 2.0, N = 52, at = [], p = [], tint = [], dark = [], c = new THREE.Color(), LIGHT = new THREE.Color('#d6d1c4'), DEEP = new THREE.Color('#7f7b70'), RUST = new THREE.Color('#b9a17c');
    let left = 0, out = 0, hk = 1, tone = 0.5;
    for (let i = 0; i <= N; i++) {
      const crack = left-- <= 0; if (crack) { left = Math.floor(q(2, 5)); out = q(-0.9, 1.3); hk = q(0.8, 1.16); tone = q(0.15, 0.9); }
      const x = X0 + i * DX, H = (cliffH(x) + 0.5) * (crack ? hk * 0.88 : hk), col = [];
      for (let r = 0; r <= ROWS + 1; r++) {
        const u = Math.min(1, r / ROWS), cap = r > ROWS, bed = r % 2 ? 0.7 : 0, k = Math.min(1, cliffH(x) / 6);
        col.push([x + (r && !cap ? q(-0.45, 0.45) : 0), GY - 1.6 + (H + 1.9) * u + (cap ? 0.4 : 0) + (r && r < ROWS ? q(-0.3, 0.3) : 0),
          footZ(x) + (cap ? -3.6 : 2.4 * (1 - u) ** 1.2 + (bed * (1 - u) + (crack ? -1.5 : out) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.15))) + (r ? q(-0.4, 0.4) : 0)) * k - 1.0 * u),
          crack ? 0.05 : Math.min(1, tone + (bed ? 0.12 : -0.1) + q(-0.12, 0.12)) * (0.55 + 0.45 * Math.min(1, u * 2.4)), r > 1 && Q() < 0.16 ? 1 : 0]);
      }
      at.push(col);
    }
    const put = (...vs) => { for (const [x, y, z, t, rust] of vs) { p.push(x, y, z); c.copy(DEEP).lerp(LIGHT, t); if (rust) c.lerp(RUST, 0.6); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.66); dark.push(c.r, c.g, c.b); } };
    for (let i = 0; i < N; i++) for (let r = 0; r <= ROWS; r++) { const a = at[i][r], e = at[i + 1][r], f = at[i + 1][r + 1], d = at[i][r + 1]; if ((i + r) % 2) put(a, e, d, e, f, d); else put(a, e, f, a, f, d); }
    const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', p], ['tint', tint], ['dark', dark]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals();
    A(g, 0, 0, 0, { tag: 'stijena', edge: 32, orb: 'stijena', hatch: 0.8 });
    b.object(() => { for (const [x, z, s, ry] of [[-121, -56.6, 1.5, 0.4], [-116.6, -58.0, 1.0, 1.9], [-63.5, -57.6, 1.3, 2.6], [-58.6, -57.0, 0.9, 0.7], [-53, -58.4, 1.6, 1.2], [-126.5, -55.8, 1.1, 3.0]]) A(G.ICO0, x, GY + 0.4 * s, z, { tag: 'stijena', col: '#c9c4b6', bleed: '#8d897c', edge: 20, orb: 'stijena' }, ry, 0.2, 0.1, [1.5 * s, 1.0 * s, 1.2 * s]); });
  }
  // the forest on the mountain ('suma'): golden beeches and oaks, dark firs among them; thick, crown beside crown
  b.object(() => {
    const Q = rng(4242), q = (lo, hi) => lo + Q() * (hi - lo), used = [];
    for (let i = 0; i < 3000; i++) {
      const x = q(-310, 310), t = 4 + Q() ** 1.2 * 250, z = footZ(x) - t, far = t > 36 || Math.hypot(x, z) > 244, s = q(0.9, 1.3) * (far ? 1.45 : 1), gap = (far ? 5.6 : 4.6) * s;
      if ((cliffH(x) > 1 && t < 6.5) || used.some(([X, Z, g]) => Math.abs(X - x) < 12 && Math.hypot(X - x, Z - z) < (g + gap) / 2)) continue;
      used.push([x, z, gap]);
      const y = slopeY(x, t), fir = Q() < 0.22, [c1, c2] = AUT[Math.floor(Q() * AUT.length)];
      const M = { tag: 'suma', col: fir ? '#3f6a48' : c1, bleed: fir ? '#274a30' : c2, hull: !far || used.length % 3 === 0, ink: false, sway: far ? 0 : 0.1, solid: y < 110, wall: true };      // (crown stands in crown here: the bird flies round them and comes down between them)
      if (!far) A(G.CYL, x, y + 0.9 * s, z, { tag: 'suma', col: '#5a4030', bleed: '#3b2617' }, 0, 0, 0, [0.3 * s, 4.2 * s, 0.3 * s]);
      if (fir) A(G.CONE8, x, y + (far ? 4 : 5.9) * s, z, M, q(0, 3), 0, 0, [2.6 * s, (far ? 10 : 11) * s, 2.6 * s]);
      else A(far ? G.ICO0 : LUMP, x, y + (far ? 2.4 : 4.6) * s, z, M, q(0, 3), 0, 0, [3.7 * s, (far ? 3.6 : 3.2) * s, 3.7 * s]);
      if (!far && t < 24 && used.length % 3 === 0) leafEmitters.push({ x, y: y + 5.6 * s, z, r: 3 * s });
    }
  });
  // far hills round the plain of Sarajevo, pale in the haze
  k.hills([[420, 250, 260, 70, 200, -4], [520, -40, 220, 60, 260, -4], [120, 520, 300, 50, 180, -4], [-300, 480, 320, 64, 200, -4], [-560, 160, 240, 90, 300, -4], [352, 104, 40, 16, 34, -3]], ['#b9b48a', '#8a875e']);

  // ==================== PATHS ('staza') ====================
  const PATH = { tag: 'staza', col: '#e0d2aa', bleed: '#ab9c70', pat: PAT.cobble, ps: 0.32, solid: false, air: true, hull: false, edge: 80 };
  const way = (pts, w = 2.2, m = PATH, y = 0.03) => { A(ribbon(pts, w), 0, GY + y, 0, m); if (import.meta.env.DEV) for (const [x, z] of pts) if (field(x, z) < 0.8 && m === PATH) console.warn('path in the water', x, z, field(x, z)); };
  const WAYS = {
    gateE: [[-9.4, AZ], [-20.0, AZ]], gateW: [[-31.2, AZ], [-38, AZ], [-45, 30.5]],
    south: [[-45, 30.5], [-52, 33.8], [-62, 35.2], [-76, 34.4], [-84.5, 30.4], [-87, 25], [-87, 19.5]],
    west: [[-87, 25], [-95, 27], [-106, 23], [-112.5, 13.6], [-114, 5], [-114, 0.3]],
    north: [[-114, -6.3], [-113.5, -14], [-108, -23.5], [-98, -27.8], [-87, -27.2], [-78, -28.2], [-73.2, -28.5]], northB: [[-87, -27.2], [-87, -22.4]],
    east: [[-64.9, -28.5], [-58, -27.4], [-51, -23.8], [-46.2, -21]], east2: [[-41.9, -21], [-38.8, -15.5], [-36, -6], [-32.2, 1.4], [-27.0, 7.6], [-25.1, 13.8]], east3: [[-34.4, 17.9], [-38.6, 22.4], [-42.4, 27.4], [-45, 30.5]],
    isle: [[-87, -10.4], [-86.2, -3.6], [-87.5, 3.6], [-87, 10.4]],
    spurW: [[-98, -27.8], [-106, -32.6], [-112.5, -40], [-114.4, -46.5]], spurE: [[-58, -27.4], [-59.6, -34.6], [-63.6, -41.5]],
    pond: [[-114, 5], [-120.5, 16], [-132, 19.2], [-146, 15.6], [-154, 4.4], [-153.4, -8], [-145.4, -17.8], [-131, -19], [-120.4, -15.6], [-113.5, -14]],
    roman: [[96, AZ + 4.6], [95, 50], [96.6, 62], [96, 69.6]], roman2: [[96, 106.4], [98, 116], [107, 130]], pav: [[AX1, AZ + 9.6], [AX1 + 0.5, 46], [AX1, 53.2]],
  };
  for (const [n, pts] of Object.entries(WAYS)) way(pts, n.startsWith('gate') ? 3 : 2.2);

  // ==================== THE WOODEN FOOTBRIDGES ('mostic') ====================
  // from (ax, az) to (bx, bz): planks on two beams, humped by `rise`, a railing with a handrail on both sides, piles in the water under a long one
  const WOODS = [['#a8743f', '#70481f'], ['#9a6a3a', '#66421c'], ['#b07e48', '#784f24']];
  const footbridge = (ax, az, bx, bz, w, rise, o = {}) => b.object(() => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.round(L / 0.9)), y0 = o.y ?? 0.14, yAt = (v) => y0 + rise * (1 - (2 * v / L) ** 2), t = o.tag || 'mostic', OR = o.orb === false ? {} : { orb: 'mostic' };
    b.push(mat4((ax + bx) / 2, GY, (az + bz) / 2, Math.atan2(bx - ax, bz - az)));
    for (let i = 0; i < n; i++) { const v0 = -L / 2 + i * L / n, v1 = v0 + L / n, ya = yAt(v0), yb = yAt(v1), [c, d] = WOODS[i % 3]; box(w, 0.1, Math.hypot(L / n, yb - ya) + 0.02, 0, (ya + yb) / 2 - 0.05, (v0 + v1) / 2, { tag: t, col: c, bleed: d, ...OR, ink: i % 2 === 0 }, 0, -Math.atan2(yb - ya, L / n), 0); }
    for (const sx of [-1, 1]) {
      const m = 6, D = { tag: t, col: '#6f4a28', bleed: '#452b14' };
      for (let i = 0; i < m; i++) { const v0 = -L / 2 + i * L / m, v1 = v0 + L / m, ya = yAt(v0), yb = yAt(v1), a = -Math.atan2(yb - ya, L / m), len = Math.hypot(L / m, yb - ya) + 0.04; box(0.16, 0.24, len, sx * (w / 2 - 0.22), (ya + yb) / 2 - 0.22, (v0 + v1) / 2, { ...D, solid: false }, 0, a, 0); box(0.14, 0.09, len, sx * (w / 2 - 0.07), (ya + yb) / 2 + 0.98, (v0 + v1) / 2, { ...D, ...OR }, 0, a, 0); box(0.05, 0.07, len, sx * (w / 2 - 0.07), (ya + yb) / 2 + 0.52, (v0 + v1) / 2, { ...D, solid: false }, 0, a, 0); b.block(G.BOX, mat4(sx * (w / 2 - 0.07), (ya + yb) / 2 + 0.47, (v0 + v1) / 2, 0, a, 0, [0.06, 0.92, len]), { wall: true, tag: t }); }
      for (let i = 0; i <= m; i++) { const v = -L / 2 + i * L / m; box(0.11, 1.08, 0.11, sx * (w / 2 - 0.07), yAt(v) + 0.46, v, { ...D, wall: true }); }
    }
    for (const v of o.piles || []) for (const sx of [-1, 1]) A(G.CYL, sx * (w / 2 - 0.3), yAt(v) / 2 - 1.1, v, { tag: t, col: '#5f4028', bleed: '#3b2616' }, 0, 0, 0, [0.11, yAt(v) + 2.2, 0.11]);
    b.pop();
  });
  footbridge(-87, -22.4, -87, -10.2, 2.1, 0.62, { piles: [-2.1, 2.1] });      // lake shore -> island (the word's)
  footbridge(-87, 10.2, -87, 19.5, 2.1, 0.5, { piles: [0] });      // island -> south shore
  footbridge(-73.2, -28.5, -64.9, -28.5, 2.0, 0.3, { piles: [0] });      // over the channel from the springs
  footbridge(-114, -6.3, -114, 0.3, 2.0, 0.26);      // over the channel to the west pond
  footbridge(-25.1, 13.9, -34.4, 17.9, 2.1, 0.34, { piles: [-1.8, 1.8] });      // over the young river below the weir
  footbridge(-31.3, AZ, -19.9, AZ, 3.2, 0.3, { piles: [-2.2, 2.2] });      // the way in from the avenue
  b.object(() => { box(4.4, 0.1, 1.1, -44.05, GY + 0.1, -21, { tag: 'mostic', col: '#a8743f', bleed: '#70481f', pat: PAT.planks, ps: 3 }, 0.1); for (const s of [-1, 1]) box(4.4, 0.16, 0.12, -44.05, GY + 0.0, -21 + s * 0.4, { tag: 'mostic', col: '#6f4a28', bleed: '#452b14', solid: false }, 0.1); });      // a plank over the brook

  // ==================== THE WEIR ('slap') ====================
  const LIPX = WEIR_X + 1.15;
  b.object(() => {
    for (let i = 0; i < 9; i++) box(1.25, 1.6, 1.08, WEIR_X + 0.52, WY - 0.9 - (i % 2) * 0.03, -0.9 + i * 1.08, { tag: 'props', col: STONE_D[0], bleed: STONE_D[1], pat: PAT.blocks, ps: 0.8 });      // the stone sill, its top just under the lake's water
    for (const z of [-1.7, 9.0]) A(G.ICO0, WEIR_X + 0.4, GY + 0.05, z, { tag: 'props', col: STONE[0], bleed: STONE[1], edge: 20 }, z, 0.2, 0, [1.1, 0.7, 0.9]);
  });
  b.object(() => {
    const F = { tag: 'slap', col: '#eaf8f6', bleed: '#9fd6d2', pat: PAT.fall, ps: 1.4, hatch: 0, solid: false, ink: false, shadow: false }, R0 = WY - 0.055 - RY;
    box(1.5, 0.05, 8.5, WEIR_X + 0.42, WY - 0.08, 3.8, { ...F, pat: PAT.water, col: '#8fd6c8', bleed: '#4fa898' });      // the smooth lip over the sill
    A(new THREE.CylinderGeometry(R0, R0, 8.5, 8, 1, true, Math.PI * 0.5, Math.PI * 0.5).rotateX(Math.PI / 2), LIPX, RY, 3.8, F);      // the falling sheet, bowed out
    for (let i = 0; i < 12; i++) A(CLOD, LIPX + R0 + 0.12 + (i % 3) * 0.2, RY + 0.04, -0.1 + i * 0.72, { ...F, col: '#fbfffe', bleed: '#cfeeea', pat: 0, hull: i % 3 === 0, sway: 10.05 }, i, 0, 0, [0.36 + (i % 2) * 0.12, 0.2, 0.42]);      // foam where it lands
  });

  // ==================== THE RESTAURANT ('restoran') AND ITS TERRACE ('terasa') ====================
  const RX = -67, RZ = 26.7, DECK = GY + 0.5;
  b.object(() => {
    const OR = { orb: 'restoran' }, T = { tag: 'restoran', ...OR }, LOG = { ...T, col: '#9a6a3c', bleed: '#623f1e', pat: PAT.planks, ps: 1.6 }, DK = { tag: 'restoran', col: '#3b2c22', bleed: '#231913', solid: false }, WH = { tag: 'restoran', col: '#f4eedd', bleed: '#cfc6ae', solid: false };
    box(16.4, 0.9, 8.6, RX, GY + 0.4, RZ, { ...T, col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.6 });
    box(16, 3.0, 8.2, RX, GY + 2.35, RZ, LOG);
    A(gableRoofGeo(18.4, 11.4, 3.6), RX, GY + 3.85, RZ, { ...T, col: '#6f4c36', bleed: '#422a1c', pat: PAT.roof, ps: 1.3 });
    box(1.0, 2.6, 1.0, RX + 4.6, GY + 6.6, RZ + 1.6, { ...T, col: STONE_D[0], bleed: STONE_D[1], pat: PAT.blocks, ps: 1.2 }); box(1.3, 0.2, 1.3, RX + 4.6, GY + 7.95, RZ + 1.6, { ...T, col: STONE[0], bleed: STONE[1] });
    for (const [ox, w] of [[-6, 1.5], [-3.2, 1.5], [3.2, 1.5], [6, 1.5]]) for (const sz of [-1, 1]) { box(w + 0.24, 1.5, 0.1, RX + ox, GY + 2.5, RZ + sz * 4.12, WH); box(w, 1.26, 0.12, RX + ox, GY + 2.5, RZ + sz * 4.13, DK); box(w + 0.5, 0.3, 0.34, RX + ox, GY + 1.6, RZ + sz * 4.26, { tag: 'restoran', col: '#7a4a2a', bleed: '#4c2c16', solid: false }); for (let i = 0; i < 5; i++) A(CLOD, RX + ox - 0.72 + i * 0.36, GY + 1.86, RZ + sz * 4.28, { tag: 'restoran', col: ['#d8442c', '#e8a23a', '#c8306a'][i % 3], bleed: '#7a1f14', solid: false, ink: false }, i, 0, 0, [0.2, 0.17, 0.17]); }
    for (const sz of [-1, 1]) { box(1.9, 2.5, 0.1, RX, GY + 2.1, RZ + sz * 4.12, WH); box(1.6, 2.3, 0.12, RX, GY + 2.05, RZ + sz * 4.13, { ...DK, col: '#5a3a22', bleed: '#38220f' }); }
    for (const s of [-1, 1]) for (const oz of [-2, 2]) { box(0.1, 1.5, 1.5, RX + s * 8.02, GY + 2.5, RZ + oz, WH); box(0.12, 1.26, 1.26, RX + s * 8.03, GY + 2.5, RZ + oz, DK); }
    box(3.2, 0.7, 0.1, RX, GY + 3.72, RZ - 4.2, { tag: 'restoran', col: '#3f6f5a', bleed: '#244636', solid: false });      // its board over the door, a white swan on green
    A(beast('swan'), RX - 0.1, GY + 3.5, RZ - 4.27, { tag: 'restoran', still: true, solid: false, hull: false, ink: false }, Math.PI / 2, 0, 0, [0.05, 0.42, 0.42]);
    for (const [h, z] of [[0.3, RZ + 4.9], [0.6, RZ + 4.5]]) box(2.6, h, 0.5, RX, GY + h / 2, z, { ...T, col: STONE[0], bleed: STONE[1] });      // steps to the back door
  });
  smoke.push(V(RX + 4.6, GY + 8.2, RZ + 1.6));
  // the terrace: a deck of planks on piles, out over the lake; a railing on its three open sides
  const TX0 = -76.2, TX1 = -57.8, TZ0 = 12.4, TZ1 = 22.5;
  b.object(() => {
    const T = { tag: 'terasa', orb: 'terasa' }, D = { ...T, col: '#6f4a28', bleed: '#452b14' };
    for (let i = 0; i < 23; i++) { const [c, d] = WOODS[i % 3]; box(0.8, 0.16, TZ1 - TZ0, TX0 + 0.4 + i * 0.8, DECK - 0.08, (TZ0 + TZ1) / 2, { ...T, col: c, bleed: d, ink: i % 3 === 0 }); }
    for (const z of [TZ0 + 0.3, 15.6, 18.6]) box(TX1 - TX0, 0.26, 0.2, (TX0 + TX1) / 2, DECK - 0.29, z, { ...D, solid: false });
    for (let x = TX0 + 0.3; x <= TX1; x += 4.45) for (const z of [TZ0 + 0.3, 15.6]) if (field(x, z) < 0) A(G.CYL, x, DECK / 2 - 0.9, z, D, 0, 0, 0, [0.13, DECK + 1.5, 0.13]);
    const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), n = Math.round(L / 1.55); box(0.13, 0.09, L, (x0 + x1) / 2, DECK + 1.0, (z0 + z1) / 2, D, ry); box(0.05, 0.07, L, (x0 + x1) / 2, DECK + 0.52, (z0 + z1) / 2, { ...D, solid: false }, ry); for (let i = 0; i <= n; i++) box(0.11, 1.0, 0.11, x0 + (x1 - x0) * i / n, DECK + 0.5, z0 + (z1 - z0) * i / n, { ...D, wall: true }); b.block(G.BOX, mat4((x0 + x1) / 2, DECK + 0.5, (z0 + z1) / 2, ry, 0, 0, [0.06, 0.96, L]), { wall: true, tag: 'terasa' }); };
    rail(TX0 + 0.08, TZ1 - 2.6, TX0 + 0.08, TZ0 + 0.08); rail(TX0 + 0.08, TZ0 + 0.08, TX1 - 0.08, TZ0 + 0.08); rail(TX1 - 0.08, TZ0 + 0.08, TX1 - 0.08, TZ1 - 2.6);
    for (const x of [TX0 + 0.5, TX1 - 0.5]) box(1.0, 0.3, 1.2, x + (x < RX ? -1 : 1) * 0.9, GY + 0.15, TZ1 - 1.3, { ...T, col: '#8a5c34', bleed: '#5a3a1e' });      // a step up at either end
  });
  // tables ('sto') under chequered cloths and chairs ('stolica'); [x, z, who sits: +1 east chair, -1 west chair, 0 nobody]
  const TABLES = [[-73.3, 15.2], [-67, 15.2], [-60.7, 15.2], [-70.1, 19.5], [-63.9, 19.5]];
  const CHAIR = one(...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => [G.BOX, mat4(x, 0.2, z, 0, 0, 0, [0.045, 0.4, 0.045])]), [G.BOX, mat4(0, 0.385, 0, 0, 0, 0, [0.46, 0.05, 0.46])], ...[-0.2, 0.2].map((x) => [G.BOX, mat4(x, 0.66, -0.215, 0, -0.1, 0, [0.045, 0.56, 0.04])]), [G.BOX, mat4(0, 0.86, -0.245, 0, -0.1, 0, [0.46, 0.13, 0.03])], [G.BOX, mat4(0, 0.66, -0.225, 0, -0.1, 0, [0.46, 0.07, 0.025])]);
  TABLES.forEach(([x, z], i) => {
    b.object(() => {
      const S = { tag: 'sto', orb: 'sto' };
      A(G.CYL12, x, DECK + 0.71, z, { ...S, col: '#a8743f', bleed: '#70481f' }, 0, 0, 0, [0.52, 0.05, 0.52]); A(G.CYL, x, DECK + 0.35, z, { ...S, col: '#6f4a28', bleed: '#452b14' }, 0, 0, 0, [0.05, 0.7, 0.05]); A(G.CYL12, x, DECK + 0.02, z, { ...S, col: '#6f4a28', bleed: '#452b14', solid: false }, 0, 0, 0, [0.26, 0.04, 0.26]);
      box(0.78, 0.012, 0.78, x, DECK + 0.742, z, { ...S, col: '#fbf6ea', bleed: '#d8cfba', solid: false }, Math.PI / 4);      // the cloth: white, with red squares
      for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if ((u + v) % 2 === 0) { const a = Math.PI / 4, lx = u * 0.156, lz = v * 0.156; box(0.156, 0.006, 0.156, x + lx * Math.cos(a) + lz * Math.sin(a), DECK + 0.751, z - lx * Math.sin(a) + lz * Math.cos(a), { ...S, col: '#cf4636', bleed: '#8c241a', solid: false, ink: false }, a); }
    });
    b.object(() => { for (const s of [-1, 1]) A(CHAIR, x + s * 0.92, DECK, z, { tag: 'stolica', col: '#8a5c34', bleed: '#573518', orb: 'stolica', edge: 40, hull: false, solid: i !== 1 && i !== 4 }, -s * Math.PI / 2); });      // (where somebody sits, the sitter is what the bird feels)
  });
  // tea ('caj'): two glasses on their saucers, steaming, a little pot and sugar; on the middle table by the railing
  b.object(() => {
    const [x, z] = TABLES[1], Y = DECK + 0.752, C = { tag: 'caj', solid: false }, GLASS = lathe([[0.001, 0], [0.03, 0], [0.036, 0.02], [0.03, 0.05], [0.04, 0.085], [0.043, 0.1], [0.04, 0.1], [0.001, 0.1]], 12);
    for (const [ox, oz] of [[-0.2, 0.06], [0.2, -0.08]]) {
      A(G.CYL12, x + ox, Y + 0.006, z + oz, { ...C, col: '#fbf7ee', bleed: '#cfc6b2' }, 0, 0, 0, [0.075, 0.012, 0.075]); A(GLASS, x + ox, Y + 0.012, z + oz, { ...C, col: '#e2913a', bleed: '#a85a16', hull: true, ink: false });
      A(G.CYL12, x + ox, Y + 0.107, z + oz, { ...C, col: '#c9701f', bleed: '#93480c', ink: false }, 0, 0, 0, [0.038, 0.008, 0.038]);
      A(small.STEAM, x + ox, Y + 0.24, z + oz, { ...C, col: '#f4f1ea', bleed: '#cfcbc0', ink: false, sway: 0.03, shadow: false }, ox * 9, 0, 0, [0.12, 0.24, 0.12]);
      box(0.03, 0.022, 0.03, x + ox + 0.05, Y + 0.022, z + oz + 0.045, { ...C, col: '#ffffff', bleed: '#d9d4c6', ink: false }, 0.5);
    }
    A(lathe([[0.001, 0], [0.06, 0], [0.085, 0.04], [0.08, 0.1], [0.05, 0.14], [0.03, 0.15], [0.001, 0.16]], 12), x + 0.02, Y, z + 0.22, { ...C, col: '#c97848', bleed: '#8c4a22', hull: true }); A(new THREE.TorusGeometry(0.05, 0.012, 5, 10, Math.PI), x + 0.12, Y + 0.08, z + 0.22, { ...C, col: '#8c4a22', ink: false }, 0, 0, -Math.PI / 2);
  });
  people.push({ kind: 'drink', x: TABLES[1][0] - 0.9, y: DECK + 0.0, z: TABLES[1][1], ry: Math.PI / 2, tag: 'passerby', woman: true, scarfChoice: 'no', top: '#b8583a' });
  people.push({ kind: 'drink', x: TABLES[1][0] + 0.9, y: DECK + 0.0, z: TABLES[1][1], ry: -Math.PI / 2, tag: 'passerby', top: '#4a6a82', neckScarfTag: 'passerby', neckScarfCol: '#d9a23a', neckScarfBleed: '#99681a' });
  people.push({ kind: 'drink', x: TABLES[4][0] - 0.9, y: DECK + 0.0, z: TABLES[4][1], ry: Math.PI / 2, tag: 'passerby', top: '#6a5a7a', hairCol: '#c9c5bc' });
  people.push({ kind: 'sit', x: TABLES[4][0] + 0.9, y: DECK + 0.0, z: TABLES[4][1], ry: -Math.PI / 2, tag: 'passerby', woman: true, scarfChoice: 'yes', scarfCol: '#7a8a5a', top: '#8a4a5a' });
  people.push({ kind: 'sarWaiter', tag: 'konobar', x: -74.6, y: DECK + 0.02, z: 17.4, ry: Math.PI / 2, top: '#f0ebe0', bottom: '#2f2f34', loop: [[-74.6, 17.4], [-59.4, 17.4], [-59.4, 21.5], [-74.6, 21.5]] });

  // ==================== THE GATE ('kapija') AND THE SIGNPOST ('putokaz') ====================
  b.object(() => {
    const X = -33.3, K = { tag: 'kapija', col: '#8a5c34', bleed: '#573518', orb: 'kapija' };
    for (const s of [-1, 1]) { box(0.34, 3.3, 0.34, X, GY + 1.65, AZ + s * 2.0, K); box(0.5, 0.3, 0.5, X, GY + 0.15, AZ + s * 2.0, { ...K, col: STONE[0], bleed: STONE[1] }); box(0.16, 0.16, 1.5, X, GY + 2.72, AZ + s * 1.36, { ...K, solid: false }, 0, s * 0.72, 0); }
    box(0.3, 0.3, 5.0, X, GY + 3.35, AZ, K);
    A(gableRoofGeo(5.8, 2.3, 1.0), X, GY + 3.5, AZ, { ...K, col: '#6f4c36', bleed: '#422a1c', pat: PAT.roof, ps: 0.8 }, Math.PI / 2);
    box(0.09, 0.62, 2.5, X, GY + 2.82, AZ, { ...K, col: '#3f6f5a', bleed: '#244636', solid: false }); for (const s of [-1, 1]) box(0.03, 0.2, 0.03, X, GY + 3.16, AZ + s * 1.0, { ...K, solid: false, ink: false });      // its board: waves and a swan
    for (const sx of [-1, 1]) { A(beast('swan'), X + sx * 0.05, GY + 2.6, AZ - 0.1, { tag: 'kapija', still: true, solid: false, hull: false, ink: false }, sx > 0 ? 0 : Math.PI, 0, 0, [0.03, 0.36, 0.36]); for (const y of [2.62, 2.7]) box(0.012, 0.03, 0.7, X + sx * 0.052, GY + y, AZ + 0.75, { tag: 'kapija', col: '#bfe6ea', solid: false, ink: false }); }
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) box(0.14, 1.0, 0.14, X, GY + 0.5, AZ + s * (2.0 + (i + 1) * 1.3), { ...K, wall: true }); for (const y of [0.42, 0.84]) box(0.07, 0.11, 5.3, X, GY + y, AZ + s * 4.65, { ...K, solid: y > 0.5 }); }      // a fence to either side
  });
  const SIGN = [AX0 - 6.2, AZ - 6.4];
  b.object(() => {
    const [X, Z] = SIGN, P = { tag: 'putokaz', orb: 'putokaz' };
    A(G.CYL, X, GY + 1.5, Z, { ...P, col: '#6f4a28', bleed: '#452b14' }, 0, 0, 0, [0.07, 3.0, 0.07]); A(G.CONE8, X, GY + 3.08, Z, { ...P, col: '#6f4a28', bleed: '#452b14', solid: false }, 0, 0, 0, [0.1, 0.18, 0.1]);
    const ARROW = cut([[-0.62, -0.13], [0.36, -0.13], [0.36, -0.2], [0.62, 0], [0.36, 0.2], [0.36, 0.13], [-0.62, 0.13]], 0.05);
    for (const [y, ry, c, d] of [[2.7, 2.75, '#f2e3b4', '#bfa868'], [2.28, 0.5, '#e9d7a2', '#b39a58'], [1.86, -1.35, '#f2e3b4', '#bfa868']]) {
      b.push(mat4(X, GY + y, Z, ry)); A(ARROW, 0.5, 0, 0, { ...P, col: c, bleed: d, solid: false });
      for (const s of [-1, 1]) for (const [u, l] of [[0.055, 0.5], [-0.045, 0.36]]) box(l, 0.026, 0.01, 0.38 + (l - 0.5) / 2, u, s * 0.031, { ...P, col: '#5a4028', solid: false, ink: false });      // (what is written on it)
      b.pop();
    }
  });

  // ==================== TREES ====================
  const emit = (x, y, z, r) => leafEmitters.push({ x, y, z, r });
  const BARK = ['#6b5440', '#43321f'], PLANE_BARK = ['#d6cdb2', '#9c9478'], PLANE_COL = [['#d2b548', '#93791f'], ['#dba63a', '#9a6c18'], ['#bfb450', '#807b2a'], ['#d99a34', '#985c16']];
  // a broad old tree: a trunk with a flare at its foot and a crown of lumps under one skin. o: tag, col, trunk (its height), r (its radius), crown (radius), bark, shape, orb, y
  const broad = (x, z, s = 1, o = {}) => b.object(() => {
    const t = o.tag || 'park', [c1, c2] = o.col || AUT[Math.floor(R() * AUT.length)], y = o.y ?? GY, th = (o.trunk ?? 4.2) * s, tr = (o.r ?? 0.36) * s, cr = (o.crown ?? 3.2) * s, a0 = rr(0, 6.28), OR = o.orb ? { orb: o.orb } : {}, bk = o.bark || BARK;
    A(G.CYL12, x, y + th / 2 - 0.1, z, { tag: t, col: bk[0], bleed: bk[1], ...OR }, 0, 0, 0, [tr, th + 0.2, tr]);
    A(G.CONE8, x, y + 0.36 * s, z, { tag: t, col: bk[0], bleed: bk[1], solid: false, ink: false }, 0, 0, 0, [tr * 1.8, 0.9 * s, tr * 1.8]);
    const cy = y + th + cr * 0.56;
    A(o.shape || CROWNS[Math.floor(rr(0, 2.999))], x, cy, z, { tag: t, col: c1, bleed: c2, hull: true, sway: 0.1, ...OR }, a0, 0, 0, cr);
    if (o.boughs !== false) for (const da of [0.6, 2.7, 4.6]) b.add(G.CYL, stick([x, y + th * 0.72, z], [x + Math.cos(a0 + da) * cr * 0.5, cy - cr * 0.2, z + Math.sin(a0 + da) * cr * 0.5], tr * 0.42), { tag: t, col: bk[0], bleed: bk[1], solid: false });
    emit(x, cy, z, cr * 0.9);
  });
  // a plane tree ('platan'): tall, its pale bark flaking in patches of olive and grey
  const plane = (x, z, s = 1, extra = {}) => {
    broad(x, z, s, { tag: 'platan', col: PLANE_COL[Math.floor(R() * PLANE_COL.length)], trunk: 6.5, r: 0.5, crown: 4.3, bark: PLANE_BARK, ...extra });
    b.object(() => { for (let i = 0; i < 10; i++) { const a = i * 2.4 + x, h = 0.7 + (i * 0.61) % 5.4, r = 0.5 * s + 0.012; A(G.BOX, x + Math.cos(a) * r, GY + h * s, z + Math.sin(a) * r, { tag: 'platan', col: i % 2 ? '#a5a57c' : '#8f8a6e', bleed: '#646044', solid: false, ink: false }, Math.PI / 2 - a, 0, i, [0.26 + (i % 3) * 0.08, 0.34 + (i % 4) * 0.12, 0.02]); } });
  };

  // ==================== THE VELIKA ALEJA ('aleja') ====================
  const ROAD = { tag: 'aleja', col: '#dccfae', bleed: '#a99c74', pat: PAT.cobble, ps: 0.28, solid: false, air: true, ink: false, hull: false };
  A(new THREE.PlaneGeometry(AX1 - AX0, 9).rotateX(-Math.PI / 2), (AX0 + AX1) / 2, GY + 0.03, AZ, ROAD);
  for (const x of [AX0, AX1]) A(new THREE.CircleGeometry(9.6, 30).rotateX(-Math.PI / 2), x, GY + 0.035, AZ, ROAD);
  b.object(() => { for (const s of [-1, 1]) box(AX1 - AX0 - 17, 0.07, 0.2, (AX0 + AX1) / 2, GY + 0.035, AZ + s * 4.6, { tag: 'aleja', col: '#b9ad8a', bleed: '#857a58', solid: false }); });      // its stone edges
  const TREE_X = Array.from({ length: 14 }, (_, i) => 12 + i * 12);      // 12 .. 168 (none where the carriage turns)
  for (const x of TREE_X) for (const s of [-1, 1]) { if (x === 60 && s === 1) continue; plane(x + (s > 0 ? 0 : 0.6), AZ + s * 6.5, 0.94 + ((x * 7 + s * 3 + 7) % 5) * 0.015); }
  // a horse chestnut among them, its nuts on the ground ('kesten')
  const KES = [60, AZ + 6.6];
  broad(KES[0], KES[1], 1.08, { col: ['#c8762c', '#8a4614'], trunk: 4.8, r: 0.46, crown: 4.0, bark: ['#6a5846', '#40332a'] });
  b.object(() => {
    const HUSK = new THREE.SphereGeometry(1, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), SPIKE = new THREE.ConeGeometry(1, 1, 4);
    for (const [ox, oz, ry, open] of [[1.5, 1.9, 0.4, 1], [2.0, 2.5, 2.1, 0], [1.1, 2.7, 4.0, 1], [2.5, 1.7, 5.2, 0], [1.75, 3.1, 1.2, 0]]) {
      const x = KES[0] + ox, z = KES[1] + oz, K = { tag: 'kesten', solid: false };
      A(G.SPHERE, x, GY + 0.09, z, { ...K, col: '#7a3a1a', bleed: '#4a1f0c', hull: true }, ry, 0, 0, [0.1, 0.085, 0.1]); A(G.SPHERE, x + Math.sin(ry) * 0.03, GY + 0.155, z + Math.cos(ry) * 0.03, { ...K, col: '#d9b88a', bleed: '#a8845a', ink: false }, 0, 0, 0, [0.045, 0.02, 0.045]);      // the nut, with its pale eye
      if (open) { b.push(mat4(x + Math.cos(ry) * 0.16, GY + 0.08, z - Math.sin(ry) * 0.16, ry, 0, 1.9)); A(HUSK, 0, 0, 0, { ...K, col: '#8fa83e', bleed: '#5c7222', hull: true }, 0, 0, 0, 0.14); A(HUSK, 0, 0.005, 0, { ...K, col: '#f1e6c2', bleed: '#c4b488', ink: false }, 0, 0, 0, 0.125); for (let i = 0; i < 9; i++) { const a = i * 2.4, e = 0.25 + (i % 3) * 0.3; A(SPIKE, Math.cos(a) * Math.sin(e) * 0.15, Math.cos(e) * 0.15, Math.sin(a) * Math.sin(e) * 0.15, { ...K, col: '#8fa83e', bleed: '#5c7222', ink: false }, 0, Math.sin(a) * e, -Math.cos(a) * e, [0.014, 0.06, 0.014]); } b.pop(); }
    }
    for (let i = 0; i < 5; i++) A(MAPLE1, KES[0] + 1.0 + (i * 0.7) % 2, GY + 0.05, KES[1] + 1.4 + (i * 1.3) % 2.2, { tag: 'kesten', col: ['#d98a2c', '#c8642a', '#e0a83a'][i % 3], bleed: '#8a4614', solid: false, ink: i % 2 === 0 }, i * 1.9, 0, 0, [0.5, 0.02, 0.56]);
  });
  // street lamps ('fenjer'): an iron post, a six-sided lantern of glass under a little roof
  const LANT = new THREE.CylinderGeometry(0.25, 0.15, 0.5, 6), LROOF = new THREE.ConeGeometry(0.36, 0.3, 6);
  const lamp = (x, z, t = 'fenjer') => b.object(() => {
    const F = { tag: t, col: '#2f3a34', bleed: '#18201b' };
    A(G.CYL12, x, GY + 0.24, z, F, 0, 0, 0, [0.17, 0.48, 0.17]); A(G.CYL, x, GY + 2.05, z, F, 0, 0, 0, [0.065, 3.3, 0.065]); A(G.CYL12, x, GY + 3.72, z, F, 0, 0, 0, [0.17, 0.08, 0.17]);
    A(LANT, x, GY + 4.02, z, { tag: t, col: '#f8e9a8', bleed: '#d9b656', solid: false }); A(LROOF, x, GY + 4.42, z, F); A(G.SPHERE, x, GY + 4.62, z, { ...F, solid: false, ink: false }, 0, 0, 0, 0.055);
  });
  const LAMPS = [18, 42, 66, 90, 114, 138, 162].flatMap((x, i) => [[x, AZ + (i % 2 ? 5.3 : -5.3)], [x + 12, AZ + (i % 2 ? -5.3 : 5.3)]]);
  for (const [x, z] of LAMPS) lamp(x, z);
  // benches ('klupa'): wooden slats on iron legs; front to +z before turning
  const bench = (x, z, ry, t = 'klupa') => { b.push(mat4(x, GY, z, ry)); b.object(() => {
    const W = { tag: t, col: '#a8743f', bleed: '#70481f' }, I = { tag: t, col: '#2f3a34', bleed: '#18201b' };
    for (let i = 0; i < 3; i++) box(1.8, 0.05, 0.14, 0, 0.385, -0.16 + i * 0.16, W);
    for (let i = 0; i < 2; i++) box(1.8, 0.13, 0.04, 0, 0.62 + i * 0.2, -0.27 - i * 0.045, W, 0, -0.2, 0);
    for (const sx of [-0.78, 0.78]) { box(0.06, 0.38, 0.44, sx, 0.19, 0, I); box(0.06, 0.52, 0.05, sx, 0.66, -0.275, I, 0, -0.2, 0); }
  }); b.pop(); };
  const BENCHES = [[30, AZ - 5.7, 0], [54, AZ + 5.7, Math.PI], [78, AZ - 5.7, 0], [102, AZ + 5.7, Math.PI], [126, AZ - 5.7, 0], [150, AZ + 5.7, Math.PI], [174, AZ - 5.7, 0],      // along the avenue, each across from a lamp
    [-93, -29.7, 0], [-79.5, -30.6, -0.06], [-91.6, 2.0, Math.PI / 2], [-110.1, 20.7, 2.18], [-52.6, -26.8, 0.5], [-116, -43.2, 1.4], [-138, 20.4, Math.PI], [-156.6, -2, 1.5], [-35.4, 21.5, Math.PI / 2], [-52, 36.5, Math.PI]];      // in the park, each looking at the water
  for (const [x, z, ry] of BENCHES) bench(x, z, ry);
  // the round place at the park's end: a bed of autumn flowers inside a low kerb
  b.object(() => {
    A(new THREE.CylinderGeometry(2.3, 2.4, 0.34, 20), AX0, GY + 0.17, AZ, { tag: 'props', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 1.4 }); A(G.CYL16, AX0, GY + 0.36, AZ, { tag: 'props', col: '#7a5c3c', bleed: '#4f3920', solid: false, ink: false }, 0, 0, 0, [2.1, 0.04, 2.1]);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.3 * Math.sqrt(i + 0.5), c = [['#e8a02c', '#a8620f'], ['#b8452c', '#7a2414'], ['#f0d04a', '#b8921a'], ['#9a4a8a', '#5f2a56']][i % 4]; A(CLOD, AX0 + Math.cos(a) * r, GY + 0.5 + (i % 3) * 0.04, AZ + Math.sin(a) * r, { tag: 'props', col: c[0], bleed: c[1], solid: false, ink: false, hull: i % 4 === 0, sway: 0.03 }, a, 0, 0, [0.19, 0.15, 0.19]); }
  });

  // ==================== ILIDŽA: THE FOUNTAIN ('fontana'), THE HOTEL ('hotel'), THE PAVILION ('paviljon') ====================
  const FT = V(AX1, GY + 0.03, AZ);
  b.object(() => {
    const F = { tag: 'fontana', col: '#e3dac6', bleed: '#b4a88e', orb: 'fontana' };
    A(lathe([[0.001, 0], [2.7, 0], [2.7, 0.28], [2.55, 0.34], [2.5, 0.86], [2.62, 0.96], [2.3, 0.96], [2.25, 0.3], [0.001, 0.3]], 24), FT.x, FT.y, FT.z, { ...F, pat: PAT.blocks, ps: 1.3 });
    A(G.CYL16, FT.x, FT.y + 0.78, FT.z, { tag: 'fontana', col: '#7cc6cc', bleed: '#3f929c', pat: PAT.water, hatch: 0, ink: false, solid: false }, 0, 0, 0, [2.28, 0.04, 2.28]);
    A(lathe([[0.001, 0.3], [0.5, 0.3], [0.42, 0.5], [0.24, 0.7], [0.2, 1.6], [0.3, 1.8], [0.2, 1.9], [0.22, 2.02], [0.6, 2.12], [0.9, 2.26], [0.86, 2.3], [0.5, 2.22], [0.001, 2.2]], 16), FT.x, FT.y, FT.z, F);
    A(lathe([[0.001, 2.2], [0.14, 2.2], [0.1, 2.6], [0.16, 2.7], [0.06, 2.86], [0.001, 2.9]], 10), FT.x, FT.y, FT.z, { ...F, solid: false });
    A(G.CYL12, FT.x, FT.y + 2.275, FT.z, { tag: 'fontana', col: '#bfe4ea', bleed: '#7fc0cc', hatch: 0, ink: false, solid: false }, 0, 0, 0, [0.8, 0.02, 0.8]);
  });
  // the spa hotel: long and yellow, white round its windows, a gabled middle with a balcony; it looks west over the round place
  const HX = AX1 + 27;
  b.object(() => {
    b.push(mat4(HX, GY, AZ, -Math.PI / 2));
    const H = { tag: 'hotel', orb: 'hotel' }, WALL = { ...H, col: '#eed48a', bleed: '#c2a254' }, WH = { tag: 'hotel', col: '#fbf7ea', bleed: '#d2cab2', solid: false }, GL = { tag: 'hotel', col: '#4d5a66', bleed: '#2c363f', solid: false, ink: false }, RF = { ...H, col: '#a8543a', bleed: '#733221', pat: PAT.roof, ps: 1.2 };
    box(44.6, 0.9, 11.6, 0, 0.45, 0, { ...H, col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.6 }); box(44, 7.4, 11, 0, 4.6, 0, WALL); box(44.5, 0.34, 11.5, 0, 8.45, 0, { ...WH, solid: true, orb: 'hotel' }); box(44.1, 0.2, 11.1, 0, 4.55, 0, WH);
    A(hipRoofGeo(45, 12, 3.2), 0, 8.6, 0, RF);
    box(11, 9.3, 1.5, 0, 5.55, 6.2, WALL); A(cut([[-5.9, 0], [5.9, 0], [0, 2.3]], 1.7), 0, 10.2, 6.2, { ...WH, solid: true, orb: 'hotel' }); A(cut([[-4.4, 0.3], [4.4, 0.3], [0, 1.95]], 1.74), 0, 10.2, 6.2, { ...WALL, solid: false }); A(G.CYL16, 0, 10.95, 7.08, { ...GL }, 0, Math.PI / 2, 0, [0.5, 0.06, 0.5]);
    A(gableRoofGeo(6.6, 12.2, 2.5), 0, 10.2, 3.0, { ...RF, solid: false }, Math.PI / 2);
    const win = (x, y, z, arch, w = 1.1, h = 1.9) => { box(w + 0.34, h + 0.3, 0.08, x, y, z, WH); box(w, h, 0.1, x, y, z + 0.01, GL); box(0.05, h, 0.11, x, y, z + 0.012, WH); if (arch) { A(G.CYL16, x, y + h / 2, z - 0.01, WH, 0, Math.PI / 2, 0, [(w + 0.34) / 2, 0.08, (w + 0.34) / 2]); A(G.CYL16, x, y + h / 2, z, GL, 0, Math.PI / 2, 0, [w / 2, 0.1, w / 2]); } else box(w + 0.5, 0.12, 0.16, x, y + h / 2 + 0.24, z, WH); };
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { win(s * (7.6 + i * 2.75), 2.75, 5.52, true); win(s * (7.6 + i * 2.75), 6.5, 5.52, false); win(s * (7.6 + i * 2.75), 2.75, -5.52, false, 1.0, 1.7); win(s * (7.6 + i * 2.75), 6.5, -5.52, false, 1.0, 1.7); }
    for (const x of [-3.3, 0, 3.3]) { win(x, 2.5, 6.97, true, 1.5, 2.5); win(x, 6.9, 6.97, true, 1.2, 2.0); }
    for (const s of [-1, 1]) for (const z of [-3, 0, 3]) for (const y of [2.75, 6.5]) { b.push(mat4(s * 22.02, y, z, s * Math.PI / 2)); win(0, 0, 0, false, 1.0, 1.7); b.pop(); }
    box(10.4, 0.16, 1.5, 0, 5.0, 7.6, { ...WH, solid: true, orb: 'hotel' }); for (let i = 0; i <= 12; i++) box(0.09, 0.8, 0.09, -5.1 + i * 0.85, 5.48, 8.28, WH); box(10.4, 0.1, 0.14, 0, 5.92, 8.28, WH); for (const x of [-5.0, -1.7, 1.7, 5.0]) A(G.CYL12, x, 2.9, 8.2, { ...WH, solid: true, orb: 'hotel' }, 0, 0, 0, [0.16, 4.1, 0.16]);      // the balcony on its columns
    for (const [h, z] of [[0.3, 9.6], [0.6, 9.2], [0.9, 8.75]]) box(9, h, 0.5, 0, h / 2, z, { ...H, col: STONE[0], bleed: STONE[1] });
    for (const x of [-15, 15]) { box(0.9, 1.8, 0.9, x, 12.1, 0, { ...H, col: '#c9b48a', bleed: '#94805a' }); box(1.2, 0.2, 1.2, x, 13.1, 0, WH); }
    for (const s of [-1, 1]) for (const x of [9.5, 20.5]) box(0.5, 7.4, 0.14, s * x - 0.0, 4.6, 5.54, WH);      // white pilasters
    b.pop();
  });
  // the pavilion where the spa band played: eight slender columns on a round floor, a pointed roof
  const PV = [AX1, 59];
  b.object(() => {
    const P = { tag: 'paviljon', orb: 'paviljon' }, WH = { ...P, col: '#f6f1e2', bleed: '#cdc4aa' }, OCT = new THREE.CylinderGeometry(1, 1, 1, 8).rotateY(Math.PI / 8);
    A(OCT, PV[0], GY + 0.3, PV[1], { ...P, col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.9 }, 0, 0, 0, [3.7, 0.6, 3.7]); A(OCT, PV[0], GY + 0.63, PV[1], { ...P, col: '#b98a52', bleed: '#7c5628', pat: PAT.planks, ps: 2.4 }, 0, 0, 0, [3.5, 0.08, 3.5]);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, x = PV[0] + Math.sin(a) * 3.15, z = PV[1] + Math.cos(a) * 3.15, a1 = a + Math.PI / 4, x1 = PV[0] + Math.sin(a1) * 3.15, z1 = PV[1] + Math.cos(a1) * 3.15;
      A(G.CYL12, x, GY + 2.05, z, WH, 0, 0, 0, [0.1, 2.8, 0.1]); A(G.CYL12, x, GY + 0.82, z, { ...WH, solid: false }, 0, 0, 0, [0.16, 0.3, 0.16]);
      b.add(G.BOX, beam([x, GY + 3.36, z], [x1, GY + 3.36, z1], 0.16, 0.1), { ...WH, solid: false });      // the beam from column to column, with a fretted board under it
      b.add(G.BOX, beam([x, GY + 3.12, z], [x1, GY + 3.12, z1], 0.04, 0.4), { ...P, col: '#8fb0a0', bleed: '#5c7c6c', solid: false, ink: false });
      if (i !== 3 && i !== 4) { b.add(G.BOX, beam([x, GY + 1.5, z], [x1, GY + 1.5, z1], 0.1, 0.06), { ...WH }); for (let j = 1; j < 5; j++) A(G.CYL, x + (x1 - x) * j / 5, GY + 1.07, z + (z1 - z) * j / 5, { ...WH, solid: false, ink: false }, 0, 0, 0, [0.03, 0.82, 0.03]); b.block(G.BOX, beam([x, GY + 1.08, z], [x1, GY + 1.08, z1], 0.06, 0.88), { wall: true, tag: 'paviljon' }); }
    }
    A(new THREE.ConeGeometry(4.1, 1.5, 8).rotateY(Math.PI / 8), PV[0], GY + 4.2, PV[1], { ...P, col: '#6f9a8a', bleed: '#44685a', pat: PAT.roof, ps: 0.8 }); A(OCT, PV[0], GY + 5.1, PV[1], { ...WH, solid: false }, 0, 0, 0, [0.8, 0.5, 0.8]); A(new THREE.ConeGeometry(1.1, 1.0, 8).rotateY(Math.PI / 8), PV[0], GY + 5.82, PV[1], { ...P, col: '#6f9a8a', bleed: '#44685a' }); A(G.CYL, PV[0], GY + 6.7, PV[1], { ...P, col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.04, 0.8, 0.04]); A(G.SPHERE, PV[0], GY + 7.1, PV[1], { ...P, col: '#d5b043', bleed: '#9e7f22', solid: false, ink: false }, 0, 0, 0, 0.11);
    for (const [h, d] of [[0.2, 4.15], [0.4, 3.8]]) box(2.0, h, 0.5, PV[0], GY + h / 2, PV[1] - d, { ...P, col: STONE[0], bleed: STONE[1] });      // steps on the avenue's side
  });

  // ==================== VILLAS BESIDE THE AVENUE ('vila') ====================
  // o: x, z, ry (its front looks along +z before turning), tag, walls, trim, roof, turret (which front corner: -1 or 1), orb
  const villa = (o) => b.object(() => {
    b.push(mat4(o.x, GY, o.z, o.ry || 0));
    const t = o.tag || 'town', OR = o.orb ? { orb: o.orb } : {}, WALL = { tag: t, col: o.walls[0], bleed: o.walls[1], ...OR }, WH = { tag: t, col: '#fbf7ea', bleed: '#d2cab2', solid: false }, GL = { tag: t, col: '#46525e', bleed: '#29323a', solid: false, ink: false }, SH = { tag: t, col: o.shutter || '#4d7a59', bleed: '#2c4a35', solid: false, ink: false }, RF = { tag: t, col: o.roof[0], bleed: o.roof[1], pat: PAT.roof, ps: 1, ...OR }, tu = o.turret || -1;
    box(11.2, 0.9, 9.2, 0, 0.45, 0, { tag: t, col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.6, ...OR }); box(10.6, 6.2, 8.6, 0, 4.0, 0, WALL); box(10.8, 0.2, 8.8, 0, 3.95, 0, WH); box(11.0, 0.26, 9.0, 0, 7.2, 0, WH);
    A(hipRoofGeo(11.8, 9.8, 3.6), 0, 7.3, 0, RF);
    for (const [x, z] of [[-5.3, 4.3], [5.3, 4.3], [-5.3, -4.3], [5.3, -4.3]]) if (!(x * tu > 0 && z > 0)) box(0.5, 6.2, 0.5, x, 4.0, z, WH);      // white corner stones
    // the turret at a front corner, with its pointed roof
    A(G.CYL12, tu * 5.0, 5.0, 4.0, WALL, 0, 0, 0, [1.7, 9.0, 1.7]); A(G.CYL12, tu * 5.0, 9.6, 4.0, WH, 0, 0, 0, [1.82, 0.22, 1.82]); A(new THREE.ConeGeometry(2.05, 3.6, 12), tu * 5.0, 11.5, 4.0, { ...RF, col: o.cone?.[0] || '#5f7a74', bleed: o.cone?.[1] || '#3c524c' }); A(G.CYL, tu * 5.0, 13.7, 4.0, { tag: t, col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.04, 0.9, 0.04]);
    for (const y of [2.6, 5.7, 8.3]) for (const a of [0, 0.8, 1.6]) { if (y > 8 && a !== 0.8) continue; const f = a * tu; b.push(mat4(tu * 5.0 + Math.sin(f) * 1.72, y, 4.0 + Math.cos(f) * 1.72, f)); box(0.74, 1.5, 0.06, 0, 0, 0, WH); box(0.52, 1.3, 0.08, 0, 0, 0.01, GL); b.pop(); }
    // a gabled front over the door, a wooden veranda before it
    box(3.8, 7.6, 1.0, -tu * 1.2, 4.7, 4.6, WALL); A(gableRoofGeo(2.4, 4.6, 2.0), -tu * 1.2, 8.5, 4.3, RF, Math.PI / 2); A(cut([[-2.0, 0], [2.0, 0], [0, 1.75]], 0.1), -tu * 1.2, 8.5, 5.12, { ...WH, col: '#b98a52', bleed: '#7c5628' });
    const win = (x, y, z, ry = 0, w = 0.95, h = 1.75) => { b.push(mat4(x, y, z, ry)); box(w + 0.3, h + 0.3, 0.07, 0, 0, 0, WH); box(w, h, 0.09, 0, 0, 0.01, GL); box(0.05, h, 0.1, 0, 0, 0.012, WH); box(w, 0.05, 0.1, 0, 0.3, 0.012, WH); for (const s of [-1, 1]) box(0.4, h + 0.06, 0.06, s * (w / 2 + 0.37), 0, 0.02, SH); b.pop(); };
    win(-tu * 1.2, 6.1, 5.11, 0, 1.1, 1.9);
    for (const y of [2.6, 5.7]) { win(-tu * 4.1, y, 4.31, 0, 0.8); win(tu * 2.0, y, 4.31, 0, 0.8); for (const x of [-3.2, 0, 3.2]) win(x, y, -4.31, Math.PI); for (const z of [-2.2, 1.6]) for (const s of [-1, 1]) if (!(s === tu && z > 0)) win(s * 5.31, y, z, s * Math.PI / 2); }
    box(1.3, 2.3, 0.1, -tu * 1.2, 2.05, 5.11, { tag: t, col: '#5a3a22', bleed: '#38220f', solid: false }); A(G.CYL16, -tu * 1.2, 3.2, 5.1, WH, 0, Math.PI / 2, 0, [0.65, 0.09, 0.65]); A(G.CYL16, -tu * 1.2, 3.2, 5.11, GL, 0, Math.PI / 2, 0, [0.52, 0.1, 0.52]);
    const VW = { tag: t, col: '#8a5c34', bleed: '#573518', ...OR };
    box(4.6, 0.16, 2.2, -tu * 1.2, 0.9, 6.2, VW); for (const sx of [-2.15, 2.15]) { box(0.14, 2.7, 0.14, -tu * 1.2 + sx, 2.3, 7.15, VW); box(0.07, 0.07, 2.0, -tu * 1.2 + sx, 1.75, 6.2, { ...VW, solid: false }); } box(4.9, 0.14, 2.5, -tu * 1.2, 3.7, 6.25, { ...VW, col: o.roof[0], bleed: o.roof[1] }, 0, 0.1, 0);
    for (const [h, z] of [[0.3, 8.1], [0.6, 7.6]]) box(2.2, h, 0.5, -tu * 1.2, h / 2, z, { tag: t, col: STONE[0], bleed: STONE[1], ...OR });
    for (const [x, z] of [[2.6, -1.6], [-2.8, 1.0]]) { box(0.7, 1.9, 0.7, x, 10.0, z, { tag: t, col: '#b9694a', bleed: '#7a3d26', ...OR }); box(0.95, 0.18, 0.95, x, 11.0, z, { tag: t, col: STONE[0], bleed: STONE[1], solid: false }); }
    b.pop();
  });
  const VILLA = [50, 6.5];
  villa({ x: VILLA[0], z: VILLA[1], tag: 'vila', orb: 'vila', walls: ['#f0d896', '#c8a85c'], roof: ['#b85432', '#8c3b20'], turret: -1 });
  villa({ x: 118, z: 5, walls: ['#e9cfc0', '#bd9c8a'], roof: ['#8f897d', '#676157'], shutter: '#7a4a3a', turret: 1, cone: ['#8f897d', '#5f5a50'] });
  villa({ x: 146, z: 57, ry: Math.PI, walls: ['#dfe6d2', '#a9b498'], roof: ['#b85432', '#8c3b20'], shutter: '#5a6a8a', turret: 1 });
  smoke.push(V(118 + 2.6, GY + 11.4, 5 - 1.6));
  // ordinary houses of Ilidža beyond the gardens, among their fruit trees
  for (const [x, z, ry, w, roof] of [[14, -22, 0.2, 8, 'tile'], [84, -20, -0.1, 9, 'tile'], [150, -16, 0.1, 8, 'slab'], [186, -4, 0.3, 9, 'tile'], [112, -52, 0.0, 8, 'tile'], [170, -50, -0.2, 9, 'tile'], [60, 62, 3.0, 8, 'tile'], [182, 80, 3.3, 9, 'tile'], [30, -62, 0.1, 8, 'slab'], [216, 78, 3.6, 8, 'tile']]) house({ x, y: GY - 0.1, z, w, d: 6.4, h: 3.1, ry, roof, walls: [['#f4efe2', '#d4ccb8'], ['#efe2c8', '#c9b894'], ['#e9e3d2', '#bdb39c']][Math.abs(x) % 3], floors: x % 4 === 0 ? 2 : 1, gable: x % 3 === 0 });

  // ==================== THE ROMAN BRIDGE ('most') ====================
  const BRX = 96, BRZ0 = 77.4, BAY = 4.24, BRTOP = 2.55;
  b.object(() => {
    const M = { tag: 'most', col: '#d2c9b2', bleed: '#9a917a', pat: PAT.blocks, ps: 0.55, orb: 'most' }, BED = RY - 1.1;
    for (let i = 0; i < 5; i++) A(archBayGeo(BAY, BRTOP - BED, 3.1, 1.35, 3.3, 3.7, 1), BRX, BED, BRZ0 + BAY * (i + 0.5), M, Math.PI / 2);
    box(3.1, 0.1, BAY * 5, BRX, BRTOP + 0.04, BRZ0 + BAY * 2.5, { tag: 'most', col: '#bdb39a', bleed: '#8a826c', pat: PAT.cobble, ps: 0.5, orb: 'most' });
    for (const s of [-1, 1]) box(0.34, 0.62, BAY * 5 + 0.2, BRX + s * 1.72, BRTOP + 0.3, BRZ0 + BAY * 2.5, M);      // parapets
    for (let i = 1; i < 5; i++) A(cut([[0, -0.85], [-1.4, 0], [0, 0.85]], 2.7), BRX - 1.85, BED + 1.35, BRZ0 + BAY * i, { ...M, solid: false }, 0, Math.PI / 2, 0);      // cutwaters against the current
    for (const [z0, z1] of [[BRZ0 + 0.05, BRZ0 - 8], [BRZ0 + BAY * 5 - 0.05, BRZ0 + BAY * 5 + 8]]) {      // the ramps up from the banks
      const L = Math.abs(z1 - z0), rise = BRTOP + 0.08 - GY, a = Math.atan2(rise, L) * Math.sign(z1 - z0), th = 3, zm = (z0 + z1) / 2, ym = (BRTOP + 0.08 + GY) / 2, len = Math.hypot(L, rise);
      box(3.7, th, len, BRX, ym - (th / 2) * Math.cos(a), zm - (th / 2) * Math.sin(a), M, 0, a, 0);
      for (const s of [-1, 1]) box(0.34, 0.62, len, BRX + s * 1.72, ym + 0.3 * Math.cos(a), zm + 0.3 * Math.sin(a), M, 0, a, 0);
    }
  });

  // ==================== THINGS IN THE PARK ====================
  // a linden ('lipa') in the villa's garden: a crown like a heart, bright yellow
  const LIPA = [36.5, 11];
  broad(LIPA[0], LIPA[1], 1.05, { tag: 'lipa', col: ['#ecc93a', '#b8921a'], trunk: 3.6, r: 0.34, crown: 3.4, bark: ['#5f5346', '#3a322a'], shape: LIPA_CROWN });
  // the willow on the island ('vrba'): a leaning trunk, a crown from which long thin branches hang to the water
  const VRBA = [-93.2, -4.6];
  b.object(() => {
    const [x, z] = VRBA, T = { tag: 'vrba', col: '#6a5a44', bleed: '#40352a', orb: 'vrba' }, LF = { tag: 'vrba', col: '#c9c452', bleed: '#8a8a2a', hull: true, sway: 0.14, orb: 'vrba' };
    b.add(G.CYL12, stick([x, GY - 0.1, z], [x - 0.9, GY + 3.6, z + 0.3], 0.42), T); b.add(G.CYL, stick([x - 0.9, GY + 3.4, z + 0.3], [x - 2.3, GY + 5.2, z + 0.9], 0.24), { ...T, solid: false }); b.add(G.CYL, stick([x - 0.9, GY + 3.4, z + 0.3], [x + 0.6, GY + 5.4, z - 0.6], 0.24), { ...T, solid: false });
    A(LUMP, x - 0.9, GY + 5.6, z + 0.3, LF, 0.4, 0, 0, [3.3, 2.0, 3.1]);
    for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + 0.2, r = (i % 2 ? 2.9 : 2.2) + (i % 3) * 0.16, cx = x - 0.9 + Math.cos(a) * r, cz = z + 0.3 + Math.sin(a) * r, h = 3.0 + (i * 7 % 5) * 0.36, low = surface(cx, cz) < 0.1 ? 0.45 : GY + 1.0, top = GY + 5.3 - (i % 2 ? 0.5 : 0), len = Math.min(h, top - low); A(CLOD, cx, top - len / 2, cz, { ...LF, col: i % 3 ? '#d2c956' : '#bdb848', solid: false, orb: undefined, hull: i % 3 === 0 }, a, 0, 0, [0.3, len / 2, 0.3]); }
    emit(x - 0.9, GY + 5.4, z + 0.3, 3);
  });
  // an old oak by the north-west path, its acorns on the ground ('zir'), a heap of raked leaves ('lisce') not far off
  const OAK = [-128.5, -38.5];
  broad(OAK[0], OAK[1], 1.15, { col: ['#b8702c', '#7c4414'], trunk: 3.4, r: 0.5, crown: 4.0, bark: ['#5c4a3a', '#382b20'] });
  b.object(() => {
    const NUT = lathe([[0.001, 0], [0.2, 0.06], [0.33, 0.3], [0.34, 0.62], [0.26, 0.9], [0.06, 1.04], [0.001, 1.08]], 10), CUP = lathe([[0.001, 1.12], [0.12, 1.1], [0.37, 0.98], [0.39, 0.7], [0.36, 0.56], [0.33, 0.6], [0.3, 0.92], [0.001, 1.0]], 10);
    const OAKLEAF = face(cut([[0, -0.5], [0.05, -0.34], [0.2, -0.3], [0.14, -0.16], [0.3, -0.06], [0.2, 0.06], [0.34, 0.2], [0.2, 0.28], [0.22, 0.42], [0.08, 0.4], [0, 0.5], [-0.08, 0.4], [-0.22, 0.42], [-0.2, 0.28], [-0.34, 0.2], [-0.2, 0.06], [-0.3, -0.06], [-0.14, -0.16], [-0.2, -0.3], [-0.05, -0.34]], 0.02).rotateX(-Math.PI / 2), 1);
    const X = OAK[0] + 2.2, Z = OAK[1] + 2.6, K = { tag: 'zir', solid: false };
    for (const [ox, oz, ry, rx, s] of [[0, 0, 0.3, 1.45, 1], [0.26, 0.12, 2.0, 1.5, 0.9], [-0.2, 0.26, 4.1, 1.38, 0.95], [0.1, -0.3, 5.0, 0.2, 1.0], [0.46, -0.16, 1.2, 1.5, 0.85]]) { b.push(mat4(X + ox * 1.5, GY + 0.1, Z + oz * 1.5, ry, rx, 0, 0.3 * s)); A(NUT, 0, rx < 1 ? 0 : -0.5, 0, { ...K, col: '#c9974e', bleed: '#8a5a1e', hull: true }); A(CUP, 0, rx < 1 ? 0 : -0.5, 0, { ...K, col: '#7f6238', bleed: '#4c3718', pat: PAT.roof, ps: 0.04 }); b.pop(); }
    for (let i = 0; i < 6; i++) A(OAKLEAF, X - 0.7 + (i * 0.47) % 1.6, GY + 0.045 + i * 0.004, Z - 0.7 + (i * 0.83) % 1.5, { ...K, col: ['#c8802c', '#a8601c', '#d99a3a'][i % 3], bleed: '#7a4212', ink: i % 2 === 0 }, i * 1.7, 0, 0, [0.62, 1, 0.74]);
  });
  const HEAP = [-121, -29.6];
  b.object(() => {
    A(G.HEMI, HEAP[0], GY - 0.02, HEAP[1], { tag: 'lisce', col: '#d08a2e', bleed: '#925a16', hull: true, orb: 'lisce' }, 0.5, 0, 0, [1.5, 0.72, 1.35]);
    for (let i = 0; i < 56; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 42), up = Math.max(0, 1 - q * q), sz = 0.36 + (i * 7 % 5) * 0.035;
      b.push(mat4(HEAP[0] + Math.sin(a) * q * 1.5, GY + 0.72 * Math.sqrt(up) + 0.035, HEAP[1] + Math.cos(a) * q * 1.35, a, (q < 1 ? 0.5 * q : 0.05) + (q < 1 ? 0.1 : 0)));
      A(i % 3 ? MAPLE1 : LEAF1, 0, 0, 0, { tag: 'lisce', col: ['#e8b23a', '#d9702a', '#c8401f', '#e2912e', '#b7a43c'][i % 5], bleed: ['#a8741a', '#96430f', '#84240e', '#9e5c12', '#7a6a1c'][i % 5], solid: false }, rr(0, 6), 0, 0, [sz, 0.03, sz * 1.1]); b.pop(); }
  });
  people.push({ kind: 'rake', x: HEAP[0] + 3.3, y: GY + 0.02, z: HEAP[1] + 1.2, ry: -Math.PI / 2 - 0.35, tag: 'passerby', toolTag: 'grablje', top: '#5f7a4a', bottom: '#4a4034', capCap: false, beanie: true, hatCol: '#7a5a3a' });
  // mushrooms ('gljiva') in the moss under the firs at the forest's edge: red caps with white spots
  const GLJ = [-143.5, -38.5];
  b.object(() => {
    const CAP = lathe([[0.001, 0.36], [0.3, 0.33], [0.62, 0.2], [0.9, 0.02], [1.0, -0.08], [0.9, -0.1], [0.2, -0.02], [0.001, 0]], 14), K = { tag: 'gljiva', solid: false };
    for (const [ox, oz, s, lean] of [[0, 0, 1, 0.08], [0.34, 0.22, 0.62, -0.2], [-0.3, 0.3, 0.46, 0.25], [0.12, -0.36, 0.34, -0.1]]) {
      b.push(mat4(GLJ[0] + ox, GY, GLJ[1] + oz, ox * 9, 0, lean, s));
      A(lathe([[0.001, 0], [0.13, 0], [0.11, 0.1], [0.075, 0.34], [0.07, 0.46], [0.001, 0.46]], 10), 0, 0, 0, { ...K, col: '#fbf6ea', bleed: '#cfc6ac', hull: true }); A(G.CYL12, 0, 0.33, 0, { ...K, col: '#f3ecd8', bleed: '#c4b998', ink: false }, 0, 0, 0, [0.1, 0.03, 0.1]);
      A(CAP, 0, 0.47, 0, { ...K, col: '#d8362a', bleed: '#8e1a12', hull: true }, 0, 0, 0, 0.3);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + (i % 4) * 0.062, y = 0.47 + 0.3 * (0.36 - 0.5 * (r / 0.3) ** 2 * 0.9); A(CLOD, Math.cos(a) * r, y + 0.006, Math.sin(a) * r, { ...K, col: '#fffdf6', bleed: '#d8d2c0', ink: false }, 0, 0, 0, [0.024, 0.012, 0.024]); }
      b.pop();
    }
    for (let i = 0; i < 7; i++) A(CLOD, GLJ[0] - 0.5 + (i * 0.37) % 1.1, GY + 0.05, GLJ[1] - 0.5 + (i * 0.61) % 1.1, { tag: 'park', col: '#7fa04a', bleed: '#52702a', solid: false, ink: false }, i, 0, 0, [0.3, 0.1, 0.26]);
  });
  for (const [x, z, s] of [[-146.5, -41.6, 1.05], [-140.2, -43.4, 0.9], [-149.5, -36.4, 0.8]]) tree(x, GY, z, s, 'spruce', 'park', '#3f6a48', '#274a30');
  // a fallen trunk at the forest's edge, on which the squirrel ('vjeverica') runs to and fro
  const LOG = [[-108.6, -38.2], [-104.4, -40.2]];
  b.object(() => { const [[x0, z0], [x1, z1]] = LOG; b.add(G.CYL12, stick([x0, GY + 0.36, z0], [x1, GY + 0.4, z1], 0.38), { tag: 'props', col: '#7a5f45', bleed: '#4c3927', pat: PAT.planks, ps: 3 }); A(G.CYL12, x0, GY + 0.36, z0, { tag: 'props', col: '#c9a878', bleed: '#94743e', solid: false }, Math.atan2(x1 - x0, z1 - z0), Math.PI / 2, 0, [0.37, 0.03, 0.37]); for (const [u, a] of [[0.3, 0.7], [0.72, -0.8]]) b.add(G.CYL, stick([x0 + (x1 - x0) * u, GY + 0.5, z0 + (z1 - z0) * u], [x0 + (x1 - x0) * u + Math.sin(a) * 0.3, GY + 1.2, z0 + (z1 - z0) * u + Math.cos(a) * 0.6], 0.07), { tag: 'props', col: '#7a5f45', bleed: '#4c3927', solid: false }); });
  // a picnic on the meadow by the west pond: a blanket, a basket of apples ('korpa')
  const PIC = [-128, 28.6];
  b.object(() => {
    box(2.6, 0.03, 2.0, PIC[0], GY + 0.035, PIC[1], { tag: 'props', col: '#c8503a', bleed: '#8a2e1e', pat: PAT.kilim, ps: 1.2, solid: false }, 0.3);
    const K = { tag: 'korpa', solid: false }, X = PIC[0] + 0.5, Z = PIC[1] + 0.2;
    A(lathe([[0.001, 0], [0.26, 0], [0.33, 0.14], [0.36, 0.34], [0.38, 0.36], [0.34, 0.36], [0.3, 0.16], [0.001, 0.12]], 14), X, GY + 0.05, Z, { ...K, col: '#c99a54', bleed: '#8c6426', pat: PAT.planks, ps: 14, hull: true, solid: true, orb: 'korpa' }, 0, 0, 0, [1, 1, 0.8]);
    A(new THREE.TorusGeometry(0.33, 0.024, 6, 16, Math.PI), X, GY + 0.4, Z, { ...K, col: '#b08444', bleed: '#74521e' });
    for (const [ox, oz, c] of [[-0.14, 0.02, '#d2352a'], [0.1, -0.08, '#e0a82e'], [0.05, 0.12, '#c8302a'], [-0.02, -0.02, '#8ab03a'], [0.18, 0.06, '#d2352a']]) A(G.SPHERE, X + ox, GY + 0.36 + (c === '#8ab03a' ? 0.08 : 0), Z + oz * 0.8, { ...K, col: c, bleed: '#6a2a1a', hull: true }, 0, 0, 0, 0.1);
  });
  people.push({ kind: 'jajGuitar', x: PIC[0] - 0.55, y: GY + 0.05, z: PIC[1] + 0.3, ry: 1.1, tag: 'passerby', top: '#4a6a8a' });
  people.push({ kind: 'neuRead', x: PIC[0] + 0.2, y: GY + 0.05, z: PIC[1] - 0.6, ry: 0.5, tag: 'passerby', woman: true, scarfChoice: 'no', top: '#b8703a' });
  // the painter's easel ('stafelaj') by the lake: three legs, a ledge, the canvas with what he sees before him
  const PAINTER = [-41.3, -8.4], EAS = [PAINTER[0] - 0.93, PAINTER[1]];
  b.object(() => {
    b.push(mat4(EAS[0], GY, EAS[1], Math.PI / 2));      // (its picture towards him: +z here looks east)
    const E = { tag: 'stafelaj', col: '#8a5c34', bleed: '#59391d' };
    for (const [p, q] of [[[-0.42, 0, 0.16], [-0.05, 1.9, -0.14]], [[0.42, 0, 0.16], [0.05, 1.9, -0.14]], [[0, 1.86, -0.15], [0, 0, -0.75]]]) b.add(G.CYL, stick(p, q, 0.03), { ...E, wall: true });
    box(0.92, 0.05, 0.1, 0, 1.05, 0.06, { ...E, solid: false }); box(0.5, 0.04, 0.04, 0, 0.5, -0.02, { ...E, solid: false });
    b.push(new THREE.Matrix4().makeRotationX(-0.157).setPosition(0, 1.385, -0.02));
    box(0.84, 0.62, 0.035, 0, 0, 0, { tag: 'stafelaj', col: '#fbf6ea', bleed: '#d2c9b2', orb: 'stafelaj' });
    for (const [x, y, w, h, c] of [[0, 0.2, 0.8, 0.2, '#bcd9e6'], [0, 0.04, 0.8, 0.14, '#d9a23a'], [-0.24, 0.1, 0.2, 0.18, '#d2602c'], [0.22, 0.08, 0.22, 0.16, '#e3b53a'], [0, -0.14, 0.8, 0.26, '#58b09a'], [0.1, -0.1, 0.09, 0.05, '#fffdf6'], [-0.2, -0.18, 0.07, 0.04, '#fffdf6']]) box(w, h, 0.004, x, y, 0.02 + Math.abs(x) * 0.002 + (c === '#fffdf6' ? 0.004 : 0), { tag: 'stafelaj', col: c, bleed: c, solid: false, ink: false, hatch: 0.3 });
    b.pop(); b.pop();
  });
  people.push({ kind: 'sarPaint', x: PAINTER[0], y: GY + 0.02, z: PAINTER[1], ry: -Math.PI / 2, tag: 'slikar', top: '#e8e0cc', atEasel: true, beanie: true, hatCol: '#3a4a6a' });
  // a parked bicycle ('bicikl') leaning on a plane tree
  b.object(() => {
    b.push(mat4(96.9, GY, AZ - 5.8, 0, -0.2, 0));
    const BI = { tag: 'bicikl', col: '#2f7fa8', bleed: '#1c5474', solid: false }, DK = { tag: 'bicikl', col: '#2b2e32', bleed: '#16181a', solid: false };
    for (const ox of [-0.56, 0.56]) { A(new THREE.TorusGeometry(0.34, 0.035, 6, 18), ox, 0.375, 0, DK); for (let i = 0; i < 6; i++) box(0.012, 0.66, 0.012, ox, 0.375, 0, { ...DK, col: '#9aa0a6', ink: false }, 0, 0, i * Math.PI / 6); }
    for (const [p, q] of [[[-0.56, 0.375, 0], [-0.2, 0.86, 0]], [[-0.2, 0.86, 0], [0.02, 0.36, 0]], [[0.02, 0.36, 0], [-0.56, 0.375, 0]], [[-0.18, 0.84, 0], [0.38, 0.9, 0]], [[0.02, 0.36, 0], [0.4, 0.88, 0]], [[0.36, 1.02, 0], [0.56, 0.375, 0]]]) b.add(G.CYL, stick(p, q, 0.022), BI);
    box(0.3, 0.05, 0.16, -0.24, 0.92, 0, DK); box(0.04, 0.04, 0.5, 0.36, 1.04, 0, DK); A(G.CYL12, 0.02, 0.36, 0, { ...DK, col: '#8b9196', bleed: '#5a6066' }, 0, Math.PI / 2, 0, [0.09, 0.04, 0.09]);
    box(0.34, 0.22, 0.26, 0.46, 0.86, 0, { tag: 'bicikl', col: '#c99a54', bleed: '#8c6426', pat: PAT.planks, ps: 14, solid: false });      // a basket on its handlebar
    b.pop();
    b.block(G.BOX, mat4(96.9, GY + 0.55, AZ - 5.9, 0, -0.2, 0, [1.84, 1.1, 0.3]), { wall: true, tag: 'bicikl' });
  });
  // moss ('mahovina') on the wet stones at the west end of the rock, ferns ('paprat') at its east end
  b.object(() => {
    for (const [x, z, s, ry] of [[-121, -56.6, 1.5, 0.4], [-116.6, -58.0, 1.0, 1.9], [-126.5, -55.8, 1.1, 3.0]]) { A(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.42), x - 0.1 * s, GY + 0.34 * s, z + 0.1 * s, { tag: 'mahovina', col: '#7fae3c', bleed: '#4f7a1e', hull: true, solid: false }, ry, 0.12, 0.06, [1.42 * s, 1.16 * s, 1.14 * s]); for (let i = 0; i < 5; i++) A(CLOD, x + Math.cos(i * 1.3 + ry) * 1.5 * s, GY + 0.1, z + 0.4 + Math.sin(i * 1.3 + ry) * 1.0 * s, { tag: 'mahovina', col: i % 2 ? '#8fb848' : '#6f9e34', bleed: '#4a7220', solid: false, ink: false, hull: i % 2 === 0 }, i, 0, 0, [0.46, 0.16, 0.4]); }
  });
  b.object(() => {
    // a frond: a stalk that arches over, a row of leaflets down either side of it, the longest in the middle
    const FROND = (() => { const p = [], ix = [], arch = (t) => 0.46 * Math.sin(t * Math.PI * 0.82), N = 13, quad = (a, c, d, e) => { const n = p.length / 3; p.push(...a, ...c, ...d, ...e); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8; quad([-0.012, arch(t0), t0], [0.012, arch(t0), t0], [0.012, arch(t1), t1], [-0.012, arch(t1), t1]); }
      for (let i = 1; i <= N; i++) { const t = i / (N + 1), w = 0.33 * Math.sin(Math.PI * (0.08 + 0.9 * t)) ** 0.8 * (1 - 0.45 * t), y = arch(t); for (const s of [-1, 1]) quad([0, y, t], [s * w * 0.45, y - 0.02, t - 0.03 + w * 0.12], [s * w * 0.88, y - 0.2 * w, t + w * 0.48], [s * w * 0.45, y - 0.02, t + 0.055 + w * 0.3]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
    for (const [x, z, s] of [[-60.6, -55.6, 1.1], [-58.6, -54.6, 0.85], [-62.4, -54.4, 0.9], [-56.6, -56.2, 1.0]]) { for (let i = 0; i < 9; i++) A(FROND, x, GY + 0.02, z, { tag: 'paprat', col: i % 2 ? '#5f9236' : '#7aa83e', bleed: '#3c641c', solid: false, ink: i % 2 === 0, edge: 20, jitter: 0.006, sway: 0.04, shadow: false }, i * 0.7 + x, -0.16 - (i % 3) * 0.1, 0, [1.25 * s, 1.5 * s, 1.5 * s]); b.block(G.BOX, mat4(x, GY + 0.3, z, 0, 0, 0, [1.6 * s, 0.6, 1.6 * s]), { wall: true, tag: 'paprat' }); }
  });
  // the little spring ('izvor'): water out of a wooden spout between mossy stones, into a hollow from which the brook runs
  const IZ = [-40, -59.4];
  b.object(() => {
    const ST = { tag: 'izvor', col: '#bdb7a8', bleed: '#868070', hull: true, edge: 60, orb: 'izvor' };
    for (const [dx, y, dz, s, q] of [[0, 0.7, -0.9, 1.3, 0.4], [-1.4, 0.35, -0.3, 0.8, 1.9], [1.3, 0.4, -0.4, 0.9, 3.1], [-0.7, 0.25, 0.7, 0.5, 2.2], [0.9, 0.2, 0.9, 0.45, 5]]) A(G.ICO, IZ[0] + dx, GY + y, IZ[1] + dz, ST, q, 0.2, 0, [s, s * 0.9, s * 1.05]);
    b.add(G.CYL, stick([IZ[0], GY + 1.15, IZ[1] - 0.5], [IZ[0], GY + 1.0, IZ[1] + 0.75], 0.09), { tag: 'izvor', col: '#7a5432', bleed: '#523418' });
    const WA = { tag: 'izvor', col: '#8fd6de', bleed: '#4fa3b4', solid: false, ink: false, shadow: false };
    A(G.CYL, IZ[0], GY + 0.5, IZ[1] + 0.84, { ...WA, hull: true, sway: 10.03 }, 0, 0.1, 0, [0.07, 1.0, 0.07]);
    for (const [r, y, c] of [[0.5, 0.012, '#9adfe6'], [0.34, 0.02, '#e2f6fb'], [0.18, 0.028, '#8fd6de']]) A(G.CYL16, IZ[0], WY + y, IZ[1] + 0.95 + 0.6, { ...WA, col: c }, 0, 0, 0, [r, 0.02, r]);
    for (const [dx, dz] of [[-1.0, -0.2], [0.4, -1.2], [1.2, 0.1]]) A(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.45), IZ[0] + dx, GY + 0.6, IZ[1] + dz, { tag: 'izvor', col: '#7fae3c', bleed: '#4f7a1e', solid: false, hull: true }, dx, 0, 0, [0.7, 0.5, 0.6]);
  });
  // the great spring ('vrelo'): where the rock stands in the water, dark hollows under it, and before them the water wells up in rings
  b.object(() => {
    const W = { tag: 'vrelo', solid: false, ink: false, shadow: false };
    for (const [x, w] of [[-97, 5.4], [-88, 6.6], [-80.5, 4.4]]) A(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, WY - 0.1, footZ(x) + 2.0, { ...W, col: '#1f3a3c', bleed: '#102224' }, 0, 0, 0, [w / 2, 1.5, 1.6]);
    for (const [x, z, s] of [[-96.4, -57.0, 1.2], [-88.6, -56.4, 1.5], [-81, -57.2, 1.0], [-92, -54.0, 0.9], [-85.6, -53.4, 0.8]]) { for (const [r, y, c] of [[1.5, 0.012, '#8fd9cc'], [1.05, 0.022, '#c9efe8'], [0.6, 0.032, '#f2fbf9']]) A(G.CYL16, x, WY - 0.03 + y, z, { ...W, col: c, bleed: '#5fbfae' }, 0, 0, 0, [r * s, 0.02, r * s * 0.8]); A(LUMP, x, WY - 0.04, z, { ...W, col: '#f7fdfc', bleed: '#bfe6e0', sway: 10.04, hull: true }, 0, 0, 0, [0.42 * s, 0.14, 0.36 * s]); }
  });
  // a frog ('zaba') on a flat stone in the brook
  const FROG = [-40.15, -27.6];
  b.object(() => { A(G.CYL12, FROG[0], WY + 0.04, FROG[1], { tag: 'props', col: '#b4ae9e', bleed: '#868070', edge: 40 }, 0.4, 0, 0, [0.52, 0.22, 0.4]); });
  A(beast('frog'), FROG[0], WY + 0.15, FROG[1], { tag: 'zaba', hull: true, solid: false }, -1.2, 0, 0, 1.5);
  // a golden leaf ('list') floating on the lake
  const LEAFX = [-95.4, 12.6];
  b.object(() => { A(small.MAPLE, LEAFX[0], WY + 0.0, LEAFX[1], { tag: 'list', col: '#e8a82e', bleed: '#b0621a', solid: false, edge: 80 }, 0.7, 0, 0, [1.25, 0.05, 1.35]); for (const [p, q] of [[[0, 0.03, -0.62], [0, 0.03, 0.5]], [[0, 0.03, -0.3], [0.5, 0.03, 0.0]], [[0, 0.03, -0.3], [-0.5, 0.03, 0.0]], [[0, 0.03, -0.1], [0.36, 0.03, 0.26]], [[0, 0.03, -0.1], [-0.36, 0.03, 0.26]]]) { b.push(mat4(LEAFX[0], WY, LEAFX[1], 0.7)); b.add(G.CYL, stick(p, q, 0.012), { tag: 'list', col: '#a8601c', solid: false, ink: false }); b.pop(); } });
  // the swans' nest ('gnijezdo') on the little island: a great round bed of reeds, one swan sitting on it
  const NEST = [ISLET.x + 0.4, ISLET.z + 0.6];
  b.object(() => {
    A(new THREE.CylinderGeometry(1.15, 1.4, 0.4, 16), NEST[0], GY + 0.2, NEST[1], { tag: 'gnijezdo', col: '#8a7444', bleed: '#5a4a24', orb: 'gnijezdo' }); A(G.CYL16, NEST[0], GY + 0.41, NEST[1], { tag: 'gnijezdo', col: '#d9c68a', bleed: '#a8925a', solid: false, ink: false }, 0, 0, 0, [0.95, 0.03, 0.95]);
    for (let i = 0; i < 60; i++) { const a = i * 2.4, q = (i * 7 % 11) / 11, lv = Math.floor(i / 15), r = 1.22 - lv * 0.05 + q * 0.12, l = 0.6 + (i * 5 % 7) * 0.06, y = GY + 0.06 + lv * 0.1 + q * 0.05, t = a + Math.PI / 2 + ((i * 3 % 5) - 2) * 0.14, e = ((i * 5 % 7) - 3) * 0.05, cx = NEST[0] + Math.cos(a) * r, cz = NEST[1] + Math.sin(a) * r; b.add(TWIG, stick([cx - Math.cos(t) * l, y - e, cz - Math.sin(t) * l], [cx + Math.cos(t) * l, y + e, cz + Math.sin(t) * l], 0.03), { tag: 'gnijezdo', col: ['#c9b06a', '#a88c48', '#d9c68a'][i % 3], bleed: '#6a5424', solid: false, ink: i % 3 === 0 }); }
  });
  A(beast('swan'), NEST[0], GY + 0.3, NEST[1], { tag: 'labud', hull: true, solid: false }, 2.2, 0, 0, 1.0);

  // ==================== REEDS ('trska') ALONG THE WEST POND ====================
  const REED = (() => { const p = []; for (let k = 0; k < 3; k++) { const a = k * 2.1, c = Math.cos(a), s = Math.sin(a), pts = [[0.02, 0, 0.05], [0.07, 0.5, 0.055], [0.2, 0.86, 0.04], [0.34, 1, 0]]; for (let i = 0; i < 3; i++) { const [r0, y0, w0] = pts[i], [r1, y1, w1] = pts[i + 1], P = (r, y, w, sd) => [c * r - s * w * sd, y, s * r + c * w * sd]; p.push(...P(r0, y0, w0, -1), ...P(r0, y0, w0, 1), ...P(r1, y1, w1, 1), ...P(r0, y0, w0, -1), ...P(r1, y1, w1, 1), ...P(r1, y1, w1, -1)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; })();
  b.object(() => {
    const Q = rng(31), q = (lo, hi) => lo + Q() * (hi - lo);
    for (let i = 0; i < 150; i++) {
      const a = q(2.2, 4.9), k = q(0.9, 1.0), x = WEST.x + Math.cos(a) * WEST.rx * k, z = WEST.z + Math.sin(a) * WEST.rz * k, d = field(x, z); if (d > -0.25 || d < -2.6) continue;
      const h = q(1.5, 2.3), TR = { tag: 'trska', col: i % 2 ? '#b9b04a' : '#a8a23e', bleed: '#70702a', solid: false, hull: false, shadow: false };
      A(REED, x, WY - 0.05, z, { ...TR, edge: 80, ink: i % 4 === 0, inkFade: i % 8 !== 0, sway: 0.05 }, i * 2.1, q(-0.1, 0.1), q(-0.1, 0.1), [1, h, 1]);
      if (i % 3 === 0) { A(G.CYL, x, WY + h * 0.56, z, { ...TR, inkFade: true }, 0, 0, 0, [0.03, h * 1.12, 0.03]); A(G.CYL12, x, WY + h * 1.12 + 0.2, z, { ...TR, col: '#8a5a32', bleed: '#583418', edge: 40, hull: true }, 0, 0, 0, [0.085, 0.5, 0.085]); }
    }
  });

  // ==================== MIST ('magla') OVER THE RIVER ====================
  // long thin veils a little above the water and the meadow beside it, pale; they lift when the town comes alive (vrelobosne.js)
  tag('magla').plain = true; tag('magla').sheer = true;
  b.object(() => {
    const VEIL = new THREE.SphereGeometry(1, 12, 4), Q = rng(99), q = (lo, hi) => lo + Q() * (hi - lo);      // (long and thin, well off the ground: lying on the water they looked like ice)
    for (let i = 0; i < 46; i++) { const x = 2 + i * 2.05 + q(-3, 3), z = 76 + (x - 14) * 0.13 + q(-13, 11); A(VEIL, x, GY + q(1.1, 3.7), z, { tag: 'magla', col: i % 2 ? '#f4f7f8' : '#e6eef2', bleed: '#c3d2da', pool: 0.2, hatch: 0, solid: false, air: true, ink: false, hull: false, sway: -2, shadow: false }, q(-0.25, 0.45), 0, 0, [q(6, 12), q(0.15, 0.28), q(0.7, 1.4)]); }
  });
  // rain ('kisa') from a dark cloud over the far side of the mountain
  const RAIN = [112, 62, -150];
  b.object(() => {
    for (const [ox, oy, oz, r] of [[-16, 0, 0, 10], [-5, 3.4, 1, 13.5], [9, 3, -1, 14], [21, 0, 0, 10.5], [2, -1.6, 4, 12]]) A(G.ICO, RAIN[0] + ox, RAIN[1] + oy, RAIN[2] + oz, { tag: 'kisa', col: '#8f97a3', bleed: '#5f6772', hull: true, hatch: 0.6, solid: false, air: true, sway: -18 }, 0, 0, 0, [r, r * 0.55, r]);
    for (let i = 0; i < 44; i++) { const l = 20 + (i * 5 % 7) * 2.2, top = RAIN[1] - 6 - (i * 11 % 5) * 1.6, x = RAIN[0] - 22 + (i * 7.3) % 48, z = RAIN[2] - 4 + (i * 3.7) % 9; box(0.26, l, 0.26, x - l * 0.11, top - l / 2, z, { tag: 'kisa', col: '#7f9ab4', bleed: '#56718c', solid: false, air: true, ink: i % 4 === 0, inkFade: true, shadow: false }, 0, 0, -0.22); }
  });

  // ==================== THE FIJAKER ('fijaker'), ITS HORSE ('konj') AND ITS DRIVER ('kocijas') ====================
  // It stands on the avenue until the town is alive, then drives its round: east on the south side of the road, round the fountain, back west on
  // the north side and round the flower bed. One figure, the horse between the shafts: `rig` holds everything that moves (vrelobosne.js moves it).
  const LANE = 1.5, TURN = 6.2;
  const RIGPATH = new THREE.CatmullRomCurve3([
    ...[14, 40, 70, 100, 130, 160, AX1 - 12.5].map((x) => V(x, 0, AZ + LANE)), ...[[-7.5, 3.6], [-3.3, 5.9], [1.5, 6.1], [5.6, 3.0], [6.3, -1.0], [4.2, -4.8], [0, -6.3], [-4.4, -5.0], [-8.4, -2.6]].map(([dx, dz]) => V(AX1 + dx, 0, AZ + dz)),
    ...[AX1 - 12.5, 160, 130, 100, 70, 40, 14].map((x) => V(x, 0, AZ - LANE)), ...[[7.5, -3.6], [3.3, -5.9], [-1.5, -6.1], [-5.6, -3.0], [-6.3, 1.0], [-4.2, 4.8], [0, 6.3], [4.4, 5.0], [8.4, 2.6]].map(([dx, dz]) => V(AX0 + dx, 0, AZ + dz)),
  ], true, 'centripetal');
  // (where it stands until then is where its round has it six metres along: so it does not jump when it sets off)
  RIGPATH.arcLengthDivisions = 900; RIGPATH.updateArcLengths();
  const RLEN = RIGPATH.getLength(), rback = RIGPATH.getPointAt((6 - 0.98) / RLEN), rdir = RIGPATH.getPointAt((6 + 3.25) / RLEN).sub(rback).setY(0).normalize(), RIGRY = Math.atan2(rdir.x, rdir.z);
  const rig = new THREE.Group(), RIG0 = V(rback.x + rdir.x * 0.98, GY + 0.035, rback.z + rdir.z * 0.98); rig.position.copy(RIG0); rig.rotation.y = RIGRY; scene.add(rig);
  const wheels = [], horse = new THREE.Group(), HS = 1.06; horse.position.set(0, 0, 3.25); rig.add(horse);
  {
    const BLK = ['#26282c', '#121316'], RED = ['#8e2a2e', '#5c1518'], GOLD = ['#d5b043', '#9e7f22'], BRASS = ['#c9a23a', '#8a6a1c'];
    const piece = (geo, t, [c, d], parent = rig, x = 0, y = 0, z = 0, s = 1, hull = 1.2) => dynMesh(geo, t, c, d, parent, x, y, z, s, hull);
    // the body: a shallow black boat on curved springs, a red seat with its back, the folded hood behind it, the driver's box in front
    const BODY = one([new THREE.CylinderGeometry(0.62, 0.5, 2.5, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mat4(0, 1.1, -0.1, 0, 0, Math.PI, [1.06, 0.8, 1])], [G.BOX, mat4(0, 1.08, -0.1, 0, 0, 0, [1.24, 0.07, 2.5])], [G.BOX, mat4(0, 1.36, 1.02, 0, 0, 0, [1.1, 0.5, 0.46])], [G.BOX, mat4(0, 1.24, 1.5, 0, -0.45, 0, [0.9, 0.05, 0.5])], [G.BOX, mat4(0, 0.74, -0.1, 0, 0, 0, [0.1, 0.1, 2.5])]);
    piece(BODY, 'fijaker', BLK);
    piece(one([G.BOX, mat4(0, 1.24, -0.62, 0, 0, 0, [1.06, 0.2, 0.56])], [G.BOX, mat4(0, 1.58, -0.94, 0, -0.16, 0, [1.06, 0.62, 0.14])], [G.BOX, mat4(0, 1.2, 0.26, 0, 0, 0, [1.0, 0.14, 0.36])], [G.BOX, mat4(0, 1.66, 1.02, 0, 0, 0, [1.04, 0.1, 0.44])], [G.BOX, mat4(0, 1.86, 0.82, 0, -0.12, 0, [1.04, 0.36, 0.07])]), 'fijaker', RED, rig, 0, 0, 0, 1, 1.1);
    piece(one(...[0, 1, 2].map((i) => [new THREE.CylinderGeometry(0.72, 0.72, 1.24, 10, 1, false, 0, Math.PI * 0.42).rotateZ(Math.PI / 2), mat4(0, 1.36 + i * 0.04, -0.98, 0, -1.25 + i * 0.2, 0, [1, 1 - i * 0.12, 1 - i * 0.12])])), 'fijaker', ['#3a3438', '#1f1b1e'], rig, 0, 0, 0, 1, 1.0);
    piece(one(...[-1, 1].flatMap((s) => [[G.CYL, stick([s * 0.48, 0.46, 1.14], [s * 0.42, 0.98, 3.9], 0.03)], [G.BOX, mat4(s * 0.66, 1.52, 1.0, 0, 0, 0, [0.1, 0.22, 0.1])], [G.CYL, stick([s * 0.6, 0.55, -0.98], [s * 0.6, 0.92, -0.5], 0.025)], [G.CYL, stick([s * 0.6, 0.42, 1.08], [s * 0.6, 0.9, 0.7], 0.025)]]), [G.CYL, stick([-0.62, 0.55, -0.98], [0.62, 0.55, -0.98], 0.035)], [G.CYL, stick([-0.6, 0.42, 1.08], [0.6, 0.42, 1.08], 0.035)]), 'fijaker', ['#4a3a2c', '#2a1f16'], rig, 0, 0, 0, 1, 1.0);
    piece(one(...[-1, 1].map((s) => [G.SPHERE, mat4(s * 0.66, 1.68, 1.0, 0, 0, 0, [0.07, 0.09, 0.07])])), 'fijaker', GOLD, rig, 0, 0, 0, 1, 0);
    // four wheels with their spokes (they turn)
    const wheel = (r) => one([new THREE.TorusGeometry(r - 0.035, 0.035, 6, 22).rotateY(Math.PI / 2), new THREE.Matrix4()], [new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8).rotateZ(Math.PI / 2), new THREE.Matrix4()], ...Array.from({ length: 10 }, (_, i) => [G.BOX, new THREE.Matrix4().makeRotationX(i * Math.PI / 5).multiply(mat4(0, (r - 0.04) / 2, 0, 0, 0, 0, [0.03, r - 0.06, 0.03]))]));
    for (const [z, r] of [[-0.98, 0.55], [1.08, 0.42]]) for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 0.66, r, z); rig.add(g); piece(wheel(r), 'fijaker', ['#b8452c', '#7a2414'], g, 0, 0, 0, 1, 1.0); wheels.push({ g, r }); }
    // the horse: a grey in harness. Its body, its neck with the head, and each leg are pieces of their own, so that it can trot
    const COAT = { coat: '#d9d4c8', low: '#a9a498', mane: '#f1eee6', plain: true }, hide = (g, keep) => { for (const n of ['trunk', 'neck', 'hd', 'tail']) g[n].visible = keep === 'body' && n !== 'neck' && n !== 'hd'; g.legs.forEach((l, i) => { l.visible = keep === i; }); };
    const part = (o, parent, at) => { const m = new THREE.Mesh(paintGeo(beast('horse', { ...COAT, ...o }), { seed: [RIG0.x + 3.25, GY + 1.2, RIG0.z], radius: 12, dur: 2.8, hatch: 0.45 }), washMat('konj')); m.scale.setScalar(HS); if (at) m.position.copy(at).multiplyScalar(-HS); addHull(m, 1.2); parent.add(m); return m; };
    const hBody = new THREE.Group(); horse.add(hBody); part({ pose: (g) => hide(g, 'body'), bit: 'body' }, hBody);
    const NECK = V(0, 1.36, 0.6), hNeck = new THREE.Group(); hNeck.position.copy(NECK).multiplyScalar(HS); hBody.add(hNeck); { const m = new THREE.Mesh(paintGeo(beast('horse', { ...COAT, part: 'neck' }), { seed: [RIG0.x + 4, GY + 1.6, RIG0.z], radius: 12, dur: 2.8, hatch: 0.45 }), washMat('konj')); m.scale.setScalar(HS); addHull(m, 1.2); hNeck.add(m); }
    const hLegs = [[0.13, 0.46], [-0.13, 0.46], [0.13, -0.5], [-0.13, -0.5]].map(([x, z], i) => { const hip = V(x, 0.98, z), g = new THREE.Group(); g.position.copy(hip).multiplyScalar(HS); horse.add(g); part({ pose: (q) => hide(q, i), bit: 'leg' + i }, g, hip); return g; });
    // its harness: a padded collar, a girth with a pad on the back, the straps back to the shafts, blinkers and reins
    piece(one([new THREE.TorusGeometry(0.3, 0.06, 7, 16), mat4(0, 1.36 * HS, 0.58 * HS, 0, 0.5, 0, [0.86, 1.1, 1])], [new THREE.TorusGeometry(0.335, 0.035, 6, 16), mat4(0, 1.22 * HS, 0.14 * HS, 0, 0, 0, [0.9, 1.06, 1])], [G.BOX, mat4(0, 1.57 * HS, 0.14 * HS, 0, 0, 0, [0.26, 0.05, 0.2])], ...[-1, 1].flatMap((s) => [[G.BOX, beam([s * 0.3, 1.2 * HS, 0.5], [s * 0.36, 1.12 * HS, -0.9], 0.02, 0.06)], [G.BOX, beam([s * 0.31, 1.25 * HS, -0.6], [s * 0.3, 1.02 * HS, -0.86], 0.02, 0.05)]])), 'konj', ['#3b2a20', '#1f1510'], hBody, 0, 0, 0, 1, 1.0);
    piece(one(...[-1, 1].map((s) => [G.SPHERE, mat4(s * 0.3, 1.5 * HS, 0.6 * HS, 0, 0, 0, [0.03, 0.03, 0.03])])), 'konj', BRASS, hBody, 0, 0, 0, 1, 0);
    piece(one(...[-1, 1].map((s) => [G.CYL, stick([s * 0.09, 2.1, 1.5], [s * 0.07, 1.98, 4.5], 0.008)])), 'fijaker', ['#3b2a20', '#1f1510'], rig, 0, 0, 0, 1, 0);      // the reins, from his hands to the collar
    k.rig = { g: rig, horse, hBody, hNeck, hLegs, wheels, path: RIGPATH, len: RIGPATH.getLength(), s: 0, HS, home: RIG0.clone(), blocks: [] };
  }
  // what the bird feels of it: the carriage and the horse, two blocks that go along with them
  k.rig.blocks.push(b.block(G.BOX, mat4(RIG0.x, GY + 1.2, RIG0.z, RIGRY, 0, 0, [1.5, 2.3, 3.3]), { tag: 'fijaker', orb: 'fijaker' }), b.block(G.BOX, mat4(RIG0.x + rdir.x * 3.3, GY + 1.05, RIG0.z + rdir.z * 3.3, RIGRY, 0, 0, [0.8, 2.0, 2.5]), { tag: 'konj', orb: 'konj' }));
  people.push({ kind: 'sarDriver', tag: 'kocijas', x: RIG0.x + rdir.x * 1.02, y: RIG0.y + 1.3, z: RIG0.z + rdir.z * 1.02, ry: RIGRY, top: '#3a3f4a', bottom: '#2c2c30', capCap: true, capTag: 'kocijas', hairCol: '#b8b4ac' });

  // ==================== PEOPLE ====================
  const PY = GY + 0.04;
  people.push({ kind: 'umbrella', x: -80.5, y: PY, z: -25.0, ry: 0.1, tag: 'passerby', woman: true, scarfChoice: 'no', toolTag: 'kisobran', toolCol: '#c8442c', top: '#5a6b5e' });
  people.push({ kind: 'walk', x: -95.5, y: PY, z: 26.9, to: [-105.5, 23.3], speed: 0.9, tag: 'passerby', top: '#4a5a68', bottom: '#3a3a40', neckScarfTag: 'sal', neckScarfCol: '#d9902c', neckScarfBleed: '#9e6418' });
  people.push({ kind: 'walk', x: -107.4, y: PY, z: -23.9, to: [-98.6, -27.5], speed: 0.85, tag: 'passerby', woman: true, scarfChoice: 'no', coatTag: 'kaput', coatCol: '#8a3d32', coatBleed: '#5e241c' });
  people.push({ kind: 'walk', x: -153.7, y: PY, z: 3.6, to: [-153.4, -7.4], speed: 0.9, dog: true, tag: 'passerby', top: '#6a7a4a', beanie: true, hatCol: '#c8452c' });
  people.push({ kind: 'blStroller', x: 144, y: PY, z: AZ + 3.9, ry: -Math.PI / 2, tag: 'passerby', woman: true, scarfChoice: 'yes', scarfCol: '#b8563a', top: '#4f6d7c', strollerTag: 'kolica' });
  people.push({ kind: 'photo', x: -93.4, y: PY, z: 19.4, ry: 2.4, tag: 'fotograf', top: '#7a5a3a', beanie: true, hatCol: '#3a5a4a' });
  people.push({ kind: 'sarFeed', tag: 'dijete', x: -53.0, y: PY, z: 16.6, ry: Math.PI + 0.6, woman: true, sc: 0.68, scarfChoice: 'no', top: '#d46b42' });
  people.push({ kind: 'fisher', x: 112.6, y: PY, z: 80.6, ry: 0, tag: 'ribar', top: '#5a6b4a', sunHat: true });
  // on the avenue: a cyclist on its north side, walkers on its south side, a reader on one bench and an old man resting on another
  people.push({ kind: 'bike', x: 26, y: PY, z: AZ - 3.7, to: [164, AZ - 3.7], speed: 3.2, tag: 'passerby', top: '#c8a23a' });
  people.push({ kind: 'walk', x: 38, y: PY, z: AZ + 3.7, to: [122, AZ + 3.7], speed: 1.0, tag: 'passerby', woman: true, scarfChoice: 'no', top: '#8a5a6a' });
  people.push({ kind: 'walk', x: 132, y: PY, z: AZ + 3.4, to: [66, AZ + 3.4], speed: 0.8, tag: 'passerby', hairCol: '#c4c0b8', top: '#5a5a4a', neckScarfTag: 'passerby', neckScarfCol: '#7a8a9a', neckScarfBleed: '#4a5a6a' });
  people.push({ kind: 'sarReadBench', tag: 'passerby', x: 126.3, y: PY, z: AZ - 5.72, ry: 0, hairCol: '#c2beb6', top: '#685e52' });
  people.push({ kind: 'sit', tag: 'passerby', x: 53.6, y: PY, z: AZ + 5.72, ry: Math.PI, woman: true, scarfChoice: 'yes', scarfCol: '#c2a05a', top: '#7a4a5a' });
  // in the park: friends talking on the bridge and by the gate, somebody resting on a bench by the lake
  for (const [x, y, z, ry, o] of [[-87.5, GY + 0.74, -17.4, 0.9, { top: '#3c70a8' }], [-86.5, GY + 0.76, -16.7, -2.2, { woman: true, scarfChoice: 'no', top: '#b8452c' }], [-39.8, PY, 31.2, 1.2, { top: '#6a5a4a', beanie: true, hatCol: '#e8b830' }], [-38.7, PY, 31.9, -2.0, { woman: true, scarfChoice: 'yes', top: '#5a7a6a' }], [182.6, PY, 44.6, 0.5, { top: '#7a4a3a' }], [183.6, PY, 45.5, -2.4, { woman: true, scarfChoice: 'no', top: '#3a6a8a' }], [-64.6, PY, -38.4, 2.6, { top: '#8a6a3a', sc: 0.72 }], [-63.6, PY, -39.3, -0.6, { woman: true, scarfChoice: 'no', top: '#6a4a7a' }]]) people.push({ kind: 'chat', x, y, z, ry, tag: 'passerby', ...o });
  people.push({ kind: 'sit', tag: 'passerby', x: -79.9, y: PY, z: -30.6, ry: -0.06, top: '#4a5a4a', hairCol: '#c9c5bc' });
  people.push({ kind: 'read', tag: 'passerby', x: -52.4, y: PY, z: 36.5, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#a85a3a' });

  // ==================== ANIMALS ====================
  // swans ('labud') gliding in slow rounds on the lake and on the springs' pond: [middle x, z, how far in x and z, speed, where on its round, the water it floats on]
  const swans = [];
  for (const [cx, cz, rx, rz, dir, ph, wy, size] of [[-61, 6.4, 6.5, 3.6, 1, 0.4, WY - 0.06, 1], [-68, -12, 5, 4, -1, 2.2, WY - 0.06, 1], [-102, -4, 2.6, 6, 1, 4.4, WY - 0.06, 1], [-92, -48, 9, 4.2, -1, 1.0, WY - 0.03, 1], [-60.4, 6.0, 4.6, 2.2, 1, 1.6, WY - 0.06, 0.74]]) {
    const g = new THREE.Group(); g.position.set(cx + Math.cos(ph) * rx, wy, cz + Math.sin(ph) * rz); g.rotation.y = Math.atan2(-Math.sin(ph) * rx * dir, Math.cos(ph) * rz * dir); scene.add(g);
    moving('swan', {}, 'labud', g, size);
    swans.push({ g, cx, cz, y: wy, rx, rz, dir, a: ph, v: 0.42 * size });
  }
  // trout ('pastrmka') in the clear channel below the springs, at the surface so that their spots show
  for (const [hx, hz, r, sp, ph] of [[-68.2, -25.2, 1.3, 0.5, 0], [-67.9, -24.6, 0.8, 0.66, 2.4]]) {
    const g = new THREE.Group(); g.position.set(hx + Math.cos(ph) * r, WY - 0.05, hz + Math.sin(ph) * r); g.rotation.y = -ph; scene.add(g);
    const m = moving('river', {}, 'pastrmka', g, 1.2); m.position.y = 0.05; m.rotation.z = 0.5;
    k.fish.push({ g, home: V(hx, WY - 0.05, hz), rx: r, rz: r, speed: sp, phase: ph });
  }
  const ducks = [[-136, 1.5, 0.4, 2.2], [-130.6, -4.4, 2.0, 1.8], [-139.6, -5.2, 4.0, 1.6], [-128, 4.6, 1.0, 1.5]].map(([x, z, ry, r]) => ({ x, y: WY - 0.07, z, ry, r, tag: 'patka' }));
  people.push({ kind: 'heron', tag: 'caplja', x: -143.6, y: WY - 0.12, z: 7.4, ry: 2.0 });
  const SQ = { x: LOG[0][0] + (LOG[1][0] - LOG[0][0]) * 0.22, y: GY + 0.76, z: LOG[0][1] + (LOG[1][1] - LOG[0][1]) * 0.22, ry: Math.atan2(LOG[1][0] - LOG[0][0], LOG[1][1] - LOG[0][1]), span: 2.2, tag: 'vjeverica' };
  // sparrows and crows about the park, a hedgehog in the leaves, pigeons on the round place before the hotel
  for (const [kind, x, y, z, ry] of [['sparrow', -51.4, PY, 34.4, 0.6], ['sparrow', -50.6, PY, 35.0, 2.4], ['crow', -118.6, PY, -6.4, 1.2], ['crow', 70.5, PY, 47.5, 3.0], ['hedgehog', -124.4, PY, -27.2, 0.8], ['sparrow', 81.2, PY, AZ + 8.6, 1.0]]) people.push({ kind, tag: 'park', x, y, z, ry });
  const pigeons = { x: AX1 + 12.6, y: GY + 0.05, z: AZ - 5.4, count: 7, spread: 1.5, tag: 'park', fh: 10, fx: AX1 + 10, fz: AZ - 30, fr: 8 };

  // ==================== THE ORBS ====================
  const at = (from, to, look) => ({ from, to, look }), R0X = RIG0.x, R0Z = RIG0.z;
  // the first: the avenue
  orb('aleja', [100, GY + 4, AZ], 60, 'wide', GY + 0.4, { stage: 0, at: V(160, GY + 2.4, AZ), near: { p: [160, GY, AZ], r: 2.2 }, also: ['platan', 'fenjer', 'klupa'], wideView: at([176, 3.2, AZ + 0.8], [170, 3.8, AZ - 0.8], [100, 4.4, AZ]) });
  orb('platan', [132.6, GY + 7, AZ - 6.5], 12, 'close', GY + 14, { at: V(135.4, GY + 2.4, AZ - 4.6), near: { p: [135.4, GY, AZ - 4.6], r: 1.2 }, view: at([134, 4.2, 5], [139, 4.6, 6], [132.6, GY + 7, AZ - 6.5]) });
  orb('kesten', [KES[0] + 1.75, GY + 0.1, KES[1] + 2.5], 2.0, 'close', GY + 0.6, { at: V(KES[0] + 3.6, GY + 2.0, KES[1] + 4.2), near: { p: [KES[0] + 3.6, GY, KES[1] + 4.2], r: 0.9 }, view: at([KES[0] + 0.6, GY + 1.2, KES[1] + 4.6], [KES[0] + 2.9, GY + 1.2, KES[1] + 4.9], [KES[0] + 1.75, GY + 0.1, KES[1] + 2.4]) });
  orb('lipa', [LIPA[0], GY + 6, LIPA[1]], 9, 'close', GY + 11, { at: V(LIPA[0] + 2.6, GY + 2.4, LIPA[1] + 4.8), near: { p: [LIPA[0] + 2.6, GY, LIPA[1] + 4.8], r: 1.1 }, view: at([28, 4.4, 20.4], [31.6, 4.8, 21.2], [LIPA[0], GY + 5.4, LIPA[1]]) });
  orb('fijaker', [R0X + 0.2, GY + 1.3, R0Z], 4.2, 'close', GY + 2.6, { at: V(R0X - 0.4, GY + 2.3, R0Z + 3.0), near: { p: [R0X - 0.4, GY, R0Z + 3.0], r: 1.0 }, also: ['konj', 'kocijas'], view: at([R0X - 1.5, GY + 2.0, R0Z + 7.6], [R0X + 3.4, GY + 2.2, R0Z + 7.8], [R0X + 1.3, GY + 1.3, R0Z]) });
  orb('konj', [R0X + 3.5, GY + 1.3, R0Z], 2.6, 'close', GY + 2.4, { at: V(R0X + 5.4, GY + 2.3, R0Z + 2.8), near: { p: [R0X + 5.4, GY, R0Z + 2.8], r: 1.0 }, view: at([R0X + 7.6, GY + 1.9, R0Z + 4.0], [R0X + 5.7, GY + 1.9, R0Z + 4.6], [R0X + 3.5, GY + 1.25, R0Z]) });
  orb('kocijas', [R0X + 1.02, GY + 2.3, R0Z], 1.6, 'close', GY + 3.3, { at: V(R0X + 0.6, GY + 2.3, R0Z - 2.8), near: { p: [R0X + 0.6, GY, R0Z - 2.8], r: 1.0 }, also: ['fijaker'], view: at([R0X + 4.4, GY + 2.6, R0Z - 3.0], [R0X + 3.4, GY + 2.6, R0Z - 3.8], [R0X + 1.02, GY + 2.25, R0Z]) });
  orb('fenjer', [114, GY + 3.6, AZ - 5.3], 3, 'close', GY + 5.0, { at: V(114, GY + 2.4, AZ - 3.0), near: { p: [114, GY, AZ - 3.0], r: 1.0 }, view: at([111.4, GY + 3.0, AZ + 0.8], [116.6, GY + 3.2, AZ + 1.2], [114, GY + 3.2, AZ - 5.3]) });
  orb('vila', [VILLA[0], GY + 6, VILLA[1]], 16, 'close', GY + 13, { at: V(VILLA[0] + 1.2, GY + 2.4, VILLA[1] + 11.6), near: { p: [VILLA[0] + 1.2, GY, VILLA[1] + 11.6], r: 1.2 }, view: at([66, 5, 18.6], [61, 5.6, 21], [VILLA[0], GY + 6, VILLA[1] + 1]) });
  orb('bicikl', [96.9, GY + 0.6, AZ - 5.8], 2.2, 'close', GY + 1.6, { at: V(97.8, GY + 2.2, AZ - 3.4), near: { p: [97.8, GY, AZ - 3.4], r: 1.0 }, view: at([95.2, GY + 1.5, AZ - 2.2], [98.8, GY + 1.5, AZ - 2.0], [96.9, GY + 0.6, AZ - 5.8]) });
  orb('klupa', [78, GY + 0.5, AZ - 5.7], 2.4, 'close', GY + 1.4, { at: V(78, GY + 2.2, AZ - 3.4), near: { p: [78, GY, AZ - 3.4], r: 1.0 }, view: at([75.4, GY + 1.5, AZ - 1.6], [80.6, GY + 1.6, AZ - 1.4], [78, GY + 0.55, AZ - 5.7]) });
  orb('kolica', [143.2, GY + 0.6, AZ + 3.9], 1.6, 'close', GY + 1.5, { at: V(142.6, GY + 2.2, AZ + 5.5), near: { p: [142.6, GY, AZ + 5.5], r: 0.9 }, view: at([141, GY + 1.5, AZ + 0.6], [144.6, GY + 1.5, AZ + 0.4], [143.3, GY + 0.7, AZ + 3.9]) });
  // the river, the Roman bridge and Ilidža
  orb('rijeka', [40, RY, 81.6], 40, 'wide', RY + 0.4, { at: V(40, RY + 2.4, 81.6), swim: { p: [40, RY, 81.6], r: 3.2 }, wideView: at([-8, 7, 58], [-2, 8, 54], [46, -0.5, 82]) });
  orb('most', [BRX, 1.2, 88], 24, 'wide', BRTOP + 1.2, { at: V(BRX, BRTOP + 2.6, 88), near: { p: [BRX, BRTOP + 0.09, 88], r: 1.5 }, wideView: at([72, 4.2, 97], [70, 5.0, 91], [BRX, 0.8, 88]) });
  orb('ribar', [112.6, GY + 1.0, 80.6], 2.6, 'close', GY + 2.3, { at: V(110.4, GY + 2.2, 79.4), near: { p: [110.4, GY, 79.4], r: 0.9 }, view: at([107, 1.6, 84.8], [109.4, 1.7, 86.2], [112.8, GY + 1.1, 81.4]) });
  orb('fontana', [FT.x, GY + 1.5, FT.z], 6, 'close', GY + 3.2, { at: V(FT.x - 7.4, GY + 2.4, FT.z - 4.4), near: { p: [FT.x - 7.4, GY, FT.z - 4.4], r: 1.1 }, view: at([FT.x - 8.5, 3.6, FT.z + 2.5], [FT.x - 7.5, 4, FT.z - 4], [FT.x, GY + 1.4, FT.z]) });
  orb('hotel', [HX - 3, GY + 5, AZ], 46, 'wide', GY + 12.4, { at: V(HX - 13, GY + 2.4, AZ), near: { p: [HX - 13, GY, AZ], r: 1.4 }, wideView: at([AX1 - 16, 9, AZ - 22], [AX1 - 14, 10, AZ - 16], [HX - 4, GY + 4.6, AZ]) });
  orb('paviljon', [PV[0], GY + 3.4, PV[1]], 9, 'close', GY + 7.6, { at: V(PV[0], GY + 2.4, PV[1] - 5.6), near: { p: [PV[0], GY, PV[1] - 5.6], r: 1.0 }, view: at([PV[0] - 9, 3.6, PV[1] - 7], [PV[0] - 5, 4.2, PV[1] - 10], [PV[0], GY + 3.4, PV[1]]) });
  // the park
  orb('kapija', [-33.3, GY + 2.2, AZ], 6, 'close', GY + 4.6, { at: V(-37.4, GY + 2.4, AZ), near: { p: [-37.4, GY, AZ], r: 1.1 }, view: at([-41.5, 2.6, AZ + 3.2], [-40.5, 2.9, AZ - 3.4], [-33.3, GY + 2.0, AZ]) });
  orb('putokaz', [SIGN[0], GY + 2.3, SIGN[1]], 3, 'close', GY + 3.3, { at: V(SIGN[0] + 1.9, GY + 2.3, SIGN[1] + 1.9), near: { p: [SIGN[0] + 1.9, GY, SIGN[1] + 1.9], r: 0.9 }, view: at([SIGN[0] + 3.6, GY + 2.4, SIGN[1] + 4.6], [SIGN[0] - 0.6, GY + 2.5, SIGN[1] + 5.4], [SIGN[0], GY + 2.3, SIGN[1]]) });
  orb('staza', [-100, GY, 25.2], 26, 'wide', GY + 0.3, { at: V(-100.6, GY + 2.4, 25.2), near: { p: [-100.6, GY, 25.2], r: 1.3 }, wideView: at([-84, 12, 44], [-92, 13, 46], [-106, 0.5, 16]) });
  orb('kisobran', [-80.33, GY + 2.2, -24.78], 1.8, 'close', GY + 2.9, { at: V(-82.8, GY + 2.3, -25.6), near: { p: [-82.8, GY, -25.6], r: 0.9 }, view: at([-82.0, GY + 2.0, -21.2], [-79.2, GY + 2.1, -21.0], [-80.4, GY + 1.9, -24.9]) });
  orb('sal', [-95.5, GY + 1.5, 26.9], 0.8, 'close', GY + 2.2, { at: V(-94.4, GY + 2.2, 29.2), near: { p: [-94.4, GY, 29.2], r: 0.9 }, view: at([-98.2, GY + 1.7, 24.6], [-97.7, GY + 1.7, 26.9], [-95.5, GY + 1.45, 26.9]) });
  orb('kaput', [-107.4, GY + 1.1, -23.9], 1.6, 'close', GY + 2.2, { at: V(-109.8, GY + 2.2, -21.8), near: { p: [-109.8, GY, -21.8], r: 0.9 }, view: at([-104.4, GY + 1.6, -23.4], [-104.9, GY + 1.6, -26.4], [-107.4, GY + 1.1, -23.9]) });
  orb('pas', [-154.25, GY + 0.4, 2.85], 1.4, 'close', GY + 1.2, { tags: ['dog'], at: V(-151.5, GY + 2.0, 3.6), near: { p: [-151.5, GY, 3.6], r: 0.9 } });
  orb('slikar', [PAINTER[0], GY + 1.1, PAINTER[1]], 2.4, 'close', GY + 2.3, { at: V(PAINTER[0] + 0.6, GY + 2.2, PAINTER[1] + 2.4), near: { p: [PAINTER[0] + 0.6, GY, PAINTER[1] + 2.4], r: 0.9 }, also: ['stafelaj'], view: at([PAINTER[0] - 3.2, GY + 1.7, PAINTER[1] + 3.2], [PAINTER[0] - 2.2, GY + 1.7, PAINTER[1] + 3.8], [PAINTER[0] - 0.4, GY + 1.15, PAINTER[1]]) });
  orb('stafelaj', [EAS[0], GY + 1.3, EAS[1]], 1.6, 'close', GY + 2.3, { at: V(EAS[0] - 0.4, GY + 2.2, EAS[1] - 2.6), near: { p: [EAS[0] - 0.4, GY, EAS[1] - 2.6], r: 0.9 }, view: at([EAS[0] + 2.4, GY + 1.8, EAS[1] - 2.4], [EAS[0] + 2.9, GY + 1.8, EAS[1] - 1.6], [EAS[0], GY + 1.3, EAS[1]]) });
  orb('fotograf', [-93.4, GY + 1.1, 19.4], 2.4, 'close', GY + 2.3, { at: V(-95.6, GY + 2.2, 20.8), near: { p: [-95.6, GY, 20.8], r: 0.9 }, view: at([-90.6, GY + 1.6, 17.8], [-91.9, GY + 1.6, 16.5], [-93.4, GY + 1.2, 19.4]) });
  orb('dijete', [-53.0, GY + 0.75, 16.6], 1.7, 'close', GY + 1.7, { at: V(-51.0, GY + 2.0, 17.8), near: { p: [-51.0, GY, 17.8], r: 0.9 }, view: at([-56.0, GY + 1.2, 15.6], [-54.8, GY + 1.2, 13.8], [-53.0, GY + 0.75, 16.6]) });
  orb('lisce', [HEAP[0], GY + 0.4, HEAP[1]], 3, 'close', GY + 1.1, { at: V(HEAP[0] - 1.6, GY + 2.0, HEAP[1] - 2.6), near: { p: [HEAP[0] - 1.6, GY, HEAP[1] - 2.6], r: 0.9 } });
  orb('grablje', [HEAP[0] + 2.3, GY + 0.5, HEAP[1] + 1.0], 1.8, 'close', GY + 1.6, { at: V(HEAP[0] + 3.0, GY + 2.1, HEAP[1] + 3.8), near: { p: [HEAP[0] + 3.0, GY, HEAP[1] + 3.8], r: 0.9 } });
  orb('zir', [OAK[0] + 2.3, GY + 0.1, OAK[1] + 2.6], 1.4, 'close', GY + 0.6, { at: V(OAK[0] + 4.2, GY + 1.9, OAK[1] + 4.2), near: { p: [OAK[0] + 4.2, GY, OAK[1] + 4.2], r: 0.8 }, view: at([OAK[0] + 3.5, GY + 0.9, OAK[1] + 4.6], [OAK[0] + 1.9, GY + 0.95, OAK[1] + 4.9], [OAK[0] + 2.4, GY + 0.1, OAK[1] + 2.7]) });
  orb('vjeverica', [SQ.x, SQ.y + 0.2, SQ.z], 1.0, 'close', SQ.y + 0.8, { at: V(SQ.x + 1.0, GY + 2.0, SQ.z + 2.6), near: { p: [SQ.x + 1.0, GY, SQ.z + 2.6], r: 0.9 } });
  orb('gljiva', [GLJ[0], GY + 0.3, GLJ[1]], 1.2, 'close', GY + 0.9, { at: V(GLJ[0] + 1.9, GY + 1.9, GLJ[1] + 1.7), near: { p: [GLJ[0] + 1.9, GY, GLJ[1] + 1.7], r: 0.8 }, view: at([GLJ[0] + 1.6, GY + 0.8, GLJ[1] + 1.7], [GLJ[0] - 0.4, GY + 0.85, GLJ[1] + 2.2], [GLJ[0], GY + 0.25, GLJ[1]]) });
  orb('korpa', [PIC[0] + 0.5, GY + 0.3, PIC[1] + 0.2], 1.2, 'close', GY + 0.9, { at: V(PIC[0] + 2.3, GY + 1.9, PIC[1] + 1.7), near: { p: [PIC[0] + 2.3, GY, PIC[1] + 1.7], r: 0.8 } });
  // the lake
  orb('jezero', [LAKE.x, WY, LAKE.z], 60, 'wide', WY + 0.4, { at: V(-66, WY + 2.4, 2.0), swim: { p: [-66, WY, 2.0], r: 3.4 }, also: ['ostrvo', 'mostic', 'labud'], wideView: at([-40, 26, 44], [-52, 28, 50], [-80, 0, -4]) });
  orb('ostrvo', [ISLE.x, GY, ISLE.z], 24, 'wide', GY + 0.4, { at: V(-83.4, GY + 2.4, 6.6), also: ['vrba', 'mostic', 'jezero'], wideView: at([-104, 14, 30], [-112, 15, 22], [ISLE.x, 1.5, ISLE.z]) });
  orb('mostic', [-87, GY + 0.8, -16.3], 12, 'close', GY + 2, { at: V(-87, GY + 2.96, -14.2), near: { p: [-87, GY + 0.72, -14.2], r: 1.2 }, view: at([-100.5, 2.4, -20.6], [-99, 2.8, -14.4], [-87, GY + 0.9, -16.3]) });
  orb('vrba', [VRBA[0] - 0.9, GY + 4.4, VRBA[1] + 0.3], 8, 'close', GY + 8, { at: V(-89.6, GY + 2.4, -3.0), near: { p: [-89.6, GY, -3.0], r: 1.0 }, view: at([-84, 3.4, 3.6], [-83, 3.8, -1.5], [VRBA[0] - 0.9, GY + 3.6, VRBA[1] + 0.3]) });
  orb('labud', [-55.0, WY + 0.5, 7.8], 3, 'close', WY + 1.4, { at: V(-57.4, WY + 2.3, 9.9), swim: { p: [-57.4, WY, 9.9], r: 2.4 } });
  orb('gnijezdo', [NEST[0], GY + 0.5, NEST[1]], 3, 'close', GY + 1.6, { at: V(NEST[0] - 2.0, GY + 2.1, NEST[1] + 2.2), near: { p: [NEST[0] - 2.0, GY, NEST[1] + 2.2], r: 0.9 }, also: ['labud'] });
  orb('list', [LEAFX[0], WY + 0.05, LEAFX[1]], 1.3, 'close', WY + 0.6, { at: V(LEAFX[0] - 1.3, WY + 2.0, LEAFX[1] + 1.5), swim: { p: [LEAFX[0] - 1.3, WY, LEAFX[1] + 1.5], r: 1.5 } });
  orb('pastrmka', [-68.1, WY, -25.0], 2.6, 'close', WY + 0.6, { at: V(-68.0, WY + 2.1, -21.6), swim: { p: [-68.0, WY, -21.6], r: 1.6 } });
  orb('slap', [LIPX + 0.3, (WY + RY) / 2, 3.8], 9, 'close', WY + 0.6, { at: V(-38.4, GY + 2.2, -0.6), near: { p: [-38.4, GY, -0.6], r: 1.0 }, also: ['jezero', 'rijeka'], view: at([-35.6, 0.5, 8.6], [-35.2, 0.8, 2.6], [LIPX - 0.4, RY + 0.5, 3.8]) });
  orb('patka', [-136, WY + 0.2, 1.5], 5, 'close', WY + 0.8, { at: V(-133.2, WY + 2.2, 3.6), swim: { p: [-133.2, WY, 3.6], r: 2.4 } });
  orb('trska', [-146.5, WY + 1.2, -5.5], 9, 'close', WY + 2.6, { at: V(-150.8, GY + 2.3, -11.2), near: { p: [-150.8, GY, -11.2], r: 1.0 } });
  orb('caplja', [-143.6, WY + 0.8, 7.4], 2.2, 'close', WY + 1.9, { at: V(-147.2, GY + 2.2, 10.6), near: { p: [-147.2, GY, 10.6], r: 0.9 } });
  orb('zaba', [FROG[0], WY + 0.3, FROG[1]], 1.0, 'close', WY + 0.9, { at: V(FROG[0] - 2.4, GY + 1.9, FROG[1] - 0.9), near: { p: [FROG[0] - 2.4, GY, FROG[1] - 0.9], r: 0.8 } });
  // the restaurant
  orb('restoran', [RX, GY + 3.4, RZ], 18, 'close', GY + 8.2, { at: V(RX - 2, GY + 2.4, RZ + 8.4), near: { p: [RX - 2, GY, RZ + 8.4], r: 1.2 }, also: ['terasa'], view: at([-84, 5.4, 6], [-58, 5.4, 4], [RX, GY + 3, RZ - 2]) });
  orb('terasa', [RX, DECK + 0.6, 17.4], 12, 'close', DECK + 2.4, { at: V(-58.9, DECK + 2.2, 14.0), near: { p: [-58.9, DECK, 14.0], r: 0.9 }, also: ['sto', 'stolica'], view: at([-52, 4.4, 6], [-56, 4.8, 3], [RX, DECK + 0.4, 17.6]) });
  orb('sto', [TABLES[0][0], DECK + 0.75, TABLES[0][1]], 1.4, 'close', DECK + 1.6, { at: V(TABLES[0][0], DECK + 2.1, 13.5), near: { p: [TABLES[0][0], DECK, 13.5], r: 0.7 }, view: at([-74.9, DECK + 1.7, 13.0], [-71.8, DECK + 1.7, 12.9], [TABLES[0][0], DECK + 0.6, TABLES[0][1]]) });
  orb('stolica', [TABLES[3][0] + 0.92, DECK + 0.5, TABLES[3][1]], 1.2, 'close', DECK + 1.5, { at: V(-68.2, DECK + 2.0, 21.5), near: { p: [-68.2, DECK, 21.5], r: 0.7 }, view: at([-67.2, DECK + 1.5, 21.4], [-67.5, DECK + 1.5, 18.0], [TABLES[3][0] + 0.92, DECK + 0.5, TABLES[3][1]]) });
  orb('caj', [TABLES[1][0], DECK + 0.85, TABLES[1][1]], 0.8, 'close', DECK + 1.6, { at: V(TABLES[1][0], DECK + 2.1, 13.5), near: { p: [TABLES[1][0], DECK, 13.5], r: 0.7 } });
  orb('konobar', [-74.6, DECK + 1.1, 17.4], 2.2, 'close', DECK + 2.3, { at: V(-75.2, DECK + 2.2, 19.6), near: { p: [-75.2, DECK, 19.6], r: 0.8 }, view: at([-72.0, DECK + 1.6, 19.5], [-72.4, DECK + 1.6, 15.5], [-74.6, DECK + 1.1, 17.4]) });
  orb('dim', [RX + 4.6, GY + 10.2, RZ + 1.6], 5, 'close', GY + 11.6, { tags: ['smoke'], at: V(-55.6, GY + 2.4, 30.2), near: { p: [-55.6, GY, 30.2], r: 1.0 }, also: ['restoran'], view: at([-52, 6, 40], [-49, 6.6, 34], [RX + 4.6, GY + 9.6, RZ + 1.6]) });
  // the springs under Igman
  orb('planina', [-60, 60, -190], 200, 'wide', 40, { at: V(-22, GY + 2.4, -36), near: { p: [-22, GY, -36], r: 1.5 }, also: ['suma', 'stijena'], wideView: at([30, 34, 70], [10, 38, 80], [-70, 44, -170]) });
  orb('suma', [-170, 40, -120], 120, 'wide', 30, { at: V(-160, GY + 2.4, -34), near: { p: [-160, GY, -34], r: 1.4 }, also: ['planina'], wideView: at([-120, 30, 10], [-110, 34, 20], [-190, 44, -130]) });
  orb('stijena', [-90, GY + 6, -62], 60, 'wide', GY + 13, { at: V(-50.4, GY + 2.4, -53.2), near: { p: [-50.4, GY, -53.2], r: 1.1 }, wideView: at([-104, 8, -22], [-80, 9, -20], [-90, 6, -62]) });
  orb('mahovina', [-120, GY + 0.8, -57], 5, 'close', GY + 2.2, { at: V(-119.4, GY + 2.2, -52.2), near: { p: [-119.4, GY, -52.2], r: 0.9 }, also: ['stijena'], view: at([-123.4, GY + 1.6, -51.4], [-117.4, GY + 1.7, -51.2], [-120, GY + 0.7, -57]) });
  orb('paprat', [-60, GY + 0.6, -55.4], 4, 'close', GY + 1.7, { at: V(-61.6, GY + 2.1, -51.6), near: { p: [-61.6, GY, -51.6], r: 0.9 }, also: ['stijena'], view: at([-62.0, GY + 1.3, -51.4], [-58.2, GY + 1.3, -51.2], [-60, GY + 0.5, -55.4]) });
  orb('izvor', [IZ[0], GY + 0.9, IZ[1] + 0.3], 3.4, 'close', GY + 2.2, { at: V(IZ[0] - 2.8, GY + 2.2, IZ[1] + 3.6), near: { p: [IZ[0] - 2.8, GY, IZ[1] + 3.6], r: 0.9 }, also: ['potok'], view: at([IZ[0] - 2.4, GY + 1.3, IZ[1] + 4.6], [IZ[0] + 1.6, GY + 1.4, IZ[1] + 4.8], [IZ[0], GY + 0.6, IZ[1] + 0.4]) });
  orb('potok', [-40.5, WY, -41], 14, 'close', WY + 0.5, { at: V(-44.0, GY + 2.2, -40.4), near: { p: [-44.0, GY, -40.4], r: 1.0 }, view: at([-45.4, 3.2, -24.6], [-43.6, 3.6, -27], [-40, 0, -44]) });
  orb('magla', [50, 2, 82], 60, 'wide', 3, { at: V(22, GY + 2.4, 69.4), near: { p: [22, GY, 69.4], r: 1.4 }, also: ['rijeka', 'park'], wideView: at([-7, 2.3, 68.5], [-3, 2.7, 65], [60, 3.4, 84]) });
  orb('kisa', [RAIN[0], RAIN[1] - 14, RAIN[2]], 50, 'wide', 40, { at: V(74, GY + 2.4, -26), near: { p: [74, GY, -26], r: 1.4 }, also: ['planina', 'suma'], wideView: at([92, 40, -52], [100, 42, -56], [RAIN[0] - 2, RAIN[1] - 15, RAIN[2]]) });
  // the last: the great spring itself
  orb('vrelo', [-89, WY, -56], 34, 'wide', WY + 1, { stage: 2, at: V(-90, WY + 2.4, -49), swim: { p: [-90, WY, -49], r: 3.2 }, also: ['stijena'], wideView: at([-98, 5, -24], [-84, 6, -22], [-89, 2.4, -58]) });

  // ==================== THE PARK'S TREES, BUSHES AND FALLEN LEAVES ====================
  // old trees in gold and red all through the park and along the river, bushes, leaves on the grass, the paths and the water:
  // all of it clear of the water, the paths, the houses, the people, the places where a word opens and the way its camera looks
  {
    const Q = rng(1892), q = (lo, hi) => lo + Q() * (hi - lo), pick = (l) => l[Math.floor(Q() * l.length)], lanes = [], used = [];
    for (const o of k.orbs) {
      const f = o.focus, n = (o.near || o.swim)?.p; lanes.push([f.x, f.z, f.x, f.z, o.size < 6 ? o.size * 0.6 + 2.2 : Math.min(o.size * 0.22, 6)]); if (n) lanes.push([n[0], n[2], ...(o.size < 6 ? [f.x, f.z] : [n[0], n[2]]), 2.6]);
      for (const v of [o.view, o.wideView]) if (v) { const far = Math.hypot(v.look[0] - v.from[0], v.look[2] - v.from[2]), cut = Math.min(1, (v.from[1] > 12 ? 12 : 46) / far); for (const e of [v.from, v.to]) lanes.push([e[0], e[2], e[0] + (v.look[0] - e[0]) * cut, e[2] + (v.look[2] - e[2]) * cut, 2.4]); lanes.push([v.from[0], v.from[2], v.to[0], v.to[2], 3]); }
    }
    for (const p of k.people) lanes.push([p.x, p.z, ...(p.to || [p.x, p.z]), 2.2]);
    for (let i = 0; i < FLIGHT.length - 1; i++) lanes.push([FLIGHT[i][1], FLIGHT[i][3], FLIGHT[i + 1][1], FLIGHT[i + 1][3], 5.4]); lanes.push([-66, 2, FLIGHT[0][1], FLIGHT[0][3], 5.4]);
    for (const [, , from, to, lf, lt] of SHOTS) { lanes.push([from[0], from[2], to[0], to[2], 5]); for (const [e, l] of [[from, lf], [to, lt]]) { const far = Math.hypot(l[0] - e[0], l[2] - e[2]), cut = Math.min(1, 16 / far); lanes.push([e[0], e[2], e[0] + (l[0] - e[0]) * cut, e[2] + (l[2] - e[2]) * cut, 3.6]); } }
    for (const pts of Object.values(WAYS)) for (let i = 0; i < pts.length - 1; i++) lanes.push([...pts[i], ...pts[i + 1], 2.6]);
    for (const [x, z, ry] of BENCHES) lanes.push([x, z, x + Math.sin(ry) * 5, z + Math.cos(ry) * 5, 2.2]);
    for (const [x, z] of LAMPS) lanes.push([x, z, x, z, 1.2]);
    lanes.push([AX0 - 12, AZ, AX1 + 12, AZ, 11.4], [AX1, AZ, AX1, AZ, 13], [AX0, AZ, AX0, AZ, 12.5], [PV[0], PV[1], PV[0], PV[1], 8], [BRX, BRZ0 - 10, BRX, BRZ0 + BAY * 5 + 10, 5], [RX, RZ - 6, RX, RZ, 13.5], [HX, AZ - 24, HX, AZ + 24, 12], [KES[0], KES[1], KES[0], KES[1], 7], [LIPA[0], LIPA[1], LIPA[0], LIPA[1], 6.6], [OAK[0], OAK[1], OAK[0], OAK[1], 7.4], [VRBA[0], VRBA[1], VRBA[0], VRBA[1], 6], [-33.3, AZ - 8, -33.3, AZ + 8, 3], [PIC[0], PIC[1], PIC[0], PIC[1], 4.5], [-144.5, -39, -144.5, -39, 5]);
    for (const [x, z, w] of [[VILLA[0], VILLA[1] + 2, 11], [118, 7, 11], [146, 55, 11], [14, -22, 8], [84, -20, 8], [150, -16, 8], [186, -4, 8], [112, -52, 8], [170, -50, 8], [60, 62, 8], [182, 80, 8], [30, -62, 8], [216, 78, 8]]) lanes.push([x, z, x, z, w]);
    const clear = (x, z, m) => lanes.every(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * u, z - az - dz * u) > w + m; });
    const dry = (x, z, m) => x < -168 || x > 334 || z < -70 || z > 120 || field(x, z) > m;
    const spread = (n, x0, x1, z0, z1, gap, m, wet, f) => { let made = 0; for (let i = 0; i < n * 16 && made < n; i++) { const x = q(x0, x1), z = q(z0, z1); if (z < footZ(x) + 5 || Math.hypot(x, z) > 300 || !dry(x, z, wet) || !clear(x, z, m) || used.some(([X, Z, g]) => Math.hypot(X - x, Z - z) < Math.max(g, gap))) continue; used.push([x, z, gap]); made++; f(x, z); } };
    const bush = (x, z, s) => { const c = pick(AUT); A(BUSH, x, GY + 0.44 * s, z, { tag: 'park', col: c[0], bleed: c[1], hull: true, sway: 0.05 }, q(0, 6.28), 0, 0, s); };
    spread(44, -166, -14, -60, 62, 11.4, 1.6, 2.6, (x, z) => broad(x, z, q(0.85, 1.2)));      // the park
    spread(10, -166, -40, -62, -30, 11.4, 1.2, 2.2, (x, z) => (Q() < 0.5 ? tree(x, GY, z, q(0.8, 1.1), 'spruce', 'park', '#3f6a48', '#274a30') : broad(x, z, q(0.9, 1.2))));      // thicker under the mountain
    spread(30, -30, 230, 40, 124, 12, 1.6, 3.0, (x, z) => broad(x, z, q(0.85, 1.3)));      // the meadows towards the river and beyond it
    spread(26, -10, 226, -110, 20, 12, 1.6, 2, (x, z) => broad(x, z, q(0.8, 1.15), Q() < 0.3 ? { col: ['#c9433a', '#8a2018'], crown: 2.6, trunk: 2.6 } : {}));      // gardens and the plain to the north
    spread(14, -230, -150, -40, 110, 13, 1.6, 2, (x, z) => broad(x, z, q(0.9, 1.3)));      // the far west
    spread(60, -166, 220, -60, 122, 6.2, 1.0, 1.4, (x, z) => bush(x, z, q(0.8, 1.3)));
    // fallen leaves: thick under the avenue's trees and beside the paths, thin on the grass; a few sailing on the lake
    b.object(() => {
      const LC = [['#e3aa35', '#a8731a'], ['#d97f2c', '#9a4c14'], ['#c8502a', '#8a2a12'], ['#e6c04e', '#b08a22'], ['#b98a3a', '#7c561a']], leaf = (x, z, y, s) => { const [c, d] = pick(LC); A(Q() < 0.6 ? MAPLE1 : LEAF1, x, y, z, { tag: 'park', col: c, bleed: d, solid: false, ink: false, shadow: false }, q(0, 6.28), 0, 0, [s, 0.02, s * 1.1]); };
      for (let i = 0; i < 260; i++) { const x = q(AX0 + 2, AX1 - 2), z = AZ + (Q() < 0.5 ? -1 : 1) * q(2.6, 9.5); leaf(x, z, GY + 0.045 + (i % 5) * 0.003, q(0.3, 0.46)); }
      for (let i = 0; i < 420; i++) { const x = q(-160, -16), z = q(-58, 56); if (!dry(x, z, 0.3)) continue; leaf(x, z, GY + 0.045 + (i % 5) * 0.003, q(0.3, 0.48)); }
      for (let i = 0; i < 90; i++) { const x = q(-150, -44), z = q(-58, 20), d = field(x, z); if (d > -0.8) continue; leaf(x, z, WY - (z < -33 ? 0.03 : 0.06) + 0.012 + (i % 4) * 0.002, q(0.32, 0.5)); }
    });
  }

  const world = k.finish({ start: V(171, GY, AZ), fleur: V(-66, GY + 15.5, 2), leap: V(-26.5, RY, 40), leafEmitters, animals, ducks, squirrel: SQ, pigeons, fountain: { x: FT.x, y: FT.y, z: FT.z }, fountainTag: 'fontana' });
  world.rig = k.rig; world.swans = swans;
  return world;
}
