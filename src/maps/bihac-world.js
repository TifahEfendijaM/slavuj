// Bihać (spring): 3D storybook world built to Mostar/Sarajevo/Jajce/Travnik standards.
// North is -z (Sokolac watchtower & National Park Una), South is +z, Emerald Una River flows north through x = -14..14, y = 0.
import * as THREE from 'three';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import S from '../settings.js';
import * as small from './small.js';
import { beast, moving } from '../fauna.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tinted, put, rope } from './things.js';

export const TOWN_Y = 4.0;
export const FOREST_Y = 12.0;
export const HILL_Y = 26.0;
export const SUN_BIHAC = new THREE.Vector3(0.62, 0.58, 0.52).normalize();

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat4(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
  );
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
const CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
const CYL16 = new THREE.CylinderGeometry(1, 1, 1, 16);
const CONE4 = new THREE.ConeGeometry(1, 1, 4);
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const DODE = new THREE.DodecahedronGeometry(1, 0);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
// the same with fewer corners, for what is small: an eye or a flower, a tuft, a fruit of a heap (nobody sees it from below)
const DOT = new THREE.IcosahedronGeometry(1, 0);
const CAP = new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, 0.98);
const TUFT = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const FRUIT = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, 2.1);
// the balls of a tree's crown, each [x, y, z, r, height against width]: one shape for each of them, without what lies hidden inside its neighbours
const crown = (...balls) => balls.map(([x, y, z, r, q = 0.88], i) => {
  const p = ICO.attributes.position, P = [], N = [];
  for (let k = 0; k < p.count; k += 3) {
    const n = [0, 1, 2].map((j) => [p.getX(k + j), p.getY(k + j), p.getZ(k + j)]), t = n.map(([u, v, w]) => [x + u * r, y + v * r * q, z + w * r]);
    if (balls.some(([X, Y, Z, R, Q = 0.88], o) => o !== i && t.every(([u, v, w]) => Math.hypot(u - X, (v - Y) / Q, w - Z) < R * 0.92))) continue;
    t.forEach((v, j) => { P.push(...v); N.push(n[j][0], n[j][1] / q, n[j][2]); });
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
});
const CROWN = crown([0, 4.9, 0, 1.9, 0.92], [1.25, 4.0, 0, 1.3, 0.86], [-0.833, 4.2, 0.932, 1.2, 0.86]);
const ASH = crown([0, 6.5, 0, 2.0, 0.86], [-1.75, 5.35, 0.5, 1.45, 0.86], [1.8, 5.55, 0.2, 1.5, 0.86], [0.2, 5.2, 1.35, 1.35, 0.86], [0.1, 5.3, -1.4, 1.4, 0.86]);

const TAPER = new THREE.CylinderGeometry(0.68, 1, 1, 7);
const turned = (p, n = 12) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
const plate = (p) => new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);      // cut out of a board: drawn as (x, y), 1 thick
// on the water: a thin curved stroke, 1 long (x); it lies flat and is seen from above
const STROKE = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(0, 0.42, 0.5, 0); s.quadraticCurveTo(0, 0.2, -0.5, 0); return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2); })();
// and a long wavy line, thin at both ends: the river's current
const FLOW = (() => { const s = new THREE.Shape(), P = Array.from({ length: 25 }, (_, i) => [i / 24 - 0.5, Math.sin(i / 24 * Math.PI * 3.2) * 0.05]), w = (x) => 0.02 * Math.sqrt(Math.max(0, 1 - 4 * x * x)); P.forEach(([x, y], i) => (i ? s.lineTo(x, y + w(x)) : s.moveTo(x, y))); for (const [x, y] of P.slice().reverse()) s.lineTo(x, y - w(x)); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); })();
// several shapes in one piece, each as [shape, x, y, z, ry, rx, rz, s]: a moving thing needs one mesh for each of its colours, not for each of its parts
const bundle = (...parts) => {
  const gs = parts.map(([g, ...m]) => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(mat4(...m))), out = new THREE.BufferGeometry();
  for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = new Float32Array(gs.reduce((s, g) => s + g.attributes.position.count, 0) * k); let i = 0;
    for (const g of gs) { a.set(g.attributes[n].array, i); i += g.attributes.position.count * k; }
    out.setAttribute(n, new THREE.BufferAttribute(a, k));
  }
  return out;
};
// the tube of a raft: closed, its bow and stern raised
const RAFT = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.86, 0, -1.2], [0.86, 0, 0], [0.86, 0, 1.2], [0.5, 0.17, 1.86], [-0.5, 0.17, 1.86], [-0.86, 0, 1.2], [-0.86, 0, 0], [-0.86, 0, -1.2], [-0.5, 0.17, -1.86], [0.5, 0.17, -1.86]].map((p) => new THREE.Vector3(...p)), true), 30, 0.3, 8, true);
const VEST = plate([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.02], [0.4, 0.1], [0.35, 0.24], [0.34, 0.5], [0.17, 0.5], [0.1, 0.28], [0, 0.1], [-0.1, 0.28], [-0.17, 0.5], [-0.34, 0.5], [-0.35, 0.24], [-0.4, 0.1], [-0.5, 0.02]]);
const SHIELD = plate([[-0.5, 0.4], [-0.24, 0.45], [0, 0.5], [0.24, 0.45], [0.5, 0.4], [0.49, 0.02], [0.4, -0.2], [0.23, -0.38], [0, -0.5], [-0.23, -0.38], [-0.4, -0.2], [-0.49, 0.02]]);
const BLADE = plate([[-0.5, 0.5], [0.5, 0.5], [0.42, -0.4], [0, -0.5], [-0.42, -0.4]]);
const CRACK = plate([[-0.32, 0.5], [-0.12, 0.31], [-0.3, 0.17], [0.02, 0.03], [-0.1, -0.1], [0.24, -0.24], [0.12, -0.34], [0.34, -0.5], [0.3, -0.33], [0.42, -0.23], [0.1, -0.09], [0.2, 0.05], [-0.1, 0.18], [0.05, 0.32]]);
// a frond of a fern: its root at -z, small leaves along both sides, 1 long
const FROND = (() => { const r = []; for (let i = 0; i < 7; i++) { const y = -0.4 + i * 0.12; r.push([0.045, y], [0.5 * (1 - (i / 7.6) ** 1.7) * (i ? 1 : 0.62), y + 0.11]); } return new THREE.ShapeGeometry(new THREE.Shape([[0.04, -0.5], ...r, [0, 0.5], ...r.reverse().map(([x, y]) => [-x, y]), [-0.04, -0.5]].map(([x, y]) => new THREE.Vector2(x, -y)))).rotateX(-Math.PI / 2); })();
const ROSE = plate(Array.from({ length: 36 }, (_, i) => { const a = i / 18 * Math.PI, r = 0.3 + 0.2 * Math.cos(a * 6); return [Math.cos(a) * r, Math.sin(a) * r]; }));
const CUIRASS = turned([[0, -0.5], [0.36, -0.5], [0.33, -0.34], [0.46, 0.06], [0.5, 0.24], [0.4, 0.42], [0.2, 0.5], [0, 0.5]]);
const SKIRT = turned([[0, -0.5], [0.5, -0.5], [0.36, 0.5], [0, 0.5]]);
const PITCHER = turned([[0, -0.5], [0.26, -0.5], [0.3, -0.45], [0.5, -0.12], [0.45, 0.1], [0.24, 0.28], [0.21, 0.36], [0.33, 0.5], [0.27, 0.5], [0.15, 0.34]], 14);
const BOWL = turned([[0, -0.5], [0.22, -0.5], [0.24, -0.4], [0.43, -0.06], [0.5, 0.5], [0.45, 0.5], [0.37, 0], [0.16, -0.3], [0, -0.32]], 16);
const PEAR = turned([[0, -0.5], [0.3, -0.44], [0.5, -0.14], [0.42, 0.16], [0.16, 0.42], [0.07, 0.5], [0, 0.5]]);
const RING = (r, t, arc = Math.PI * 2, n = 12) => new THREE.TorusGeometry(r, t, 4, n, arc);      // (always with hull: its edges would be drawn all along it)
const POT = turned([[0, -0.5], [0.34, -0.5], [0.47, -0.32], [0.5, -0.08], [0.42, 0.18], [0.37, 0.3], [0.44, 0.44], [0.44, 0.5], [0.36, 0.5], [0.33, 0.3]], 14);

// ---- things in their own colours (made as src/maps/things.js makes them): each is ONE piece for Builder.add or dynMesh, with the two or three parts that tell it from everything else ----
const gBox = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(BOX, x, y, z, [w, h, d], ry, rx, rz);
const gRod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => put(CYL12, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const gBall = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(SPHERE, x, y, z, [sx, sy, sz], ry, rx, rz);
const gDot = (x, y, z, sx, sy = sx, sz = sx, ry = 0) => put(DOT, x, y, z, [sx, sy, sz], ry);      // a ball of few faces, for what is small (never with ink: every edge of it would be drawn)
const STUD = new THREE.SphereGeometry(1, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);      // half a ball, its round side to +z: a rivet, a pearl on a frame
const gTube = (pts, r, n = 7, seg = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), seg || pts.length * 4, r, n, false);
const poly = (pts) => (s) => pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
const gFront = (draw, depth, curve = 8) => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -depth / 2); };      // drawn from the front as (x, y), so thick
const gSide = (draw, width, curve) => gFront(draw, width, curve).rotateY(-Math.PI / 2);      // drawn from the side as (z, y), so wide across
const gFlat = (draw, thick, curve) => gFront(draw, thick, curve).rotateX(Math.PI / 2);      // drawn from above as (x, z), so thick
const smooth = (g) => { g.computeVertexNormals(); return g; };
// a shape whose colour runs from one to another across it (the red cheek of an apricot): towards `dir` it is `to`
const blushed = (geo, from, to, dir, k = 0.72) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), P = g.attributes.position, n = P.count, a = new THREE.Color(from), b = new THREE.Color(to), c = new THREE.Color(), d = new THREE.Vector3(...dir).normalize(), v = new THREE.Vector3(), tint = new Float32Array(n * 3), dark = new Float32Array(n * 3);
  for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
  for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, v.fromBufferAttribute(P, i).normalize().dot(d) * 0.9 + 0.25)); c.copy(a).lerp(b, t * t * (3 - 2 * t)); tint.set([c.r, c.g, c.b], i * 3); dark.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 3)); return g;
};

// The boat of the Una ('lađa') in its own colours, 6.3 long, its bow at -z: a slice of it from t0 to t1 (0 = the tip of the bow, 1 = the stern), so that bow, middle and stern can each be a word.
// Three planks of three browns along each side, a dark rail on them, pale boards inside; the first `deck` stretches are covered over
const hullAt = (t) => { const b = 0.72 * Math.min(1, 0.06 + 1.9 * t ** 0.8) * (1 - 0.7 * Math.max(0, t - 0.6)), k = -0.26 + 0.81 * Math.max(0, 1 - t / 0.28) ** 2 + 3.5 * Math.max(0, t - 0.75) ** 2; return { z: -3.3 + t * 6.3, b, c: Math.max(0.01, b - 0.08), h: 0.42 + 0.62 * Math.max(0, 1 - t / 0.35) ** 2 + 1.6 * Math.max(0, t - 0.65) ** 2, k, l: k + 0.24 }; };
const inAt = (t, y) => { const { c, h, l } = hullAt(t); return c * (0.74 + 0.26 * (y - l) / (h - l)); };      // half the room inside the boat at that height
const OAK = { top: ['#8a5a30', '#5c3a1c'], mid: ['#ad7641', '#74491f'], low: ['#99673a', '#633e1c'], rail: ['#6a4424', '#3f2712'], inside: ['#c59a60', '#8a6434'], floor: ['#ab8150', '#765228'], keel: ['#7a5230', '#4c3118'], deck: ['#cfa66c', '#94703c'], seat: ['#d2aa70', '#96723c'], pale: ['#e3c48e', '#a88752'], iron: ['#5a5f66', '#2c2f33'] };
function lada(t0, t1, n, deck = 0, O = OAK) {
  const pos = [], tint = [], dark = [], cols = [O.top, O.mid, O.low, O.keel, O.low, O.mid, O.top, O.rail, O.inside, O.floor, O.inside, O.rail].map((c) => c.map((x) => new THREE.Color(x)));
  const cut = (t) => { const { z, b, c, h, k, l } = hullAt(t), R = [0, 0.3, 0.64, 1].map((f) => [b * (1 - 0.26 * f), h + (k - h) * f, z]); return [...R, ...R.slice().reverse().map(([x, y]) => [-x, y, z]), [-c, h, z], [-c * 0.74, l, z], [c * 0.74, l, z], [c, h, z]]; };
  const quad = (p, q, r, s, [c, d]) => { for (const v of [p, q, r, p, r, s]) { pos.push(...v); tint.push(c.r, c.g, c.b); dark.push(d.r, d.g, d.b); } }, up = ([x, y, z]) => [x, y + 0.012, z];
  for (let i = 0; i < n; i++) {
    const p = cut(t0 + (t1 - t0) * i / n), q = cut(t0 + (t1 - t0) * (i + 1) / n);
    for (let j = 0; j < 12; j++) quad(p[j], q[j], q[(j + 1) % 12], p[(j + 1) % 12], cols[j]);
    if (i < deck) quad(up(p[7]), up(q[7]), up(q[0]), up(p[0]), O.deck.map((x) => new THREE.Color(x)));
  }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', pos], ['tint', tint], ['dark', dark]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  return smooth(g);
}
const ribs = (...ts) => ts.flatMap((t) => { const { z, c, h, l } = hullAt(t), L = Math.hypot(0.26 * c, h - l) - 0.02, a = Math.atan2(0.26 * c, h - l); return [-1, 1].map((s) => [gBox(s * (0.87 * c - 0.022), (h + l) / 2, z, 0.04, L, 0.07, 0, 0, -s * a), ...OAK.rail]); });
const thwart = (z, y, d = 0.28) => [gBox(0, y, z, 2 * inAt((z + 3.3) / 6.3, y) - 0.01, 0.05, d), ...OAK.seat];
// its middle: the hull, three seats, the ribs, and a paddle laid over the seats
const LADA_MID = mergeGeometries([lada(0.27, 0.76, 9), tinted([
  ...[-1.0, 0.25, 1.3].map((z) => thwart(z, 0.3)), ...ribs(0.31, 0.42, 0.51, 0.62, 0.7),
  [gRod(0.3, 0.37, 0.28, 0.024, 2.3, 0, Math.PI / 2), ...OAK.pale], [gBox(0.3, 0.37, 1.44, 0.15, 0.04, 0.045), ...OAK.pale],
  [gFlat((s) => { s.moveTo(-0.028, 0.85); s.lineTo(0.028, 0.85); s.bezierCurveTo(0.11, 1.0, 0.13, 1.4, 0.07, 1.6); s.quadraticCurveTo(0, 1.68, -0.07, 1.6); s.bezierCurveTo(-0.13, 1.4, -0.11, 1.0, -0.028, 0.85); }, 0.03).rotateY(Math.PI).translate(0.3, 0.385, 0), ...OAK.pale],
])]);
// its bow ('pramac'): drawn up to a point, with the stem standing over it, a little deck, a ring, and the mooring rope coiled on the deck
const LADA_BOW = (() => {
  const dy = (z) => hullAt((z + 3.3) / 6.3).h + 0.012, coil = [];
  for (let i = 0; i <= 44; i++) { const a = i / 44 * 5.2 * Math.PI, r = 0.035 + 0.1 * i / 44, z = -2.56 + Math.sin(a) * r; coil.push([Math.cos(a) * r, dy(z) + 0.03 + (i > 30 ? 0.03 : 0), z]); }
  coil.push([0.09, dy(-2.78) + 0.035, -2.78], [0.03, dy(-2.9) + 0.05, -2.9], [0, dy(-2.97) + 0.07, -2.97]);
  return mergeGeometries([lada(0, 0.27, 10, 7), rope(coil, 0.026, '#efe0b6', '#a8905a'), tinted([
    [gSide((s) => { s.moveTo(-3.24, 0.5); s.lineTo(-3.32, 0.52); s.quadraticCurveTo(-3.35, 0.86, -3.39, 1.08); s.quadraticCurveTo(-3.42, 1.22, -3.37, 1.23); s.quadraticCurveTo(-3.32, 1.23, -3.31, 1.1); s.quadraticCurveTo(-3.28, 0.86, -3.24, 0.5); }, 0.085), ...OAK.rail],
    [new THREE.TorusGeometry(0.055, 0.014, 5, 10).translate(0, dy(-2.99) + 0.06, -2.99), ...OAK.iron], ...ribs(0.2),
  ])]);
})();
// its stern ('krma'): the hull drawn in, the board that closes it (three planks and their rail) and the helmsman's seat
const LADA_STERN = (() => {
  const w = (y) => 0.385 + 0.135 * (y + 0.04) / 0.66, plank = (y0, y1, c) => [gFront(poly([[-w(y0), y0], [w(y0), y0], [w(y1), y1], [-w(y1), y1]]), 0.08).translate(0, 0, 2.97), ...c];
  return mergeGeometries([lada(0.76, 1, 7), tinted([
    plank(-0.04, 0.18, OAK.low), plank(0.18, 0.4, OAK.mid), plank(0.4, 0.62, OAK.top), [gBox(0, 0.645, 2.97, 1.1, 0.055, 0.13), ...OAK.rail],
    thwart(2.48, 0.4, 0.42), ...ribs(0.84),
    ...[-1, 1].map((s) => [gFlat(poly([[s * 0.44, 2.93], [s * 0.44, 2.6], [s * 0.2, 2.93]]), 0.04).translate(0, 0.6, 0), ...OAK.rail]),
  ])]);
})();
// its rudder ('kormilo'), hung on the stern: the stock, the broad blade behind it with two iron bands, and the tiller reaching in over the seat
const RUDDER_NEW = tinted([
  [gBox(0, 0.33, 3.07, 0.07, 1.36, 0.1), '#b9793a', '#7a4a1c'],
  [gSide((s) => { s.moveTo(3.1, 0.42); s.quadraticCurveTo(3.62, 0.42, 3.86, 0.1); s.lineTo(3.9, -0.3); s.quadraticCurveTo(3.86, -0.5, 3.62, -0.5); s.lineTo(3.1, -0.5); }, 0.05), '#d08a42', '#8a5320'],
  ...[0.24, -0.08].map((y) => [gBox(0, y, 3.24, 0.075, 0.055, 0.46), ...OAK.iron]), ...[0.24, -0.08].map((y) => [gBox(0, y, 3.02, 0.2, 0.055, 0.03), ...OAK.iron]),
  [gTube([[0, 0.98, 3.07], [0, 0.99, 2.7], [0, 0.98, 2.3], [0, 0.95, 1.98]], 0.032, 7, 14), ...OAK.pale], [gBall(0, 0.945, 1.94, 0.05), ...OAK.pale],
  [gBox(0, 1.0, 3.07, 0.1, 0.1, 0.13), ...OAK.iron],
]);

const gStick = (p, q, r, g = CYL12) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); return put(g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, [r, L, r], Math.atan2(d.x, d.z), Math.acos(d.y / L)); };
const lathe = (profile, n = 14) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);      // [radius, y] from the foot upwards

// Ash ('pepeo') in the hearth, 2.1 across and a hand high: a grey heap with paler drifts on it, the charred ends of branches lying in it, a few embers still glowing
const ASHES = (() => {
  const G = ['#bdbbb7', '#7c7975'], P = ['#e0deda', '#a5a29d'], D = ['#96938e', '#5e5b57'], K = ['#37312c', '#171412'], E = ['#f28c3a', '#b8431c'];
  const heap = lathe([[1.05, 0], [1.03, 0.1], [0.97, 0.17], [0.85, 0.205], [0.5, 0.225], [0.2, 0.235], [0, 0.24]], 26), p = heap.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), w = 1 + (r > 0.8 ? 0.06 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 7 + 2) : 0); p.setXYZ(i, x * w, p.getY(i) + (r > 0.1 && r < 0.98 ? 0.014 * Math.sin(a * 5 + r * 9) : 0), z * w); }
  const parts = [[smooth(heap), ...G]];
  for (let i = 0; i < 13; i++) { const a = i * 2.39996 + 0.5, r = 0.3 + 0.62 * Math.sqrt((i + 0.5) / 13); parts.push([put(TUFT, Math.cos(a) * r, 0.19 - (r > 0.8 ? 0.06 : 0), Math.sin(a) * r, [0.13 + (i % 3) * 0.03, 0.05, 0.1 + (i % 2) * 0.03], a), ...(i % 3 === 1 ? D : P)]); }
  for (const [a, r0, r1, t] of [[1.45, 0.42, 0.93, 0.055], [3.55, 0.5, 0.96, 0.05], [5.55, 0.46, 0.9, 0.06], [0.25, 0.62, 0.97, 0.04]]) {
    const at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    parts.push([gStick(at(r0, 0.25), at(r1, 0.2), t), ...K], [gDot(...at(r0 - 0.01, 0.25), t * 1.15), ...P], [gDot(...at((r0 + r1) / 2, 0.25 + t * 0.6), t * 0.7, t * 0.3, t * 0.7), ...D]);
  }
  for (const [a, r] of [[0.9, 0.36], [2.2, 0.3], [2.9, 0.48], [4.4, 0.34], [5.0, 0.5]]) parts.push([gDot(Math.cos(a) * r, 0.24, Math.sin(a) * r, 0.045, 0.028, 0.04, a), ...E]);
  return tinted(parts);
})();

// Clay ('glina') on the potter's board (its middle at 0, the board's top at y = 0): a heap of torn lumps, none of them with a form yet (no furrows on them: dark they looked like the marks of a grill, pale like sticks),
// a ball rolled between the hands, and beside the board a rolled coil wound flat
const CLAY = (() => {
  const C = ['#a85c44', '#70372a'], L = ['#b96f55', '#834636'], M = ['#99513c', '#653024'], coil = [];
  for (let i = 0; i <= 30; i++) { const a = (0.5 + i / 30 * 3.3) * Math.PI, r = 0.05 + 0.1 * i / 30; coil.push([0.6 + Math.cos(a) * r, -0.018, -0.12 + Math.sin(a) * r]); }
  coil.push([0.7, -0.018, -0.33], [0.6, -0.018, -0.42], [0.46, -0.018, -0.4]);      // (its end runs on along the table: a rope of clay, not yet a pot)
  // a lump: a ball pulled out of shape, flat where it lies
  const clod = (w, h, d, n) => { const g = new THREE.SphereGeometry(1, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 4.1 + n) * Math.cos(z * 3.3 + n * 2) + 0.1 * Math.sin(y * 5 + n * 3 + x * 2); p.setXYZ(i, x * k * w / 2, Math.max(-0.7, y * k) * h / 2, z * k * d / 2); } return smooth(g); };
  return tinted([
    [put(clod(0.62, 0.36, 0.5, 1), -0.07, 0.126, 0.0, 1, 0.3), ...C],
    [put(clod(0.34, 0.26, 0.3, 2.3), -0.05, 0.335, 0.03, 1, 1.2, 0.12), ...L],
    [put(clod(0.3, 0.24, 0.28, 4.1), -0.33, 0.085, 0.14, 1, 0.5), ...M],
    [put(clod(0.24, 0.2, 0.22, 5.7), 0.2, 0.07, -0.2, 1, 2.0), ...L],
    [put(clod(0.17, 0.14, 0.16, 7.2), -0.02, 0.05, -0.33, 1, 0.9), ...M],
    [gBall(0.3, 0.085, 0.18, 0.09, 0.085, 0.09), ...C],
    [gTube(coil, 0.031, 7, 44), ...L],
  ]);
})();

