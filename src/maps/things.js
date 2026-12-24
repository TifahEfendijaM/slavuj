// Things of every day, drawn so that somebody who has never heard their name knows them at a glance: each with the two or three parts that tell it
// from everything else (a pedal boat: two floats, two seats, the pedals, the slide; an air mattress: its ribs and its pillow), in its own colours.
// Each one stands on y = 0 round x = z = 0, as large in metres as the thing really is, its front to +z, and is one piece for Builder.add:
//   add(PEDALO, 'pedolina', '#ffffff', mat4(x, y, z, ry), { edge: 40 })      (edge: 40 inks the sharp edges and draws the outline round the soft forms)
// A town's own file keeps what only that town has; what several towns show (a plate, a jug, a boat) belongs here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- how they are made ----
const mat = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(s[0], s[1], s[2]) : new THREE.Vector3(s, s, s));
export const put = (g, x = 0, y = 0, z = 0, s = 1, ry = 0, rx = 0, rz = 0) => g.clone().applyMatrix4(mat(x, y, z, ry, rx, rz, s));
// several shapes in one, each in its own colours: [shape, colour, colour of the paint's edge (left out: a darker shade of the colour)]
export const tinted = (parts) => mergeGeometries(parts.map(([g, col, low]) => {
  const q = g.index ? g.toNonIndexed() : g.clone(), n = q.attributes.position.count, c = new THREE.Color(col), d = low ? new THREE.Color(low) : c.clone().multiplyScalar(0.72);
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  for (const [k, v] of [['tint', c], ['dark', d]]) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([v.r, v.g, v.b], i * 3); q.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  return q;
}));
const CUBE = new THREE.BoxGeometry(1, 1, 1), ROD = new THREE.CylinderGeometry(1, 1, 1, 12), BALL = new THREE.SphereGeometry(1, 12, 8), BEAD = new THREE.SphereGeometry(1, 7, 5);
const box = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => put(CUBE, x, y, z, [w, h, d], ry, rx, rz);
const rod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => put(ROD, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const ball = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BALL, x, y, z, [sx, sy, sz], ry, rx, rz);
const bead = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => put(BEAD, x, y, z, [sx, sy, sz], ry, rx, rz);
// turned on a wheel: [radius, y] from the foot upwards (and back down the inside, for what is hollow)
const turn = (profile, n = 14) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);
const slab = (draw, depth = 1, curve = 8) => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -depth / 2); };      // drawn from the front as (x, y)
const side = (draw, width, curve) => slab(draw, width, curve).rotateY(-Math.PI / 2);      // drawn from the side as (z, y), so wide across
const lying = (draw, thick, curve) => slab(draw, thick, curve).rotateX(Math.PI / 2);      // drawn from above as (x, z), so thick
const way = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
const tube = (pts, r, n = 7, seg = 0) => new THREE.TubeGeometry(way(pts), seg || pts.length * 4, r, n, false);
// a band along a line drawn from the side: from `lo` under it to `hi` over it
const band = (line, lo, hi) => (s) => { line.forEach(([z, y], i) => (i ? s.lineTo(z, y + hi) : s.moveTo(z, y + hi))); for (let i = line.length - 1; i >= 0; i--) s.lineTo(line[i][0], line[i][1] + lo); };
// A rope laid of three strands: a tube along the points whose three ribs wind round it (once in `lay` metres), each rib light on one flank and dark on the
// other. So the lines of its twist run on unbroken however coarse the tube is (two colours laid on a round tube came out as a chequered snake). First drawn for Konjic
export function rope(pts, r = 0.04, col = '#d2ab66', low = '#96703a', step = r * 1.1, lay = r * 8.4) {
  const line = way(pts), N = Math.ceil(line.getLength() / step), fr = line.computeFrenetFrames(N, false), P = [], pos = [], tint = [], dark = [], A = new THREE.Color(col), B = new THREE.Color(low);
  for (let i = 0; i <= N; i++) {
    const c = line.getPointAt(i / N), ring = [];
    for (let j = 0; j < 6; j++) { const t = (j / 6 + i * step / lay) * Math.PI * 2, q = (j % 2 ? 0.66 : 1) * r; ring.push(c.clone().addScaledVector(fr.normals[i], Math.cos(t) * q).addScaledVector(fr.binormals[i], Math.sin(t) * q)); }
    P.push(ring);
  }
  const face = (u, v, w, c) => { for (const q of [u, v, w]) { pos.push(q.x, q.y, q.z); tint.push(c.r, c.g, c.b); dark.push(B.r * 0.8, B.g * 0.8, B.b * 0.8); } };
  for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const k = (j + 1) % 6, c = j % 2 ? B : A; face(P[i][j], P[i][k], P[i + 1][k], c); face(P[i][j], P[i + 1][k], P[i + 1][j], c); }
  for (const [i, e] of [[0, -1], [N, 1]]) { const m = line.getPointAt(i / N); for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; if (e > 0) face(m, P[i][j], P[i][k], A); else face(m, P[i][k], P[i][j], A); } }      // its two cut ends
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); g.computeVertexNormals();
  return g;
}