// A brass candelabra ('svijecnjak'), 1.95 high: a broad turned foot, a stem with three knops, two arms swung out and up beside the middle one, a drip pan under each of the three candles, their flames
const CANDELABRA = (() => {
  const B = ['#dcb548', '#9c7a1e'], S = ['#f1d478', '#b8922c'], W = ['#fff7e0', '#d9cba8'], F = ['#ff9a2e', '#d8531a'], Y = ['#ffe07a', '#f0a428'];
  const parts = [
    [lathe([[0, 0], [0.33, 0], [0.34, 0.04], [0.24, 0.09], [0.13, 0.13], [0.07, 0.2], [0.05, 0.26]], 16), ...B],
    [lathe([[0.05, 0.26], [0.1, 0.33], [0.05, 0.41], [0.04, 0.62], [0.095, 0.72], [0.04, 0.82], [0.036, 1.08], [0.09, 1.17], [0.045, 1.26], [0.036, 1.44], [0.06, 1.5]], 12), ...B],
    [lathe([[0.095, 0.7], [0.1, 0.72], [0.095, 0.74]], 12), ...S], [lathe([[0.09, 1.15], [0.095, 1.17], [0.09, 1.19]], 12), ...S],
  ];
  for (const [x, y] of [[-0.38, 1.42], [0, 1.52], [0.38, 1.42]]) {
    if (x) parts.push([gTube([[0, 1.17, 0], [x * 0.42, 1.1, 0], [x * 0.85, 1.14, 0], [x, 1.26, 0], [x, y - 0.02, 0]], 0.022, 6, 22), ...B], [gDot(x * 0.44, 1.085, 0, 0.034), ...S]);
    const round = (profile, n, c) => [lathe(profile.map(([r, h]) => [r, y + h]), n).translate(x, 0, 0), ...c];      // (turned round its own candle)
    parts.push(round([[0, -0.03], [0.04, -0.02], [0.11, 0], [0.115, 0.012], [0.04, 0.012], [0.04, 0.07], [0, 0.07]], 12, S),
      [gRod(x, y + 0.2, 0, 0.03, 0.27), ...W], [gDot(x + 0.022, y + 0.26, 0.016, 0.014, 0.05, 0.014), ...W],
      round([[0, 0.345], [0.03, 0.375], [0.036, 0.41], [0.02, 0.46], [0, 0.5]], 8, F), round([[0, 0.343], [0.033, 0.374], [0.039, 0.408], [0.034, 0.425]], 8, Y));
  }
  return tinted(parts);
})();

// A stone bust ('skulptura') for a pedestal, 1.65 high, looking to +z: head with its hair, brow, nose and chin, the neck, the shoulders cut off round, a turned foot
const BUST = (() => {
  const S = ['#d3dadb', '#8497a0'], D = ['#aebabd', '#6d8088'];
  return tinted([
    [lathe([[0, 0], [0.36, 0], [0.36, 0.07], [0.27, 0.1], [0.2, 0.19], [0.22, 0.27], [0.3, 0.3], [0, 0.3]], 14), ...S],
    [lathe([[0.2, 0.28], [0.3, 0.4], [0.47, 0.64], [0.53, 0.8], [0.48, 0.92], [0.3, 1.0], [0.13, 1.04], [0, 1.05]], 16).scale(1, 1, 0.56), ...S],
    [gRod(0, 1.1, -0.01, 0.105, 0.22), ...S],
    [gBall(0, 1.38, 0.02, 0.195, 0.245, 0.22), ...S], [gBall(0, 1.2, 0.1, 0.105, 0.085, 0.11), ...S],
    [gBall(0, 1.435, -0.04, 0.215, 0.225, 0.235), ...D], [gBall(0, 1.3, -0.14, 0.19, 0.17, 0.13), ...D],
    [gFront(poly([[0, 0.07], [0.035, -0.07], [-0.035, -0.07]]), 0.1).rotateX(-0.28).translate(0, 1.37, 0.235), ...S],
    ...[-1, 1].map((s) => [gBall(s * 0.078, 1.415, 0.196, 0.036, 0.02, 0.03), ...D]),
    ...[-1, 1].map((s) => [gBall(s * 0.195, 1.37, 0.0, 0.03, 0.065, 0.045), ...S]),
  ]);
})();

// Fruit of the orchard, heaped in a basket: where each of the fifteen lies (a wide ring, a smaller one on it, one on top), as far from the basket's middle as it is wide (r = 1)
const HEAP = [...Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.698) * 0.38, 0.5, Math.sin(i * 0.698) * 0.38]), ...Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.257 + 0.3) * 0.19, 0.62, Math.sin(i * 1.257 + 0.3) * 0.19]), [0, 0.74, 0]];
// Apricots ('kajsija'): each with the cleft down its side and a red cheek, two cut open (the stone in one, its hollow in the other), their pointed leaves
const APRICOTS = (() => {
  const fruit = new THREE.SphereGeometry(1, 10, 7), p = fruit.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (x > 0 ? 1 - 0.22 * Math.exp(-((z / 0.3) ** 2)) * Math.min(1, x * 3) : 1), (y - (y > 0.75 ? (y - 0.75) * 0.7 : 0)) * 1.05, z * 0.95); }
  smooth(fruit);
  const all = HEAP.map(([x, y, z], i) => put(blushed(fruit, '#f8ad3c', '#e45f38', [0.5, 0.3 + (i % 3) * 0.3, i % 2 ? 0.7 : -0.5]), x, y, z, 0.14, -Math.PI / 2 + ((i * 1.3) % 2 - 1) * 1.1, ((i * 0.7) % 1 - 0.5) * 0.9, ((i * 0.9) % 1 - 0.5) * 0.8));
  const half = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cut = (x, y, z, ry, rx, stone) => [
    [put(half, x, y, z, 0.14, ry, rx), '#f8ad3c', '#b9742a'], [put(CYL12, x, y, z, [0.128, 0.012, 0.128], ry, rx), '#fdd27c', '#d99a3c'],
    stone ? [put(SPHERE, x, y, z, [0.05, 0.03, 0.068], ry, rx), '#7c4a22', '#4a2a10'] : [put(SPHERE, x, y, z, [0.05, 0.014, 0.066], ry, rx), '#e58a2c', '#a85a18'],
  ];
  return mergeGeometries([...all, tinted([
    ...cut(-0.13, 0.74, 0.34, 0.25, 1.05, true), ...cut(0.2, 0.69, 0.33, -0.3, 0.95, false),
    ...[[0.3, 0.32, 0.6], [-0.36, 0.24, -0.9], [0.1, -0.42, 2.9], [-0.02, 0.5, 0.1]].map(([x, z, a]) => [put(small.LEAF, x * 1.16, 0.62, z * 1.16, [0.2, 0.02, 0.36], a, 0.45), '#6fae45', '#3f7420']),
  ])]);
})();
// Hazelnuts ('ljesnjak'): pointed at the top, a pale round scar at the foot; three still sit in their green fringed husks, two lie on their sides, hazel leaves beside them
const HAZELNUTS = (() => {
  const N = [['#9a6234', '#5b3516'], ['#86522a', '#4f2e12'], ['#a86c3a', '#663c18']], P = ['#ead5aa', '#b39160'], H = ['#a9c556', '#6c8a2c'], parts = [];
  const nut = lathe([[0, -0.86], [0.62, -0.84], [0.92, -0.42], [0.98, 0.14], [0.7, 0.74], [0.28, 1.1], [0, 1.22]], 9), scar = lathe([[0, -0.875], [0.64, -0.855], [0.86, -0.56]], 9);
  const husk = mergeGeometries([lathe([[0.4, -0.94], [0.92, -0.7], [1.15, -0.2], [1.13, 0.22]], 9), ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2; return put(gFront(poly([[-0.5, 0], [0.5, 0], [0.12, 0.5], [0, 0.95], [-0.16, 0.45]]), 0.08), Math.cos(a) * 1.1, 0.18, Math.sin(a) * 1.1, 1, Math.PI / 2 - a, 0.22); })].map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
  HEAP.forEach(([x, y, z], i) => {
    const out = Math.atan2(x, z), lies = i === 2 || i === 3, ry = lies ? (i === 2 ? 1.3 : -1.5) : out, rx = lies ? 1.45 : i < 9 ? 0.55 : i < 14 ? 0.3 : 0.1, at = (g) => put(g, x, y + (lies ? -0.02 : 0), z, 0.14, ry, rx);
    parts.push([at(nut), ...N[i % 3]], [at(scar), ...P]);
    if (i === 14 || i === 0 || i === 5) parts.push([at(husk), ...H]);
  });
  for (const [x, z, a] of [[0.34, 0.36, 0.7], [-0.4, 0.26, -0.9]]) parts.push([put(small.LEAF, x * 1.2, 0.58, z * 1.2, [0.24, 0.02, 0.27], a, 0.5), '#7fb24a', '#4a7a26']);
  return tinted(parts);
})();

// A cut emerald ('smaragd'), 1 across at its girdle (y = 0), its point at the bottom: the flat table, the slanting faces of its crown, the long faces that run down to the point,
// each in a green of its own, and two glints of light beside it
const GEM = (() => {
  const C = (hex, k = 0.6) => { const c = new THREE.Color(hex); return [c, c.clone().multiplyScalar(k)]; }, pos = [], tint = [], dark = [], u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  const ring = (r, y, o = 0) => Array.from({ length: 8 }, (_, i) => { const a = (i + o) / 8 * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const face = (pts, [c, d]) => {      // (turned so that it looks away from the stone's middle)
    u.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); v.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]); w.crossVectors(u, v);
    const out = w.x * pts[0][0] + w.y * (pts[0][1] + 0.1) + w.z * pts[0][2] >= 0, q = out ? pts : pts.slice().reverse();
    for (let i = 1; i < q.length - 1; i++) for (const k of [q[0], q[i], q[i + 1]]) { pos.push(...k); tint.push(c.r, c.g, c.b); dark.push(d.r, d.g, d.b); }
  };
  const T = ring(0.29, 0.2), S = ring(0.41, 0.125, 0.5), G = ring(0.5, 0.03), B = ring(0.5, -0.03), tip = [0, -0.5, 0];
  face(T, C('#a9f7dc'));
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    face([T[i], T[j], S[i]], C('#5fe3b4')); face([T[j], G[j], S[i]], C(i % 2 ? '#22b582' : '#33cf99')); face([S[i], G[j], G[i]], C('#1aa877')); face([T[i], S[i], G[i]], C(i % 2 ? '#33cf99' : '#22b582'));
    face([G[i], G[j], B[j], B[i]], C('#0c7a54')); face([B[i], B[j], tip], C(i % 2 ? '#0e8a5f' : '#16a371'));
  }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', pos], ['tint', tint], ['dark', dark]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  return smooth(g);
})();
const GLINT = (s) => tinted([[1, 0.14, 0.14], [0.14, 1, 0.14], [0.14, 0.14, 1]].map((k) => [put(new THREE.OctahedronGeometry(1, 0), 0, 0, 0, k.map((q) => q * s)), '#ffffff', '#c9f0e0']));

// What makes a window Gothic ('gotika'), round the plain frame of one (its middle at x = 0, its foot at y = 0, the wall behind it at z = -0.08): slender shafts with their capitals,
// the moulded pointed arch they carry, a hood over it that ends in two stops, and the sill
const GOTHIC = (() => {
  const L = ['#eadcb8', '#b09a68'], M = ['#cdb684', '#8f7a48'], H = ['#dcc898', '#a08a56'];
  const arch = (w, h) => (s) => { s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * 0.42, h * 0.65, 0, h); s.quadraticCurveTo(w * 0.42, h * 0.65, w / 2, 0); }, band = (w, h, w2, h2, depth) => { const s = new THREE.Shape(), o = new THREE.Path(); arch(w, h)(s); arch(w2, h2)(o); s.holes.push(o); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2); };
  return tinted([
    ...[-1, 1].flatMap((s) => [[gRod(s * 0.57, 2.86, 0.16, 0.07, 2.9), ...L], [gBox(s * 0.57, 1.38, 0.16, 0.21, 0.12, 0.2), ...M], [gBox(s * 0.57, 4.34, 0.16, 0.25, 0.13, 0.22), ...M], [gBox(s * 0.8, 4.37, 0.05, 0.15, 0.15, 0.26), ...M]]),
    [band(1.42, 1.15, 0.98, 0.87, 0.14).translate(0, 4.4, 0.18), ...L],
    [band(1.66, 1.3, 1.44, 1.17, 0.26).translate(0, 4.38, 0.05), ...H],      // (no higher: the rose window sits right over the middle one)
    [gBox(0, 1.25, 0.1, 1.76, 0.13, 0.36), ...H], [gBox(0, 1.15, 0.06, 1.5, 0.08, 0.26), ...M],
  ]);
})();

// A water flask ('cuturica') for the road, 0.55 high, its flat round face to +z: the felt-covered body bound in leather (a band round its rim, two crossed over its face),
// a tin neck with its cork on a little chain, and the strap to carry it by, fallen to one side
const FLASK = (() => {
  const F = ['#6f9450', '#3f5c2c'], P = ['#8fb068', '#56753a'], E = ['#8a5730', '#54300f'], T = ['#c3cad0', '#7d868e'], K = ['#c9a06a', '#8a6634'];
  return tinted([
    [lathe([[0, -0.07], [0.12, -0.066], [0.18, -0.045], [0.2, -0.015], [0.2, 0.015], [0.18, 0.045], [0.12, 0.066], [0, 0.07]], 20).rotateX(Math.PI / 2).translate(0, 0.215, 0), ...F],
    [lathe([[0, 0.071], [0.105, 0.069], [0.11, 0.064]], 20).rotateX(Math.PI / 2).translate(0, 0.215, 0), ...P],
    [new THREE.TorusGeometry(0.2, 0.017, 5, 22).translate(0, 0.215, 0), ...E],
    [gBox(0, 0.215, 0.066, 0.04, 0.39, 0.016), ...E], [gBox(0, 0.215, 0.066, 0.39, 0.04, 0.016), ...E], [gRod(0, 0.215, 0.07, 0.03, 0.02, 0, Math.PI / 2), ...T],
    [lathe([[0.075, 0.395], [0.05, 0.42], [0.046, 0.47], [0.056, 0.48], [0.056, 0.492], [0, 0.492]], 12), ...T],
    [lathe([[0.036, 0.49], [0.044, 0.5], [0.048, 0.545], [0.04, 0.555], [0, 0.555]], 10), ...K],
    [gTube([[0.03, 0.552, 0.02], [0.1, 0.5, 0.05], [0.13, 0.42, 0.04], [0.125, 0.385, 0.0]], 0.006, 4, 10), ...T],
    ...[-1, 1].map((s) => [new THREE.TorusGeometry(0.026, 0.008, 4, 10).rotateY(Math.PI / 2).translate(s * 0.135, 0.385, 0), ...T]),
    [gTube([[-0.135, 0.385, 0], [-0.2, 0.47, -0.01], [-0.12, 0.6, -0.03], [0.04, 0.635, -0.04], [0.19, 0.58, -0.03], [0.24, 0.46, -0.02], [0.135, 0.385, 0]], 0.014, 5, 30), ...E],
  ]);
})();

// A carved and gilded picture frame ('okvir'), 1.48 x 1.18, its face to +z: the broad moulding with a raised edge outside and a finer one inside, a row of pearls in the hollow between them,
// a rosette on each corner
const FRAME = (() => {
  const G = ['#e9bf40', '#ad8318'], H = ['#f6dc7c', '#c79c2c'], D = ['#c2921f', '#86600c'], parts = [];
  const ring = (ow, oh, iw, ih, z0, z1) => { const s = new THREE.Shape(), h = new THREE.Path(); poly([[-ow, -oh], [ow, -oh], [ow, oh], [-ow, oh]])(s); poly([[-iw, -ih], [-iw, ih], [iw, ih], [iw, -ih]])(h); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0); };
  parts.push([ring(0.74, 0.59, 0.58, 0.43, -0.05, 0.105), ...D], [ring(0.74, 0.59, 0.7, 0.55, 0.105, 0.15), ...G], [ring(0.625, 0.475, 0.58, 0.43, 0.105, 0.135), ...G]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) parts.push([put(STUD, -0.48 + i * 0.12, s * 0.5125, 0.105, [0.03, 0.03, 0.024]), ...H]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) parts.push([put(STUD, s * 0.6625, -0.3 + i * 0.12, 0.105, [0.03, 0.03, 0.024]), ...H]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) parts.push([put(ROSE, sx * 0.665, sy * 0.515, 0.14, [0.2, 0.2, 0.05], 0, 0, 0.3), ...H], [put(STUD, sx * 0.665, sy * 0.515, 0.165, [0.028, 0.028, 0.02]), ...G]);
  return tinted(parts);
})();

// Keepsakes of Bihać ('suvenir') in a row on a counter (its top at y = 0), 2.5 long: a painted model of the Una boat on its two blocks, a mug with a white band, a wooden bird on a perch,
// the Captain's Tower with its red roof, and a plate on a stand with the green river painted on it
const SOUVENIRS = (() => {
  const RED = { top: ['#f3e2b8', '#b89c5c'], mid: ['#d9573b', '#8f2c18'], low: ['#c64a30', '#822614'], rail: ['#f3e2b8', '#b89c5c'], inside: ['#ecd09a', '#b08c50'], floor: ['#dbb97c', '#9c7a42'], keel: ['#a8382a', '#6a1c12'], deck: ['#f3e2b8', '#b89c5c'] };
  const W = ['#f6f1e2', '#bfb492'], BL = ['#3f7fc0', '#1d4a80'], WD = ['#7a4c26', '#45270e'], ST = ['#dccba0', '#a08a58'], K = ['#3a2a1c', '#1c130b'];
  const boat = put(mergeGeometries([lada(0, 1, 14, 3, RED), tinted([...[-1.0, 0.25, 1.3].map((z) => [gBox(0, 0.3, z, 2 * inAt((z + 3.3) / 6.3, 0.3) - 0.01, 0.05, 0.28), ...RED.top]), [gFront(poly([[-0.52, 0.62], [0.52, 0.62], [0.385, -0.04], [-0.385, -0.04]]), 0.08).translate(0, 0, 2.97), ...RED.mid]])]), -1.12, 0.105, 0, 0.17, -1.2);
  const plate = [
    [lathe([[0, 0], [0.12, 0], [0.2, 0.02], [0.21, 0.03], [0.2, 0.036], [0.12, 0.016], [0, 0.016]], 18), ...W], [lathe([[0.2, 0.0365], [0.208, 0.033]], 18), '#d9a92e', '#96701a'],
    [gRod(0, 0.018, 0, 0.125, 0.006), '#8fd0ee', '#3f93c0'],
    [gFlat((q) => { q.moveTo(-0.125, 0); q.quadraticCurveTo(-0.06, -0.07, 0, -0.01); q.quadraticCurveTo(0.07, 0.03, 0.123, -0.02); q.absarc(0, 0, 0.125, -0.16, Math.PI, false); }, 0.006).translate(0, 0.024, 0), '#86bf4e', '#4f8526'],      // (drawn from above: what is up on the standing plate is -z here)
    [gFlat(poly([[-0.03, 0.0], [0.02, 0.0], [0.05, 0.05], [0.0, 0.085], [0.04, 0.118], [-0.05, 0.115], [-0.07, 0.08], [-0.01, 0.05]]), 0.006).translate(0, 0.029, 0), '#1fae86', '#0f6f54'],
    [gRod(0.055, 0.024, -0.07, 0.022, 0.006), '#ffe05a', '#d99a14'],
  ].map(([g, ...c]) => [put(g, 1.12, 0.215, -0.04, 1, -0.25, Math.PI / 2 - 0.3), ...c]);
  return mergeGeometries([boat, tinted([
    ...[-0.3, 0.28].map((d) => [gBox(-1.12 - 0.932 * d, 0.03, 0.362 * d, 0.2, 0.06, 0.05, -1.2), ...WD]),      // (its two blocks, across under the keel)
    [lathe([[0, 0], [0.1, 0], [0.113, 0.015], [0.115, 0.27], [0.108, 0.28], [0.098, 0.27], [0.098, 0.2], [0, 0.2]], 14).translate(-0.52, 0, 0.02), ...BL], [lathe([[0.1165, 0.09], [0.1165, 0.19]], 14).translate(-0.52, 0, 0.02), ...W],
    [gRod(-0.52, 0.262, 0.02, 0.097, 0.01), '#5a3a22', '#2e1c0e'], [new THREE.TorusGeometry(0.075, 0.02, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(-0.4, 0.145, 0.02), ...BL],
    [gRod(0.02, 0.03, 0, 0.12, 0.06), ...WD], [gRod(0.02, 0.12, 0, 0.018, 0.16), ...WD],
    [put(small.BIRD, 0.02, 0.25, 0, [0.18, 0.18, 0.36], 0.8, -0.3), '#e9b52e', '#a3730c'], [put(small.FOLDED, 0.0, 0.26, -0.02, [0.196, 0.1, 0.24], 0.8, -0.3), '#c9574a', '#8a2c22'],
    [put(CONE4, 0.18, 0.32, 0.165, [0.022, 0.09, 0.022], 0.8, Math.PI / 2), '#d9571f', '#9c3410'], [gBall(0.155, 0.345, 0.105, 0.016), ...K],
    [gBox(0.55, 0.26, 0, 0.26, 0.52, 0.26, 0.3), ...ST], [gBox(0.55, 0.03, 0, 0.32, 0.06, 0.32, 0.3), '#b5a88e', '#7d745f'], [put(hipRoofGeo(0.4, 0.4, 0.26), 0.55, 0.52, 0, 1, 0.3), '#c9473a', '#842018'],
    ...[[0, 0.1, 0.1, 0.17], [-0.06, 0.36, 0.035, 0.09], [0.06, 0.36, 0.035, 0.09]].map(([x, y, w, h]) => [gBox(x, y, 0.131, w, h, 0.012).applyMatrix4(new THREE.Matrix4().makeRotationY(0.3)).translate(0.55, 0, 0), ...K]),
    ...plate, [gBox(1.13, 0.03, -0.03, 0.13, 0.06, 0.12), ...WD], [gBox(1.13, 0.1, -0.09, 0.03, 0.2, 0.03, 0, -0.3), ...WD],
  ])]);
})();

// What makes a door a dungeon's ('tamnica'), round a plain one 1.8 wide and 2.6 high (its middle at x = 0, its foot at y = 0, its face at z = 0.14): heavy stones at both sides, a low arch of
// stones over it, rivets along its three iron bands, and a great lock with its keyhole
const DUNGEON = (() => {
  const S = ['#c4bcaa', '#8a8271'], T = ['#b3ab99', '#7b7464'], I = ['#8d949b', '#4a4f55'], K = ['#16120e', '#080604'], parts = [], R = 1.69, cy = 1.43;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) parts.push([gBox(s * (1.09 + (i % 2) * 0.07), 0.33 + i * 0.655, 0.02, 0.36 + (i % 2) * 0.14, 0.63, 0.34), ...(i % 2 ? T : S)]);
  for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + (i - 3) * 0.238; parts.push([gBox(Math.cos(a) * (R + 0.19), cy + Math.sin(a) * (R + 0.19), 0.02, i === 3 ? 0.4 : 0.44, i === 3 ? 0.46 : 0.38, i === 3 ? 0.4 : 0.34, 0, 0, a - Math.PI / 2), ...(i === 3 ? S : i % 2 ? S : T)]); }
  parts.push([gFront((q) => { q.moveTo(-1.19, 2.6); q.lineTo(1.19, 2.6); q.absarc(0, cy, R, Math.PI / 2 - 0.781, Math.PI / 2 + 0.781, false); }, 0.2).translate(0, 0, 0.0), ...T]);
  for (const y of [0.35, 1.2, 2.35]) for (let i = 0; i < 7; i++) parts.push([put(STUD, -0.72 + i * 0.24, y, 0.2, [0.034, 0.034, 0.026]), ...I]);
  parts.push([gBox(0.58, 0.78, 0.17, 0.27, 0.34, 0.07), ...I], [put(STUD, 0.58, 0.83, 0.205, [0.034, 0.034, 0.012]), ...K], [gBox(0.58, 0.75, 0.208, 0.026, 0.1, 0.012), ...K]);
  return tinted(parts);
})();