// ---- on the water ----
// A pedal boat, 4.4 long: two floats with swept-up bows, a deck, two seats side by side with the pedals before them and the paddle wheel's hood between, and behind
// the seats the slide with its ladder, running out over the stern. Its small parts (pedals, rungs, the stick) are a piece of their own, PEDALO_BITS, to be added
// without ink: every part with its own pen line, the boat was a black blot from across the bay
const [PEDALO_BIG, PEDALO_SMALL] = (() => {
  const Y = ['#f4c430', '#c08c16'], W = ['#fbf7ee', '#cdc5b3'], B = ['#2b86c8', '#1b5a8e'], R = ['#e4503c', '#a43024'], K = ['#3c434c', '#20252c'], S = ['#d5dce2', '#939da8'];
  const float = side((s) => { s.moveTo(-1.72, 0.14); s.lineTo(-1.58, 0); s.lineTo(0.9, 0); s.quadraticCurveTo(1.6, 0.02, 1.9, 0.58); s.lineTo(1.2, 0.48); s.lineTo(-1.72, 0.48); }, 0.54);
  const run = [[-1.0, 1.6], [-1.22, 1.6], [-1.48, 1.38], [-1.8, 0.98], [-2.08, 0.68], [-2.3, 0.54], [-2.48, 0.5]];
  const big = [
    ...[-0.74, 0.74].map((x) => [put(float, x), ...Y]),
    [box(0, 0.5, -0.38, 1.6, 0.08, 2.54), ...W],
    [new THREE.CylinderGeometry(0.33, 0.33, 0.42, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.54, 0.62), ...Y],
    [side(band(run, -0.05, 0), 0.56), ...B], ...[-0.3, 0.3].map((x) => [put(side(band(run, -0.05, 0.14), 0.045), x), ...B]),
    ...[-0.32, 0.32].map((x) => [rod(x, 1.3, -1.0, 0.028, 1.52), ...S]),
  ], small = [
    [rod(0, 0.74, 0.62, 0.022, 1.36, 0, 0, Math.PI / 2), ...K],
    [rod(0, 0.8, -0.3, 0.02, 0.52, 0, 0.3), ...K], [ball(0, 1.05, -0.22, 0.05), ...R],
    ...[-0.32, 0.32].map((x) => [rod(x * 0.94, 0.75, -1.8, 0.025, 0.42), ...S]),
    ...[0.84, 1.1, 1.36].map((y) => [rod(0, y, -1.0, 0.022, 0.64, 0, 0, Math.PI / 2), ...S]),
  ];
  for (const x of [-0.44, 0.44]) {
    big.push([box(x, 0.62, -0.3, 0.58, 0.12, 0.5), ...R], [box(x, 0.98, -0.62, 0.58, 0.66, 0.1, 0, -0.2), ...R]);
    for (const [dx, a] of [[-0.16, 0.9], [0.16, 0.9 + Math.PI]]) small.push([box(x + dx, 0.74 + Math.cos(a) * 0.085, 0.62 + Math.sin(a) * 0.085, 0.03, 0.17, 0.045, 0, a), ...K], [box(x + dx, 0.74 + Math.cos(a) * 0.17, 0.62 + Math.sin(a) * 0.17, 0.2, 0.035, 0.1), ...K]);
  }
  return [tinted(big), tinted(small)];
})();
export const PEDALO = PEDALO_BIG, PEDALO_BITS = PEDALO_SMALL;

// An air mattress, 0.85 x 1.95: five ribs in two colours and a pillow across its head (+z)
export const LILO = (() => {
  const A = ['#f2643e', '#b4411f'], W = ['#fdf8ee', '#d6ccb8'], parts = [];
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.165, c = i % 2 ? W : A; parts.push([put(ROD, x, 0.085, -0.14, [0.1, 1.42, 0.085], 0, Math.PI / 2), ...c], ...[-0.85, 0.57].map((z) => [ball(x, 0.085, z, 0.1, 0.085, 0.1), ...c])); }
  parts.push([put(ROD, 0, 0.13, 0.8, [0.13, 0.6, 0.17], 0, 0, Math.PI / 2), ...A], ...[-0.3, 0.3].map((x) => [ball(x, 0.13, 0.8, 0.14, 0.13, 0.17), ...A]));
  return tinted(parts);
})();

// A swim fin, 0.78 long, its blade to +z: the foot pocket with its heel strap, the blade flaring to a notched end, its rails and ribs
export const FLIPPER = (() => {
  const Y = ['#f5bd2c', '#bf8a14'], K = ['#27384a', '#141e2a'];
  const blade = lying((s) => { s.moveTo(-0.075, 0.34); s.lineTo(0.075, 0.34); s.quadraticCurveTo(0.1, 0.02, 0.17, -0.34); s.lineTo(0.18, -0.44); s.lineTo(0, -0.36); s.lineTo(-0.18, -0.44); s.lineTo(-0.17, -0.34); s.quadraticCurveTo(-0.1, 0.02, -0.075, 0.34); }, 0.03).rotateY(Math.PI).translate(0, 0.02, 0);
  return tinted([
    [blade, ...Y],
    ...[-1, 1].map((s) => [box(s * 0.118, 0.045, 0.05, 0.028, 0.045, 0.66, s * 0.13), ...K]),
    ...[-0.04, 0.04].map((x) => [box(x, 0.04, 0.12, 0.016, 0.02, 0.42), ...K]),
    [ball(0, 0.06, -0.2, 0.09, 0.062, 0.16), ...K],
    [new THREE.TorusGeometry(0.075, 0.016, 5, 10, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.05, -0.32), ...K],
  ]);
})();

// A boat's hull, its bow to +z, its keel on y = 0 amidships, in its own colours: `len` long, `beam` wide, `depth` from keel to gunwale; `full` is how far along
// (0 at the stern, 1 at the bow) it keeps its whole width before it runs to a point, `stern` how wide it still is at the stern, `sheer` how much the gunwale rises to the bow.
// col: the planking, strake: the top strake's colour (a painted stripe under the gunwale), deck: the colour of its deck
export function hull({ len, beam, depth, full = 0.5, stern = 0.82, sheer = 0.22, n = 12, col = '#faf8f2', low, strake, deck, inside = 0.92 }) {
  const C = new THREE.Color(col), L = low ? new THREE.Color(low) : C.clone().multiplyScalar(0.74), S = strake ? new THREE.Color(strake) : C, D = deck ? new THREE.Color(deck) : C;
  const pos = [], tint = [], dark = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  const tri = (p, q, r, c, up) => {      // outwards: away from the boat's middle line (up: a face of the deck)
    a.subVectors(q, p); b.subVectors(r, p); v.crossVectors(a, b); mid.copy(p).add(q).add(r).divideScalar(3);
    const out = up ? v.y : v.x * mid.x + v.y * (mid.y - depth * 0.55) + v.z * (mid.z > len * 0.3 ? 0.4 : mid.z < -len * 0.42 ? -1 : 0) * Math.abs(v.z || 1), list = out >= 0 ? [p, q, r] : [p, r, q];
    for (const k of list) { pos.push(k.x, k.y, k.z); tint.push(c.r, c.g, c.b); const d = c === C ? L : c.clone().multiplyScalar(0.74); dark.push(d.r, d.g, d.b); }
  };
  const quad = (p, q, r, s, c, up) => { tri(p, q, r, c, up); tri(p, r, s, c, up); };
  const ring = (i) => {
    const u = i / n, z = (u - 0.5) * len, w = beam / 2 * (u < full ? stern + (1 - stern) * Math.sin(u / full * Math.PI / 2) : Math.max(0, Math.cos((u - full) / (1 - full) * Math.PI / 2)) ** 0.75);
    const g = depth * (1 + sheer * Math.max(0, (u - 0.4) / 0.6) ** 2), k = depth * (0.5 * Math.max(0, (u - 0.72) / 0.28) ** 2 + 0.12 * Math.max(0, (0.14 - u) / 0.14)), st = g - Math.min(0.3, depth * 0.2);
    return [[w, g], [w * 0.99, st], [w * 0.8, k + (g - k) * 0.34], [0, k]].map(([x, y]) => [new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z)]).concat([[new THREE.Vector3(w * inside, g, z), new THREE.Vector3(-w * inside, g, z)]]);
  };
  const R = Array.from({ length: n + 1 }, (_, i) => ring(i));
  for (let i = 0; i < n; i++) for (const s of [0, 1]) {
    const p = R[i], q = R[i + 1];
    quad(p[0][s], q[0][s], q[1][s], p[1][s], S); quad(p[1][s], q[1][s], q[2][s], p[2][s], C); quad(p[2][s], q[2][s], q[3][s], p[3][s], C);
    quad(p[0][s], q[0][s], q[4][s], p[4][s], S, true);      // (the gunwale's top)
  }
  for (let i = 0; i < n; i++) quad(R[i][4][0], R[i + 1][4][0], R[i + 1][4][1], R[i][4][1], D, true);
  { const p = R[0]; for (const s of [0, 1]) { quad(p[0][s], p[1][s], p[3][0], p[3][0], S); tri(p[1][s], p[2][s], p[3][s], C); } tri(p[0][0], p[0][1], p[3][0], S); tri(p[1][0], p[1][1], p[3][0], C); }      // the transom
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); g.computeVertexNormals();
  return g;
}