function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

function pointedArchGeo(w, h, depth) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.quadraticCurveTo(-w * 0.42, h * 0.65, 0, h);
  s.quadraticCurveTo(w * 0.42, h * 0.65, w / 2, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function dynMesh(geo, tagName, col, bleed, parent, x = 0, y = 0, z = 0, s = 1, hull = 1.4) {
  const seed = parent ? parent.getWorldPosition(new THREE.Vector3()).toArray() : [0, 0, 0];      // (where it is in the town, also inside a group that is itself in a group: from there its colour spreads)
  const g = paintGeo(geo, { col, bleed: bleed || col, seed, radius: 12, dur: 2.8, hatch: 0.45 });
  const m = new THREE.Mesh(g, washMat(tagName));
  m.position.set(x, y, z);
  if (Array.isArray(s)) m.scale.set(...s);
  else m.scale.setScalar(s);
  if (hull) addHull(m, hull);
  if (parent) parent.add(m);
  return m;
}

export function bihacGroundY(x, z) {
  // Emerald Una river channel (x = -14..14) except river island ada at (0, 6)
  if (Math.hypot(x / 5.5, (z - 6) / 6.5) < 1.0) return 1.1;
  if (x >= -14 && x <= 14 && z >= -112 && z <= 112) return 0;
  // Stari Grad Sokolac hilltop centred at (0, -78)
  if (Math.hypot(x / 18, (z + 78) / 16) < 1.05) return HILL_Y;
  // National Park Una forest terraces (north of z = -34 on west & east)
  if (z < -34 && z >= -74 && Math.abs(x) > 14) return FOREST_Y;
  return TOWN_Y;
}

export function buildBihacWorld(scene) {
  const b = new Builder(), R = rng(709);
  const rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  // A thing redrawn as one piece needs fewer pieces than before: skip() counts the ones it no longer has, so that every later piece keeps its number and with it
  // its hair's breadth (see Builder.add); blk() is an invisible piece for the bird to stand on or bump into, where a drawn one used to do that
  const skip = (n) => { b.nAdd += n; };
  const blk = (geo, x, y, z, s, data, ry = 0, rx = 0, rz = 0) => b.block(geo, mat4(x, y, z, ry, rx, rz, s), data);

  // Crisp luminous spring morning light for Bihać & the emerald Una
  shared.uSunDir.value.copy(SUN_BIHAC);
  shared.uWaterDir.value.set(0, -1); // Una flows north (-z)
  shared.uSunShadow.value.set(0.52, 0.64, 0.76);
  shared.uSunGlow.value.set(0.98, 0.94, 0.70);
  shared.uSunTint.value.set(1.03, 1.04, 0.96);
  shared.uSkyGlow.value.set(0.82, 0.96, 1.0);

  const orbs = [], clouds = [], people = [], animals = [], smoke = [], sprayEmitters = [];
  const dragonflies = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  // a rod from one place to another
  const rod = (p, q, r, o, g = CYL) => { const d = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = d.length(); return A(g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, o, Math.atan2(d.x, d.z), Math.acos(d.y / L), 0, [r, L, r]); };
  const both = (g, c, x, y, z, s, ...r) => [[g, c, -x, y, z, s, ...r], [g, c, x, y, z, s, ...r]];
  const BLACK = ['#262322', '#100f0e'];
  // a bird of prey sitting upright, 0.95 high, its feet at 0: the parts for form()
  const raptor = (c) => [
    [small.BIRD, c.back, 0, 0.42, 0, [0.34, 0.34, 0.74], 0, -1.05], [small.BIRD, c.breast, 0, 0.425, 0.036, [0.31, 0.32, 0.68], 0, -1.05],
    [small.FOLDED, c.wing, 0, 0.41, -0.05, [0.37, 0.26, 0.68], 0, -1.12], [small.FAN, c.wing, 0, 0.08, -0.2, [0.2, 0.04, 0.34], 0, -0.95],
    [SPHERE, c.head, 0, 0.81, 0.13, [0.135, 0.13, 0.155]], [CONE4, c.beak, 0, 0.8, 0.315, [0.052, 0.15, 0.058], 0, Math.PI / 2 + 0.2], [CONE4, c.beak, 0, 0.752, 0.365, [0.034, 0.1, 0.034], 0, Math.PI - 0.2],
    ...both(DOT, BLACK, 0.094, 0.845, 0.215, [0.032, 0.03, 0.032]), ...both(CYL, c.beak, 0.08, 0.07, 0.04, [0.03, 0.14, 0.03]), ...both(BOX, c.beak, 0.08, 0.02, 0.1, [0.085, 0.04, 0.16]),
  ];

  // Palettes
  const LIME = ['#f5f1e6', '#e6dfd0'];
  const TILE = ['#b85834', '#8f3f22'];
  const WOOD_D = ['#593c26', '#3d2818'];
  const WOOD_W = ['#94693e', '#704d2a'];
  const STONE_W = ['#d8ceb8', '#b5a88e'];
  const STONE_G = ['#bab6ac', '#949086'];
  const GRASS = ['#69a84a', '#4b8532'];
  const GRASS_H = ['#56913d', '#3b6e28'];

  // ==================== 1. SKY, SUN & SPRING CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#a0daf2', bleed: '#5caae0', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_BIHAC.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(28, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#fff199', bleed: '#ffd354', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [28, 29]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    scene.add(g);
  }
  for (const [x, y, z, s] of [[-155, 78, -130, 8], [135, 82, -145, 9], [165, 72, 75, 7], [-165, 70, 90, 8], [-92, 88, -190, 9], [45, 78, 195, 8]]) {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(ICO, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#ffffff', bleed: '#e4f0f5', hull: true, hatch: 0.3, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  }

  for (const t of ['smaragd', 'ada', 'buk', 'tok', 'osmatracnica', 'drvored', 'kamp', 'horizont']) {
    tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 2.4;
  }
  for (const t of ['brvnara', 'trstika', 'stup', 'jasen', 'paprat', 'mahovina', 'devet']) {
    tag(t).waveDelay = 2.2;
  }
  for (const t of ['drvored', 'smaragd', 'brvnara']) { tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 0; }      // (the question is asked in the near picture: all of them must have their colour there, every tree of the avenue, the gem beside the river, the three houses)

  // ==================== 2. TERRAIN, UNA CHANNEL, BANKS & KRAJINA HILLS ====================
  const BANK_M = { tag: 'riverbank', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass };
  const TOWN_G = { tag: 'town', col: '#d2ccc0', bleed: '#b4aea2', pat: PAT.cobble, ps: 0.65 };
  const HILL_M = { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.65 };

  // Continuous wide Krajina valley floor underneath everything so sky never peeks under terrain or hills
  box(1500, 4, 1500, 0, -4.0, 0, { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)

  // Una River bed (x = -14..14, z = -115..115)
  box(32, 2, 240, 0, -1.6, 0, { tag: 'riverbank', col: '#3a7a64', bleed: '#255c4a', ink: false });

  // West bank: Japodes village & Krajina river camp (x = -95..-14, z = -34..82, y = TOWN_Y)
  box(82, 6, 116, -55, TOWN_Y - 3, 24, BANK_M);
  // East bank: Old Town Bihać (Kapetanova kula, Fethija) & Riverside Park (x = 14..95, z = -34..82, y = TOWN_Y)
  box(82, 6, 116, 55, TOWN_Y - 3, 24, TOWN_G);
  // Stone river embankments lining the Una (x = -14 & x = 14)
  box(1.6, 4.5, 116, -14.4, 1.85, 24, EMB_M);
  box(1.6, 4.5, 116, 14.4, 1.85, 24, EMB_M);

  // Wooden Bihać town bridge spanning the Una at z = 20 connecting west & east banks
  b.object(() => {
    const BR = { tag: 'town', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 };
    const RL = { tag: 'town', col: WOOD_D[0], bleed: WOOD_D[1], wall: true };
    box(30.5, 0.35, 3.8, 0, TOWN_Y + 0.25, 20, BR);
    for (const rz of [18.2, 21.8]) {
      box(30.2, 0.12, 0.2, 0, TOWN_Y + 1.21, rz, RL);
      for (const ry of [0.62, 0.9]) box(30.2, 0.07, 0.08, 0, TOWN_Y + ry, rz, RL);
      for (let i = 0; i < 13; i++) box(0.14, 0.76, 0.14, -14.7 + i * 2.45, TOWN_Y + 0.79, rz, RL);
    }
    for (const px of [-8, 8]) box(0.7, 4.5, 3.6, px, 2.0, 20, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 });
  });

  // National Park Una forested terraces north of z = -34 (y = FOREST_Y = 12.0)
  box(74, 14, 48, -52, FOREST_Y - 7.0, -58, HILL_M);
  box(74, 14, 48, 52, FOREST_Y - 7.0, -58, HILL_M);
  box(74, 8.2, 1.4, -52, 8.0, -34.2, EMB_M);
  box(74, 8.2, 1.4, 52, 8.0, -34.2, EMB_M);

  // Stari Grad Sokolac tapered natural green hilltop at (0, -78, top plateau y = HILL_Y = 26.0)
  A(new THREE.CylinderGeometry(16.5, 34, 28, 16), 0, 12.0, -78, { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], pat: PAT.grass });
  A(CYL16, 0, 25.6, -78, { tag: 'hills', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass }, 0, 0, 0, [17.0, 0.8, 15.0]);
  // Soft flanking hillside shoulders blending Sokolac into the forest terraces
  for (const [sx, sy, sz, rx, ry, rz] of [[-24, 6, -78, 22, 14, 20], [24, 6, -78, 22, 14, 20], [0, -2, -98, 36, 22, 24]]) {
    A(HEMI, sx, sy, sz, { tag: 'hills', col: GRASS_H[0], bleed: GRASS_H[1], pat: PAT.grass, solid: false }, 0, 0, 0, [rx, ry, rz]);
  }

  // Distant Krajina horizon mountain range ('horizont') firmly grounded at y = -2
  for (const [hx, hz, rx, ry, rz] of [
    [-145, -148, 86, 46, 54], [-68, -162, 84, 56, 56], [0, -168, 96, 62, 58],
    [72, -160, 84, 54, 56], [148, -146, 86, 46, 54],
  ]) {
    A(HEMI, hx, -2.5, hz, { tag: 'horizont', col: '#699e7a', bleed: '#4c7d64', hull: true, solid: false, orb: 'horizont' }, 0, 0, 0, [rx, ry, rz]);
  }
  // Enclosing lush rolling Krajina hills ('hills') firmly grounded at y = -2 around west, east & south
  for (const [hx, hz, rx, ry, rz] of [
    [-136, -65, 62, 34, 68], [-134, 15, 58, 30, 76], [-128, 92, 64, 32, 62],
    [136, -65, 62, 34, 68], [134, 15, 58, 30, 76], [128, 92, 64, 32, 62],
    [-62, 128, 76, 32, 54], [62, 128, 76, 32, 54],
  ]) {
    A(HEMI, hx, -2.5, hz, { tag: 'hills', col: '#5c9646', bleed: '#41732f', pat: PAT.grass, hull: true, solid: false }, 0, 0, 0, [rx, ry, rz]);
  }
  // Gentle low foothills softening the outer meadow edges
  for (const [hx, hz, rx, ry, rz] of [[-96, 52, 26, 12, 32], [-96, -8, 24, 11, 28], [96, 46, 26, 12, 34], [96, -8, 24, 11, 28]]) {
    A(HEMI, hx, 3.0, hz, { tag: 'hills', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass, solid: false }, 0, 0, 0, [rx, ry, rz]);
  }

  // ==================== 3. ZONE 1: EMERALD UNA RIVER, CASCADES, ADA & BOAT (10 words) ====================
  // STAGE 0 (FIRST WORD!): 'smaragd' (emerald green water of the Una River!)
  box(28.5, 0.12, 224, 0, -0.06, 0, {
    tag: 'smaragd', col: '#22ab82', bleed: '#127a5b', pat: PAT.water, hatch: 0, water: true, ink: false, orb: 'smaragd',
  });

  // Lush green river island ('ada') in the middle of the Una at (0, 0.6, 6)
  b.object(() => {
    const AD = { tag: 'ada', col: '#63a848', bleed: '#44822f', pat: PAT.grass, orb: 'ada' };
    A(CYL16, 0, 0.55, 6, AD, 0, 0, 0, [5.4, 1.2, 6.4]);
    A(CYL16, 0, 0.08, 6, { ...AD, col: '#d9c696', bleed: '#a88d58', pat: 0 }, 0.2, 0, 0, [5.95, 0.36, 6.95]);      // (a strip of gravel round it)
    for (const [bx, bz, r] of [[-4.8, 4.2, 0.7], [4.7, 7.6, 0.8], [-3.8, 9.8, 0.65], [3.6, 2.2, 0.7]]) {
      A(DODE, bx, 0.35, bz, { tag: 'ada', col: '#9e9b90', bleed: '#757268', hull: true }, bx, 0, 0, [r * 1.05, r * 0.63, r * 1.05]);
    }
    for (const [sx, sz, r] of [[-3.3, 6.6, 0.8], [2.9, 3.4, 0.95], [-2.5, 7.6, 0.6], [3.6, 4.7, 0.6]]) {
      A(ICO, sx, 1.1 + r * 0.55, sz, { tag: 'ada', col: '#529c3f', bleed: '#367527', hull: true, sway: 0.10 }, 0, 0, 0, [r, r * 0.85, r]);
    }
    // a willow a little aside, so that the river and the old town stay in sight over the island
    const TR = { tag: 'ada', col: WOOD_D[0], bleed: WOOD_D[1], edge: 50 };
    rod([-2.0, 1.0, 4.4], [-2.3, 3.0, 4.0], 0.24, TR, TAPER);
    rod([-2.3, 2.9, 4.0], [-3.3, 4.2, 3.7], 0.15, TR, TAPER);
    rod([-2.3, 2.9, 4.0], [-1.3, 4.3, 4.1], 0.15, TR, TAPER);
    for (const [cx, cy, cz, r, c, d] of [[-2.4, 4.75, 3.9, 1.25, '#7ec460', '#4c8f34'], [-3.5, 4.2, 3.6, 1.0, '#6cb350', '#437f2e'], [-1.2, 4.25, 4.2, 1.0, '#8fcf6c', '#569a3a'], [-2.5, 3.95, 4.7, 0.8, '#7ec460', '#4c8f34']])
      A(ICO, cx, cy, cz, { tag: 'ada', col: c, bleed: d, hull: true, sway: 0.14 }, 0, 0, 0, [r, r * 0.88, r]);
    // reeds with their brown heads at two corners of the bank, a few yellow flowers in the grass
    for (let i = 0; i < 12; i++) {
      const cx = i < 6 ? 3.9 : -4.4, cz = i < 6 ? 8.6 : 8.0, x = cx + (i * 5 % 6 - 2.5) * 0.2, z = cz + (i * 3 % 5 - 2) * 0.22, h = 1.3 + (i * 7 % 5) * 0.16, l = (i * 3 % 5 - 2) * 0.05;
      box(0.06, h, 0.05, x, 0.5 + h / 2, z, { tag: 'ada', col: '#7fae45', bleed: '#4f7a26', solid: false, hull: true }, i, 0, l);
      if (i % 2) A(CYL, x - Math.sin(l) * h * 0.4, 0.55 + h, z, { tag: 'ada', col: '#7a4a26', bleed: '#4c2b13', solid: false, hull: true }, 0, 0, l, [0.055, 0.28, 0.055]);
      A(DOT, (i * 7 % 11 - 5) * 0.55, 1.24, 6 + (i * 5 % 9 - 3) * 0.55, { tag: 'ada', col: '#ffd93b', bleed: '#c99a10', solid: false, ink: false }, 0, 0, 0, [0.07, 0.05, 0.07]);
    }
  });

  // Roaring travertine cascade ledge ('buk') across the Una at z = -12
  b.object(() => {
    const BK_R = { tag: 'buk', col: '#a8a288', bleed: '#7a745d', pat: PAT.blocks, ps: 0.6, orb: 'buk' };
    const BK_W = { tag: 'buk', col: '#7ce3d0', bleed: '#45b8a4', hatch: 0, ink: false, solid: false };
    const BK_F = { tag: 'buk', col: '#f4fffc', bleed: '#7fd3c4', hatch: 0, ink: false, solid: false };
    box(27.5, 0.65, 2.1, 0, 0.12, -11.8, BK_R);
    box(27.2, 0.36, 1.8, 0, 0.08, -13.2, BK_W);
    // the river slides over the ledge in rounded tongues between the boulders and draws its foam out below them
    for (let i = 0; i < 9; i++) {
      const x = -12 + i * 3;
      A(CYL16, x + 0.1, 0.02, -12.7, { ...BK_W, col: i % 2 ? '#7ce3d0' : '#97ebdc', bleed: '#2fa491' }, 0, 0, Math.PI / 2, [0.6, 2.3, 1.0]);
      for (const [ox, oy, oz, r] of [[1.5, 0.45, -11.9, 0.62], [1.35, 0.2, -12.9, 0.44], [1.75, 0.3, -11.1, 0.4]])
        A(DODE, x + ox + (i * 5 % 3 - 1) * 0.12, oy, oz, { ...BK_R, pat: 0, col: i % 3 ? '#a8a288' : '#bcb59a', solid: oz > -12.5, hull: true }, i * 0.9 + ox, 0, 0, [r * 1.1, r * 0.8, r]);
      for (let j = 0; j < 4; j++) A(STROKE, x + (j - 1.5) * 0.55, 0.52 - j % 2 * 0.1, -12.95 - j % 2 * 0.3, BK_F, 0.1 - (i + j) % 3 * 0.1, 0.55, 0, [0.75, 1, 0.8]);
      for (let j = 0; j < 5; j++) A(STROKE, x + (i * 3 + j * 5) % 7 * 0.35 - 1.1, 0.05, -14.0 - j * 0.7, j % 2 ? { ...BK_F, col: '#c9f3ea', bleed: '#3fb5a2' } : BK_F, Math.PI + ((i + j * 2) % 5 - 2) * 0.12, 0, 0, [2.3 - j * 0.35, 1, 1.5 - j * 0.22]);
    }
    sprayEmitters.push({ x: 0, y: 1.2, z: -12, r: 10 }, { x: 0, y: 1.5, z: 6, r: 6 });
  });

  // Shimmering river current streaks ('tok') sweeping past the island at (8.5, 0.08, 6)
  b.object(() => {
    const TK = { tag: 'tok', col: '#74e0cd', bleed: '#1f9c8a', hatch: 0, ink: false, solid: false, orb: 'tok' };
    for (const [tx, tz, len, ang] of [
      [6.4, 2.2, 3.6, 0.14], [8.2, 3.8, 4.2, -0.08], [10.0, 5.4, 3.4, 0.10],
      [7.1, 6.8, 4.0, -0.12], [9.1, 8.6, 3.8, 0.09], [7.8, 10.2, 3.2, -0.06],
    ]) {
      // long curved lines that swing round the island, each with a finer one beside it
      A(FLOW, tx, 0.05, tz, { ...TK, col: '#d8fff6', bleed: '#7fe0d0' }, Math.PI / 2 + ang * 0.6, 0, 0, [len * 2.4, 1, 6.5]);
      A(FLOW, tx + 0.75, 0.05, tz - len * 0.3, { ...TK, col: '#a5f0e2', bleed: '#46bfad' }, Math.PI / 2 + ang * 0.9, 0, 0, [len * 1.7, 1, 5]);
    }
    for (const [ex, ez, r] of [[7.0, -0.6, 0.55], [9.6, 1.4, 0.42]]) for (const k of [1, 0.55]) A(new THREE.RingGeometry(0.84, 1, 16, 1, k * 3, 4.6).rotateX(-Math.PI / 2), ex, 0.055, ez, TK, 0, 0, 0, r * k);      // (two eddies behind it)
  });

  // Traditional wooden Una river boat ('ladja') at (-7.5, 0.14, 12) with carved bow ('pramac'), stern ('krma') & rudder ('kormilo')!
  const ladjaG = new THREE.Group();
  ladjaG.position.set(-7.5, 0.16, 12.0);
  ladjaG.rotation.y = 0.12;
  scene.add(ladjaG);
  // each of its four words is one piece in its own colours (LADA_MID and the others, above)
  dynMesh(LADA_MID, 'ladja', '#ffffff', null, ladjaG, 0, 0, 0, 1, 1.2);
  dynMesh(LADA_BOW, 'pramac', '#ffffff', null, ladjaG, 0, 0, 0, 1, 1.2);
  dynMesh(LADA_STERN, 'krma', '#ffffff', null, ladjaG, 0, 0, 0, 1, 1.2);
  dynMesh(RUDDER_NEW, 'kormilo', '#ffffff', null, ladjaG, 0, 0, 0, 1, 1.1);

  // Bright Una Regatta inflatable raft ('regata') & orange life vest ('prsluk') at (8.5, 0.18, 28)
  const regataG = new THREE.Group();
  regataG.position.set(8.5, 0.18, 28.0);
  regataG.rotation.y = -0.18;
  scene.add(regataG);
  dynMesh(bundle([RAFT, 0, 0.3, 0], ...[-0.75, 0.7].map((z) => [CYL12, 0, 0.36, z, 0, 0, Math.PI / 2, [0.17, 1.3, 0.17]])), 'regata', '#f2b824', '#c28d10', regataG, 0, 0, 0, 1, 1.2);
  // its blue floor and two paddles
  dynMesh(bundle([BOX, 0, 0.12, 0, 0, 0, 0, [1.4, 0.12, 3.3]], [BOX, -0.42, 0.56, -1.42, 0.12, 0, 0, [0.2, 0.03, 0.5]], [BOX, 0.42, 0.56, -1.42, -0.12, 0, 0, [0.2, 0.03, 0.5]]), 'regata', '#2e78c9', '#1c5291', regataG, 0, 0, 0, 1, 1.1);
  dynMesh(bundle([CYL, -0.3, 0.56, -0.45, 0.12, Math.PI / 2, 0, [0.024, 1.6, 0.024]], [CYL, 0.3, 0.56, -0.45, -0.12, Math.PI / 2, 0, [0.024, 1.6, 0.024]]), 'regata', '#8a5a30', '#5a3818', regataG, 0, 0, 0, 1, 0);
  // two more beside it, in other colours: one raft alone is no race
  for (const [x, z, c, d, f, e] of [[-3.15, -0.35, '#e0442c', '#96220f', '#f4e6c4', '#b89c62'], [3.05, 0.3, '#2f86d0', '#174f86', '#f2b824', '#c28d10']]) {
    dynMesh(bundle([RAFT, x, 0.3, z], ...[-0.75, 0.7].map((s) => [CYL12, x, 0.36, z + s, 0, 0, Math.PI / 2, [0.17, 1.3, 0.17]])), 'regata', c, d, regataG, 0, 0, 0, 1, 1.2);
    dynMesh(bundle([BOX, x, 0.12, z, 0, 0, 0, [1.4, 0.12, 3.3]], [BOX, x - 0.42, 0.56, z - 1.42, 0.12, 0, 0, [0.2, 0.03, 0.5]], [BOX, x + 0.42, 0.56, z - 1.42, -0.12, 0, 0, [0.2, 0.03, 0.5]]), 'regata', f, e, regataG, 0, 0, 0, 1, 1.1);
    dynMesh(bundle([CYL, x - 0.3, 0.56, z - 0.45, 0.12, Math.PI / 2, 0, [0.024, 1.6, 0.024]], [CYL, x + 0.3, 0.56, z - 0.45, -0.12, Math.PI / 2, 0, [0.024, 1.6, 0.024]]), 'regata', '#8a5a30', '#5a3818', regataG, 0, 0, 0, 1, 0);
  }
  // Orange life vest ('prsluk') leaning on the raft's rear seat: its two halves, dark straps with yellow buckles, a pale stripe
  const vestG = new THREE.Group(); vestG.position.set(0, 0.68, 1.02); vestG.rotation.x = -0.3; regataG.add(vestG);
  dynMesh(bundle([VEST, 0, 0, 0, 0, 0, 0, [0.72, 0.84, 0.2]], [CYL12, 0, 0.36, -0.08, 0, 0, Math.PI / 2, [0.1, 0.42, 0.1]]), 'prsluk', '#f26222', '#bd420f', vestG, 0, 0, 0, 1, 1.1);
  dynMesh(bundle(...[-0.28, -0.08].map((y) => [BOX, 0, y, 0, 0, 0, 0, [0.74, 0.055, 0.225]]), [BOX, 0, -0.17, 0, 0, 0, 0, [0.02, 0.5, 0.215]]), 'prsluk', '#3a3634', '#1c1a19', vestG, 0, 0, 0, 1, 0);
  dynMesh(bundle(...[-0.28, -0.08].map((y) => [BOX, 0, y, 0.115, 0, 0, 0, [0.12, 0.08, 0.02]]), ...[-0.255, 0.255].map((x) => [BOX, x, 0.2, 0.1, 0, 0, 0, [0.1, 0.05, 0.025]])), 'prsluk', '#ffe14a', '#c9a012', vestG, 0, 0, 0, 1, 0);

  // ==================== 4. ZONE 2: JAPODES STILT VILLAGE (SOJENICE) & POTTERY (10 words) ====================
  // 3 prehistoric wooden stilt houses ('sojenica') standing out over the emerald Una shallows on tall oak pilings ('stup') at x = -13.0, z = -8, 1, 10
  for (const sz of [-8, 1, 10]) {
    b.object(() => {
      // Tall oak pilings ('stup') rising straight out of the emerald Una water
      const ST = { tag: 'stup', col: WOOD_D[0], bleed: WOOD_D[1], orb: 'stup' };
      for (const px of [-1.7, 1.7]) for (const pz of [-1.4, 1.4]) {
        box(0.30, 4.8, 0.30, -13.0 + px, 2.0, sz + pz, ST);
      }
      // Timber stilt-house deck, walls & shore gangplank ('brvnara')
      const SJ = { tag: 'brvnara', col: '#8a623c', bleed: '#664526', pat: PAT.planks, ps: 3, orb: 'brvnara' };
      box(4.8, 0.28, 4.0, -13.0, TOWN_Y + 0.55, sz, SJ);
      box(2.2, 0.22, 1.4, -15.8, TOWN_Y + 0.32, sz, SJ);
      box(3.9, 2.4, 3.2, -13.0, TOWN_Y + 1.88, sz, SJ);
      box(0.95, 1.65, 0.14, -11.0, TOWN_Y + 1.45, sz, { tag: 'brvnara', col: '#3b2819' });
      // Thick golden-tan woven reed thatch roof ('trstika')
      A(hipRoofGeo(5.3, 4.5, 2.45), -13.0, TOWN_Y + 3.08, sz, {
        tag: 'trstika', col: '#cfb36e', bleed: '#a38746', pat: PAT.roof, orb: 'trstika',
      });
    });
  }

  // Riverbank pottery yard & hearth at (-28, TOWN_Y, 6)
  b.object(() => {
    // Open stone hearth ('ognjiste') + soft grey ash ('pepeo') + cooking pot ('lonac')
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2, r = 0.31 + (i * 7 % 3) * 0.04;
      A(DODE, -28 + Math.cos(a) * 1.2, TOWN_Y + 0.16, 6 + Math.sin(a) * 1.2, { tag: 'ognjiste', col: i % 3 ? STONE_G[0] : '#a39c8c', bleed: i % 3 ? STONE_G[1] : '#766f60', hull: true, orb: 'ognjiste' }, i * 1.3, 0, 0, [r, r * 0.8, r]);
    }
    for (const a of [0.4, 2.5, 4.6]) rod([-28 + Math.cos(a) * 0.52, TOWN_Y + 0.26, 6 + Math.sin(a) * 0.52], [-28 - Math.cos(a) * 0.08, TOWN_Y + 0.66, 6 - Math.sin(a) * 0.08], 0.085, { tag: 'ognjiste', col: '#4a3527', bleed: '#271a12', edge: 50 });
    for (const [ox, oz, s] of [[0, 0, 1], [0.17, 0.12, 0.72], [-0.16, 0.1, 0.62]]) A(CONE8, -28 + ox, TOWN_Y + 0.3 + 0.36 * s, 6 + oz, { tag: 'ognjiste', col: s === 1 ? '#ff9a2e' : '#ffc53d', bleed: '#e2551a', hull: true, solid: false }, 0, 0, 0, [0.2 * s, 0.72 * s, 0.2 * s]);
    A(ASHES, -28, TOWN_Y - 0.01, 6, { tag: 'pepeo', ink: false, hull: true, solid: false }); skip(7);
    blk(CYL16, -28, TOWN_Y + 0.12, 6, [1.04, 0.2, 1.04], { tag: 'pepeo', orb: 'pepeo' });
    // the cooking pot ('lonac') stands free beside the fire, on three short feet, with its two ears and what is cooked in it
    const LO = { tag: 'lonac', col: '#4b4f57', bleed: '#23252a', orb: 'lonac', edge: 50 };
    A(POT, -30.8, TOWN_Y + 0.54, 4.4, LO, 0, 0, 0, [0.98, 0.76, 0.98]);
    A(CYL16, -30.8, TOWN_Y + 0.77, 4.4, { tag: 'lonac', col: '#d0893c', bleed: '#8a4c1a', solid: false, ink: false }, 0, 0, 0, [0.35, 0.03, 0.35]);
    for (const s of [-1, 1]) A(RING(0.12, 0.03), -30.8 + s * 0.42, TOWN_Y + 0.72, 4.4 - s * 0.24, { ...LO, hull: true }, 0.52);
    for (const a of [0.6, 2.7, 4.8]) rod([-30.8 + Math.cos(a) * 0.36, TOWN_Y, 4.4 + Math.sin(a) * 0.36], [-30.8 + Math.cos(a) * 0.28, TOWN_Y + 0.26, 4.4 + Math.sin(a) * 0.28], 0.045, { ...LO, hull: true });
    smoke.push(V(-28, TOWN_Y + 0.95, 6));
    // Potter's clay mound ('glina'), earthenware pitcher ('krcag') & bowl ('zdjela') at (-27, TOWN_Y, -3)
    const TB = { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] };
    box(3.4, 0.1, 1.2, -27.5, TOWN_Y + 0.77, -3.2, TB);
    for (const sx of [-1.55, 1.55]) for (const sz of [-0.45, 0.45]) box(0.13, 0.74, 0.13, -27.5 + sx, TOWN_Y + 0.36, -3.2 + sz, TB);
    box(3.0, 0.08, 0.1, -27.5, TOWN_Y + 0.26, -3.65, TB);
    // the clay: a big lump on a round board, a smaller one torn off it, a rolled coil
    A(CYL16, -28.6, TOWN_Y + 0.845, -3.2, { ...TB, col: '#c79a63' }, 0, 0, 0, [0.46, 0.05, 0.46]);
    const GL = { tag: 'glina', orb: 'glina' };
    A(CLAY, -28.6, TOWN_Y + 0.87, -3.2, { tag: 'glina', ink: false, hull: true, solid: false }); skip(4);
    blk(ICO, -28.66, TOWN_Y + 1.02, -3.24, [0.31, 0.22, 0.27], GL, 0.4); blk(ICO, -28.62, TOWN_Y + 1.2, -3.2, [0.2, 0.13, 0.18], GL, 1.1, 0.3); blk(ICO, -28.3, TOWN_Y + 0.93, -3.02, [0.11, 0.08, 0.1], GL, 0.9);
    for (const [r, y] of [[0.13, 0.86], [0.09, 0.9]]) blk(RING(r, 0.032), -28.02, TOWN_Y + y, -3.36, 1, GL, 0, Math.PI / 2, 0);
    for (const [x, y, z, w, h, d] of [[-0.33, 0.085, 0.14, 0.3, 0.2, 0.28], [0.2, 0.07, -0.2, 0.24, 0.17, 0.22], [-0.02, 0.05, -0.33, 0.17, 0.12, 0.16]]) blk(ICO, -28.6 + x, TOWN_Y + 0.87 + y, -3.2 + z, [w / 2, h / 2, d / 2], GL);      // (the lumps the new heap has besides)
    // the pitcher with its handle and a pale painted band
    const KR = { tag: 'krcag', col: '#c96f44', bleed: '#8c4120', orb: 'krcag', edge: 50 };
    A(PITCHER, -27.5, TOWN_Y + 1.19, -3.2, KR, 0, 0, 0, [0.52, 0.76, 0.52]);
    A(RING(0.15, 0.03, Math.PI, 8), -27.5 + 0.17, TOWN_Y + 1.32, -3.2, { ...KR, hull: true }, 0, 0, -Math.PI / 2, [1.15, 1, 1]);
    A(CYL16, -27.5, TOWN_Y + 1.1, -3.2, { tag: 'krcag', col: '#f2d9ac', bleed: '#c29a5c', ink: false, solid: false }, 0, 0, 0, [0.262, 0.05, 0.262]);
    A(BOWL, -26.4, TOWN_Y + 0.98, -3.2, { tag: 'zdjela', col: '#d47c4e', bleed: '#94481f', orb: 'zdjela', edge: 50 }, 0, 0, 0, [0.68, 0.34, 0.68]);
    A(CYL16, -26.4, TOWN_Y + 1.06, -3.2, { tag: 'zdjela', col: '#f2d9ac', bleed: '#c29a5c', ink: false, solid: false }, 0, 0, 0, [0.327, 0.045, 0.327]);
  });
  people.push({ kind: 'bihPotter', x: -27.5, y: TOWN_Y + 0.04, z: -1.8, ry: Math.PI, tag: 'grncar' });

  // ==================== 5. ZONE 3: KAPETANOVA KULA & FETHIJA GOTHIC MOSQUE (11 words) ====================
  // Kapetanova kula (Captain's Tower) at (28, TOWN_Y, -8)
  b.object(() => {
    const TW = { tag: 'town', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.65, pool: 0.8 };
    box(8.2, 13.5, 8.2, 28, TOWN_Y + 6.75, -8, TW);
    A(hipRoofGeo(9.4, 9.4, 4.4), 28, TOWN_Y + 13.5, -8, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    // Upper medieval stone embrasure windows on west and south facades
    for (const wy of [TOWN_Y + 8.6, TOWN_Y + 11.4]) {
      box(0.24, 1.35, 0.85, 23.86, wy, -8, { tag: 'town', col: '#3b332c', solid: false });
      box(0.85, 1.35, 0.24, 28, wy, -3.86, { tag: 'town', col: '#3b332c', solid: false });
    }
    // Iron-bound dungeon door ('tamnica') on west river-facing side
    box(0.28, 2.6, 1.8, 23.82, TOWN_Y + 1.3, -8, { tag: 'tamnica', col: '#4a3525', bleed: '#2e1f14', orb: 'tamnica' });
    for (const dy of [-0.95, -0.1, 1.05]) box(0.32, 0.10, 1.7, 23.78, TOWN_Y + 1.3 + dy, -8, { tag: 'tamnica', col: '#5a5f66', bleed: '#2c2f33', solid: false });
    // its small barred window and the ring to pull it by
    box(0.3, 0.5, 0.62, 23.81, TOWN_Y + 1.85, -8, { tag: 'tamnica', col: '#1d1712', bleed: '#0e0b08', solid: false });
    for (const dz of [-0.18, 0, 0.18]) A(CYL, 23.64, TOWN_Y + 1.85, -8 + dz, { tag: 'tamnica', col: '#7d838a', bleed: '#43474c', solid: false, edge: 50 }, 0, 0, 0, [0.025, 0.54, 0.025]);
    A(RING(0.13, 0.025), 23.64, TOWN_Y + 0.92, -8.55, { tag: 'tamnica', col: '#7d838a', bleed: '#43474c', solid: false, hull: true }, Math.PI / 2);
    // Weathered stone crack ('pukotina') on south tower wall
    A(CRACK, 26.4, TOWN_Y + 4.0, -3.88, { tag: 'pukotina', col: '#3a352f', bleed: '#1c1917', solid: false, orb: 'pukotina' }, 0, 0, 0, [1.25, 3.1, 0.08]);
    A(CRACK, 27.05, TOWN_Y + 3.35, -3.88, { tag: 'pukotina', col: '#3a352f', bleed: '#1c1917', solid: false }, 0, 0, 0.9, [0.45, 1.05, 0.07]);
    A(CRACK, 25.85, TOWN_Y + 4.55, -3.88, { tag: 'pukotina', col: '#3a352f', bleed: '#1c1917', solid: false }, 0, 0, -0.75, [0.4, 0.95, 0.07]);
    // Carved medieval stone relief slab ('reljef') on south wall
    box(2.2, 1.4, 0.22, 29.6, TOWN_Y + 2.4, -3.84, { tag: 'reljef', col: '#c0a36c', bleed: '#86693a', orb: 'reljef' });      // (darker than what is raised on it, so that the carving shows)
    // raised on it: a border, a rosette in its ring, a crescent on each side and a twisted cord below, as on the old stones
    const RJ = { tag: 'reljef', col: '#f0e3c0', bleed: '#b0935c', solid: false };
    for (const s of [-1, 1]) { box(2.2, 0.13, 0.12, 29.6, TOWN_Y + 2.4 + s * 0.635, -3.71, RJ); box(0.13, 1.14, 0.12, 29.6 + s * 1.035, TOWN_Y + 2.4, -3.71, RJ); }
    A(ROSE, 29.6, TOWN_Y + 2.46, -3.71, { ...RJ, hull: true }, 0, 0, Math.PI / 6, [0.72, 0.72, 0.1]);
    A(RING(0.42, 0.045, Math.PI * 2, 18), 29.6, TOWN_Y + 2.46, -3.71, { ...RJ, hull: true });
    for (const s of [-1, 1]) A(RING(0.17, 0.045, 4.4), 29.6 + s * 0.72, TOWN_Y + 2.52, -3.71, { ...RJ, hull: true }, 0, 0, s > 0 ? -2.2 : 0.94);
    for (let i = 0; i < 9; i++) box(0.15, 0.06, 0.08, 29.6 - 0.8 + i * 0.2, TOWN_Y + 1.92, -3.71, RJ, 0, 0, 0.6);
  });
  // Medieval guard ('strazar'), shield ('stit'), sword ('mac') & suit of armour ('oklop') by Kapetanova kula
  people.push({ kind: 'bihGuard', x: 22.4, y: TOWN_Y + 0.04, z: -5.2, ry: -Math.PI / 2, tag: 'strazar', top: '#8f98a2', bottom: '#5c4634' });      // (sleeves of mail, brown hose)
  b.object(() => {
    // Armour stand ('oklop') at (22.6, TOWN_Y, -10.8)
    const RK = { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] };
    box(0.75, 0.08, 0.14, 22.6, TOWN_Y + 0.04, -10.8, RK); box(0.14, 0.1, 0.75, 22.6, TOWN_Y + 0.05, -10.8, RK);
    A(CYL, 22.6, TOWN_Y + 0.88, -10.8, { ...RK, edge: 50 }, 0, 0, 0, [0.055, 1.6, 0.055]);
    b.push(mat4(22.6, TOWN_Y, -10.8, -Math.PI / 2));      // (it looks at the river)
    b.object(() => {
      const ST = { tag: 'oklop', col: '#98a3b0', bleed: '#525d69', orb: 'oklop', edge: 50 }, LT = { ...ST, col: '#c6cfd9', bleed: '#7d8997' }, GD = { ...ST, col: '#dcb244', bleed: '#8f6a14' };
      A(CUIRASS, 0, 1.24, 0, ST, 0, 0, 0, [0.88, 0.68, 0.62]);
      box(0.035, 0.46, 0.04, 0, 1.24, 0.292, LT);
      A(SKIRT, 0, 0.78, 0, LT, 0, 0, 0, [0.9, 0.36, 0.66]);
      A(CYL16, 0, 0.94, 0, GD, 0, 0, 0, [0.34, 0.07, 0.245]);
      for (const s of [-1, 1]) {
        A(ICO, s * 0.44, 1.46, 0, LT, 0, 0, 0, [0.17, 0.15, 0.18]);
        A(CYL, s * 0.48, 1.17, 0, ST, 0, 0, s * 0.06, [0.078, 0.46, 0.078]);
        A(ICO, s * 0.5, 0.9, 0.02, LT, 0, 0, 0, [0.09, 0.11, 0.1]);
      }
      A(CYL12, 0, 1.6, 0, GD, 0, 0, 0, [0.13, 0.07, 0.13]);
      A(ICO, 0, 1.79, 0, LT, 0, 0, 0, [0.185, 0.21, 0.205]);
      A(ICO, 0, 1.73, 0.05, ST, 0, 0, 0, [0.17, 0.125, 0.19]);
      box(0.25, 0.032, 0.06, 0, 1.835, 0.18, { tag: 'oklop', col: '#1d2126', bleed: '#0c0e10', ink: false, solid: false });
      for (const [y, z, h, d] of [[2.04, -0.02, 0.11, 0.15], [1.99, -0.17, 0.13, 0.11], [1.86, -0.26, 0.14, 0.08]]) A(ICO, 0, y, z, { tag: 'oklop', col: '#cf3a32', bleed: '#8a1a16', hull: true, solid: false }, 0, 0, 0, [0.05, h, d]);
    });
    b.pop();
    // Shield ('stit') & sword ('mac') hang on a rack of beams
    for (const z of [-11.95, -14.45]) { box(0.13, 2.05, 0.13, 23.02, TOWN_Y + 1.02, z, { ...RK, wall: true }); box(0.85, 0.1, 0.17, 23.02, TOWN_Y + 0.05, z, RK); }
    for (const y of [0.5, 1.5]) box(0.09, 0.13, 2.7, 23.02, TOWN_Y + y, -13.2, { ...RK, wall: true });
    for (const dz of [-0.13, 0.13]) box(0.16, 0.05, 0.05, 22.92, TOWN_Y + 1.47, -13.85 + dz, { ...RK, solid: false });
    b.push(mat4(22.93, TOWN_Y + 1.3, -12.75, -Math.PI / 2));
    b.object(() => {
      const SH = { tag: 'stit', orb: 'stit' }, GD = { ...SH, col: '#e6ba42', bleed: '#96701a' };
      A(SHIELD, 0, 0, 0, GD, 0, 0, 0, [0.98, 1.24, 0.05]);
      A(SHIELD, 0, 0.005, 0.03, { ...SH, col: '#2f63b8', bleed: '#173466' }, 0, 0, 0, [0.84, 1.08, 0.06]);
      box(0.14, 0.86, 0.05, 0, 0.03, 0.055, { ...SH, col: '#f3ecd8', bleed: '#b8a988', solid: false }, 0, 0, 0.62);
      A(ICO, 0, 0.03, 0.08, { ...GD, hull: true }, 0, 0, 0, [0.13, 0.13, 0.08]);
      for (const [x, y] of [[-0.22, -0.1], [0.21, 0.22]]) A(ROSE, x, y, 0.07, { ...GD, hull: true }, 0, 0, 0, [0.24, 0.24, 0.04]);
    });
    b.pop();
    b.push(mat4(22.9, TOWN_Y + 1.2, -13.85, -Math.PI / 2));
    b.object(() => {
      const SW = { tag: 'mac', orb: 'mac' }, GD = { ...SW, col: '#e0b040', bleed: '#8f6a14' };
      A(BLADE, 0, -0.18, 0, { ...SW, col: '#ccd5de', bleed: '#7f8b98' }, 0, 0, 0, [0.14, 0.98, 0.04]);
      box(0.03, 0.7, 0.055, 0, -0.1, 0, { ...SW, col: '#8d99a6', bleed: '#5c6773', ink: false, solid: false });
      box(0.46, 0.06, 0.09, 0, 0.335, 0, GD);
      for (const s of [-1, 1]) A(DOT, s * 0.23, 0.335, 0, { ...GD, hull: true }, 0, 0, 0, 0.056);
      A(CYL, 0, 0.47, 0, { ...SW, col: '#7a3f24', bleed: '#472110', edge: 50 }, 0, 0, 0, [0.04, 0.22, 0.04]);
      A(ICO, 0, 0.62, 0, { ...GD, hull: true }, 0, 0, 0, 0.065);
    });
    b.pop();
  });

  // Fethija Gothic Mosque at (46, TOWN_Y, -14): Bosnia's ONLY Gothic mosque!
  b.object(() => {
    const FT = { tag: 'town', col: LIME[0], bleed: LIME[1], pat: PAT.blocks, ps: 0.7, pool: 0.75 };
    box(11.5, 8.2, 15.0, 46, TOWN_Y + 4.1, -14, FT);
    A(hipRoofGeo(12.6, 16.0, 3.8), 46, TOWN_Y + 8.2, -14, { tag: 'town', col: '#5c5852', bleed: '#403d38', pat: PAT.roof });
    // Slim octagonal Ottoman minaret added in 1592
    A(CYL12, 39.6, TOWN_Y + 9.5, -7.2, { tag: 'town', col: STONE_W[0], bleed: STONE_W[1] }, 0, 0, 0, [0.72, 19.0, 0.72]);
    A(CYL12, 39.6, TOWN_Y + 14.5, -7.2, { tag: 'town', col: STONE_W[0], bleed: STONE_W[1] }, 0, 0, 0, [1.05, 0.55, 1.05]);
    A(CONE8, 39.6, TOWN_Y + 21.0, -7.2, { tag: 'town', col: '#5c5852', bleed: '#403d38' }, 0, 0, 0, [0.82, 4.0, 0.82]);
    // Symmetrical pointed Gothic stone arch surrounds ('gotika') & stained glass ('vitraj') along south facade (z = -6.4)
    const archTop = pointedArchGeo(1.42, 1.15, 0.26);
    const glassTop = pointedArchGeo(0.86, 0.85, 0.28);
    for (const gx of [43.2, 46.0, 48.8]) {
      box(1.42, 3.1, 0.24, gx, TOWN_Y + 2.85, -6.42, { tag: 'gotika', col: '#dccaa0', bleed: '#a68f5c', orb: 'gotika' });
      A(archTop, gx, TOWN_Y + 4.38, -6.42, { tag: 'gotika', col: '#dccaa0', bleed: '#a68f5c' });
      // Jewel-toned stained glass panes ('vitraj') inside the pointed lancet arches
      const gc = gx < 45 ? '#3a7cc4' : gx > 47 ? '#d44c54' : '#e6b834';
      box(0.86, 2.75, 0.28, gx, TOWN_Y + 2.85, -6.38, { tag: 'vitraj', col: gc, bleed: '#284a7a', orb: 'vitraj' });
      A(glassTop, gx, TOWN_Y + 4.20, -6.38, { tag: 'vitraj', col: gc, bleed: '#284a7a' });
      // the lead between the panes and two lozenges in the colours of its neighbours
      for (const y of [1.95, 3.75]) box(0.4, 0.4, 0.34, gx, TOWN_Y + y, -6.38, { tag: 'vitraj', col: gx < 45 ? '#e6b834' : gx > 47 ? '#3a7cc4' : '#d44c54', bleed: '#6a2a4a', solid: false }, 0, 0, Math.PI / 4);
      const LEAD = { tag: 'vitraj', col: '#3a3632', bleed: '#1c1a18', solid: false, ink: false };
      for (const y of [1.55, 2.35, 3.35, 4.15]) box(0.86, 0.045, 0.35, gx, TOWN_Y + y, -6.38, LEAD);
      box(0.045, 0.72, 0.35, gx, TOWN_Y + 2.85, -6.38, LEAD);
    }
    // Circular stone Gothic rose window ('rozeta') high on south gable with radial stone tracery
    A(new THREE.TorusGeometry(1.05, 0.18, 6, 18), 46, TOWN_Y + 6.75, -6.38, { tag: 'rozeta', col: '#dccaa0', bleed: '#a68f5c', orb: 'rozeta' });      // (the stone of the three windows under it; it was as pale as the paper)
    A(CYL16, 46, TOWN_Y + 6.75, -6.44, { tag: 'rozeta', col: '#548ec9', bleed: '#326396', solid: false }, 0, Math.PI / 2, 0, [0.92, 0.14, 0.92]);
    for (const rz of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      box(0.08, 1.85, 0.10, 46, TOWN_Y + 6.75, -6.34, { tag: 'rozeta', col: '#dccaa0', bleed: '#a68f5c', solid: false }, 0, 0, rz);
    }
    // Tall brass candelabra ('svijecnjak') at the stone entrance porch (46, TOWN_Y, -4.6)
    A(CANDELABRA, 46, TOWN_Y, -4.6, { tag: 'svijecnjak', ink: false, hull: true, solid: false }); skip(8);
    const SV = { tag: 'svijecnjak' };
    blk(CYL12, 46, TOWN_Y + 0.08, -4.6, [0.34, 0.16, 0.34], SV); blk(CYL, 46, TOWN_Y + 0.80, -4.6, [0.10, 1.45, 0.10], { ...SV, orb: 'svijecnjak' }); blk(BOX, 46, TOWN_Y + 1.48, -4.6, [0.88, 0.10, 0.10], SV);
    for (const cx of [-0.36, 0, 0.36]) blk(CYL, 46 + cx, TOWN_Y + 1.66, -4.6, [0.055, 0.30, 0.055], SV);
  });

  // ==================== 6. ZONE 4: UNA RIVERSIDE PARK, ART & KRAJINA MUSIC (10 words) ====================
  // Tree-lined spring avenue ('drvored') along the east riverside promenade (x = 21.5, z = 14, 24, 34, 44)
  for (const dz of [14, 24, 34, 44]) {
    b.object(() => {
      A(CYL, 21.5, TOWN_Y + 2.0, dz, { tag: 'drvored', col: '#5c422c', bleed: '#402c1c', orb: 'drvored' }, 0, 0, 0, [0.30, 4.0, 0.30]);
      A(ICO, 21.5, TOWN_Y + 5.1, dz, { tag: 'drvored', col: '#69b04f', bleed: '#498734', hull: true, sway: 0.14 }, 0, 0, 0, [1.9, 1.75, 1.9]);
      for (const [ox, oy, oz, r, c, d] of [[-1.1, 4.3, 0.5, 1.3, '#5ca344', '#3d762b'], [1.1, 4.4, -0.5, 1.3, '#7ac05c', '#4d8f37']]) A(ICO, 21.5 + ox, TOWN_Y + oy, dz + oz, { tag: 'drvored', col: c, bleed: d, hull: true, sway: 0.14 }, 0, 0, 0, [r, r * 0.88, r]);
    });
  }

  // Park stone sculpture ('skulptura') on tiered pedestal at (30, TOWN_Y, 16): sculpted Bosnian stone arch monument
  b.object(() => {
    box(1.9, 0.35, 1.9, 30, TOWN_Y + 0.18, 16, { tag: 'props', col: STONE_G[0], bleed: STONE_G[1] });
    box(1.4, 0.85, 1.4, 30, TOWN_Y + 0.78, 16, { tag: 'props', col: STONE_G[0], bleed: STONE_G[1] });
    // a bust of pale stone, larger than life, looking over the park to the river walk
    A(BUST, 30, TOWN_Y + 1.205, 16, { tag: 'skulptura', edge: 40, solid: false }, 0.2); skip(3);
    const SK = { tag: 'skulptura', orb: 'skulptura' };
    blk(CYL12, 30, TOWN_Y + 1.355, 16, [0.36, 0.3, 0.36], SK); blk(CYL12, 30, TOWN_Y + 1.86, 16, [0.5, 0.74, 0.29], SK, 0.2); blk(SPHERE, 30, TOWN_Y + 2.6, 16, [0.215, 0.27, 0.235], SK, 0.2);
  });

  // Open-air painter's easel with canvas ('platno') & carved golden frame ('okvir') at (29, TOWN_Y, 26)
  b.object(() => {
    for (const sx of [-0.45, 0.45]) box(0.08, 1.9, 0.08, 29 + sx, TOWN_Y + 0.95, 26, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0.14, 0);
    // Golden frame ('okvir')
    A(FRAME, 29, TOWN_Y + 1.48, 26.15, { tag: 'okvir', edge: 40, solid: false, jitter: 0.012 }, 0, -0.15, 0);
    b.push(mat4(29, TOWN_Y + 1.48, 26.15, 0, -0.15)); blk(BOX, 0, 0, 0.05, [1.48, 1.18, 0.2], { tag: 'okvir', orb: 'okvir' }); b.pop();      // (as large as the frame is now)
    // Painted emerald Una canvas ('platno') inside frame
    b.push(mat4(29, TOWN_Y + 1.48, 26.18, 0, -0.15));
    const PL = { tag: 'platno', ink: false, solid: false }, on = (p, c, d, z) => A(plate(p), 0, 0, z, { ...PL, col: c, bleed: d }, 0, 0, 0, [1, 1, 0.012]);
    box(1.18, 0.88, 0.12, 0, 0, 0, { tag: 'platno', col: '#8fd0ee', bleed: '#3f93c0', orb: 'platno' });
    on([[-0.59, 0], [-0.4, 0.15], [-0.2, 0.05], [0.12, 0.24], [0.36, 0.1], [0.59, 0.17], [0.59, -0.16], [-0.59, -0.16]], '#7fa9a0', '#4a7a72', 0.068);
    on([[-0.59, -0.06], [-0.2, 0.0], [0.2, -0.07], [0.59, 0.0], [0.59, -0.44], [-0.59, -0.44]], '#86bf4e', '#4f8526', 0.076);
    on([[-0.42, -0.44], [0.34, -0.44], [0.16, -0.27], [0.3, -0.15], [0.2, -0.05], [0.14, -0.05], [0.17, -0.14], [-0.08, -0.25]], '#1fae86', '#0f6f54', 0.084);
    box(0.17, 0.13, 0.02, -0.36, -0.03, 0.085, { ...PL, ink: true, col: '#a8713c', bleed: '#6d431c' });
    A(CONE4, -0.36, 0.095, 0.085, { ...PL, ink: true, col: '#e0b850', bleed: '#9c7418' }, 0, 0, 0, [0.15, 0.12, 0.015]);
    A(CYL16, 0.4, 0.31, 0.066, { ...PL, col: '#ffe05a', bleed: '#d99a14' }, 0, Math.PI / 2, 0, [0.07, 0.012, 0.07]);
    b.pop();
  });

  // Krajina musician ('muzicar') strumming Bosnian tambura ('tambura'), plus saz ('saz') & flute ('frula') at (35, TOWN_Y, 26)
  box(2.22, 0.48, 0.72, 35.3, TOWN_Y + 0.24, 26, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });      // (he sits at its end, his legs in front of it)
  people.push({ kind: 'bihTambura', x: 34.4, y: TOWN_Y + 0.04, z: 26.0, ry: -Math.PI / 2, tag: 'muzicar' });
  b.object(() => {
    // Traditional long-necked Bosnian saz ('saz') leaning on the bench at (35.4, TOWN_Y, 26.0)
    // (the bench has a back there; the saz leans on it)
    const BN = { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] };
    for (const x of [35.02, 36.3]) box(0.09, 1.2, 0.09, x, TOWN_Y + 0.6, 25.6, BN);
    for (const y of [0.78, 1.06]) box(1.4, 0.16, 0.05, 35.66, TOWN_Y + y, 25.63, BN);
    b.push(mat4(35.4, TOWN_Y + 0.485, 26.02, 0, -0.27));
    b.object(() => {
      const SZ = { tag: 'saz', col: '#b87638', bleed: '#7a4212', orb: 'saz', edge: 50 }, NK = { tag: 'saz', col: '#6d4220', bleed: '#3f230c', orb: 'saz' };
      A(PEAR, 0, 0.29, 0, SZ, 0, 0, 0, [0.44, 0.58, 0.28]);
      A(PEAR, 0, 0.29, 0.075, { ...SZ, col: '#ecc083', bleed: '#b07c36' }, 0, 0, 0, [0.37, 0.52, 0.16]);
      A(CYL12, 0, 0.27, 0.155, { tag: 'saz', col: '#2c1a0c', bleed: '#150b04', ink: false, solid: false }, 0, Math.PI / 2, 0, [0.042, 0.012, 0.042]);
      box(0.06, 0.98, 0.05, 0, 1.03, 0.07, NK);
      box(0.075, 0.2, 0.045, 0, 1.58, 0.045, NK, 0, -0.35);
      for (const y of [0.72, 0.84, 0.97, 1.11, 1.26]) box(0.068, 0.014, 0.06, 0, y, 0.07, { tag: 'saz', col: '#ecd9a4', bleed: '#a88c4a', ink: false, solid: false });
      for (const x of [-0.017, 0, 0.017]) box(0.005, 1.42, 0.005, x, 0.84, 0.165 - 0.045, { tag: 'saz', col: '#f7f2e2', bleed: '#c9bf9c', ink: false, solid: false }, 0, -0.035);
      for (const [s, y] of [[-1, 1.53], [1, 1.57], [-1, 1.62]]) A(CYL, s * 0.07, y, 0.045, { ...NK, edge: 50, solid: false }, 0, 0, Math.PI / 2, [0.014, 0.1, 0.014]);
    });
    b.pop();
    // Wooden shepherd flute ('frula') resting on the bench at (36.1, TOWN_Y + 0.52, 26.0)
    // the shepherd's flute ('frula'): a turned pipe with a dark mouthpiece, the slit below it, six holes and rings of brass
    b.push(mat4(36.0, TOWN_Y + 0.54, 26.1, 0.22));
    b.object(() => {
      const FR = { tag: 'frula', col: '#cf8f42', bleed: '#7d4614', orb: 'frula', edge: 50 }, DK = { ...FR, col: '#4c2c14', bleed: '#2a1607' }, HO = { tag: 'frula', col: '#1c100a', bleed: '#0c0603', ink: false, solid: false };
      A(CYL12, 0, 0, 0, FR, 0, 0, Math.PI / 2, [0.047, 0.72, 0.047]);
      A(CYL12, -0.35, 0, 0, DK, 0, 0, Math.PI / 2, [0.053, 0.1, 0.053]);
      box(0.07, 0.045, 0.062, -0.42, -0.012, 0, DK);
      box(0.045, 0.02, 0.04, -0.24, 0.042, 0, HO);
      for (let i = 0; i < 6; i++) A(CYL, -0.1 + i * 0.068, 0.044, 0, HO, 0, 0, 0, [0.014, 0.01, 0.014]);
      for (const x of [-0.29, 0.3, 0.355]) A(CYL12, x, 0, 0, { ...FR, col: '#f0cf62', bleed: '#a57e18' }, 0, 0, Math.PI / 2, [0.054, 0.022, 0.054]);
    });
    b.pop();
  });

  // Riverside craft stall ('tezga') & painted Bihać souvenirs ('suvenir') at (34, TOWN_Y, 36)
  b.object(() => {
    const TZ = { tag: 'tezga', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3, orb: 'tezga' };
    box(3.4, 0.92, 1.3, 34, TOWN_Y + 0.46, 36, TZ);
    for (const sx of [-1.55, 1.55]) for (const sz of [-0.55, 0.55]) box(0.12, 2.3, 0.12, 34 + sx, TOWN_Y + 1.2, 36 + sz, { tag: 'tezga', col: WOOD_D[0], bleed: WOOD_D[1] });
    for (let i = 0; i < 6; i++) {
      const c = i % 2 ? { tag: 'tezga', col: '#f3ead4', bleed: '#c4b28a' } : { tag: 'tezga', col: '#3a9c80', bleed: '#1f6350' };
      box(0.64, 0.1, 1.9, 34 - 1.6 + i * 0.64, TOWN_Y + 2.42, 36, c, 0, 0.16, 0);
      box(0.64, 0.24, 0.05, 34 - 1.6 + i * 0.64, TOWN_Y + 2.17, 36.95, { ...c, solid: false });
    }
    // Painted miniature Una keepsakes ('suvenir') on the counter
    // a small boat, a mug, a wooden bird, a little tower and a plate with the green river on it
    b.push(mat4(34, TOWN_Y + 0.92, 36.22));
    b.object(() => {
      A(SOUVENIRS, 0, 0, 0, { tag: 'suvenir', edge: 40, solid: false, jitter: 0.008 }); skip(17);
      const SV = { tag: 'suvenir', orb: 'suvenir' };
      blk(BOX, -1.12, 0.13, 0, [0.24, 0.2, 1.06], SV, -1.2); blk(CYL12, -0.52, 0.14, 0.02, [0.115, 0.28, 0.115], SV); blk(CYL12, 0.02, 0.03, 0, [0.12, 0.06, 0.12], SV); blk(SPHERE, 0.04, 0.26, 0.02, [0.13, 0.11, 0.2], SV, 0.8);
      blk(BOX, 0.55, 0.26, 0, [0.26, 0.52, 0.26], SV, 0.3); blk(CONE4, 0.55, 0.65, 0, [0.29, 0.26, 0.29], SV, 0.3 + Math.PI / 4); blk(CYL16, 1.12, 0.215, -0.04, [0.21, 0.035, 0.21], SV, -0.25, Math.PI / 2 - 0.3);
    });
    b.pop();
  });

  // ==================== 7. ZONE 5: KRAJINA ORCHARD & UNA RIVER CAMP (9 words) ====================
  // Riverside campsite ('kamp') at (-30, TOWN_Y, 44) with quilt ('jorgan'), torch ('baklja'), journal ('dnevnik'), map ('mapa') & canteen ('cuturica')
  b.object(() => {
    const KM = { tag: 'kamp', col: '#4a8f63', bleed: '#326946', orb: 'kamp' };
    A(new THREE.CylinderGeometry(0.1, 2.4, 2.3, 4), -32, TOWN_Y + 1.15, 44, KM, Math.PI / 4);
    // its open entrance with a flap thrown to each side, the top of its pole and the ropes to their pegs
    A(plate([[-0.62, 0], [0.62, 0], [0, 1.42]]), -32, TOWN_Y + 0.02, 45.72, { tag: 'kamp', col: '#1c3527', bleed: '#0f2016', solid: false }, 0, -0.615, 0, [1, 1, 0.05]);
    for (const s of [-1, 1]) A(plate(s > 0 ? [[0, 1.42], [0.62, 0], [0.98, 0.16]] : [[0, 1.42], [-0.98, 0.16], [-0.62, 0]]), -32, TOWN_Y + 0.03, 45.79, { tag: 'kamp', col: '#7fc095', bleed: '#3f7d58', solid: false }, 0, -0.615, 0, [1, 1, 0.05]);
    A(CYL, -32, TOWN_Y + 2.4, 44, { tag: 'kamp', col: WOOD_D[0], bleed: WOOD_D[1], edge: 50 }, 0, 0, 0, [0.05, 0.4, 0.05]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      rod([-32 + sx * 1.0, TOWN_Y + 0.98, 44 + sz * 1.0], [-32 + sx * 2.35, TOWN_Y + 0.08, 44 + sz * 2.35], 0.014, { tag: 'kamp', col: '#e8dfc6', bleed: '#b0a27c', solid: false, ink: false });
      box(0.07, 0.26, 0.07, -32 + sx * 2.36, TOWN_Y + 0.1, 44 + sz * 2.36, { tag: 'kamp', col: WOOD_D[0], bleed: WOOD_D[1], solid: false });
    }
    const KT = { tag: 'kamp', col: WOOD_W[0], bleed: WOOD_W[1] };
    box(2.2, 0.1, 1.3, -27.5, TOWN_Y + 0.77, 44, KT);
    for (const sx of [-0.95, 0.95]) for (const sz of [-0.5, 0.5]) box(0.12, 0.74, 0.12, -27.5 + sx, TOWN_Y + 0.36, 44 + sz, KT);
    // The quilt ('jorgan') airs on the grass in front of the tent, stitched of many patches, one end rolled up
    b.push(mat4(-30.1, TOWN_Y, 47.6, 0.12));
    b.object(() => {
      const JO = (col, bleed, o) => ({ tag: 'jorgan', col, bleed, orb: 'jorgan', ...o });
      box(2.0, 0.12, 1.5, 0, 0.07, 0, JO('#c2475a', '#7f2434'));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(0.4, 0.05, 0.4, -0.55 + i * 0.44, 0.135, -0.46 + j * 0.46, JO(['#f3d9a0', '#e58492', '#6f9fc4'][(i + j * 2) % 3], ['#c29a4c', '#a33b4a', '#35648a'][(i + j * 2) % 3]));
      A(CYL16, -0.98, 0.21, 0, JO('#d45a6a', '#8f2c3c', { edge: 50 }), 0, Math.PI / 2, 0, [0.2, 1.5, 0.2]);
      for (const s of [-1, 1]) for (const r of [0.16, 0.1]) A(RING(r, 0.014), -0.98, 0.21, s * 0.75, JO('#f3d9a0', '#c29a4c', { ink: false, solid: false }));
    });
    b.pop();
    // Standing camp torch ('baklja') blazing beside the camp table (-28.8, TOWN_Y, 43.2)
    A(CYL, -28.8, TOWN_Y + 0.85, 43.2, { tag: 'baklja', col: WOOD_D[0], bleed: WOOD_D[1], orb: 'baklja' }, 0, 0, 0, [0.06, 1.7, 0.06]);
    A(CYL12, -28.8, TOWN_Y + 1.68, 43.2, { tag: 'baklja', col: '#4a3d33', bleed: '#2e251e' }, 0, 0, 0, [0.14, 0.24, 0.14]);
    A(CYL12, -28.8, TOWN_Y + 1.8, 43.2, { tag: 'baklja', col: '#8d949c', bleed: '#4a4f55' }, 0, 0, 0, [0.17, 0.05, 0.17]);
    for (const [ox, oz, h, r, c] of [[0, 0, 0.62, 0.15, '#ff8f22'], [0.09, 0.05, 0.4, 0.09, '#ffc53d'], [-0.08, 0.06, 0.34, 0.085, '#ffc53d'], [0.01, -0.09, 0.44, 0.09, '#ffa92e']]) A(CONE8, -28.8 + ox, TOWN_Y + 1.8 + h / 2, 43.2 + oz, { tag: 'baklja', col: c, bleed: '#e04f16', hull: true, solid: false }, 0, 0, -ox * 1.4, [r, h, r]);
    // Spread trail map ('mapa'), leather travel journal ('dnevnik') & water canteen ('cuturica') on table
    b.push(mat4(-27.72, TOWN_Y + 0.835, 44.05, 0.08));
    b.object(() => {
      const MP = (col, bleed, o) => ({ tag: 'mapa', col, bleed, ink: false, solid: false, ...o });
      box(1.04, 0.03, 0.78, 0, 0, 0, { tag: 'mapa', col: '#efdcaa', bleed: '#c09a54', orb: 'mapa' });
      // woods, the green river with its island, the red trail with a flag at its end, folds
      for (const [x, z, r, s] of [[-0.3, -0.2, 0.17, 0.8], [0.32, 0.16, 0.16, 0.9], [0.3, -0.22, 0.12, 0.8]]) A(CYL12, x, 0.017, z, MP('#9cc763', '#5c8a2c'), 0, 0, 0, [r, 0.012, r * s]);
      A(plate([[-0.52, -0.02], [-0.3, 0.06], [-0.08, -0.02], [0.1, -0.1], [0.3, -0.05], [0.52, -0.12], [0.52, -0.04], [0.3, 0.03], [0.12, -0.02], [-0.06, 0.07], [-0.3, 0.15], [-0.52, 0.07]]).rotateX(-Math.PI / 2), 0, 0.022, 0, MP('#28a886', '#0f6b52'), 0, 0, 0, [1, 0.014, 1]);
      for (const [x, z, a] of [[-0.42, 0.26, 0.2], [-0.27, 0.22, 0.35], [-0.13, 0.15, 0.6], [0.0, 0.16, -0.5], [0.12, 0.24, -0.3]]) box(0.11, 0.014, 0.028, x, 0.026, z, MP('#d2382c', '#8f1f16'), a);
      A(CONE4, 0.22, 0.06, 0.28, MP('#d2382c', '#8f1f16', { ink: true }), 0.6, 0, 0, [0.04, 0.09, 0.04]);
      for (const x of [-0.26, 0, 0.26]) box(0.008, 0.012, 0.78, x, 0.0175, 0, MP('#b99a5c', '#8a6a30'));
    });
    b.pop();
    box(0.38, 0.09, 0.48, -27.0, TOWN_Y + 0.87, 44.1, { tag: 'dnevnik', col: '#8c3c2b', bleed: '#5e2418', orb: 'dnevnik' }, -0.18);
    box(0.32, 0.03, 0.42, -27.0, TOWN_Y + 0.92, 44.1, { tag: 'dnevnik', col: '#faf3e0', bleed: '#dfd4b8', solid: false }, -0.18);
    // the canteen: a flat round bottle with a brass rim, a screw top and its strap
    b.push(mat4(-26.6, TOWN_Y + 0.82, 43.72, Math.PI / 2 - 0.25));
    b.object(() => {
      A(FLASK, 0, 0, 0, { tag: 'cuturica', ink: false, hull: true, solid: false, jitter: 0.006 }); skip(6);
      const CU = { tag: 'cuturica', orb: 'cuturica' };
      blk(CYL16, 0, 0.21, 0, [0.19, 0.13, 0.21], CU, 0, Math.PI / 2); blk(CYL12, 0, 0.44, 0, [0.05, 0.07, 0.05], CU); blk(CYL12, 0, 0.5, 0, [0.062, 0.07, 0.062], CU);
    });
    b.pop();
  });

  const cherry = (i) => { const q = Math.sqrt((i + 0.4) / 44); return [Math.cos(i * 2.4) * q * 0.46, 0.5 + 0.26 * (1 - q * q), Math.sin(i * 2.4) * q * 0.46]; };
  // Krajina orchard fruit baskets at (-26, TOWN_Y, 56): sour cherries ('visnja'), apricots ('kajsija') & hazelnuts ('ljesnjak')
  b.object(() => {
    for (const [bx, tagId, col1, col2] of [
      [-28.5, 'visnja', '#a5142e', '#5f0a1a'],
      [-26.0, 'kajsija', '#f5a142', '#cc741d'],
      [-23.5, 'ljesnjak', '#8c5c32', '#613c1d'],
    ]) {
      A(new THREE.CylinderGeometry(0.55, 0.42, 0.45, 12), bx, TOWN_Y + 0.24, 56, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], edge: 50 });
      for (const y of [0.16, 0.32, 0.46]) A(RING(0.435 + y * 0.26, 0.035), bx, TOWN_Y + y, 56, { tag: 'props', col: '#b98a55', bleed: WOOD_W[1], ...(y > 0.4 ? { hull: true } : { ink: false }), solid: false }, 0, Math.PI / 2, 0);
      // heaped fruit: a wide ring, a smaller one on it, one on top
      const r = tagId === 'visnja' ? 0.084 : 0.14, heap = HEAP.map((h) => h.slice());
      if (tagId !== 'visnja') {      // the apricots and the hazelnuts are each one piece in its own colours (above); the bird stands on them where the fifteen balls of the old heap lay
        A(tagId === 'kajsija' ? APRICOTS : HAZELNUTS, bx, TOWN_Y, 56, { tag: tagId, ink: false, hull: true, solid: false }); skip(17);
        heap.forEach(([x, y, z], i) => blk(FRUIT, bx + x, TOWN_Y + y, 56 + z, [r, tagId === 'ljesnjak' ? r * 1.12 : r, r], { tag: tagId, orb: tagId }, i));
        if (tagId === 'kajsija') for (const [x, y, z] of [[-0.13, 0.7, 0.31], [0.2, 0.65, 0.3]]) blk(FRUIT, bx + x, TOWN_Y + y, 56 + z, [0.13, 0.11, 0.13], { tag: tagId, orb: tagId });      // (the two that are cut open)
        continue;
      }
      heap.forEach((h, i) => cherry(i).forEach((v, j) => { h[j] = v; }));      // (smaller, so many more of them: the others come at the end)
      heap.forEach(([x, y, z], i) => A(FRUIT, bx + x, TOWN_Y + y, 56 + z, { tag: tagId, col: col1, bleed: col2, hull: true, orb: tagId }, i, 0, 0, r));
      for (const [x, z, a] of [[0.3, 0.32, 0.6], [-0.34, 0.26, -0.7], [0.1, -0.42, 2.9]]) {
        A(small.LEAF, bx + x * 1.15, TOWN_Y + 0.63, 56 + z * 1.15, { tag: tagId, col: '#6fae45', bleed: '#3f7420', solid: false }, a, 0.4, 0, [0.17, 0.02, 0.32]);
        rod([bx + x * 0.8, TOWN_Y + 0.62, 56 + z * 0.8], [bx + x * 0.6, TOWN_Y + 0.92, 56 + z * 0.8], 0.011, { tag: tagId, col: '#6f8c34', bleed: '#4a6218', solid: false, ink: false });
      }
    }
  });

  // ==================== 8. ZONE 6: NATIONAL PARK UNA WILDLIFE & FOREST (11 words) ====================
  // Tall ash trees ('jasen'), ferns ('paprat') & velvety moss ('mahovina') on NW & NE forest terraces (y = FOREST_Y = 12.0)
  for (const [jx, jz, s] of [[-30, -44, 1.15], [-42, -52, 1.05], [32, -46, 1.1]]) {
    b.object(() => {
      const JT = { tag: 'jasen', col: '#8a8072', bleed: '#59524a', orb: 'jasen', edge: 50 }, at = (x, y, z) => [jx + x * s, FOREST_Y + y * s, jz + z * s];
      rod(at(0, 0, 0), at(0, 5.0, 0), 0.38 * s, JT, TAPER);
      rod(at(0, 3.1, 0), at(-1.5, 4.8, 0.5), 0.17 * s, JT, TAPER);
      rod(at(0, 3.3, 0), at(1.5, 5.0, 0.2), 0.17 * s, JT, TAPER);
      for (const [i, [c, d]] of [['#6db856', '#3f8230'], ['#5aa648', '#357029'], ['#64b04e', '#3a7a2c'], ['#7cc460', '#468a34'], ['#54a043', '#336c27']].entries())
        A(ASH[i], jx, FOREST_Y, jz, { tag: 'jasen', col: c, bleed: d, hull: true, sway: 0.14 }, 0, 0, 0, s);
    });
  }
  // Woodland ferns ('paprat') & mossy stones ('mahovina') at (-24, FOREST_Y, -42) and (-36, FOREST_Y, -40)
  b.object(() => {
    // each fern is a crown of feathered fronds, the inner ones steeper
    for (const [fx, fz, n, L] of [[-24, -42, 11, 1.5], [-22.5, -43.4, 7, 1.0]]) for (let i = 0; i < n; i++) {
      const a = i * 2.4 + fx, t = 0.42 + (i / n) * 0.62, l = L * (1 - i / n * 0.2);
      A(FROND, fx + Math.sin(a) * Math.cos(t) * l * 0.52, FOREST_Y + 0.04 + Math.sin(t) * l * 0.5, fz + Math.cos(a) * Math.cos(t) * l * 0.52, { tag: 'paprat', col: ['#4f9c46', '#3e8c3a', '#63ad50'][i % 3], bleed: '#235c22', orb: 'paprat', solid: false }, a, -t, 0, [0.52, 0.03, l]);
    }
    A(ICO, -24, FOREST_Y + 0.1, -42, { tag: 'paprat', col: '#7a5a34', bleed: '#4a3218', orb: 'paprat', hull: true }, 0, 0, 0, [0.24, 0.16, 0.24]);
    // boulders under a thick green cushion of moss, small tufts of it round them
    for (const [mx, mz, r] of [[-35.5, -40, 1.2], [-37.3, -41, 0.95], [-36.7, -38.7, 0.8]]) {
      A(DODE, mx, FOREST_Y + 0.32, mz, { tag: 'stijene', col: STONE_G[0], bleed: STONE_G[1], hull: true }, mx, 0, 0, [r * 1.08, r * 0.74, r * 1.05]);
      A(CAP, mx + 0.05, FOREST_Y + 0.3, mz, { tag: 'mahovina', col: '#6fb04a', bleed: '#3a7024', orb: 'mahovina', hull: true }, 0, 0.12, 0.16, [r * 1.08, r * 0.84, r * 1.06]);
      for (let i = 0; i < 5; i++) A(TUFT, mx + Math.cos(i * 1.26) * r * 0.45, FOREST_Y + 0.3 + r * 0.7, mz + Math.sin(i * 1.26) * r * 0.45, { tag: 'mahovina', col: i % 2 ? '#8cc75c' : '#5a9c3c', bleed: '#3a7024', solid: false, hull: true }, 0, 0, 0, [r * 0.27, r * 0.18, r * 0.27]);
      for (let i = 0; i < 4; i++) A(TUFT, mx + Math.cos(i * 1.6 + r) * r * 1.35, FOREST_Y - 0.02, mz + Math.sin(i * 1.6 + r) * r * 1.35, { tag: 'mahovina', col: '#7cba50', bleed: '#3a7024', solid: false, ink: false }, 0, 0, 0, [0.2, 0.11, 0.17]);
    }
  });

  // Forest mammals & small creatures: brown bear ('medvjed'), badger ('jazavac'), snail ('puz'), beaver ('dabar'), turtle ('kornjaca'), eagle ('orao'), kingfisher ('vodomar'), dragonflies ('vilin')
  b.object(() => {
    // Mighty Bosnian brown bear ('medvjed') at (-46, FOREST_Y, -46)
    A(beast('bear'), -46, FOREST_Y, -46, { tag: 'medvjed', orb: 'medvjed', hull: true }, 0.45, 0, 0, 1.15);
    // Striped badger ('jazavac') at (-32, FOREST_Y, -50)
    A(beast('badger'), -32, FOREST_Y, -50, { tag: 'jazavac', orb: 'jazavac', hull: true }, 0.75, 0, 0, 1.3);
    // Eurasian lynx ('ris') with tufted ears standing on forest clearing at (-26, FOREST_Y, -38)
    A(beast('lynx'), -26, FOREST_Y, -38, { tag: 'ris', orb: 'ris', hull: true }, 0.6, 0, 0, 1.1);
    // Beaver ('dabar') on river bank edge at (-16.2, TOWN_Y, -24)
    A(beast('beaver'), -16.4, TOWN_Y, -24, { tag: 'dabar', orb: 'dabar', hull: true }, -Math.PI / 2 + 0.5, 0, 0, 1.3);
    // River turtle ('kornjaca') on sunny bank rock at (16.5, TOWN_Y, 6)
    A(CYL12, 16.5, TOWN_Y + 0.07, 6, { tag: 'props', col: STONE_G[0], bleed: STONE_G[1] }, 0.3, 0, 0, [0.95, 0.18, 0.75]);
    A(beast('turtle'), 16.5, TOWN_Y + 0.16, 6, { tag: 'kornjaca', orb: 'kornjaca', hull: true }, Math.PI / 2 - 0.5, 0, 0, 1.2);
    // Golden eagle ('orao') perched on high rock on NE terrace (26, FOREST_Y, -44)
    A(DODE, 26, FOREST_Y + 1.0, -44, { tag: 'hills', col: STONE_G[0], bleed: STONE_G[1], hull: true }, 0, 0, 0, [1.6, 1.1, 1.5]);
    A(beast('raptor', { kind: 'eagle' }), 26, FOREST_Y + 2.05, -44, { tag: 'orao', orb: 'orao', hull: true }, -0.6, 0, 0, 1.5);
  });

  // Animated jewel-blue kingfisher ('vodomar') perched over the emerald Una at (-13.5, 3.2, -30)
  const kfG = new THREE.Group();
  kfG.position.set(-12.3, 4.52, -30.0);
  kfG.rotation.y = Math.PI / 2;
  kfG.scale.setScalar(1.35);
  scene.add(kfG);
  moving('kingfisher', {}, 'vodomar', kfG);
  // the alder on the bank that holds its bough out over the water for it
  b.object(() => {
    const AL = { tag: 'riverbank', col: WOOD_D[0], bleed: WOOD_D[1], edge: 50 };
    rod([-15.7, TOWN_Y - 0.1, -30.6], [-15.4, TOWN_Y + 3.6, -30.6], 0.25, AL, TAPER);
    rod([-15.65, TOWN_Y + 1.0, -30.6], [-13.7, TOWN_Y + 0.72, -30.2], 0.1, { ...AL, wall: true }, TAPER);
    rod([-13.8, TOWN_Y + 0.73, -30.22], [-11.5, TOWN_Y + 0.36, -29.9], 0.066, { ...AL, wall: true }, TAPER);
    rod([-12.9, TOWN_Y + 0.6, -30.1], [-12.5, TOWN_Y + 1.0, -30.7], 0.03, { ...AL, solid: false }, TAPER);
    for (const [x, y, z, r] of [[-15.6, 4.3, -30.9, 1.5], [-16.8, 3.6, -30.2, 1.05], [-14.5, 3.7, -31.2, 1.05]]) A(ICO, x, TOWN_Y + y, z, { tag: 'riverbank', col: '#62a344', bleed: '#417828', hull: true, sway: 0.14 }, 0, 0, 0, [r, r * 0.88, r]);
    for (const [x, y, z, a] of [[-12.45, 1.08, -30.8, 2.4], [-11.35, 0.4, -29.7, 0.8], [-11.6, 0.48, -30.1, 2.0], [-13.4, 0.82, -29.95, 0.2]]) A(small.LEAF, x, TOWN_Y + y, z, { tag: 'riverbank', col: '#7cb84e', bleed: '#4a7f26', solid: false }, a, 0.25, 0, [0.2, 0.02, 0.32]);
  });

  // Animated fuzzy spring bumblebees ('bumbar') buzzing over the emerald Una bank at (-10, 1.4, -22)
  for (let i = 0; i < 4; i++) {
    const dfg = new THREE.Group();
    const dx = -10.5 + i * 1.4, dy = 1.4 + (i % 2) * 0.4, dz = -22 + (i % 2) * 2.2;
    dfg.position.set(dx, dy, dz);
    scene.add(dfg);
    moving('bee', { bumble: true }, 'bumbar', dfg, 1.9, 1.1);
    dragonflies.push({ g: dfg, home: V(dx, dy, dz), r: 1.8 + i * 0.4, speed: 1.5 + i * 0.2, phase: i * 1.5 });
  }

  // ==================== 9. ZONE 7: STARI GRAD SOKOLAC WATCHTOWER (5 words, Stage 2!) ====================
  // Winding stone rampart staircase ('stepeniste') grounded cleanly down into the hillside up to Sokolac
  b.object(() => {
    const ST = { tag: 'stepeniste', col: STONE_W[0], bleed: STONE_W[1], pat: PAT.blocks, ps: 0.7, orb: 'stepeniste' };
    // it winds up round the hill from the terrace to the plateau, always on the slope: each step is as far from the hill's middle as the slope is at its height
    for (let i = 0; i < 24; i++) {
      const y = FOREST_Y + 0.45 + i * 0.6, a = 0.64 - i * 0.052, r = 34 - 17.5 * (y + 2) / 28 + 0.55;
      box(1.35, 3.6, 2.7, Math.sin(a) * r, y - 1.8, -78 + Math.cos(a) * r, ST, a);
    }
  });

  // Stari Grad Sokolac medieval stone watchtower ('osmatracnica', Stage 2!) & eight battlements ('osam') at (0, HILL_Y, -78)
  b.object(() => {
    const OS = { tag: 'osmatracnica', col: '#d8ceb8', bleed: '#b0a388', pat: PAT.blocks, ps: 0.6, pool: 0.85, orb: 'osmatracnica' };
    // Curtain ring wall around hilltop
    box(24, 5.2, 2.0, 0, HILL_Y + 2.6, -68, OS);
    box(24, 5.2, 2.0, 0, HILL_Y + 2.6, -88, OS);
    box(2.0, 5.2, 22, -11, HILL_Y + 2.6, -78, OS);
    box(2.0, 5.2, 22, 11, HILL_Y + 2.6, -78, OS);
    // Tall slender Sokolac keep tower rising 14 m above the hill with medieval arrow-slits & crown cap
    box(6.2, 14.0, 6.2, 0, HILL_Y + 7.0, -78, OS);
    box(6.8, 0.7, 6.8, 0, HILL_Y + 14.3, -78, OS);
    for (const wy of [HILL_Y + 8.5, HILL_Y + 11.8]) {
      box(0.55, 1.4, 0.22, 0, wy, -74.86, { tag: 'osmatracnica', col: '#3a342e', solid: false });
    }
    // Exactly NINE ('devet') stone battlements crowning the south rampart of Stop #9 Bihać!
    const O9 = { tag: 'devet', col: '#dfcca2', bleed: '#a98f5c', pat: PAT.blocks, ps: 0.7, orb: 'devet' };      // (a warmer stone than the wall's: they were as pale as the paper)
    for (let i = 0; i < 9; i++) {
      box(1.3, 1.25, 2.1, -10.0 + i * 2.5, HILL_Y + 5.8, -68, O9);
    }
  });

  // Perched falcon ('sokol') atop the Sokolac parapet (3.5, HILL_Y + 6.7, -68)
  const falconG = new THREE.Group();
  falconG.position.set(2.5, HILL_Y + 6.43, -68);
  falconG.scale.setScalar(1.3);
  falconG.rotation.y = -0.9;
  scene.add(falconG);
  moving('raptor', { kind: 'falcon' }, 'sokol', falconG);

  // Scenic Bihać Old Town houses (with timber windows & doors), lush orchard & forest backdrop trees, & strollers
  for (const [hx, hz, w, d, h] of [[36, 4, 6.6, 5.4, 3.1], [48, 12, 6.8, 5.6, 3.0], [44, 28, 6.4, 5.2, 2.9], [56, 26, 6.6, 5.4, 3.1]]) {
    box(w, 1.4, d, hx, TOWN_Y + 0.7, hz, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 });
    box(w + 0.4, h, d + 0.4, hx, TOWN_Y + 1.4 + h / 2, hz, { tag: 'town', col: LIME[0], bleed: LIME[1] });
    A(hipRoofGeo(w + 1.1, d + 1.1, 2.8), hx, TOWN_Y + 1.4 + h, hz, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    // Dark wooden windows & ground door on south & west walls
    box(0.95, 1.25, 0.18, hx - w * 0.24, TOWN_Y + 2.9, hz + d / 2 + 0.22, { tag: 'town', col: '#4a3525', solid: false });
    box(0.95, 1.25, 0.18, hx + w * 0.24, TOWN_Y + 2.9, hz + d / 2 + 0.22, { tag: 'town', col: '#4a3525', solid: false });
    box(0.18, 1.25, 0.95, hx - w / 2 - 0.22, TOWN_Y + 2.9, hz, { tag: 'town', col: '#4a3525', solid: false });
    box(0.9, 1.35, 0.18, hx, TOWN_Y + 0.7, hz + d / 2 + 0.08, { tag: 'town', col: '#3d2818', solid: false });
  }
  // Scenic spring trees enriching the orchard, campsite meadow, riverside park & National Park Una woodland ('hills' / 'riverbank')
  const scenicTrees = [
    // Krajina fruit orchard & camp backdrop (west bank)
    [-38, TOWN_Y, 54, 1.1, '#75b548', '#4f8c2a', 'riverbank'],
    [-46, TOWN_Y, 44, 1.2, '#69a84a', '#467d2c', 'riverbank'],
    [-36, TOWN_Y, 32, 1.0, '#d9e8c5', '#a9c78f', 'riverbank'],
    [-48, TOWN_Y, 22, 1.15, '#62a344', '#417828', 'riverbank'],
    [-40, TOWN_Y, 8, 1.1, '#6eb04d', '#49852f', 'riverbank'],
    [-46, TOWN_Y, -12, 1.2, '#5c9c3e', '#3d7324', 'riverbank'],
    [-20, TOWN_Y, 64, 1.05, '#7cb84e', '#528a2b', 'riverbank'],
    [-33, TOWN_Y, 63, 0.95, '#e8d9c5', '#c9b399', 'riverbank'],
    // East bank park & old town greenery
    [58, TOWN_Y, 5, 1.15, '#68ab48', '#447d2a', 'town'],
    [56, TOWN_Y, 42, 1.2, '#5da140', '#3d7526', 'town'],
    [28, TOWN_Y, 48, 1.05, '#6db04c', '#49852f', 'town'],
    [42, TOWN_Y, 50, 1.1, '#75b548', '#4f8c2a', 'town'],
    // National Park Una woodland backdrop (NW & NE forest terraces)
    [-58, FOREST_Y, -44, 1.25, '#4b8c3b', '#306324', 'hills'],
    [-54, FOREST_Y, -60, 1.3, '#448236', '#2b5920', 'hills'],
    [-34, FOREST_Y, -62, 1.2, '#539440', '#376b29', 'hills'],
    [-22, FOREST_Y, -54, 1.05, '#4d8f3c', '#326625', 'hills'],
    [44, FOREST_Y, -42, 1.2, '#4e913d', '#336626', 'hills'],
    [54, FOREST_Y, -54, 1.3, '#458537', '#2c5c22', 'hills'],
    [40, FOREST_Y, -62, 1.15, '#549642', '#386e2a', 'hills'],
    // Sokolac flanking hillside trees
    [-24, 19.2, -74, 1.0, '#4a8a3a', '#306124', 'hills'],
    [24, 19.2, -74, 1.0, '#4a8a3a', '#306124', 'hills'],
  ];
  for (const [tx, ty, tz, s, c1, c2, tg] of scenicTrees) {
    A(CYL, tx, ty + 2.0 * s, tz, { tag: tg, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.28 * s, 4.0 * s, 0.28 * s]);
    for (const g of CROWN) A(g, tx, ty, tz, { tag: tg, col: c1, bleed: c2, hull: true, sway: 0.14 }, -tx * 1.7 - tz, 0, 0, s);      // (a big ball and two smaller ones lower down, on another side of every tree)
  }
  // Scenic park benches & flowerbed planters in Una riverside park ('props')
  for (const [bx, bz] of [[25.5, 20], [25.5, 38]]) {
    box(2.2, 0.45, 0.65, bx, TOWN_Y + 0.23, bz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] }, Math.PI / 2);
  }
  people.push({ kind: 'walk', x: 24, y: TOWN_Y + 0.04, z: 18, to: [24, 38], tag: 'passerby', woman: true });
  people.push({ kind: 'chat', x: 31, y: TOWN_Y + 0.04, z: 6, ry: 0.6, tag: 'passerby' });
  people.push({ kind: 'chat', x: 32.2, y: TOWN_Y + 0.04, z: 6.4, ry: -2.4, tag: 'passerby', woman: true });

  // ==================== 10. ALL 66 ORBS, GATES & HAND-TUNED CAMERAS ====================
  // Zone 1: Emerald Una River, Cascades, Island & Boat (10)
  orbs.push({
    id: 'smaragd', focus: V(0, 0.4, 6), size: 12.0, tags: ['smaragd'], shot: 'combo',
    at: V(2.4, 4.3, 13.2), stage: 0,
    swim: { p: [2.4, 0, 13.2], r: 10.0 },
    view: { from: [5.95, 1.1, 0.9], to: [5.7, 1.05, -0.1], look: [1.5, 1.3, -0.8] },      // (the stone itself from low over the water, so that it stands against the paper; the river of its colour lies behind and below it)
    wideView: { from: [-16, 18, 44], to: [16, 18, 44], look: [0, 0.5, 6], lookTo: [0, 0.5, -12] },
  });
  orb('ada', [0, 1.8, 6], 6.5, ['ada'], 'close', 4.8, {
    at: V(1.6, 3.3, 8.4), near: { p: [1.6, 1.15, 8.4], r: 6.5 },
    view: { from: [12, 15, 22], to: [10, 14.5, 23], look: [0, 0.8, 5.5] },      // (all of it, water on every side)
  });
  orb('buk', [0, 0.8, -12], 12.0, ['buk'], 'close', 1.8, {
    at: V(0, 2.6, -12), swim: { p: [0, 0, -9], r: 8.0 },
    view: { from: [8, 3.4, -20.5], to: [-6, 3.6, -21], look: [0, 0.2, -12.4] },
  });
  orb('tok', [8.5, 0.3, 6], 4.5, ['tok'], 'close', 1.0, {
    at: V(8.5, 2.2, 6), swim: { p: [8.5, 0, 6], r: 6.5 },
    view: { from: [10.6, 3.6, 14.5], to: [10.2, 3.3, 13.6], look: [8.3, 0.1, 5] },
  });
  orb('ladja', [-7.5, 0.4, 12], 3.8, ['ladja'], 'close', 1.2, {
    also: ['pramac', 'krma', 'kormilo'],
    at: V(-4.9, 2.4, 12), swim: { p: [-4.9, 0, 12], r: 5.0 },
    view: { from: [-0.6, 3.3, 15.2], to: [-1.6, 3.0, 16.6], look: [-7.5, 0.35, 12.1] },      // (from the side, so that its whole length shows: the pointed bow, the seats, the stern with its rudder)
  });
  orb('pramac', [-7.8, 0.75, 9.4], 1.8, ['pramac'], 'close', 1.2, {
    requires: ['ladja'], at: V(-9.7, 2.2, 8.0), swim: { p: [-9.7, 0, 8.0], r: 2.6 },
    view: { from: [-5.65, 2.55, 6.2], to: [-5.95, 2.3, 6.9], look: [-7.75, 0.6, 9.9] },      // (from its side: the point drawn up, the stem over it)
  });
  orb('krma', [-7.2, 0.45, 14.4], 1.8, ['krma'], 'close', 1.2, {
    requires: ['ladja'], at: V(-5.1, 2.2, 14.9), swim: { p: [-5.1, 0, 14.9], r: 3.5 },
    view: { from: [-3.4, 2.1, 16.0], to: [-4.4, 2.0, 17.2], look: [-7.25, 0.5, 14.3] },      // (from behind and beside it: its board, the seat, the boat going on before it)
  });
  orb('kormilo', [-7.1, 0.45, 15.0], 1.5, ['kormilo'], 'close', 1.2, {
    requires: ['krma'], at: V(-9.0, 2.2, 16.0), swim: { p: [-9.0, 0, 16.0], r: 3.0 },
    view: { from: [-3.6, 2.7, 16.2], to: [-4.5, 2.5, 17.3], look: [-7.2, 0.45, 14.5] },      // (from behind and beside the boat, so that its blade shows broad and the boat it steers goes on before it: from straight behind it is a plank)
  });
  orb('regata', [8.5, 0.4, 28], 3.8, ['regata'], 'close', 1.2, {
    also: ['prsluk'],
    at: V(6.4, 2.4, 31.8), swim: { p: [6.4, 0, 31.8], r: 5.0 },
    view: { from: [5.6, 6.2, 37.8], to: [7.2, 6.0, 38.0], look: [8.6, 0.3, 28] },
  });
  orb('prsluk', [8.32, 0.86, 29.0], 1.4, ['prsluk'], 'close', 1.2, {
    requires: ['regata'], at: V(9.8, 2.2, 31.2), swim: { p: [9.8, 0, 31.2], r: 3.0 },
    view: { from: [6.6, 2.0, 31.6], to: [8.8, 2.2, 32.0], look: [8.3, 0.86, 29.0] },
  });

  // Zone 2: Japodes Prehistoric Stilt Village & Pottery (10)
  orb('brvnara', [-13.0, TOWN_Y + 2.2, 1], 6.5, ['brvnara'], 'combo', TOWN_Y + 5.8, {
    at: V(-18.2, TOWN_Y + 2.4, 1), near: { p: [-18.2, TOWN_Y + 0.2, 1], r: 5.0 },
    also: ['trstika', 'stup'],
    view: { from: [-0.6, 8.0, 17.6], to: [-0.2, 7.6, 16.4], look: [-12.6, 4.6, 4.6] },
    wideView: { from: [-2, TOWN_Y + 10, 16], to: [-2, TOWN_Y + 10, -14], look: [-13.0, TOWN_Y + 2.4, 1], lookTo: [-13.0, TOWN_Y + 2.4, -4] },
  });
  orb('trstika', [-13.0, TOWN_Y + 4.2, -8], 5.0, ['trstika'], 'close', TOWN_Y + 5.8, {
    requires: ['brvnara'], at: V(-18.2, TOWN_Y + 2.4, -8), near: { p: [-18.2, TOWN_Y + 0.2, -8], r: 5.0 },
    view: { from: [-4, TOWN_Y + 6.5, -3], to: [-4, TOWN_Y + 6.5, -13], look: [-13.0, TOWN_Y + 4.2, -8] },
  });
  orb('stup', [-11.3, 2.0, 10], 4.0, ['stup'], 'close', TOWN_Y + 1.0, {
    requires: ['brvnara'], at: V(-8.8, 2.4, 10), swim: { p: [-8.8, 0, 10], r: 6.5 },
    view: { from: [-3.4, 2.4, 19.4], to: [-2.4, 3.6, 15.0], look: [-12.4, 3.0, 5.0] },      // (the whole posts, in a row, with the huts they carry)
  });
  orb('ognjiste', [-28, TOWN_Y + 0.4, 6], 2.4, ['ognjiste'], 'close', TOWN_Y + 1.2, {
    at: V(-25.8, TOWN_Y + 2.2, 6.6), near: { p: [-25.8, TOWN_Y, 6.6], r: 1.6 },
    view: { from: [-27.6, TOWN_Y + 2.4, 10.0], to: [-31.0, TOWN_Y + 2.4, 9.0], look: [-28, TOWN_Y + 0.4, 6] },
  });
  orb('pepeo', [-28, TOWN_Y + 0.25, 6], 1.6, ['pepeo'], 'close', TOWN_Y + 1.0, {
    requires: ['ognjiste'], at: V(-26.9, TOWN_Y + 2.2, 4.0), near: { p: [-26.9, TOWN_Y, 4.0], r: 1.1 },
    view: { from: [-27.0, TOWN_Y + 2.6, 8.4], to: [-29.6, TOWN_Y + 2.6, 8.2], look: [-28, TOWN_Y + 0.2, 6] },
  });
  orb('lonac', [-30.8, TOWN_Y + 0.55, 4.4], 1.5, ['lonac'], 'close', TOWN_Y + 1.3, {
    at: V(-32.3, TOWN_Y + 2.2, 3.8), near: { p: [-32.3, TOWN_Y, 3.8], r: 1.1 },
    view: { from: [-32.4, TOWN_Y + 1.8, 7.4], to: [-30.6, TOWN_Y + 1.8, 7.8], look: [-30.8, TOWN_Y + 0.55, 4.4] },
  });
  orb('grncar', [-27.5, TOWN_Y + 1.0, -1.8], 1.8, ['grncar'], 'close', TOWN_Y + 2.2, {
    near: { p: [-27.5, TOWN_Y + 0.2, 0.2], r: 3.8 },
    view: { from: [-28.83, 6.71, -4.96], to: [-29.96, 6.71, -4.2], look: [-27.5, 4.84, -1.81] },      // (his face and his hands, from over the table)
  });
  orb('glina', [-28.6, TOWN_Y + 1.0, -3.2], 1.3, ['glina'], 'close', TOWN_Y + 1.6, {
    at: V(-29.9, TOWN_Y + 2.2, -4.0), near: { p: [-29.9, TOWN_Y, -4.0], r: 1.3 },
    view: { from: [-27.4, TOWN_Y + 1.9, -5.8], to: [-28.7, TOWN_Y + 1.9, -6.0], look: [-28.5, TOWN_Y + 1.0, -3.2] },
  });
  orb('krcag', [-27.5, TOWN_Y + 1.15, -3.2], 1.3, ['krcag'], 'close', TOWN_Y + 1.7, {
    requires: ['grncar'], at: V(-27.4, TOWN_Y + 2.2, -4.9), near: { p: [-27.4, TOWN_Y, -4.9], r: 1.1 },
    view: { from: [-28.9, TOWN_Y + 1.8, -5.9], to: [-27.7, TOWN_Y + 1.8, -6.1], look: [-27.5, TOWN_Y + 1.15, -3.2] },
  });
  orb('zdjela', [-26.4, TOWN_Y + 1.05, -3.2], 1.3, ['zdjela'], 'close', TOWN_Y + 1.6, {
    requires: ['grncar'], at: V(-25.1, TOWN_Y + 2.2, -3.5), near: { p: [-25.1, TOWN_Y, -3.5], r: 1.3 },
    view: { from: [-27.5, TOWN_Y + 2.0, -5.7], to: [-26.2, TOWN_Y + 2.1, -5.9], look: [-26.4, TOWN_Y + 1.0, -3.2] },
  });

  // Zone 3: Kapetanova kula & Fethija Gothic Mosque (11)
  orb('strazar', [22.4, TOWN_Y + 1.1, -5.2], 1.8, ['strazar'], 'close', TOWN_Y + 2.2, {
    near: { p: [20.2, TOWN_Y + 0.2, -5.2], r: 3.8 },
    view: { from: [17.5, TOWN_Y + 2.1, -3.4], to: [17.2, TOWN_Y + 2.0, -6.4], look: [22.4, TOWN_Y + 1.5, -5.2] },      // (his halberd whole)
  });
  orb('tamnica', [23.8, TOWN_Y + 1.4, -8.0], 2.6, ['tamnica'], 'close', TOWN_Y + 2.8, {
    near: { p: [20.5, TOWN_Y + 0.2, -8.0], r: 4.2 },
    view: { from: [18.0, TOWN_Y + 2.8, -5.0], to: [18.0, TOWN_Y + 2.8, -11.0], look: [23.8, TOWN_Y + 1.4, -8.0] },
  });
  orb('pukotina', [26.4, TOWN_Y + 4.0, -3.85], 2.6, ['pukotina'], 'close', TOWN_Y + 5.2, {
    at: V(26.4, TOWN_Y + 2.4, -1.2), near: { p: [26.4, TOWN_Y + 0.2, -1.2], r: 4.5 },
    view: { from: [23.8, TOWN_Y + 4.4, 1.8], to: [29.0, TOWN_Y + 4.4, 1.8], look: [26.4, TOWN_Y + 4.0, -3.85] },
  });
  orb('reljef', [29.6, TOWN_Y + 2.4, -3.84], 2.2, ['reljef'], 'close', TOWN_Y + 3.4, {
    at: V(29.6, TOWN_Y + 2.4, -1.2), near: { p: [29.6, TOWN_Y + 0.2, -1.2], r: 4.5 },
    view: { from: [27.2, TOWN_Y + 2.8, 1.2], to: [32.0, TOWN_Y + 2.8, 1.2], look: [29.6, TOWN_Y + 2.4, -3.84] },
  });
  orb('oklop', [22.6, TOWN_Y + 1.1, -10.8], 1.8, ['oklop'], 'close', TOWN_Y + 2.2, {
    at: V(21.7, TOWN_Y + 2.2, -9.4), near: { p: [21.7, TOWN_Y, -9.4], r: 1.0 },
    view: { from: [18.9, TOWN_Y + 1.9, -9.6], to: [19.1, TOWN_Y + 1.9, -12.2], look: [22.6, TOWN_Y + 1.15, -10.8] },
  });
  orb('stit', [22.9, TOWN_Y + 1.3, -12.75], 1.5, ['stit'], 'close', TOWN_Y + 2.0, {
    at: V(21.6, TOWN_Y + 2.2, -12.3), near: { p: [21.6, TOWN_Y, -12.3], r: 0.9 },
    view: { from: [19.9, TOWN_Y + 1.9, -11.6], to: [19.7, TOWN_Y + 1.9, -13.5], look: [22.9, TOWN_Y + 1.3, -12.75] },
  });
  orb('mac', [22.9, TOWN_Y + 1.2, -13.85], 1.5, ['mac'], 'close', TOWN_Y + 2.0, {
    at: V(21.6, TOWN_Y + 2.2, -14.6), near: { p: [21.6, TOWN_Y, -14.6], r: 0.9 },
    view: { from: [20.4, TOWN_Y + 1.7, -12.9], to: [20.2, TOWN_Y + 1.7, -14.3], look: [22.9, TOWN_Y + 1.2, -13.85] },
  });
  orb('gotika', [46.0, TOWN_Y + 3.6, -6.4], 5.5, ['gotika'], 'close', TOWN_Y + 5.8, {
    at: V(46.0, TOWN_Y + 2.4, -2.5), near: { p: [46.0, TOWN_Y + 0.2, -2.5], r: 5.0 },
    view: { from: [40.5, TOWN_Y + 5.0, 2.5], to: [51.5, TOWN_Y + 5.0, 2.5], look: [46.0, TOWN_Y + 3.8, -6.4] },
  });
  orb('vitraj', [46.0, TOWN_Y + 3.1, -6.38], 4.5, ['vitraj'], 'close', TOWN_Y + 4.8, {
    requires: ['gotika'], at: V(43.2, TOWN_Y + 2.4, -2.5), near: { p: [43.2, TOWN_Y + 0.2, -2.5], r: 4.8 },
    view: { from: [41.5, TOWN_Y + 3.8, 0.5], to: [50.5, TOWN_Y + 3.8, 0.5], look: [46.0, TOWN_Y + 3.1, -6.38] },
  });
  orb('rozeta', [46.0, TOWN_Y + 6.75, -6.38], 2.8, ['rozeta'], 'close', TOWN_Y + 7.5, {
    requires: ['gotika'], at: V(46.0, TOWN_Y + 6.8, -2.5), near: { p: [46.0, TOWN_Y + 0.2, -2.5], r: 7.5 },
    view: { from: [42.0, TOWN_Y + 7.1, 1.0], to: [50.0, TOWN_Y + 7.1, 1.0], look: [46.0, TOWN_Y + 6.75, -6.38] },
  });
  orb('svijecnjak', [46.0, TOWN_Y + 1.1, -4.6], 1.6, ['svijecnjak'], 'close', TOWN_Y + 2.0, {
    near: { p: [46.0, TOWN_Y + 0.2, -2.6], r: 3.8 },
    view: { from: [43.6, TOWN_Y + 1.8, -0.9], to: [44.6, TOWN_Y + 1.7, -0.5], look: [46, TOWN_Y + 1.02, -4.6] },      // (from its foot to its flames)
  });

  // Zone 4: Una Riverside Park, Art & Krajina Music (10)
  orb('drvored', [21.5, TOWN_Y + 4.2, 29], 12.0, ['drvored'], 'combo', TOWN_Y + 7.2, {
    at: V(24, TOWN_Y + 2.4, 29), near: { p: [24, TOWN_Y + 0.2, 29], r: 5.0 },
    view: { from: [24.3, TOWN_Y + 2.9, 51.0], to: [24.1, TOWN_Y + 2.7, 49.4], look: [23.8, TOWN_Y + 3.3, 28] },      // (along the path, a row of trees on either side)
    wideView: { from: [8, TOWN_Y + 14, 54], to: [8, TOWN_Y + 14, 6], look: [21.5, TOWN_Y + 4.0, 28], lookTo: [21.5, TOWN_Y + 4.0, 24] },
  });
  orb('skulptura', [30, TOWN_Y + 2.0, 16], 2.4, ['skulptura'], 'close', TOWN_Y + 3.4, {
    near: { p: [30, TOWN_Y + 0.2, 18.8], r: 4.0 },
    view: { from: [28.0, TOWN_Y + 2.7, 19.3], to: [31.6, TOWN_Y + 2.7, 19.5], look: [30, TOWN_Y + 2.05, 16] },
  });
  orb('platno', [29, TOWN_Y + 1.48, 26.18], 1.6, ['platno'], 'close', TOWN_Y + 2.2, {
    near: { p: [29.9, TOWN_Y + 0.2, 28.4], r: 3.8 },      // (beside the avenue's crowns, not under them)
    view: { from: [27.2, TOWN_Y + 2.0, 29.0], to: [30.8, TOWN_Y + 2.0, 29.0], look: [29, TOWN_Y + 1.48, 26.18] },
  });
  orb('okvir', [29, TOWN_Y + 1.48, 26.15], 1.8, ['okvir'], 'close', TOWN_Y + 2.4, {
    requires: ['platno'], near: { p: [29.9, TOWN_Y + 0.2, 28.4], r: 3.8 },
    view: { from: [27.5, TOWN_Y + 2.1, 29.2], to: [31.0, TOWN_Y + 2.1, 29.2], look: [29, TOWN_Y + 1.48, 26.15] },      // (a tree of the avenue stands left of it)
  });
  orb('muzicar', [34.4, TOWN_Y + 1.0, 26.0], 1.8, ['muzicar'], 'close', TOWN_Y + 2.2, {
    near: { p: [32.2, TOWN_Y + 0.2, 26.0], r: 3.8 },
    also: ['tambura'],
    view: { from: [30.6, TOWN_Y + 2.4, 29.6], to: [30.6, TOWN_Y + 2.4, 22.4], look: [34.4, TOWN_Y + 1.0, 26.0] },
  });
  orb('tambura', [34.1, TOWN_Y + 1.05, 26.0], 1.3, ['tambura'], 'close', TOWN_Y + 1.9, {
    requires: ['muzicar'], near: { p: [32.2, TOWN_Y + 0.2, 26.0], r: 3.8 },
    view: { from: [31.6, TOWN_Y + 1.8, 28.0], to: [31.6, TOWN_Y + 1.8, 24.0], look: [34.1, TOWN_Y + 1.05, 26.0] },
  });
  orb('saz', [35.4, TOWN_Y + 1.1, 26.0], 1.5, ['saz'], 'close', TOWN_Y + 2.1, {
    at: V(35.0, TOWN_Y + 2.2, 27.5), near: { p: [35.0, TOWN_Y, 27.5], r: 1.1 },
    view: { from: [36.4, TOWN_Y + 1.9, 28.9], to: [37.8, TOWN_Y + 1.9, 28.2], look: [35.4, TOWN_Y + 1.25, 26.0] },
  });
  orb('frula', [36.1, TOWN_Y + 0.6, 26.0], 1.2, ['frula'], 'close', TOWN_Y + 1.3, {
    at: V(37.3, TOWN_Y + 2.0, 26.0), near: { p: [37.3, TOWN_Y, 26.0], r: 1.0 },
    view: { from: [35.4, TOWN_Y + 2.2, 27.0], to: [36.0, TOWN_Y + 2.25, 27.1], look: [36.0, TOWN_Y + 0.56, 26.1] },      // (from above, for its holes)
  });
  orb('tezga', [34, TOWN_Y + 1.4, 36], 3.8, ['tezga'], 'close', TOWN_Y + 3.0, {
    near: { p: [34, TOWN_Y + 0.2, 39.0], r: 4.2 },
    view: { from: [29.5, TOWN_Y + 3.2, 41.0], to: [38.5, TOWN_Y + 3.2, 41.0], look: [34, TOWN_Y + 1.4, 36] },
  });
  orb('suvenir', [34, TOWN_Y + 1.15, 36], 2.0, ['suvenir'], 'close', TOWN_Y + 1.8, {
    requires: ['tezga'], near: { p: [34, TOWN_Y + 0.2, 38.5], r: 4.0 },
    view: { from: [31.8, TOWN_Y + 2.0, 38.8], to: [36.2, TOWN_Y + 2.0, 38.8], look: [34, TOWN_Y + 1.15, 36] },
  });

  // Zone 5: Krajina Orchard & Una River Camp (9)
  orb('kamp', [-30, TOWN_Y + 1.2, 44], 5.5, ['kamp'], 'close', TOWN_Y + 2.8, {
    at: V(-26, TOWN_Y + 2.4, 47.5), near: { p: [-26, TOWN_Y + 0.2, 47.5], r: 5.0 },
    view: { from: [-22, TOWN_Y + 4.2, 51], to: [-36, TOWN_Y + 4.2, 51], look: [-30, TOWN_Y + 1.2, 44] },
  });
  orb('jorgan', [-30.1, TOWN_Y + 0.15, 47.6], 2.0, ['jorgan'], 'close', TOWN_Y + 1.1, {
    at: V(-32.2, TOWN_Y + 2.2, 48.0), near: { p: [-32.2, TOWN_Y, 48.0], r: 1.2 },
    view: { from: [-28.4, TOWN_Y + 2.4, 50.2], to: [-30.4, TOWN_Y + 2.6, 50.7], look: [-30.1, TOWN_Y + 0.15, 47.6] },
  });
  orb('baklja', [-28.8, TOWN_Y + 1.4, 43.2], 1.6, ['baklja'], 'close', TOWN_Y + 2.4, {
    at: V(-27.5, TOWN_Y + 2.2, 42.0), near: { p: [-27.5, TOWN_Y, 42.0], r: 1.2 },
    view: { from: [-27.0, TOWN_Y + 1.9, 39.4], to: [-28.0, TOWN_Y + 1.8, 39.0], look: [-28.8, TOWN_Y + 1.28, 43.2] },      // (from the ground to the tip of the flame)
  });
  orb('mapa', [-27.72, TOWN_Y + 0.86, 44.05], 1.3, ['mapa'], 'close', TOWN_Y + 1.5, {
    at: V(-29.2, TOWN_Y + 2.2, 45.0), near: { p: [-29.2, TOWN_Y, 45.0], r: 1.1 },
    view: { from: [-26.9, TOWN_Y + 2.4, 45.9], to: [-28.2, TOWN_Y + 2.5, 45.8], look: [-27.72, TOWN_Y + 0.84, 44.05] },
  });
  orb('dnevnik', [-27.0, TOWN_Y + 0.90, 44.1], 1.2, ['dnevnik'], 'close', TOWN_Y + 1.5, {
    requires: ['mapa'], at: V(-26.6, TOWN_Y + 2.2, 45.6), near: { p: [-26.6, TOWN_Y, 45.6], r: 1.1 },
    view: { from: [-26.3, TOWN_Y + 1.75, 45.35], to: [-27.0, TOWN_Y + 1.75, 45.45], look: [-27.0, TOWN_Y + 0.90, 44.1] },      // (as near as one who writes in it)
  });
  orb('cuturica', [-26.6, TOWN_Y + 1.08, 43.72], 1.2, ['cuturica'], 'close', TOWN_Y + 1.6, {
    at: V(-25.6, TOWN_Y + 2.2, 42.4), near: { p: [-25.6, TOWN_Y, 42.4], r: 1.2 },
    view: { from: [-24.7, TOWN_Y + 1.6, 45.0], to: [-24.4, TOWN_Y + 1.6, 43.9], look: [-26.6, TOWN_Y + 1.06, 43.72] },
  });
  orb('visnja', [-28.5, TOWN_Y + 0.55, 56], 1.4, ['visnja'], 'close', TOWN_Y + 1.2, {
    at: V(-29.8, TOWN_Y + 2.2, 56.3), near: { p: [-29.8, TOWN_Y, 56.3], r: 1.0 },
    view: { from: [-26.8, TOWN_Y + 1.9, 58.6], to: [-30.2, TOWN_Y + 1.9, 58.6], look: [-28.5, TOWN_Y + 0.55, 56] },
  });
  orb('kajsija', [-26.0, TOWN_Y + 0.55, 56], 1.4, ['kajsija'], 'close', TOWN_Y + 1.2, {
    at: V(-27.3, TOWN_Y + 2.2, 56.3), near: { p: [-27.3, TOWN_Y, 56.3], r: 1.0 },
    view: { from: [-24.3, TOWN_Y + 1.9, 58.6], to: [-27.7, TOWN_Y + 1.9, 58.6], look: [-26.0, TOWN_Y + 0.55, 56] },
  });
  orb('ljesnjak', [-23.5, TOWN_Y + 0.55, 56], 1.4, ['ljesnjak'], 'close', TOWN_Y + 1.2, {
    at: V(-24.8, TOWN_Y + 2.2, 56.3), near: { p: [-24.8, TOWN_Y, 56.3], r: 1.0 },
    view: { from: [-21.8, TOWN_Y + 1.9, 58.6], to: [-25.2, TOWN_Y + 1.9, 58.6], look: [-23.5, TOWN_Y + 0.55, 56] },
  });

  // Zone 6: National Park Una Wildlife & Forest (11)
  orb('jasen', [-30, FOREST_Y + 4.5, -44], 6.0, ['jasen'], 'combo', FOREST_Y + 8.6, {
    at: V(-30, FOREST_Y + 2.4, -39.5), near: { p: [-30, FOREST_Y + 0.2, -39.5], r: 4.8 },
    view: { from: [-20, FOREST_Y + 5.5, -30], to: [-38, FOREST_Y + 6.5, -30], look: [-30, FOREST_Y + 4.9, -44] },
    wideView: { from: [-18, FOREST_Y + 12, -32], to: [-48, FOREST_Y + 12, -36], look: [-34, FOREST_Y + 4.5, -46], lookTo: [-40, FOREST_Y + 4.5, -50] },
  });
  orb('paprat', [-24, FOREST_Y + 0.4, -42], 2.2, ['paprat'], 'close', FOREST_Y + 1.0, {
    at: V(-22.1, FOREST_Y + 2.1, -41.2), near: { p: [-22.1, FOREST_Y, -41.2], r: 1.2 },
    view: { from: [-23.8, FOREST_Y + 2.2, -38.2], to: [-26.6, FOREST_Y + 2.1, -39.0], look: [-24, FOREST_Y + 0.45, -42] },
  });
  orb('mahovina', [-36.2, FOREST_Y + 0.4, -40], 2.6, ['mahovina'], 'close', FOREST_Y + 1.1, {
    at: V(-33.7, FOREST_Y + 2.1, -39.0), near: { p: [-33.7, FOREST_Y, -39.0], r: 1.3 },
    also: ['stijene'],
    view: { from: [-35.0, FOREST_Y + 2.4, -34.6], to: [-36.6, FOREST_Y + 2.2, -34.4], look: [-36.3, FOREST_Y + 0.6, -40] },
  });
  orb('medvjed', [-46, FOREST_Y + 1.1, -46], 2.6, ['medvjed'], 'close', FOREST_Y + 2.2, {
    at: V(-43.0, FOREST_Y + 2.1, -45.4), near: { p: [-43.0, FOREST_Y, -45.4], r: 1.6 },
    view: { from: [-46.6, FOREST_Y + 2.0, -40.8], to: [-49.4, FOREST_Y + 2.2, -42.0], look: [-45.9, FOREST_Y + 1.05, -45.8] },
  });
  orb('jazavac', [-32, FOREST_Y + 0.45, -50], 1.6, ['jazavac'], 'close', FOREST_Y + 1.1, {
    at: V(-30.3, FOREST_Y + 2.1, -49.7), near: { p: [-30.3, FOREST_Y, -49.7], r: 1.1 },
    view: { from: [-31.6, FOREST_Y + 1.5, -46.8], to: [-33.6, FOREST_Y + 1.5, -47.3], look: [-31.8, FOREST_Y + 0.42, -49.8] },
  });
  orb('ris', [-26, FOREST_Y + 0.65, -38], 1.5, ['ris'], 'close', FOREST_Y + 1.3, {
    at: V(-24.2, FOREST_Y + 2.1, -37.9), near: { p: [-24.2, FOREST_Y, -37.9], r: 1.0 },
    view: { from: [-25.7, FOREST_Y + 1.8, -34.7], to: [-27.8, FOREST_Y + 1.8, -35.2], look: [-25.85, FOREST_Y + 0.85, -37.8] },
  });
  orb('dabar', [-16.2, TOWN_Y + 0.4, -24], 1.6, ['dabar'], 'close', TOWN_Y + 1.1, {
    at: V(-16.9, TOWN_Y + 2.1, -25.8), near: { p: [-16.9, TOWN_Y, -25.8], r: 1.1 },
    view: { from: [-16.9, TOWN_Y + 1.5, -20.7], to: [-18.9, TOWN_Y + 1.5, -21.7], look: [-16.4, TOWN_Y + 0.55, -24] },
  });
  orb('kornjaca', [16.5, TOWN_Y + 0.25, 6], 1.4, ['kornjaca'], 'close', TOWN_Y + 0.9, {
    at: V(17.1, TOWN_Y + 2.1, 4.3), near: { p: [17.1, TOWN_Y, 4.3], r: 1.1 },
    view: { from: [18.6, TOWN_Y + 1.5, 8.4], to: [19.4, TOWN_Y + 1.5, 6.9], look: [16.5, TOWN_Y + 0.38, 6] },
  });
  orb('orao', [26, FOREST_Y + 2.6, -44], 2.2, ['orao'], 'close', FOREST_Y + 3.5, {
    at: V(28.4, FOREST_Y + 2.1, -43.4), near: { p: [28.4, FOREST_Y, -43.4], r: 1.2 },
    view: { from: [25.4, FOREST_Y + 3.1, -39.6], to: [27.8, FOREST_Y + 3.0, -39.8], look: [26, FOREST_Y + 2.65, -44] },
  });
  orb('vodomar', [-12.25, 4.85, -30.0], 1.4, ['vodomar'], 'close', 5.4, {
    at: V(-9.6, 2.8, -30.0), swim: { p: [-9.6, 0, -30.0], r: 5.0 },
    view: { from: [-9.9, 5.2, -27.9], to: [-10.9, 5.1, -27.1], look: [-12.2, 4.85, -30.0] },
  });
  orb('bumbar', [-9.0, 1.5, -21.0], 2.6, ['bumbar'], 'close', 2.4, {
    at: V(-9.0, 2.4, -21.0), swim: { p: [-9.0, 0, -21.0], r: 6.5 },
    view: { from: [-4.5, 3.2, -17.5], to: [-12.5, 3.2, -17.5], look: [-9.0, 1.5, -21.0] },
  });

  // Zone 7: Stari Grad Sokolac Watchtower (5 words, Stage 2!)
  orb('stepeniste', [1.5, 19.0, -56.7], 9.5, ['stepeniste'], 'close', 20.5, {
    at: V(5.0, 19.3, -56.05), near: { p: [5.0, 17.25, -56.05], r: 3.0 },
    view: { from: [23, 19.5, -50.5], to: [17, 24, -46], look: [1, 19.8, -59] },
  });
  orb('devet', [0, HILL_Y + 5.8, -68], 12.0, ['devet'], 'close', HILL_Y + 7.2, {
    at: V(-2.5, HILL_Y + 8.5, -68), near: { p: [-2.5, HILL_Y + 6.43, -68], r: 3.5 },
    view: { from: [13, HILL_Y + 10.5, -47], to: [-13, HILL_Y + 10.5, -47], look: [0, HILL_Y + 5.8, -68] },
  });
  orb('horizont', [0, 32, -155], 44.0, ['horizont'], 'wide', 32, {
    sky: false, at: V(-5, HILL_Y + 2.4, -71), near: { p: [-5, HILL_Y + 0.2, -71], r: 5.0 },
    view: { from: [-30, 40, -58], to: [-18, 43, -72], look: [-8, 41, -156] },
    wideView: { from: [-34, HILL_Y + 24, -44], to: [34, HILL_Y + 24, -44], look: [0, 32, -150], lookTo: [0, 32, -150] },
  });
  orb('sokol', [2.5, HILL_Y + 7.05, -68], 1.6, ['sokol'], 'close', HILL_Y + 7.8, {
    at: V(5.0, HILL_Y + 8.5, -68), near: { p: [5.0, HILL_Y + 6.43, -68], r: 1.2 },
    view: { from: [2.6, HILL_Y + 7.4, -64.6], to: [0.6, HILL_Y + 7.4, -65.2], look: [2.5, HILL_Y + 7.02, -68] },
  });
  // Stage 2 (LAST WORD): 'osmatracnica' on Stari Grad Sokolac
  orb('osmatracnica', [0, HILL_Y + 7.0, -78], 16.0, ['osmatracnica'], 'combo', HILL_Y + 1.0, {
    stage: 2, at: V(0, HILL_Y + 2.6, -73), near: { p: [0, HILL_Y + 0.2, -73], r: 6.5 },
    view: { from: [24, HILL_Y + 14, -48], to: [-24, HILL_Y + 14, -48], look: [0, HILL_Y + 7.0, -78] },
    wideView: { from: [32, HILL_Y + 22, -38], to: [-32, HILL_Y + 22, -38], look: [0, HILL_Y + 7.0, -78], lookTo: [0, HILL_Y + 7.0, -78] },
  });

  // ==================== 11. DRAWN LAST OF ALL, so that nothing else in the town moves ====================
  // the avenue ('drvored'): the gaps in the row along the river, the second row and the gravel path between the two
  for (const [tx, tz] of [[21.5, 19], [21.5, 29], [21.5, 39], ...[14, 19, 24, 29, 34, 39, 44].map((z) => [26.7, z])]) b.object(() => {
    const own = tx > 26 && tz === 29 ? { shadow: false } : null;      // (the easel stands beside this one: in its shade the golden frame was brown)
    A(CYL, tx, TOWN_Y + 2.0, tz, { tag: 'drvored', col: '#5c422c', bleed: '#402c1c', orb: 'drvored', ...own }, 0, 0, 0, [0.30, 4.0, 0.30]);
    for (const [ox, oy, oz, r, c, d] of [[0, 5.1, 0, 1.9, '#69b04f', '#498734'], [-1.1, 4.3, 0.5, 1.3, '#5ca344', '#3d762b'], [1.1, 4.4, -0.5, 1.3, '#7ac05c', '#4d8f37']]) A(ICO, tx + ox, TOWN_Y + oy, tz + oz, { tag: 'drvored', col: c, bleed: d, hull: true, sway: 0.14, ...own }, 0, 0, 0, [r, r * 0.9, r]);
  });
  box(2.6, 0.06, 40, 24, TOWN_Y + 0.02, 29, { tag: 'drvored', col: '#e6d3a6', bleed: '#bb9d66', solid: false });
  // an emerald ('smaragd') on a stone at the tip of the island: the river has its colour
  A(DODE, 1.5, 0.42, -0.8, { tag: 'ada', col: '#9e9b90', bleed: '#757268', hull: true }, 0.7, 0, 0, [0.95, 0.5, 0.8]);
  b.push(mat4(1.5, 1.4, -0.8, 0.3, 0.12, -0.42, 1.15));      // (it stands on its point in a cleft of the stone and leans to the one who looks)
  b.object(() => {
    A(GEM, 0, 0, 0, { tag: 'smaragd', solid: false });
    A(mergeGeometries([GLINT(0.17).translate(0.5, 0.5, 0.05), GLINT(0.1).translate(-0.12, 0.48, 0.5)]), 0, 0, 0, { tag: 'smaragd', ink: false, hull: true, solid: false }); skip(1);
    blk(GEM, 0, 0, 0, 1, { tag: 'smaragd', orb: 'smaragd' });
  });
  b.pop();
  // leaves the current ('tok') carries along
  for (const [x, z, a, c] of [[7.4, 9.6, 0.4, '#e2b43a'], [9.4, 7.4, 1.9, '#d9792e'], [8.0, 5.4, 2.8, '#a9c24a'], [10.4, 10.4, 1.2, '#d9792e'], [9.9, 4.2, 0.2, '#e2b43a'], [7.0, 2.6, 1.6, '#d9792e'], [8.8, 1.2, 2.4, '#a9c24a']]) A(small.LEAF, x, 0.09, z, { tag: 'tok', col: c, bleed: '#8a5a1c', solid: false }, a, 0.12, 0, [0.42, 0.03, 0.72]);
  // the rest of the heap of sour cherries ('visnja'), pairs of them on their long stalks; the pale caps of the hazelnuts ('ljesnjak')
  b.object(() => {
    const VI = { tag: 'visnja', col: '#a5142e', bleed: '#5f0a1a', hull: true, orb: 'visnja' }, SK = { tag: 'visnja', col: '#6f8c34', bleed: '#4a6218', solid: false, ink: false };
    for (let i = 15; i < 44; i++) { const [x, y, z] = cherry(i); A(FRUIT, -28.5 + x, TOWN_Y + y, 56 + z, i % 3 ? VI : { ...VI, col: '#8c0f28' }, i, 0, 0, 0.084); }
    for (const [i, j] of [[0, 3], [5, 8], [1, 9], [10, 7]]) { const p = cherry(i), q = cherry(j), t = [-28.5 + (p[0] + q[0]) / 2, TOWN_Y + Math.max(p[1], q[1]) + 0.36, 56 + (p[2] + q[2]) / 2]; for (const [x, y, z] of [p, q]) rod([-28.5 + x, TOWN_Y + y + 0.06, 56 + z], t, 0.007, SK); }
  });
  b.object(() => skip(15));      // (the pale caps of the hazelnuts were fifteen pieces here: each nut has its scar now)
  // the holes of the flute ('frula') as one piece, high enough: single ones sank into it here and there
  A(bundle(...[0, 1, 2, 3, 4, 5].map((i) => [CYL, -0.1 + i * 0.068, 0.045, 0, 0, 0, 0, [0.016, 0.036, 0.016]]), [BOX, -0.24, 0.045, 0, 0, 0, 0, [0.045, 0.036, 0.04]]), 36.0, TOWN_Y + 0.54, 26.1, { tag: 'frula', col: '#1c100a', bleed: '#0c0603', ink: false, solid: false }, 0.22);
  // the notebook ('dnevnik') is written in, a pencil lies on it
  b.push(mat4(-27.0, TOWN_Y + 0.956, 44.1, -0.18));
  b.object(() => {
    const words = []; for (let l = 0; l < 8; l++) for (let x = -0.125, k = 0; x < 0.1 - (l % 4 === 3 ? 0.1 : 0); k++) { const w = 0.026 + ((l * 5 + k * 3) % 4) * 0.012; words.push([BOX, x + w / 2, 0, -0.165 + l * 0.034, 0, 0, 0, [w, 0.004, 0.011]]); x += w + 0.014; }
    A(bundle(...words), 0, 0, 0, { tag: 'dnevnik', col: '#33447c', bleed: '#1c2850', solid: false, ink: false });
    const PE = { tag: 'dnevnik', solid: false, edge: 50 };
    rod([-0.12, 0.012, 0.17], [0.1, 0.012, 0.125], 0.0125, { ...PE, col: '#f0b02a', bleed: '#b47a10' }); rod([-0.152, 0.012, 0.1766], [-0.12, 0.012, 0.17], 0.0095, { ...PE, col: '#3a2a20', bleed: '#1c130c', ink: false });
  });
  b.pop();
  // the canes of the thatch ('trstika'): bundles down all four sides of each roof, ragged below the eaves, held by three rows of poles
  {
    const X = 5.3 * 0.72 * Math.SQRT1_2, Z = 4.5 * 0.72 * Math.SQRT1_2, H = 2.45, canes = [], poles = [];
    const cane = (p, q, r) => { const d = q.map((v, i) => v - p[i]), L = Math.hypot(...d); return [BOX, ...p.map((v, i) => (v + q[i]) / 2), Math.atan2(d[0], d[2]), Math.acos(d[1] / L), 0, [r, L, r]]; };
    for (const s of [-1, 1]) for (const [w, at] of [[X, (a, t, o) => [a, H * t, s * (Z * (1 - t) + o)]], [Z, (a, t, o) => [s * (X * (1 - t) + o), H * t, a]]]) {
      for (let i = 0; i < 23; i++) { const a = w * (i / 11 - 1) * 0.97; canes.push(cane(at(a, -0.05 - (i * 7 % 5) * 0.016, 0), at(a, 1 - Math.abs(a) / w, 0), 0.07)); }
      for (const t of [0.1, 0.42, 0.72]) poles.push(cane(at(-w * (1 - t) - 0.05, t, 0.06), at(w * (1 - t) + 0.05, t, 0.06), 0.07));
    }
    for (const sz of [-8, 1, 10]) b.object(() => {
      A(bundle(...canes), -13.0, TOWN_Y + 3.08, sz, { tag: 'trstika', col: '#a98a44', bleed: '#7d6229', solid: false, ink: false });
      A(bundle(...poles), -13.0, TOWN_Y + 3.08, sz, { tag: 'trstika', col: '#7d5a30', bleed: '#523818', solid: false, ink: false });
    });
  }

  // the walls of the three stilt houses ('brvnara'): round logs one on the other, their ends crossing at the corners, the door open between two posts
  {
    const LOG = new THREE.CylinderGeometry(1, 1, 1, 9), X = 1.95, Z = 1.6, OUT = 0.3, R = 0.156, tones = [[], [], []], ends = [], posts = []; let q = 0;
    const log = (y, at, a, b, far, cut = [true, true]) => {      // (at: how far out its wall is; along x if far, else along z; cut: which of its ends are seen)
      const r = R * (0.95 + 0.09 * ((q * 0.618) % 1)), l = b - a, m = (a + b) / 2, n = (q * 3 + (q >> 2)) % 3, way = far ? [0, 0, Math.PI / 2] : [0, Math.PI / 2, 0]; q++;
      tones[n].push([LOG, far ? m : at, y, far ? at : m, ...way, [r, l, r]]);
      [a, b].forEach((e, i) => { const o = e + (i ? 0.012 : -0.012); if (cut[i]) ends.push([LOG, far ? o : at, y, far ? at : o, ...way, [r * 0.8, 0.02, r * 0.8]]); });
    };
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) log(0.845 + i * 0.3, s * Z, -X - OUT, X + OUT, true);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = 0.71 + i * 0.295; if (s > 0 && y < 2.4) { log(y, X, -Z - OUT, 0, false, [true, false]); log(y, X, 0.93, Z + OUT, false, [false, true]); } else log(y, s * X, -Z - OUT, Z + OUT, false); }
    for (const z of [-0.13, 0.98]) posts.push([BOX, X + 0.1, 1.52, z, 0, 0, 0, [0.22, 1.68, 0.12]]); posts.push([BOX, X + 0.1, 2.4, 0.425, 0, 0, 0, [0.24, 0.13, 1.32]]);
    for (const sz of [-8, 1, 10]) b.object(() => {
      const LG = { tag: 'brvnara', solid: false, hull: true, orb: 'brvnara' };
      tones.forEach((l, i) => A(bundle(...l), -13.0, TOWN_Y, sz, { ...LG, col: ['#a5713f', '#93622f', '#b58350'][i], bleed: ['#5f3d1e', '#543518', '#6e4a26'][i] }));
      A(bundle(...ends), -13.0, TOWN_Y, sz, { ...LG, col: '#e3bd82', bleed: '#b08748' }); A(bundle(...posts), -13.0, TOWN_Y, sz, { tag: 'brvnara', col: '#6f4a28', bleed: '#452c16', solid: false });
      box(0.06, 1.66, 0.98, -13.0 + X + 0.03, TOWN_Y + 1.52, sz + 0.43, { tag: 'brvnara', col: '#2b1d13', bleed: '#1a110b', solid: false, ink: false });
      for (const s of [-1, 1]) { b.block(BOX, mat4(-13.0, TOWN_Y + 1.9, sz + s * Z, 0, 0, 0, [2 * (X + OUT), 2.46, 2 * R]), { tag: 'brvnara', orb: 'brvnara', wall: true }); b.block(BOX, mat4(-13.0 + s * X, TOWN_Y + 1.9, sz, 0, 0, 0, [2 * R, 2.46, 2 * (Z + OUT)]), { tag: 'brvnara', orb: 'brvnara', wall: true }); }
    });
  }

  // what makes the three windows Gothic ('gotika'): shafts, moulded arches, hoods and sills round the plain frames
  A(mergeGeometries([43.2, 46.0, 48.8].map((gx) => GOTHIC.clone().translate(gx, TOWN_Y, -6.42))), 0, 0, 0, { tag: 'gotika', edge: 40, solid: false, jitter: 0.012 });
  for (const gx of [43.2, 46.0, 48.8]) blk(BOX, gx, TOWN_Y + 3.41, -6.33, [1.78, 4.48, 0.34], { tag: 'gotika', wall: true });      // (the bird does not fly into what stands out of the wall)

  // what makes the door under the tower a dungeon's ('tamnica'): its stones, its rivets and its lock
  A(DUNGEON, 23.82, TOWN_Y, -8, { tag: 'tamnica', edge: 40, solid: false, jitter: 0.012 }, -Math.PI / 2);
  for (const s of [-1, 1]) blk(BOX, 23.8, TOWN_Y + 1.31, -8 + s * 1.13, [0.34, 2.62, 0.5], { tag: 'tamnica', wall: true });
  blk(BOX, 23.8, TOWN_Y + 2.98, -8, [0.34, 0.74, 2.76], { tag: 'tamnica', wall: true });

  // Paint sources for all 66 orb tags + sky/sun
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals,
    clouds,
    smoke,
    start: V(0, TOWN_Y + 1.28, 18.2),
    fleur: V(0, HILL_Y + 19.0, -78),
    sunPos,
    movers: [],
    // Bihać-specific animated handles
    ladja: { g: ladjaG, home: V(-7.5, 0.16, 12.0) },
    regata: { g: regataG, home: V(8.5, 0.18, 28.0) },
    dragonflies,
    kingfisher: { g: kfG, home: V(-12.3, 4.52, -30.0), ry: Math.PI / 2 },
    falcon: { g: falconG, ry: -0.9 },
    sprayEmitters,
  };
}