// ---- at the table ----
const LEM = ['#f6d43c', '#c79f16'], PULP = ['#fdf3b0', '#e3cd6c'], JUICE = ['#f7dd4e', '#cfa91c'], GLASS = ['#e4f3f8', '#94c5d8'], CHINA = ['#fbf9f3', '#cbc5b6'], move = (parts, ...at) => parts.map(([g, ...c]) => [put(g, ...at), ...c]);
// a slice of lemon lying flat: rind, flesh, and the skins between its segments
const wheel = (r, t = r * 0.2) => [[rod(0, 0, 0, r, t), ...LEM], [rod(0, 0, 0, r * 0.84, t * 1.25), ...PULP], ...[0, 1, 2, 3].map((i) => [box(0, 0, 0, r * 1.62, t * 1.4, r * 0.07, i * Math.PI / 4), ...LEM]), [rod(0, 0, 0, r * 0.13, t * 1.45), ...LEM]];
// A plate, 0.42 across, with a blue band and a thin line on its rim (scaled in x and z it is a serving dish)
export const PLATE = tinted([
  [turn([[0, 0], [0.1, 0], [0.12, 0.012], [0.19, 0.036], [0.21, 0.04], [0.21, 0.048], [0.19, 0.046], [0.125, 0.022], [0.1, 0.014], [0, 0.014]], 20), ...CHINA],
  [turn([[0.204, 0.0502], [0.189, 0.0478], [0.18, 0.0445]], 20), '#2b6cb0', '#1d4c80'], [turn([[0.166, 0.0393], [0.158, 0.0364]], 20), '#2b6cb0', '#1d4c80'],
]);
// A glass jug of lemonade, 0.41 high, its handle to +x: slices of lemon show through the glass, ice floats on top
export const JUG = tinted([
  [turn([[0, 0], [0.1, 0], [0.13, 0.03], [0.14, 0.17], [0.125, 0.28], [0.11, 0.33]]), ...JUICE],
  [turn([[0.11, 0.33], [0.108, 0.37], [0.126, 0.41], [0.116, 0.41], [0.1, 0.37], [0.1, 0.34]]), ...GLASS],
  [rod(0, 0.338, 0, 0.1, 0.012), ...JUICE],
  [new THREE.TorusGeometry(0.09, 0.017, 6, 10, Math.PI).rotateZ(-Math.PI / 2).translate(0.12, 0.21, 0), ...GLASS],
  [box(-0.128, 0.397, 0, 0.06, 0.028, 0.07, 0, 0, 0.45), ...GLASS],
  ...[[-0.8, 0.11], [0.15, 0.2], [1.05, 0.1]].flatMap(([a, y]) => move(wheel(0.05, 0.012), Math.sin(a) * 0.145, y, Math.cos(a) * 0.145, 1, a, Math.PI / 2)),
  [box(0.03, 0.352, 0.02, 0.05, 0.04, 0.05, 0.5), '#f4fbfd', '#b5dbe8'], [box(-0.04, 0.352, -0.03, 0.05, 0.04, 0.05, 1.2), '#f4fbfd', '#b5dbe8'],
]);
// A glass of lemonade, 0.23 high, with its straw and a slice of lemon on the rim
export const LEMONADE = tinted([
  [turn([[0, 0], [0.048, 0], [0.056, 0.1], [0.062, 0.17]]), ...JUICE],
  [turn([[0.062, 0.17], [0.066, 0.225], [0.058, 0.225], [0.056, 0.175]]), ...GLASS],
  [rod(0, 0.172, 0, 0.056, 0.01), ...JUICE],
  [rod(0.018, 0.2, 0, 0.008, 0.27, 0, 0, -0.22), '#e4503c', '#a43024'],
  ...move(wheel(0.042, 0.011), -0.066, 0.228, 0, 1, 0, Math.PI / 2),
]);
// A lemon and half a lemon, its cut face up and to the front
// A jar of honey as it stands on a mountain table: amber glass with a paper label, a cloth tied over the lid with string. 0.24 across, 0.27 high
export const HONEYJAR = tinted([
  [turn([[0, 0], [0.1, 0], [0.116, 0.03], [0.118, 0.165], [0.102, 0.195], [0.086, 0.21], [0.086, 0.232], [0, 0.232]], 16), '#e9a72a', '#b9780f'],
  [turn([[0, 0.262], [0.062, 0.264], [0.1, 0.25], [0.118, 0.222], [0.131, 0.196], [0.122, 0.192], [0.108, 0.214], [0.09, 0.228], [0, 0.23]], 16), '#c4462c', '#8e2c1a'],
  [put(new THREE.TorusGeometry(0.094, 0.0075, 5, 16), 0, 0.226, 0, 1, 0, Math.PI / 2), '#f0e4c6', '#b9a678'],
  [box(0, 0.098, 0.114, 0.118, 0.078, 0.012), '#f8efd8', '#cdbd92'], [box(0, 0.11, 0.1215, 0.07, 0.012, 0.004), '#8e5a1e'], [box(0, 0.088, 0.1215, 0.05, 0.01, 0.004), '#b9780f'],
]);
// the wooden dipper that belongs to it, lying beside the jar: a handle and a grooved head. 0.21 long, along x
export const DIPPER = tinted([
  [rod(-0.035, 0.014, 0, 0.0075, 0.14, 0, 0, Math.PI / 2), '#c79a5b', '#8f6a34'],
  ...[0.052, 0.068, 0.084, 0.1].map((x, i) => [rod(x, 0.02, 0, i === 0 || i === 3 ? 0.016 : 0.02, 0.011, 0, 0, Math.PI / 2), '#b98846', '#7d5a2a']),
]);
// A round loaf of bread, floured and scored across, with the first slice cut and lying before it: crust outside, pale crumb inside. 0.56 across, 0.2 high
export const LOAF = tinted([
  [turn([[0, 0], [0.25, 0], [0.272, 0.03], [0.258, 0.082], [0.2, 0.145], [0.11, 0.188], [0, 0.2]], 18).scale(1, 1, 0.86), '#c98a42', '#965c20'],
  ...[-0.085, 0, 0.085].map((z) => [tube([[-0.19, 0.136, z + 0.02], [-0.1, 0.181 - Math.abs(z) * 0.2, z + 0.008], [0, 0.197 - Math.abs(z) * 0.24, z], [0.1, 0.181 - Math.abs(z) * 0.2, z - 0.008], [0.19, 0.136, z - 0.02]], 0.011, 5), '#f3e2b8', '#d8bf86']),
  [box(0.05, 0.02, 0.33, 0.2, 0.04, 0.12, 0.35), '#f6e8c4', '#dcc592'], [box(0.05, 0.02, 0.33, 0.214, 0.03, 0.134, 0.35), '#c98a42', '#965c20'],
]);
export const LEMONS = tinted([
  [put(turn([[0, -0.075], [0.018, -0.066], [0.045, -0.042], [0.056, 0], [0.045, 0.042], [0.018, 0.066], [0, 0.075]], 10), -0.06, 0.056, 0, 1, 0.5, 0, Math.PI / 2), ...LEM],
  ...move([[new THREE.SphereGeometry(0.056, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ...LEM], ...move(wheel(0.053, 0.006), 0, 0.001, 0)], 0.09, 0.052, 0.04, 1, 0.2, 0.75),
]);
// A bowl of salad, 0.52 across: leaves, wedges of tomato, slices of cucumber, olives and cheese
export const SALAD = (() => {
  const parts = [[turn([[0, 0], [0.1, 0], [0.12, 0.015], [0.24, 0.12], [0.26, 0.15], [0.245, 0.15], [0.22, 0.125], [0.1, 0.03], [0, 0.03]], 16), ...CHINA], [ball(0, 0.12, 0, 0.21, 0.07, 0.21), '#4f9c3a', '#2f6c26']];
  for (let i = 0; i < 11; i++) { const a = i * 2.39996, r = 0.05 + 0.15 * Math.sqrt((i + 0.5) / 11); parts.push([bead(Math.cos(a) * r, 0.165 + (i % 3) * 0.008, Math.sin(a) * r, 0.085, 0.03, 0.06, a, 0.25), ['#5cab42', '#8cc650', '#3f8f36'][i % 3], '#2f6c26']); }
  for (const [x, z, a] of [[0.1, 0.06, 0.4], [-0.07, 0.11, 2.2], [-0.12, -0.05, 3.6], [0.03, -0.12, 5.1], [0.0, 0.01, 1.2]]) parts.push([bead(x, 0.205, z, 0.055, 0.035, 0.03, a, 0.2), '#e3392f', '#a11f1c']);
  for (const [x, z, a] of [[0.14, -0.06, 0.5], [-0.01, 0.15, -0.4], [-0.15, 0.05, 0.3], [0.06, -0.02, -0.6]]) parts.push([rod(x, 0.2, z, 0.04, 0.012, a, 0.5), '#4f9a3c', '#2f6c26'], [rod(x, 0.2, z, 0.031, 0.016, a, 0.5), '#dcedb6', '#a9c97c']);
  for (const [x, z] of [[0.05, 0.12], [-0.1, -0.11], [0.11, -0.12]]) parts.push([bead(x, 0.21, z, 0.022, 0.02, 0.026), '#2b2530', '#141018']);
  for (const [x, z, a] of [[-0.05, 0.03, 0.4], [0.08, 0.0, 1.1], [-0.02, -0.07, 0.8]]) parts.push([box(x, 0.215, z, 0.04, 0.035, 0.04, a, 0.3), '#fffdf4', '#d8d2bf']);
  return tinted(parts);
})();
// Fried squid for a serving dish (0.5 across): a heap of golden rings, a whole grilled squid with its fins and arms, two slices of lemon
export const CALAMARI = (() => {
  const F = ['#e9b25a', '#a66f27'], Q = ['#f6e2cc', '#c9a888'], M = ['#a8642c', '#6a3c16'], ring = new THREE.TorusGeometry(0.043, 0.017, 6, 12).rotateX(Math.PI / 2);
  const parts = [[-0.15, 0.02, 0.03, 0.1, 0], [-0.07, 0.02, 0.09, -0.1, 0.1], [-0.11, 0.02, -0.07, 0, -0.1], [-0.03, 0.022, -0.02, 0.15, 0], [-0.1, 0.052, 0.01, 0.5, 0.2], [-0.045, 0.052, 0.045, -0.4, 0.3], [-0.17, 0.045, -0.04, 0.2, -0.5], [-0.075, 0.08, 0.03, 0.2, 0.9]].map(([x, y, z, rx, rz]) => [put(ring, x, y, z, 1, 0, rx, rz), ...F]);
  const body = [[put(turn([[0, 0], [0.02, 0.03], [0.04, 0.1], [0.047, 0.19], [0.044, 0.245], [0.03, 0.25], [0, 0.25]], 10), 0, 0.032, -0.13, [1, 1, 0.7], 0, Math.PI / 2), ...Q],
    ...[-1, 1].map((s) => [lying((d) => { d.moveTo(0, 0); d.lineTo(s * 0.075, 0.05); d.lineTo(0, 0.12); }, 0.008).translate(0, 0.03, -0.13), ...Q]),
    ...[0.03, 0.08, 0.13].map((z) => [box(0, 0.064, -0.13 + z + 0.04, 0.085, 0.004, 0.012, 0.5), ...M]),
    ...[-2, -1, 0, 1, 2].map((i) => [tube([[i * 0.012, 0.03, 0.12], [i * 0.022, 0.026, 0.16], [i * 0.036, 0.022, 0.2], [i * 0.04 + 0.012, 0.022, 0.225], [i * 0.036 + 0.02, 0.03, 0.212]], 0.0075, 5), ...Q])];
  return tinted([...parts, ...move(body, 0.085, 0, -0.03, 0.92, 0.95), ...move(wheel(0.045, 0.011), 0.0, 0.014, -0.15, 1, 0.3, 0.12), ...move(wheel(0.045, 0.011), -0.07, 0.016, 0.17, 1, 1.1, -0.2)]);
})();

// ---- on the beach, in the garden ----
// A child's spade, 0.7 high, standing on the tip of its blade, and a bucket, 0.3 high, with its handle laid over
export const TOYSPADE = tinted([
  [slab((s) => { s.moveTo(-0.03, 0.28); s.lineTo(0.03, 0.28); s.lineTo(0.105, 0.235); s.lineTo(0.11, 0.08); s.quadraticCurveTo(0.09, 0.01, 0, 0); s.quadraticCurveTo(-0.09, 0.01, -0.11, 0.08); s.lineTo(-0.105, 0.235); }, 0.024), '#e4483a', '#a32a22'],
  [rod(0, 0.43, 0, 0.021, 0.32), '#e4483a', '#a32a22'], [new THREE.TorusGeometry(0.058, 0.018, 6, 12).scale(1, 0.85, 1).translate(0, 0.63, 0), '#e4483a', '#a32a22'],
]);
export const BUCKET = tinted([
  [turn([[0, 0], [0.1, 0], [0.145, 0.27], [0.158, 0.275], [0.158, 0.3], [0.14, 0.3], [0.1, 0.03], [0, 0.03]], 14), '#f4c830', '#c09616'],
  [new THREE.TorusGeometry(0.153, 0.011, 5, 14, Math.PI).rotateX(-1.1).translate(0, 0.29, 0), '#3f8fd0', '#27659c'],
]);
// A fig, 1 high, hanging from its stalk; half a fig, its red inside to +z; and a fig's leaf with its five lobes, 1 long, lying flat, its stalk to -z
const FIGLINE = [[0, 0], [0.22, 0.03], [0.4, 0.2], [0.46, 0.42], [0.37, 0.66], [0.2, 0.85], [0.09, 0.96]];
export const FIG = tinted([[turn([...FIGLINE, [0, 0.97]], 10), '#74307a', '#3c1842'], [rod(0, 1.02, 0, 0.045, 0.14), '#6a8a3a', '#46602a']]);
export const FIGHALF = (() => {
  const face = (k, d) => slab((s) => { const p = FIGLINE.map(([r, y]) => [r * k, 0.47 + (y - 0.47) * k]); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); for (let i = p.length - 1; i > 0; i--) s.lineTo(-p[i][0], p[i][1]); }, d);
  return tinted([
    [new THREE.LatheGeometry([...FIGLINE, [0, 0.97]].map(([r, y]) => new THREE.Vector2(r, y)), 8, Math.PI / 2, Math.PI), '#74307a', '#3c1842'], [rod(0, 1.02, 0, 0.045, 0.14), '#6a8a3a', '#46602a'],
    [face(1, 0.02), '#74307a', '#3c1842'], [face(0.88, 0.04), '#f6e6d2', '#d9bfa0'], [face(0.72, 0.06), '#d9466a', '#96283f'],
    ...Array.from({ length: 17 }, (_, i) => { const a = i * 2.39996, r = 0.07 + 0.2 * Math.sqrt((i + 0.5) / 17); return [bead(Math.cos(a) * r * 0.9, 0.42 + Math.sin(a) * r * 1.25, 0.034, 0.024, 0.032, 0.012), '#f8dc8c', '#c9a44c']; }),
  ]);
})();
export const FIGLEAF = (() => {
  const R = [[0.025, -0.5], [0.03, -0.27], [0.3, -0.37], [0.45, -0.2], [0.2, -0.07], [0.47, 0.02], [0.5, 0.21], [0.18, 0.16], [0.13, 0.4], [0, 0.5]];
  return tinted([[lying((s) => { R.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); for (let i = R.length - 2; i >= 0; i--) s.lineTo(-R[i][0], R[i][1]); }, 0.02), '#74b552', '#3f7f33'],      // (lighter than a crown: it is added without ink)
    [box(0, 0.013, 0.05, 0.03, 0.008, 0.8), '#d3eaa6', '#8fb860'], ...[-1, 1].flatMap((s) => [[box(s * 0.17, 0.013, -0.02, 0.022, 0.008, 0.4, s * 1.05), '#d3eaa6', '#8fb860'], [box(s * 0.14, 0.013, -0.2, 0.022, 0.008, 0.32, s * 2.0), '#d3eaa6', '#8fb860']])]);
})();
// A bush of lavender, 1.6 across and 0.95 high: a grey-green mound and its thin stalks, each with a spike of flowers
export const LAVENDER = (() => {
  const parts = [[put(new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, [0.62, 0.38, 0.6]), '#7f9c74', '#55724c']];
  const spike = turn([[0, 0], [0.036, 0.03], [0.022, 0.07], [0.038, 0.1], [0.022, 0.14], [0.034, 0.17], [0.018, 0.21], [0.026, 0.24], [0, 0.3]], 6);
  for (let i = 0; i < 21; i++) {
    const az = i * 2.39996, t = 0.1 + 0.66 * Math.sqrt((i + 0.5) / 21), d = [Math.sin(t) * Math.sin(az), Math.cos(t), Math.sin(t) * Math.cos(az)], len = 0.3 + (i % 3) * 0.06, o = [d[0] * 0.5, d[1] * 0.3, d[2] * 0.5];
    parts.push([put(ROD, o[0] + d[0] * len / 2, o[1] + d[1] * len / 2, o[2] + d[2] * len / 2, [0.012, len, 0.012], az, t), '#6f9a5c', '#4a6e3e'], [put(spike, o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len, 1.2, az, t), i % 2 ? '#9468d2' : '#7d52c0', '#4f2f8c']);
  }
  return tinted(parts);
})();
// A beach towel, 1.15 x 2.05, lying flat: broad stripes of its colour and of white along its length, a fringe at both ends. The stripes are bands of colour
// in one flat top, not strips laid on it: so the pen draws its outline and its fringe only, and from across a beach it is still a striped towel, not a dark patch of lines
export function towel(col, low) {
  const C = new THREE.Color(col), Cd = low ? new THREE.Color(low) : C.clone().multiplyScalar(0.74), W = new THREE.Color('#fbf7ee'), Wd = new THREE.Color('#d8d0bd'), w = 0.575, L = 1.025, H = 0.04;
  const X = [-1, -0.78, -0.61, -0.31, -0.14, 0.14, 0.31, 0.61, 0.78, 1].map((x) => x * w), pos = [], tint = [], dark = [], u = new THREE.Vector3(), v = new THREE.Vector3();
  const face = (pts, out, c, d) => {      // (a flat face of any number of corners, turned to look the way `out` points)
    u.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); v.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]); const flip = u.cross(v).dot(v.set(out[0], out[1], out[2])) < 0;
    for (let i = 1; i < pts.length - 1; i++) for (const q of flip ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]]) { pos.push(q[0], q[1], q[2]); tint.push(c.r, c.g, c.b); dark.push(d.r, d.g, d.b); }
  };
  for (let i = 0; i < 9; i++) {
    const a = X[i], b = X[i + 1], [c, d] = i % 2 ? [W, Wd] : [C, Cd];
    face([[a, H, -L], [b, H, -L], [b, H, L], [a, H, L]], [0, 1, 0], c, d);
    for (const e of [-1, 1]) face([[a, 0, e * L], [b, 0, e * L], [b, H, e * L], [a, H, e * L]], [0, 0, e], c, d);
  }
  for (const e of [-1, 1]) face([[e * w, 0, -L], [e * w, 0, L], [e * w, H, L], [e * w, H, -L]], [e, 0, 0], C, Cd);
  for (const e of [-1, 1]) for (let k = 0; k < 12; k++) face([[-w + k * w / 6, 0.012, e * L], [-w + (k + 1) * w / 6, 0.012, e * L], [-w + (k + 0.5) * w / 6, 0.012, e * (L + 0.1)]], [0, 1, 0], W, Wd);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3)); g.computeVertexNormals();
  return g;
}
// What stands on a motor yacht's deck (y = 0 is the deck, the bow to +z): the cabin with its raked windscreen and its side windows, the flying bridge with its arch,
// and a sun pad on the foredeck
export const YACHT_TOP = (() => {
  const W = ['#fbf9f3', '#cfcabd'], K = ['#27425f', '#152a40'], T = ['#e6d3ac', '#b99f70'];
  return tinted([
    [side((s) => { s.moveTo(-3.0, 0); s.lineTo(1.6, 0); s.lineTo(0.9, 1.0); s.lineTo(-3.0, 1.0); }, 2.4), ...W],
    ...[-1, 1].flatMap((s) => [-2.25, -1.15, -0.05].map((z) => [box(s * 1.2, 0.6, z, 0.04, 0.42, 0.9), ...K])),
    [box(0, 0.515, 1.265, 2.1, 0.7, 0.04, 0, -0.611), ...K],
    [box(0, 1.2, -1.6, 2.0, 0.4, 2.2), ...W], [box(0, 1.52, -0.5, 1.8, 0.3, 0.04, 0, -0.4), ...K],
    ...[-1, 1].map((s) => [box(s * 0.9, 1.75, -2.5, 0.08, 0.7, 0.14, 0, -0.25), ...W]), [box(0, 2.1, -2.59, 1.96, 0.08, 0.3), ...W], [ball(0, 2.22, -2.59, 0.16, 0.1, 0.16), ...W],
    [box(0, 0.16, 3.3, 1.7, 0.08, 1.5), ...T],
  ]);
})();
// A sailing boat's low cabin (y = 0 is its deck): its roof and a dark strip of windows
export const SAIL_CABIN = tinted([[side((s) => { s.moveTo(-0.9, 0); s.lineTo(1.0, 0); s.lineTo(0.72, 0.34); s.lineTo(-0.82, 0.34); }, 1.1), '#fbf9f3', '#cfcabd'], ...[-1, 1].map((s) => [box(s * 0.552, 0.19, 0, 0.02, 0.12, 1.3), '#27425f', '#152a40'])]);

// ---- more of the beach ----
// each face in the colour that paint(middle of the face) names: stripes and panels on a shape that has none of its own
const faces = (geo, paint) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = p.count, tint = new Float32Array(n * 3), dark = new Float32Array(n * 3), m = new THREE.Vector3(), c = new THREE.Color();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  for (let i = 0; i < n; i += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) { m.x += p.getX(i + j) / 3; m.y += p.getY(i + j) / 3; m.z += p.getZ(i + j) / 3; } const [col, low] = paint(m); for (let j = 0; j < 3; j++) { c.set(col); tint.set([c.r, c.g, c.b], (i + j) * 3); if (low) c.set(low); else c.multiplyScalar(0.72); dark.set([c.r, c.g, c.b], (i + j) * 3); } }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 3)); return g;
};
// A swim ring lying flat, 1 in radius to the middle of its tube (as THREE.TorusGeometry(1, 0.28) turned flat): eight panels, its colour and white by turns
export const swimring = (col, low) => {
  const g = new THREE.TorusGeometry(1, 0.28, 8, 24).rotateX(Math.PI / 2).toNonIndexed(), n = g.attributes.position.count, tint = new Float32Array(n * 3), dark = new Float32Array(n * 3), a = new THREE.Color(col), b = new THREE.Color(low || col), w = new THREE.Color('#fdf9ee'), v = new THREE.Color('#d8d0bd');
  for (let i = 0; i < n; i++) { const white = Math.floor((Math.floor(i / 6) % 24) / 3) % 2; tint.set(white ? [w.r, w.g, w.b] : [a.r, a.g, a.b], i * 3); dark.set(white ? [v.r, v.g, v.b] : [b.r, b.g, b.b], i * 3); }      // (six corners to each of the 24 x 8 patches, three patches to a panel)
  g.deleteAttribute('uv'); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 3)); return g;
};
// A beach umbrella's canopy in the box of THREE.ConeGeometry(1, 1, 8): eight panels, its colour and white by turns
export const canopy = (col, low) => faces(new THREE.ConeGeometry(1, 1, 8), (m) => (m.y < -0.49 || Math.floor((Math.atan2(m.z, m.x) + Math.PI) / (Math.PI / 4)) % 2 ? [col, low] : ['#fdf9ee', '#d8d0bd']));
// A marker buoy of a swimming zone, 0.8 high, y = 0 at the water: a float with a band round it and the ring for its line on top (band: the other way round)
export const buoy = (band) => { const R = ['#e03e30', '#a82a1e'], W = ['#fbf7ee', '#cfc7b4'], [a, b] = band ? [W, R] : [R, W]; return tinted([
  [turn([[0, -0.3], [0.2, -0.28], [0.36, -0.12], [0.4, 0.02]], 12), ...a], [turn([[0.4, 0.02], [0.385, 0.12], [0.35, 0.2]], 12), ...b], [turn([[0.35, 0.2], [0.2, 0.34], [0.1, 0.4], [0.1, 0.46], [0, 0.46]], 12), ...a],
  [new THREE.TorusGeometry(0.075, 0.02, 6, 12).translate(0, 0.52, 0), '#5a6068', '#33383e'],
]); };
// A diving mask and its snorkel, 0.34 across, standing on its lower rim, the glass to +z: the frame with its nose pocket, the two panes, the strap behind, and
// the snorkel from the mouthpiece round the left cheek and up
export const MASK = (() => {
  const B = ['#2482c4', '#185c8c'], G = ['#d2f0fa', '#8fc8de'], Y = ['#f2b82a', '#bf8a14'], K = ['#27384a', '#141e2a'];
  const frame = (w, h, d, notch) => slab((s) => { const r = h * 0.42; s.moveTo(-w + r, h); s.lineTo(w - r, h); s.quadraticCurveTo(w, h, w, h - r); s.lineTo(w, r); s.quadraticCurveTo(w, 0, w - r, 0); s.lineTo(notch, 0); s.lineTo(notch * 0.5, notch * 1.1); s.lineTo(-notch * 0.5, notch * 1.1); s.lineTo(-notch, 0); s.lineTo(-w + r, 0); s.quadraticCurveTo(-w, 0, -w, r); s.lineTo(-w, h - r); s.quadraticCurveTo(-w, h, -w + r, h); }, d);
  const pane = slab((s) => { s.moveTo(0.022, 0.03); s.lineTo(0.115, 0.03); s.quadraticCurveTo(0.14, 0.03, 0.14, 0.055); s.lineTo(0.14, 0.125); s.quadraticCurveTo(0.14, 0.15, 0.115, 0.15); s.lineTo(0.022, 0.15); s.lineTo(0.022, 0.03); }, 0.012);
  return tinted([
    [frame(0.17, 0.18, 0.085, 0.045).translate(0, 0, 0.01), ...B], [put(pane, 0, 0, 0.056), ...G], [put(pane, 0, 0, 0.056, 1, Math.PI).translate(0, 0, 0.112), ...G],
    [ball(0, 0.02, 0.06, 0.045, 0.05, 0.05), ...B],
    [new THREE.TorusGeometry(0.168, 0.014, 5, 14, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 2.2, 0.75).translate(0, 0.09, -0.03), ...K],
    [tube([[0.02, -0.02, 0.09], [0.1, -0.03, 0.08], [0.18, 0.0, 0.03], [0.21, 0.1, -0.02], [0.215, 0.3, -0.05], [0.215, 0.5, -0.06]], 0.019, 7, 22), ...Y],
    [ball(0.02, -0.02, 0.09, 0.03, 0.022, 0.022), ...K], [rod(0.215, 0.5, -0.06, 0.023, 0.06), '#ee6a2a', '#b3441a'],
  ]);
})();
// A beach shower, 2.75 high, on its board of slats, the water to +z: the pipe with its tap, the neck bent over and the rose; and, as a piece of its own
// (added without ink), the water falling from it in drops
export const SHOWER = (() => {
  const Wd = ['#b98d58', '#86602f'], M = ['#b9c5cd', '#7f8d98'], parts = [];
  for (let i = 0; i < 6; i++) parts.push([box(0, 0.085, -0.56 + i * 0.225, 1.35, 0.05, 0.19), ...Wd]);
  for (const x of [-0.5, 0.5]) parts.push([box(x, 0.03, 0, 0.1, 0.06, 1.35), ...Wd]);
  parts.push([rod(0, 1.3, -0.45, 0.05, 2.4), ...M], [tube([[0, 2.45, -0.45], [0, 2.66, -0.38], [0, 2.74, -0.16], [0, 2.66, 0.06], [0, 2.52, 0.12]], 0.042, 7, 14), ...M],
    [turn([[0.04, 0.1], [0.19, 0], [0.19, -0.03], [0, -0.03]], 12).translate(0, 2.44, 0.12), '#8c9aa4', '#5a6772'], [box(0.09, 1.15, -0.45, 0.16, 0.04, 0.04), ...M], [ball(0.19, 1.15, -0.45, 0.045), '#e04a3a', '#a02a20']);
  return tinted(parts);
})();
export const SHOWER_WATER = (() => {
  const A = ['#8fd6f2', '#3f9fcc'], parts = [];
  for (let i = 0; i < 8; i++) { const a = i * 2.39996, r = i ? 0.07 + (i % 3) * 0.035 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; for (let k = 0; k < 6; k++) { const y = 2.3 - k * 0.37 - (i % 3) * 0.11, f = 1 + (2.4 - y) * 0.28; parts.push([bead(x * f, y, 0.12 + z * f, 0.016, 0.085, 0.016), ...A]); } }
  for (let i = 0; i < 6; i++) { const a = i * 1.05; parts.push([bead(Math.cos(a) * 0.28, 0.15 + (i % 3) * 0.05, 0.12 + Math.sin(a) * 0.28, 0.028, 0.04, 0.028), ...A]); }
  return tinted(parts);
})();
// A sandcastle, 2.2 across and 1.9 high: a wall with battlements and a gate, a bucket tower at each corner, the keep in the middle with a little flag. Its
// battlements and windows are a piece of their own, SANDCASTLE_BITS, to be added without ink (with a pen line round each it was a dark knot from across the beach)
const [CASTLE_BIG, CASTLE_SMALL] = (() => {
  const S = ['#e6c779', '#b9954a'], D = ['#d9b566', '#a9853c'], K = ['#7a5a2c', '#4f3818'], T = ['#cfa958', '#9c7a34'], big = [[ball(0, 0.02, 0, 1.28, 0.16, 1.28), ...D]], small = [];
  const tower = (x, z, r, h) => { big.push([put(turn([[0, 0], [r, 0], [r * 0.8, h], [0, h]], 10), x, 0.08, z), ...S]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; small.push([box(x + Math.cos(a) * r * 0.66, 0.08 + h + 0.06, z + Math.sin(a) * r * 0.66, r * 0.3, 0.12, r * 0.3, -a), ...T]); } small.push([box(x, 0.08 + h * 0.6, z + r * 0.86, r * 0.22, r * 0.5, 0.04), ...K]); };
  for (const [x, z, ry] of [[0, 0.8, 0], [0, -0.8, 0], [0.8, 0, Math.PI / 2], [-0.8, 0, Math.PI / 2]]) { big.push([box(x, 0.36, z, 1.6, 0.56, 0.22, ry), ...S]); for (let i = -2; i <= 2; i++) small.push([box(x + (ry ? 0 : i * 0.3), 0.7, z + (ry ? i * 0.3 : 0), 0.16, 0.13, 0.22, ry), ...T]); }
  big.push([slab((s) => { s.moveTo(-0.17, 0); s.lineTo(0.17, 0); s.lineTo(0.17, 0.26); s.absarc(0, 0.26, 0.17, 0, Math.PI, false); s.lineTo(-0.17, 0); }, 0.04).translate(0, 0.08, 0.915), ...K]);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) tower(x, z, 0.33, 0.95);
  tower(0, 0, 0.5, 1.3);
  big.push([rod(0, 1.75, 0, 0.014, 0.5), ...K], [slab((s) => { s.moveTo(0, 0); s.lineTo(0.3, 0.09); s.lineTo(0, 0.18); }, 0.012).translate(0.012, 1.8, 0), '#e04a3a', '#a02a20']);
  return [tinted(big), tinted(small)];
})();
export const SANDCASTLE = CASTLE_BIG, SANDCASTLE_BITS = CASTLE_SMALL;
// A cypress in the box of THREE.ConeGeometry(1, 1, 8): slender, widest low down, drawn in to a point
export const CYPRESS = turn([[0, 0], [0.42, 0.02], [0.74, 0.12], [0.84, 0.3], [0.74, 0.55], [0.5, 0.78], [0.2, 0.94], [0, 1]], 9).translate(0, -0.5, 0);
