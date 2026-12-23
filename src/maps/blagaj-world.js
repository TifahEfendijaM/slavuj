// Blagaj (summer): the spring of the Buna (Vrelo Bune) pouring out of a great cave at the foot of a sheer
// limestone cliff, the dervish Tekija built against the rock beside it with its bay window over the water,
// the turbe and its nišani, the stalls on the path, a restaurant terrace under a vine pergola facing the Tekija,
// the old mills and stamping mill on a mill race, the walled Velagić house, the five-arched Karađoz-beg bridge
// downstream, and above the cliff the karst slope, its path and the ruins of Stjepan grad.
// North (-z) is the cliff; the Buna flows south (+z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import * as small from './small.js';
import S from '../settings.js';
import { beast, moving, winging } from '../fauna.js';
import * as things from './things.js';

export const TOWN_Y = 1.6;      // the banks, a little above the water (y = 0)
export const CLIFF_Y = 62;      // the top of the cliff, where Stjepan grad stands
export const BRIDGE_Y = 4.2;    // the deck of the Karađoz-beg bridge
export const SUN_BLAGAJ = new THREE.Vector3(-0.36, 0.68, 0.64).normalize();     // high summer sun in the south-west, lighting the cliff face

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// the foot of the cliff: it curves round the spring like an amphitheatre (z of its face for a given x)
export function cliffZ(x) {
  const u = clamp(x / 40, -1, 1);
  return -48 + 14 * (1 - Math.cos(u * Math.PI / 2));
}
// the karst slope west of the cliff that the path climbs (x -106..-62): its surface height at z
const RAMP_A = Math.atan2(CLIFF_Y - TOWN_Y, 90);
export const rampY = (z) => TOWN_Y + clamp(-34 - z, 0, 90) * (CLIFF_Y - TOWN_Y) / 90;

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
const OCT = new THREE.CylinderGeometry(1, 1, 1, 8);
const CONE4 = new THREE.ConeGeometry(1, 1, 4);
const CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const FIG = new THREE.LatheGeometry([[0, -0.1], [0.07, -0.085], [0.102, -0.03], [0.09, 0.03], [0.045, 0.085], [0.018, 0.125], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), 9);      // (round below, a thin neck on top)

function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

// the mouth of the cave: a broad low arch cut out of a slab of the cliff face
function caveMouthGeo(w, h, openW, sideH, archH, depth) {
  const hw = w / 2, ow = openW / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-ow, 0);
  s.lineTo(-ow, sideH);
  s.absellipse(0, sideH, ow, archH, Math.PI, 0, true);
  s.lineTo(ow, 0);
  for (const [x, y] of [[hw + 0.4, 0], [hw + 1.2, 3.4], [hw + 0.2, 6.6], [hw + 1.5, 9.8], [hw - 0.6, 13], [hw - 1.2, h - 0.4], [8.6, h + 0.6], [5.4, h + 2.9], [2, h + 1.5], [-1.4, h + 3.3], [-5, h + 1.2], [-8.2, h + 2.4],
    [1.6 - hw, h + 0.3], [0.2 - hw, 13.4], [-1.4 - hw, 9.6], [-0.2 - hw, 6.2], [-1.3 - hw, 2.8], [-0.5 - hw, 0]]) s.lineTo(x, y);      // (broken edges: a knob of rock, not a board)
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// one bay of the Karađoz-beg bridge: a slightly pointed arch in a block of masonry
function archBayGeo(bayW, totalH, openW, springH, apexH, depth) {
  const hw = bayW / 2, ow = openW / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-ow, 0);
  s.lineTo(-ow, springH);
  s.quadraticCurveTo(-ow * 0.96, apexH * 0.86, 0, apexH);
  s.quadraticCurveTo(ow * 0.96, apexH * 0.86, ow, springH);
  s.lineTo(ow, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, totalH);
  s.lineTo(-hw, totalH);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// a shape of small.js in its place, to be merged with others of the same colour
const put = (g, s, x, y, z, rx = 0, rz = 0, ry = 0) => (g.index ? g.toNonIndexed() : g.clone()).scale(...s).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);

// ==================== THINGS OF BLAGAJ, EACH ONE PIECE IN ITS OWN COLOURS ====================
// Made as those of things.js (`lay` is its `put`): each with the two or three parts that tell it from everything else, standing on y = 0 round x = z = 0.
const { tinted } = things, lay = things.put;
const ROD = new THREE.CylinderGeometry(1, 1, 1, 12), BALL = new THREE.SphereGeometry(1, 12, 8), PIP = new THREE.SphereGeometry(1, 8, 5), CURL = new THREE.SphereGeometry(1, 7, 4), SEED = new THREE.SphereGeometry(1, 5, 3), HEX = new THREE.CylinderGeometry(1, 1, 1, 6);
const tbox = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => lay(BOX, x, y, z, [w, h, d], ry, rx, rz);
const trod = (x, y, z, r, h, ry = 0, rx = 0, rz = 0) => lay(ROD, x, y, z, [r, h, r], ry, rx, rz);      // stands; rx = PI / 2 lays it along z, rz = PI / 2 along x
const tball = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => lay(BALL, x, y, z, [sx, sy, sz], ry, rx, rz);
const tpip = (x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => lay(PIP, x, y, z, [sx, sy, sz], ry, rx, rz);
const lathe = (profile, n = 14) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);      // [radius, y] from the foot upwards
const outline = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
const slab = (shape, depth = 1, curve = 8) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -depth / 2);      // drawn from the front as (x, y)
const across = (shape, width, curve) => slab(shape, width, curve).rotateY(-Math.PI / 2);      // drawn from the side as (z, y), so wide across
const lying = (shape, thick, curve) => slab(shape, thick, curve).rotateX(Math.PI / 2);      // drawn from above as (x, z), so thick
const tube = (pts, r, n = 10, seg = 0, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed, 'centripetal'), seg || pts.length * 4, r, n, closed);
const moved = (parts, ...where) => parts.map(([g, ...c]) => [lay(g, ...where), ...c]);
// only those faces of a shape whose middle `keep` lets through
const only = (geo, keep) => {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, p = [], n = [], m = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) { m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(q.fromBufferAttribute(P, i + k)); if (!keep(m.divideScalar(3))) continue; for (let k = 0; k < 3; k++) { p.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); n.push(N.getX(i + k), N.getY(i + k), N.getZ(i + k)); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return o;
};
const mound = (n = 14) => lathe([[1, 0], [0.93, 0.07], [0.8, 0.22], [0.62, 0.46], [0.42, 0.72], [0.22, 0.91], [0.08, 0.985], [0, 1]], n);      // a heap, 1 high and 2 across
const OAK = ['#a9773f', '#73502a'], PINE = ['#c39a5e', '#8a6736'];

// Flour: an open trough, 1.8 long (x) and 0.8 wide, hollowed out, with its end boards; the flour that fills it, heaped up, a little of it spilt on the ground before it;
// a wooden scoop full of it on the heap, and two ears of wheat on the ground (trough, scoop and ears are not flour: they have a tag of their own)
const TROUGH = tinted([
  [across(outline([[-0.28, 0], [0.28, 0], [0.4, 0.5], [0.34, 0.5], [0.24, 0.12], [-0.24, 0.12], [-0.34, 0.5], [-0.4, 0.5]]), 1.8), ...OAK],
  ...[-0.86, 0.86].map((x) => [across(outline([[-0.3, 0], [0.3, 0], [0.43, 0.55], [-0.43, 0.55]]), 0.09).translate(x, 0, 0), ...OAK]),
]);
const SCOOP_AT = [0.12, 0.71, 0.08, 1, 0.682, 0.305];
const FLOUR = (() => {
  const F = ['#fffdf6', '#8ea2b8'];
  return tinted([
    [across(outline([[-0.245, 0.13], [0.245, 0.13], [0.326, 0.45], [-0.326, 0.45]]), 1.63), ...F],
    [lay(mound(), -0.22, 0.44, 0, [0.6, 0.46, 0.33]), ...F], [lay(mound(), 0.44, 0.44, 0.02, [0.4, 0.24, 0.31], 1), ...F], [lay(mound(10), -0.62, 0.44, -0.06, [0.2, 0.15, 0.2]), ...F],
    [lay(mound(10), 0.3, 0, 0.64, [0.36, 0.045, 0.2], 0.3), ...F], [lay(mound(8), -0.22, 0, 0.58, [0.15, 0.03, 0.1]), ...F], [lay(mound(8), 0.2, 0.47, 0.36, [0.17, 0.06, 0.06]), ...F],
    [lay(tball(0, 0.012, 0, 0.064, 0.042, 0.1), ...SCOOP_AT), ...F],
  ]);
})();
const SCOOP = (() => {
  const G = ['#d8b148', '#9c7a22'], ear = [[trod(-0.24, 0, 0, 0.007, 0.48, 0, 0, Math.PI / 2), ...G]];      // an ear of wheat along +x: the stalk, the grains in two rows, the awns
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = 0.02 + Math.floor(i / 2) * 0.03; ear.push([lay(SEED, x, 0.004, s * 0.014, [0.022, 0.013, 0.013], s * -0.5), ...G]); }
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, x = 0.06 + Math.floor(i / 2) * 0.05; ear.push([trod(x + 0.06, 0.006, s * 0.034, 0.0035, 0.13, s * -0.3, 0, Math.PI / 2), ...G]); }
  return tinted([
    ...moved([[new THREE.CylinderGeometry(0.075, 0.06, 0.2, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), ...PINE], [trod(0, 0, -0.1, 0.062, 0.014, 0, Math.PI / 2), ...PINE],
      [trod(0, 0, -0.19, 0.017, 0.17, 0, Math.PI / 2), ...PINE], [tball(0, 0, -0.285, 0.027), ...PINE]], ...SCOOP_AT),
    ...moved(ear, -0.62, 0.012, 0.66, 1.4, 0.2), ...moved(ear, -0.56, 0.03, 0.74, 1.4, -0.4),
  ]);
})();

// Headscarves: one folded over a rail (the rail runs along x through the origin): a flap hanging to a point in front, a shorter one behind, a border, dots, a fringe along its hem.
// And one tied on a wooden head, as it is worn: round the face, knotted under the chin, its corner down the back
const scarf = (col, low, band, dot, lean = 0, f = 1) => {      // (f = -1: the same cloth, left and right changed)
  const hem = [[0.235, -0.66], [0.15, -0.55], [0.05, -0.6], [-0.06, -0.55], [-0.16, -0.6], [-0.235, -0.7]].map(([x, y]) => [x * f, y]); if (f < 0) hem.reverse();      // the cloth hangs in soft waves, a corner at each side
  const flap = (w, up) => outline([[-0.235 * w, 0.02], [0.235 * w, 0.02], ...hem.map(([x, y]) => [x * w, y + up])]);
  const parts = [
    [slab(outline([[-0.2, 0], [0.2, 0], [0.21, -0.5], [0, -0.42], [-0.21, -0.56]].map(([x, y]) => [x * f, y])), 0.012).translate(0.05 * f, 0, -0.05), low, low],
    [trod(0, 0, 0, 0.056, 0.47, 0, 0, Math.PI / 2), col, low],
    [slab(flap(1, 0), 0.012).translate(0, 0, 0.05), band],
    [slab(flap(0.84, 0.045), 0.012).translate(0, 0, 0.057), col, low],
    ...[-0.1, 0.02, 0.12].map((x, i) => [tbox(x * f, -0.24, 0.064, 0.008, 0.5 - i * 0.05, 0.006, 0, 0, [0.05, -0.02, -0.06][i] * f), low, low]),      // its folds
    ...[[-0.04, -0.3], [-0.14, -0.12], [0.07, -0.15], [0.16, -0.36], [-0.13, -0.44], [0.06, -0.44], [-0.02, -0.06], [0.17, -0.06]].map(([x, y]) => [lay(HEX, x * f, y, 0.063, [0.024, 0.008, 0.024], 0, Math.PI / 2), dot]),
  ];
  for (let i = 0; i < hem.length - 1; i++) for (let k = 0; k < 3; k++) { const t = (k + 0.5) / 3, [x0, y0] = hem[i], [x1, y1] = hem[i + 1]; parts.push([tbox(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.03, 0.05, 0.011, 0.07, 0.008), band]); }
  return moved(parts, 0, 0, 0, 1, 0, 0, lean);
};
const HEAD_AT = [0, 0.345, -0.006], HEAD_R = [0.112, 0.142, 0.124];
const headscarf = (col, low, dot) => {
  const onHead = (d, k = 1) => [HEAD_AT[0] + d.x * HEAD_R[0] * k, HEAD_AT[1] + d.y * HEAD_R[1] * k, HEAD_AT[2] + d.z * HEAD_R[2] * k], dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  // the face looks out of an oval: (u, v) across and up it, seen from the middle of the head, its axis a little downwards
  const oval = (d) => { const w = d.z * 0.985 - d.y * 0.17; return w > 0 && (d.x / w / 0.62) ** 2 + ((d.y * 0.985 + d.z * 0.17) / w / 0.8) ** 2 < 1; };
  const rim = Array.from({ length: 24 }, (_, i) => { const t = i / 24 * Math.PI * 2, u = 0.62 * Math.cos(t), v = 0.8 * Math.sin(t); return onHead(dir(u, -0.17 + v * 0.985, 0.985 + v * 0.17), 1.02); });
  return [
    [lay(only(new THREE.SphereGeometry(1, 18, 12), (m) => m.y > -0.78 && !oval(m.clone().normalize())), ...HEAD_AT, HEAD_R), col, low],
    [tube(rim, 0.012, 5, 32, true), col, low],
    [lay(lathe([[0.17, 0.03], [0.165, 0.06], [0.13, 0.13], [0.095, 0.19], [0.085, 0.24]], 16), 0, 0, 0, [1, 1, 0.95]), col, low],
    [lay(slab(outline([[-0.15, 0.1], [0.15, 0.1], [0, -0.15]]), 0.012), 0, 0.05, -0.15, 1, 0, 0.3), col, low],
    [tball(0, 0.225, 0.09, 0.03, 0.024, 0.026), col, low],
    ...[-1, 1].map((s) => [lay(slab(outline([[-0.02, 0], [0.02, 0], [0.036, -0.13], [0, -0.165], [-0.036, -0.13]]), 0.012), s * 0.014, 0.218, 0.1, 1, 0, -0.3, s * 0.42), col, low]),
    ...[[0.75, 0.5, 0.4], [-0.75, 0.5, 0.4], [0.5, 0.85, 0.1], [-0.5, 0.85, 0.1], [0, 0.95, -0.3], [0.9, 0.1, -0.4], [-0.9, 0.1, -0.4], [0.55, 0.4, -0.73], [-0.55, 0.4, -0.73], [0, 0.45, -0.89], [0, 0.77, 0.64], [0.93, -0.3, 0.2], [-0.93, -0.3, 0.2]].map(([x, y, z]) => [lay(SEED, ...onHead(dir(x, y, z)), 0.014), dot]),
    ...[0.4, 1.3, 2.2, 3.5, 4.4, 5.3].map((a) => [lay(SEED, Math.cos(a) * 0.14, 0.115, Math.sin(a) * 0.133, 0.014), dot]),
  ];
};
const MARAMA = tinted([
  ...moved(scarf('#2f6f9e', '#1e4b6e', '#f1e3c0', '#f6d36a', 0.03), -0.9, 0, 0), ...moved(scarf('#e2b13c', '#a87f1d', '#8a3a2a', '#b8452c', -0.02, -1), -0.35, 0, 0),
  ...moved(scarf('#5d8f55', '#3d6537', '#f1e3c0', '#f3ecd8', -0.03), 0.2, 0, 0), ...moved(scarf('#b8452c', '#83301c', '#f0d9a0', '#f6d36a', 0.02, -1), 0.75, 0, 0),
  ...moved(headscarf('#c2416b', '#8e2a4c', '#fdf6ea'), 1.15, 0.02, 0, 1.25),
]);
const HEADFORM = tinted([[trod(0, 0.1, 0, 0.035, 0.2), ...PINE], [tball(HEAD_AT[0], HEAD_AT[1] - 0.005, HEAD_AT[2] + 0.004, 0.1, 0.13, 0.112), ...PINE]]);      // (a dowel and a head of wood, on top of the rail's post)

// A charcoal grill, 1.6 x 0.85 and 0.23 high: the firebox of black sheet, the bed of coals in it (black, grey with ash, glowing), the grate of round bars over two thirds of it,
// little flames over the open third
const GRILL = (() => {
  const K = ['#33363b', '#17181a'], S = ['#6a7078', '#33373c'], parts = [[tbox(0, 0.012, 0, 1.6, 0.024, 0.85), ...K], [tbox(0, 0.055, 0, 1.55, 0.07, 0.8), '#4a4541', '#26221f']];
  for (const s of [-1, 1]) parts.push([tbox(0, 0.1, s * 0.4125, 1.6, 0.2, 0.025), ...K], [tbox(s * 0.7875, 0.1, 0, 0.025, 0.2, 0.8), ...K]);
  const x0 = -0.77, x1 = 0.25, y = 0.215;
  for (const z of [-0.39, 0.39]) parts.push([trod((x0 + x1) / 2, y, z, 0.014, x1 - x0, 0, 0, Math.PI / 2), ...S]);
  for (const x of [x0, x1]) parts.push([trod(x, y, 0, 0.014, 0.78, 0, Math.PI / 2), ...S]);
  for (let i = 1; i < 15; i++) parts.push([trod(x0 + (x1 - x0) * i / 15, y, 0, 0.009, 0.78, 0, Math.PI / 2), ...S]);
  for (const z of [-0.2, 0.2]) parts.push([tube([[x0, y, z], [x0 - 0.1, y + 0.02, z], [x0 - 0.16, y + 0.02, z * 0.5], [x0 - 0.16, y + 0.02, 0]], 0.012, 10), ...S]);      // its handle
  return tinted(parts);
})();
const EMBERS = (() => {
  const parts = [], flame = lathe([[0, 0], [0.032, 0.02], [0.042, 0.06], [0.03, 0.11], [0.012, 0.15], [0, 0.18]], 8);
  for (let i = 0; i < 44; i++) {
    const u = (i * 0.6180339887) % 1, v = (i * 0.7548776662) % 1, w = (i * 0.5698402910) % 1, c = [['#f0641e', '#b63c0c'], ['#2b2826', '#141211'], ['#fbb03b', '#d96a16'], ['#8f8a83', '#5d5952'], ['#e2441a', '#9c2a0c']][i % 5];
    parts.push([lay(ICO0, -0.72 + 1.44 * u, 0.112 + 0.02 * w, -0.34 + 0.68 * v, [0.05 + 0.025 * w, 0.032 + 0.012 * w, 0.042 + 0.02 * v], i * 1.3), ...c]);
  }
  for (const [x, z, s, c] of [[0.4, -0.12, 1.1, 0], [0.62, 0.1, 1.3, 0], [0.5, 0.22, 0.8, 1], [0.68, -0.2, 0.9, 1], [0.36, 0.12, 0.7, 1]]) parts.push([lay(flame, x, 0.13, z, s, x * 9), ...(c ? ['#ffd24a', '#f29a1c'] : ['#f58a1f', '#d2551a'])]);
  return tinted(parts);
})();

// Wool: a heap of fleece, every lump of it thick with curls, and three balls of spun yarn beside it, the thread of one run out over the ground
const FLEECE_AT = [[0, 0, 0.55], [0.5, 0.3, 0.45], [-0.4, 0.35, 0.42], [0.1, 0.55, 0.4], [0.2, -0.1, 0.38]];
const FLEECE = (() => {
  const W = ['#fdfcf7', '#8f9db3'], C = ['#f1ece0', '#9c988c'], parts = [];
  FLEECE_AT.forEach(([ox, oz, r], j) => {
    parts.push([tball(ox, r * 0.58, oz, r, r * 0.7, r), ...W]);
    for (let i = 0; i < 9; i++) { const az = i * 2.39996 + j * 1.3, el = Math.asin((i + 0.5) / 9.6), q = r * (0.3 + 0.09 * ((i * 0.37 + j * 0.21) % 1)); parts.push([lay(CURL, ox + Math.cos(el) * Math.cos(az) * r * 0.9, r * 0.58 + Math.sin(el) * r * 0.63, oz + Math.cos(el) * Math.sin(az) * r * 0.9, [q, q * 0.8, q], az), ...((i + j) % 3 ? W : C)]); }
  });
  return tinted(parts);
})();
const YARN_AT = [[0.887, 0.26, 1.511, 0.26, 0.2], [0.313, 0.26, 1.689, 0.26, 1.3], [0.86, 0.2, 2.05, 0.2, 2.6]];
const YARN = (() => {
  const ball = (r, col, low, band) => {
    const ring = (lat, rx, rz) => lay(new THREE.TorusGeometry(r * Math.cos(lat) * 1.005, r * 0.045, 3, 12).rotateX(Math.PI / 2).translate(0, r * Math.sin(lat), 0), 0, 0, 0, 1, 0, rx, rz);
    return [[tball(0, 0, 0, r), col, low], ...[-0.6, -0.3, 0, 0.3, 0.6].map((l) => [ring(l, 0.55, 0.3), band, low]), ...[-0.25, 0, 0.25].map((l) => [ring(l, -0.85, -0.6), band, low])];
  };
  const tones = [['#f8f4ea', '#8f9bae', '#cfc6b0'], ['#f1e9d6', '#a39a84', '#c2b594'], ['#fbf9f3', '#8f9bae', '#d2cab6']];
  return tinted([...YARN_AT.flatMap(([x, y, z, r, ry], i) => moved(ball(r, ...tones[i]), x, y, z, 1, ry)), [tube([[1.04, 0.1, 2.12], [1.16, 0.014, 2.2], [1.3, 0.014, 2.08], [1.42, 0.014, 2.2], [1.52, 0.014, 2.14]], 0.012, 5), '#f8f4ea', '#8f9bae']]);
})();

// Prayer beads lying in a loop on a bench: thirty-three wooden beads in three elevens, a disc between them, the long bead where the string closes, and its tassel
const TESPIH = (() => {
  const A = ['#b0672e', '#683816'], B = ['#93501f', '#532a0f'], D = ['#3d2615', '#1f120a'], parts = [], beads = [], N = 720, L = [0];
  const P = (t) => [0.3 * Math.cos(t), 0.19 * Math.sin(t) * (1 - 0.38 * Math.cos(t))];
  for (let i = 1; i <= N; i++) { const a = P((i - 1) / N * 2 * Math.PI), b = P(i / N * 2 * Math.PI); L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const gap = L[N] / 35.2, rb = gap * 0.47, y = rb + 0.003, at = (s) => { let i = 1; while (i < N && L[i] < s * gap) i++; return [...P(i / N * 2 * Math.PI), i]; };
  for (let k = 0; k < 33; k++) { const [x, z] = at(k + 1.1 + (k > 10 ? 0.5 : 0) + (k > 21 ? 0.5 : 0)); beads.push([x, y, z]); parts.push([tpip(x, y, z, rb), ...(k % 2 ? A : B)]); }
  for (const s of [11.85, 23.35]) { const [x, z, i] = at(s), [x1, z1] = P((i + 4) / N * 2 * Math.PI); parts.push([trod(x, y, z, rb * 1.2, rb * 0.5, -Math.atan2(z1 - z, x1 - x), 0, Math.PI / 2), ...D]); }
  parts.push([lay(lathe([[0, 0], [0.012, 0.004], [0.024, 0.03], [0.02, 0.06], [0.012, 0.085], [0, 0.09]], 10), 0.305, y, 0, 1, 0, 0, -Math.PI / 2), ...D], [tball(0.412, y, 0, 0.017), '#d8b04a', '#9c7a22'],
    [lay(lathe([[0, 0], [0.016, 0.003], [0.02, 0.02], [0.03, 0.1], [0.046, 0.21], [0, 0.21]], 10), 0.425, 0.03, 0, [0.62, 1, 1], 0, 0, -Math.PI / 2), '#2f7a4c', '#1a4a2d'],
    ...[-0.02, 0, 0.02].map((z) => [tbox(0.55, 0.052, z * 1.4, 0.15, 0.004, 0.005, -z * 4), '#5fae7c', '#2f7a4c']));
  return { geo: tinted(parts), beads, rb };
})();

// Turkish delight: a little heap of small soft cubes of jelly, rose, pistachio, lemon and orange, each white with sugar on top and a little way down its sides
// (the sugar is in the cube's own colours, not a piece laid on it: with a line round it, it was a lid on a box)
const LOKUM = (() => {
  const COL = [['#ee7f9d', '#b0486a'], ['#b5d672', '#789a3e'], ['#f7d462', '#c29a28'], ['#f4a05a', '#b96826']], s = 0.1, cubes = [], all = [], W = new THREE.Color('#fffdf8'), WD = new THREE.Color('#b4bdcb'), v = new THREE.Vector3(), c = new THREE.Color();
  const one = (x, y, z, ry, ci, k) => {
    const g = new THREE.SphereGeometry(1, 12, 8).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, n = P.count, tint = new Float32Array(n * 3), dark = new Float32Array(n * 3), J = new THREE.Color(COL[ci][0]), JD = new THREE.Color(COL[ci][1]);
    for (let i = 0; i < n; i++) {      // a ball drawn out towards a cube's corners: soft edges, flat sides
      v.fromBufferAttribute(P, i).normalize(); const t = 1 / (v.x ** 8 + v.y ** 8 + v.z ** 8) ** 0.125; P.setXYZ(i, v.x * t, v.y * t, v.z * t);      // (the eighth power: with the fourth they were balls, and lokum is cut in cubes)
      const w = Math.min(1, Math.max(0, (v.y * t - 0.3 + 0.3 * Math.sin(v.x * 6 + k * 2.1) * Math.cos(v.z * 7 + k)) / 0.4));
      N.setXYZ(i, ...v.set(v.x ** 7, v.y ** 7, v.z ** 7).normalize().toArray());
      c.copy(J).lerp(W, w).toArray(tint, i * 3); c.copy(JD).lerp(WD, w).toArray(dark, i * 3);
    }
    g.deleteAttribute('uv'); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 3));
    cubes.push([x, y + s / 2, z, ry]); all.push(lay(g, x, y + s / 2, z, s / 2, ry));
  };
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.3; one(Math.cos(a) * 0.19, 0.003, Math.sin(a) * 0.19, a * 1.7, i % 4, i); }
  one(0.01, 0.003, 0, 0.4, 2, 6);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.9; one(Math.cos(a) * 0.105, 0.1, Math.sin(a) * 0.105, a + 0.5, (i + 1) % 4, 7 + i); }
  one(0, 0.197, 0, 0.8, 0, 11); one(0.31, 0.003, 0.1, 0.5, 1, 12); one(-0.3, 0.003, -0.12, 1.1, 0, 13);
  return { geo: mergeGeometries(all), cubes, size: s };
})();

// Honey: a jar of it with a cloth tied over, a smaller one with a lid (on each a label with three little combs, towards -x), and a piece of honeycomb with the wooden dipper laid over it
const HONEY = (() => {
  const H = ['#eaa41c', '#a9680a'], GL = ['#e9f4f6', '#9cc4d2'], CL = ['#f7f1e2', '#b5ab95'], LB = ['#fbf6e6', '#c5b995'], WX = ['#f6cf5a', '#c2901e'], CELL = ['#c9861a', '#8a560a'];
  const jar = (cloth) => [
    [lathe([[0, 0.004], [0.1, 0.004], [0.118, 0.02], [0.12, 0.2], [0.112, 0.235], [0.092, 0.255], [0, 0.255]]), ...H],
    [lathe([[0.092, 0.255], [0.09, 0.285], [0.097, 0.29], [0.097, 0.3], [0, 0.3]]), ...GL],
    [new THREE.CylinderGeometry(0.1215, 0.1215, 0.12, 8, 1, true, Math.PI * 1.5 - 0.6, 1.2).translate(0, 0.11, 0), ...LB],
    ...[[0, 0.128], [0.024, 0.088], [-0.024, 0.088]].map(([z, y]) => [lay(new THREE.CylinderGeometry(0.023, 0.023, 0.006, 6), -0.1225 * Math.cos(z / 0.1225), y, 0.1225 * Math.sin(z / 0.1225), 1, 0, 0, Math.PI / 2), ...H]),
    ...(cloth ? [[lathe([[0.135, 0.245], [0.118, 0.262], [0.102, 0.285]]), ...CL], [lathe([[0.102, 0.283], [0.104, 0.305], [0.097, 0.325], [0.06, 0.338], [0, 0.342]]), ...CL], [trod(0, 0.285, 0, 0.106, 0.012), '#c23b2a', '#84231a']]
      : [[lathe([[0.104, 0.272], [0.104, 0.312], [0.098, 0.318], [0, 0.318]]), '#d9a441', '#9a6f1c']]),
  ];
  const comb = [[tbox(0, 0.045, 0, 0.17, 0.06, 0.22), ...WX], [tball(-0.075, 0.035, 0.09, 0.028, 0.032, 0.035), ...H], [lay(mound(10), -0.11, 0.015, 0.075, [0.06, 0.012, 0.09]), ...H]];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) comb.push([lay(new THREE.CylinderGeometry(0.0165, 0.0165, 0.006, 6), -0.054 + j * 0.034 + (i % 2) * 0.017, 0.076, -0.0885 + i * 0.0295), ...((i * 4 + j) % 6 === 2 ? ['#fbe9a8', '#cfae58'] : CELL)]);
  for (let i = 0; i < 6; i++) comb.push([lay(new THREE.CylinderGeometry(0.0165, 0.0165, 0.006, 6), -0.086, 0.047 + (i % 2 ? 0.013 : -0.013), -0.08 + i * 0.032, 1, 0, 0, Math.PI / 2), ...CELL]);
  const dipper = [[lathe([[0, 0], [0.02, 0.004], [0.034, 0.012], [0.02, 0.02], [0.036, 0.03], [0.021, 0.04], [0.036, 0.05], [0.021, 0.06], [0.032, 0.07], [0.016, 0.08], [0, 0.084]], 10), ...H], [trod(0, 0.22, 0, 0.011, 0.28), ...PINE], [tball(0, 0.36, 0, 0.016), ...PINE]];
  return tinted([...moved(jar(true), 0.05, 0, -0.34), ...moved(jar(false), -0.1, 0, -0.03, 0.82), ...moved(comb, 0, 0, 0.36), ...moved(dipper, 0.03, 0.123, 0.405, 1, -2.181, 1.906)]);
})();
const BOARD = tinted([[trod(0, 0.0075, 0, 0.17, 0.015), ...PINE]]);

// A slice of lemon lying flat (rind, flesh, the skins between its segments), and the two of them that lie beside a fish on its plate
const wheel = (r, t = r * 0.2) => [[trod(0, 0, 0, r, t), '#f6d43c', '#c79f16'], [trod(0, 0, 0, r * 0.84, t * 1.25), '#fdf3b0', '#e3cd6c'], ...[0, 1, 2, 3].map((i) => [tbox(0, 0, 0, r * 1.62, t * 1.4, r * 0.07, i * Math.PI / 4), '#f6d43c', '#c79f16']), [trod(0, 0, 0, r * 0.13, t * 1.45), '#f6d43c', '#c79f16']];
const LEMONS = (() => {
  const Y = ['#f6d43c', '#c79f16'], half = [[0, -0.082], [0.012, -0.078], [0.022, -0.068], [0.04, -0.048], [0.054, -0.02], [0.057, 0]];
  return tinted([[lay(lathe([...half, ...half.slice(0, -1).reverse().map(([r, y]) => [r, -y])], 14), -0.085, 0.057, 0, 1, 0, 0, Math.PI / 2), ...Y],
    ...moved([[lathe(half, 14), ...Y], ...moved(wheel(0.055, 0.006), 0, 0.001, 0)], 0.09, 0.058, 0.03, 1, 0.2, 0.95)]);
})();
const SLICES2 = tinted([...moved(wheel(0.072, 0.014), 0.17, 0.05, 0.1, 1, 0.3, 0.2, -0.16), ...moved(wheel(0.072, 0.014), 0.215, 0.066, -0.03, 1, -0.4, -0.5, 0.1)]);

// A copper ewer, 0.81 high, its handle to +x, its long curved spout to -x: a foot, a round belly, a slender neck, a lid with its knob
const IBRIK = (() => {
  const C = ['#cf7f3c', '#8f4c1c'], K = ['#8f4c1e', '#582c0e'];
  return tinted([
    [lathe([[0, 0], [0.1, 0], [0.105, 0.012], [0.075, 0.035], [0.06, 0.06], [0.1, 0.1], [0.17, 0.17], [0.2, 0.25], [0.185, 0.33], [0.13, 0.41], [0.075, 0.47], [0.05, 0.53], [0.045, 0.6], [0.06, 0.65], [0.078, 0.68], [0.078, 0.69], [0, 0.69]], 16), ...C],
    [lathe([[0.07, 0.69], [0.066, 0.71], [0.04, 0.74], [0.015, 0.755], [0.012, 0.77], [0.024, 0.785], [0.012, 0.8], [0, 0.81]], 12), ...C],
    [trod(0, 0.25, 0, 0.203, 0.014), ...K], [trod(0, 0.41, 0, 0.133, 0.012), ...K], [trod(0, 0.6, 0, 0.05, 0.014), ...K], [trod(0, 0.047, 0, 0.07, 0.012), ...K],
    [tube([[-0.15, 0.2, 0], [-0.26, 0.26, 0], [-0.325, 0.38, 0], [-0.335, 0.5, 0], [-0.37, 0.61, 0], [-0.44, 0.67, 0]], 0.024, 10, 20), ...C], [trod(-0.44, 0.67, 0, 0.03, 0.012, 0, 0, 0.9), ...K],
    [tube([[0.06, 0.645, 0], [0.19, 0.67, 0], [0.3, 0.57, 0], [0.315, 0.42, 0], [0.26, 0.31, 0], [0.17, 0.27, 0]], 0.017, 10, 20), ...C],
  ]);
})();

// An Ottoman headstone on its foot, its front to +z: a man's, a shaft with a carved panel and on its neck a turban of wound cloth; a woman's, a slab that ends in a point, a rosette carved on it
const nisan = (h, turban, col = '#efede6') => {
  const W = [col, '#8794a3'], P = ['#d9d7cf', '#77828e'], parts = [[tbox(0, 0.05, 0, 0.5, 0.1, 0.3), ...P]];
  if (turban) {
    const s = h - 0.02;
    parts.push([slab(outline([[-0.2, 0], [0.2, 0], [0.17, s], [-0.17, s]]), 0.17), ...W], [slab(outline([[-0.13, s * 0.2], [0.13, s * 0.2], [0.115, s * 0.84], [-0.115, s * 0.84]]), 0.012).translate(0, 0, 0.085), ...P],
      [trod(0, s + 0.03, 0, 0.078, 0.07), ...W], [lay(lathe([[0.075, 0], [0.15, 0.02], [0.2, 0.08], [0.21, 0.15], [0.18, 0.22], [0.12, 0.275], [0.06, 0.3], [0, 0.31]], 14), 0, s + 0.05, 0), ...W], [tball(0, s + 0.37, 0, 0.055, 0.05, 0.055), ...W]);
    [[0.07, 0.185, 0.3], [0.13, 0.2, -0.3], [0.19, 0.175, 0.28], [0.245, 0.13, -0.26]].forEach(([y, r, tilt]) => parts.push([lay(new THREE.TorusGeometry(r, 0.032, 5, 16).rotateX(Math.PI / 2), 0, s + 0.05 + y, 0, 1, 0.6, 0, tilt), ...W]));
  } else {
    const H = h + 0.3;
    parts.push([slab(outline([[-0.19, 0], [0.19, 0], [0.19, H - 0.3], [0.13, H - 0.13], [0, H], [-0.13, H - 0.13], [-0.19, H - 0.3]]), 0.13), ...W], [trod(0, H - 0.42, 0.066, 0.085, 0.012, 0, Math.PI / 2), ...P], [trod(0, H - 0.42, 0.07, 0.03, 0.012, 0, Math.PI / 2), ...W],
      ...[0, 1, 2, 3, 4, 5].map((i) => [tbox(Math.cos(i * 1.047) * 0.055, H - 0.42 + Math.sin(i * 1.047) * 0.055, 0.07, 0.03, 0.03, 0.012, 0, 0, i * 1.047), ...W]),
      [slab(outline([[-0.13, 0.14], [0.13, 0.14], [0.13, H - 0.62], [-0.13, H - 0.62]]), 0.012).translate(0, 0, 0.066), ...P]);
  }
  return tinted(parts);
};

// A prayer rug, 1.2 x 2.0, lying flat, its niche pointing to +z: border, field, the niche with its arch, a lamp hanging in it, a fringe at both ends
const RUG = (() => {
  const N = ['#27406b', '#162744'], G = ['#d8b04a', '#9c7a22'], Rd = ['#b02f2c', '#741a1a'], Cr = ['#f0deb0', '#c2a868'], T = ['#1f6a5a', '#0f3f36'], F = ['#f2ead6', '#b8ac8c'];
  const arch = (w, z0, z1, tip) => { const s = new THREE.Shape(); s.moveTo(-w, z0); s.lineTo(w, z0); s.lineTo(w, z1); s.quadraticCurveTo(w * 0.95, z1 + (tip - z1) * 0.65, 0, tip); s.quadraticCurveTo(-w * 0.95, z1 + (tip - z1) * 0.65, -w, z1); return s; };
  const parts = [[tbox(0, 0.005, 0, 1.2, 0.01, 2.0), ...N], [tbox(0, 0.0115, 0, 1.07, 0.003, 1.87), ...G], [tbox(0, 0.014, 0, 1.01, 0.003, 1.81), ...Rd],
    [lying(arch(0.39, -0.8, 0.2, 0.78), 0.003, 10).translate(0, 0.0165, 0), ...Cr], [lying(arch(0.33, -0.74, 0.17, 0.66), 0.003, 10).translate(0, 0.019, 0), ...T],
    [tbox(0, 0.0215, 0.3, 0.13, 0.003, 0.13, Math.PI / 4), ...G], [tbox(0, 0.0215, 0.47, 0.018, 0.003, 0.24), ...G], [tbox(0, 0.0225, 0.3, 0.05, 0.004, 0.05, Math.PI / 4), ...Rd],
    [tbox(0, 0.0215, -0.3, 0.26, 0.003, 0.26, Math.PI / 4), ...Rd], [tbox(0, 0.0225, -0.3, 0.12, 0.004, 0.12, Math.PI / 4), ...G],
    ...[-1, 1].flatMap((s) => [[tbox(s * 0.2, 0.0215, -0.62, 0.09, 0.003, 0.09, Math.PI / 4), ...Cr], [tbox(s * 0.44, 0.0165, 0.62, 0.08, 0.003, 0.08, Math.PI / 4), ...G], [tbox(s * 0.44, 0.0165, -0.8, 0.08, 0.003, 0.08, Math.PI / 4), ...G]])];
  for (const s of [-1, 1]) {
    for (let i = -4; i <= 4; i++) parts.push([tbox(s * 0.567, 0.0115, i * 0.2, 0.04, 0.003, 0.04, Math.PI / 4), ...G]);
    for (let i = -2; i <= 2; i++) parts.push([tbox(i * 0.2, 0.0115, s * 0.967, 0.04, 0.003, 0.04, Math.PI / 4), ...G]);
    for (let i = 0; i < 17; i++) parts.push([tbox(-0.56 + i * 0.07, 0.004, s * 1.05, 0.028, 0.008, 0.1), ...F]);
  }
  return tinted(parts);
})();

// A pomegranate, 0.26 across, with the crown it wears; and half of one, its cut face up: the pale rind, the red seeds in their chambers
const POMEG = (() => {
  const Rd = ['#c2262e', '#7c141c'], K = ['#9a2a24', '#5a1410'], parts = [[lathe([[0, -0.118], [0.06, -0.11], [0.11, -0.07], [0.132, 0], [0.118, 0.06], [0.08, 0.1], [0.04, 0.116], [0, 0.118]], 10), ...Rd], [new THREE.CylinderGeometry(0.056, 0.03, 0.06, 6).translate(0, 0.14, 0), ...K], [trod(0, 0.171, 0, 0.04, 0.004), '#3d100c', '#240806']];
  for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.52; parts.push([lay(new THREE.ConeGeometry(0.02, 0.055, 4), Math.cos(a) * 0.052, 0.188, Math.sin(a) * 0.052, 1, -a, 0, -0.5), ...K]); }
  return tinted(parts);
})();
const POMEGHALF = (() => {
  const Rd = ['#c2262e', '#7c141c'], Cr = ['#f4e4c2', '#cdb68c'], parts = [[new THREE.SphereGeometry(0.125, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ...Rd], [trod(0, 0, 0, 0.125, 0.006), ...Rd], [trod(0, 0.004, 0, 0.112, 0.006), ...Cr]];
  for (let i = 0; i < 31; i++) { const ring = i < 5 ? 0 : i < 15 ? 1 : 2, n = [5, 10, 16][ring], a = (i - [0, 5, 15][ring]) * 6.2832 / n + ring * 0.3, r = [0.033, 0.066, 0.096][ring]; parts.push([lay(SEED, Math.cos(a) * r, 0.012, Math.sin(a) * r, [0.0155, 0.012, 0.0155]), ...(i % 3 ? ['#d81e3c', '#8a0f24'] : ['#ee4a5e', '#a51a30'])]); }
  for (let i = 0; i < 5; i++) parts.push([tbox(Math.cos(i * 1.2566 + 0.63) * 0.066, 0.012, Math.sin(i * 1.2566 + 0.63) * 0.066, 0.085, 0.012, 0.006, -(i * 1.2566 + 0.63)), ...Cr]);
  return tinted(parts);
})();

// A sack of grain, 1.05 high: its bulging body with the two corners of its bottom, two stripes woven in, and above the string the gathered mouth; or an open one,
// its rim rolled down, full of grain, some of it spilt at its foot
const sack = (open) => {
  const B = ['#dccba4', '#9c885c'], St = ['#5c7fa8', '#3a5878'], Tw = ['#8a5a32', '#5e3b1d'], Gr = ['#d9a93e', '#a2781c'], body = [[0, 0], [0.3, 0], [0.39, 0.06], [0.42, 0.22], [0.41, 0.45], [0.35, 0.64]];
  return [
    ...(open ? [[lathe([...body, [0.3, 0.74], [0.29, 0.78]], 12), ...B], [new THREE.TorusGeometry(0.3, 0.045, 6, 12).rotateX(Math.PI / 2).translate(0, 0.78, 0), ...B], [lay(mound(12), 0, 0.74, 0, [0.28, 0.15, 0.28]), ...Gr],
      [lay(mound(10), 0.2, 0, 0.5, [0.26, 0.035, 0.17], 0.5), ...Gr], ...[[0.5, 0.62], [-0.08, 0.6], [0.34, 0.74], [0.02, 0.7]].map(([x, z]) => [lay(SEED, x, 0.012, z, [0.022, 0.012, 0.014], x * 9), ...Gr])]
      : [[lathe([...body, [0.22, 0.79], [0.11, 0.86], [0.1, 0.9], [0, 0.93]], 12), ...B], [trod(0, 0.865, 0, 0.118, 0.035), ...Tw], [tball(0.12, 0.85, 0.03, 0.03, 0.02, 0.03), ...Tw],
        ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566 + 0.4, k = 0.6 + 0.25 * (i % 2); return [lay(CURL, Math.cos(a) * 0.1, 0.96 + 0.02 * (i % 3), Math.sin(a) * 0.1, [0.075, 0.12, 0.05], -a + Math.PI / 2, -k), ...B]; })]),
    ...[-1, 1].map((q) => [tball(q * 0.36, 0.07, 0, 0.09, 0.08, 0.1), ...B]), [lathe([[0.4225, 0.288], [0.4215, 0.312]], 12), ...St], [lathe([[0.419, 0.352], [0.418, 0.376]], 12), ...St],
  ];
};
const SACK = tinted(sack(false)), SACK_OPEN = tinted(sack(true));
// What a donkey carries to the mill: a sack on either flank, a striped cloth under the rope that holds them
const LOAD = tinted([...[-1, 1].flatMap((q) => moved(sack(false), q * 0.43, 0.72, 0, [0.5, 0.56, 0.62], 0, 0, q * -0.16)), [tbox(0, 1.3, 0, 0.62, 0.05, 0.66), '#a5382b', '#73241a'],
  ...[-0.2, 0, 0.2].map((z) => [tbox(0, 1.303, z, 0.626, 0.05, 0.05), '#f0e2c0', '#b5a57c']), ...[-0.16, 0.16].map((z) => [tbox(0, 1.315, z, 1.0, 0.035, 0.035), '#8a5a32', '#5e3b1d'])]);

// A millstone lying flat, 2 across and 1 thick (it takes the place of a cylinder of that size): the furrows cut into its faces, the eye in its middle, an iron hoop round it
const MILLSTONE = (() => {
  const St = ['#aaa497', '#777165'], Gv = ['#6f695d', '#4a453c'], parts = [[lathe([[0, -0.5], [0.95, -0.5], [1, -0.4], [1, 0.4], [0.95, 0.5], [0, 0.5]], 24), ...St], [trod(0, 0, 0, 1.012, 0.24), '#5a564f', '#34312c'], [trod(0, 0, 0, 0.3, 1.012), ...Gv], [trod(0, 0, 0, 0.19, 1.03), '#35312d', '#1c1a17']];
  for (const q of [-1, 1]) for (let i = 0; i < 10; i++) { const a = i * 0.6283; parts.push([lay(BOX, Math.cos(a) * 0.63, q * 0.504, Math.sin(a) * 0.63, [0.6, 0.012, 0.05], -(a + 0.3)), ...Gv], [lay(BOX, Math.cos(a + 0.33) * 0.76, q * 0.504, Math.sin(a + 0.33) * 0.76, [0.34, 0.012, 0.04], -(a + 0.63)), ...Gv]); }
  return tinted(parts);
})();

// An oar standing on its grip, 2.95 long: the round loom with its leather, the blade widening from the neck with a rib down its middle, its tip painted red
const OAR = (() => {
  const W = ['#b98c56', '#86602f'], L = ['#6a4a2e', '#432c18'], blade = [[-0.04, 0.95], [0.04, 0.95], [0.09, 1.1], [0.15, 1.35], [0.17, 1.6], [0.16, 1.76], [0.1, 1.82], [-0.1, 1.82], [-0.16, 1.76], [-0.17, 1.6], [-0.15, 1.35], [-0.09, 1.1]];
  return tinted([[trod(0, 0, 0, 0.04, 2.1), ...W], [lay(lathe([[0, 0], [0.04, 0.01], [0.055, 0.05], [0.05, 0.17], [0.04, 0.2]], 10), 0, -1.17, 0), ...L], [trod(0, -0.4, 0, 0.05, 0.26), ...L], ...[-0.53, -0.27].map((y) => [trod(0, y, 0, 0.058, 0.025), ...L]),
    [slab(outline(blade), 0.035), ...W], [new THREE.CylinderGeometry(0.01, 0.04, 0.8, 8).translate(0, 1.38, 0), ...W], [slab(outline([[-0.169, 1.62], [0.169, 1.62], [0.16, 1.76], [0.1, 1.82], [-0.1, 1.82], [-0.16, 1.76]]), 0.041), '#b8452f', '#7c2a1c'], [slab(outline([[-0.169, 1.57], [0.169, 1.57], [0.1695, 1.61], [-0.1695, 1.61]]), 0.041), '#f3ead6', '#b8ac8c']]);
})();

// A fountain's four brass spouts round its column (0.38 out, 1.5 up), the water arching from each into the basin, a ring where it falls
const JETS = (() => {
  const parts = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), q = Math.sin(a), at = (r, y) => [c * r, y, q * r];
    parts.push([trod(c * 0.38, 1.5, q * 0.38, 0.04, 0.3, -a, 0, Math.PI / 2), '#c9a54a', '#94761f'], [tube([at(0.52, 1.5), at(0.7, 1.47), at(0.85, 1.34), at(0.96, 1.1), at(1.02, 0.84)], 0.024, 6, 12), '#8fd6d2', '#3a9a96'],
      [new THREE.TorusGeometry(0.1, 0.014, 4, 10).rotateX(Math.PI / 2).translate(c * 1.03, 0.825, q * 1.03), '#e6f6f4', '#6fbab6']); }
  return tinted(parts);
})();

// The stamping mill. Its frame over the mill race: four posts, the beams on them, the shaft the hammers swing on, the blocks the wheel's shaft turns in, and the trough with the cloth in it.
// (y = 0 is the bank, x across the race, the hammers' heads fall at z = 0.55)
const STUPA_FRAME = (() => {
  const W = ['#7d5634', '#55371d'], D = ['#6b4a2d', '#4a311a'], Cl = ['#efe6cf', '#a99d80'], parts = [];
  for (const x of [-2, 2]) { for (const z of [-1.4, 1.4]) parts.push([tbox(x, 1.5, z, 0.24, 3.0, 0.24), ...W]); parts.push([tbox(x, 3.0, 0, 0.2, 0.2, 2.8), ...W], [tbox(x, 2.4, -1.3, 0.22, 0.3, 0.36), ...W], [tbox(x * 1.1, 1.3, -2.4, 0.4, 0.8, 0.4), ...D]); }
  for (const z of [-1.4, 1.4]) parts.push([tbox(0, 3.0, z, 4.3, 0.24, 0.24), ...W]);
  parts.push([trod(0, 2.4, -1.2, 0.07, 4.0, 0, 0, Math.PI / 2), ...D], [lay(TROUGH, 0, 0.55, 0.3, [1.89, 1.4, 1.75]), ...D], [tbox(0, 0.86, 0.3, 3.0, 0.16, 0.9), ...Cl],
    ...[-0.8, 0.8].map((x) => [lay(mound(10), x, 0.9, 0.55, [0.46, 0.34, 0.33], x), ...Cl]), [lay(mound(10), 0, 0.9, 0.3, [0.5, 0.22, 0.36]), ...Cl]);
  return tinted(parts);
})();
// one of its hammers, swinging on the origin: the helve from its tail (-z, where the wheel's tappet presses it down) to the heavy head with its notched sole and its iron bands
const MALLET = (() => {
  const W = ['#8c6339', '#61411f'], H = ['#7a5430', '#53351a'], I = ['#4c4a4a', '#2a2929'];
  return tinted([[tbox(0, 0, 0.55, 0.2, 0.2, 2.9), ...W], [tbox(0, -0.465, 1.75, 0.46, 1.17, 0.46), ...H], ...[-0.153, 0, 0.153].map((z, i) => [tbox(0, -1.05 - (i % 2 ? 0.03 : 0.07), 1.75 + z, 0.46, i % 2 ? 0.06 : 0.14, 0.153), '#5c3d20', '#3b2612']),
    ...[-0.16, -0.78].map((y) => [tbox(0, y, 1.75, 0.5, 0.06, 0.5), ...I]), [trod(0, 0, 0, 0.1, 0.3, 0, 0, Math.PI / 2), ...I]]);
})();
// the water wheel that drives them, turning on the origin about x: two rims, their spokes, the paddles between them, the shaft with its studs
const WHEEL = (() => {
  const W = ['#8c6339', '#61411f'], P = ['#6d4a28', '#46301a'], I = ['#4c4a4a', '#2a2929'], parts = [[trod(0, 0, 0, 0.11, 4.7, 0, 0, Math.PI / 2), ...W], [trod(0, 0, 0, 0.2, 1.24, 0, 0, Math.PI / 2), ...P]];
  for (const x of [-0.52, 0.52]) { parts.push([new THREE.TorusGeometry(1.15, 0.07, 5, 24).rotateY(Math.PI / 2).translate(x, 0, 0), ...W]); for (let i = 0; i < 4; i++) parts.push([lay(BOX, x, 0, 0, [0.08, 2.3, 0.1], 0, i * Math.PI / 4), ...W]); }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26; parts.push([lay(BOX, 0, Math.cos(a) * 1.05, Math.sin(a) * 1.05, [1.12, 0.3, 0.04], 0, a), ...P]); }
  for (const [x, a] of [[0.8, 0], [0.8, Math.PI], [-0.8, Math.PI / 2], [-0.8, -Math.PI / 2]]) parts.push([lay(BOX, x, Math.cos(a) * 0.17, Math.sin(a) * 0.17, [0.14, 0.16, 0.12], 0, a), ...P]);      // (short: they never reach the helves, whose rise and fall is not timed to them)
  for (const x of [-0.72, 0.72]) parts.push([trod(x, 0, 0, 0.125, 0.05, 0, 0, Math.PI / 2), ...I]);
  return tinted(parts);
})();

// A round copper tray, 1.64 across, its rim turned up: rings engraved in it, a flower of eight petals in its middle, a row of little bosses inside the rim
const TRAY = (() => {
  const C = ['#cf7f3c', '#924f1f'], K = ['#8f4c1e', '#5a2e10'], parts = [[lathe([[0, 0], [0.76, 0], [0.81, 0.03], [0.82, 0.07], [0.805, 0.07], [0.77, 0.045], [0.7, 0.04], [0, 0.04]], 24), ...C]];
  for (const r of [0.68, 0.5, 0.21]) parts.push([lathe([[r + 0.009, 0.0412], [r - 0.009, 0.0412]], 24), ...K]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; parts.push([lay(BOX, Math.cos(a) * 0.355, 0.0415, Math.sin(a) * 0.355, [0.2, 0.003, 0.075], -a + Math.PI / 4, 0, 0), ...K], [lay(HEX, Math.cos(a + 0.39) * 0.355, 0.0415, Math.sin(a + 0.39) * 0.355, [0.03, 0.003, 0.03]), ...K]); }
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; parts.push([lay(HEX, Math.cos(a) * 0.59, 0.0415, Math.sin(a) * 0.59, [0.026, 0.003, 0.026]), ...K]); }
  return tinted(parts);
})();

// Moss on a boulder (it takes the place of a ball of 1): one soft cover, swelling in cushions, lighter and darker in patches, its edge creeping unevenly down the stone
// (smooth on top and of few faces: the word's landing ring lies there, and it needs level ground without steps, see look() in src/spots.js)
const MOSS = (() => {
  const g = new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), P = g.attributes.position, n = P.count, v = new THREE.Vector3(), c = new THREE.Color(), tint = new Float32Array(n * 3), dark = new Float32Array(n * 3);
  const A = new THREE.Color('#5f9a3a'), B = new THREE.Color('#86bd4c'), C = new THREE.Color('#467c2c'), D = new THREE.Color('#2f5a1c');
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i); const az = Math.atan2(v.z, v.x), up = v.y;
    v.multiplyScalar(1 + Math.min(1, Math.max(0, (0.8 - up) / 0.3)) * (0.1 * Math.sin(az * 5 + up * 4) + 0.07 * Math.sin(az * 9 + 1.7) * Math.cos(up * 7))); if (up < 0.25) v.y += 0.16 * Math.sin(az * 4 + 0.6) * (0.25 - up) / 0.6;
    P.setXYZ(i, v.x, v.y, v.z);
    const w = 0.5 + 0.5 * Math.sin(az * 3 + up * 6), u = 0.5 + 0.5 * Math.sin(az * 7 - up * 9 + 2);
    c.copy(A).lerp(B, w * w).lerp(C, u * u * 0.6).toArray(tint, i * 3); c.lerp(D, 0.7).toArray(dark, i * 3);
  }
  g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.BufferAttribute(dark, 3));
  return g.toNonIndexed();
})();

// A cypress's crown, from -1 to 1 high and 1 wide: a dark flame, broadest low down, drawn out to a point
const CYPRESS = lathe([[0, -1], [0.5, -0.93], [0.84, -0.75], [1, -0.45], [0.96, -0.1], [0.8, 0.3], [0.56, 0.62], [0.3, 0.85], [0.11, 0.96], [0, 1]], 10);

// a boat: cuts across it from the bow (-z) to the stern, [z, half its width above and below, the height of its edge and of its keel].
// Two shapes: the hull with its edge, and what one sees looking into it
function boatGeo(cuts) {
  const out = [], ins = [], quad = (p, a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), last = cuts.length - 1;
  const O = ([z, w, v, y, k], s, up) => [s * (up ? w : v), up ? y : k, z], I = (i, s, up) => { const [z, w, v, y, k] = cuts[i], W = w - 0.09; return [s * (up ? W : Math.min(v * 0.96, W - 0.05)), up ? y : k + 0.05, i === last ? z - 0.08 : z]; };
  cuts.slice(1).forEach((c, i) => { const o = cuts[i], a = i, b = i + 1;
    quad(out, O(o, -1, 1), O(o, -1, 0), O(c, -1, 0), O(c, -1, 1)); quad(out, O(o, 1, 0), O(o, 1, 1), O(c, 1, 1), O(c, 1, 0)); quad(out, O(o, -1, 0), O(o, 1, 0), O(c, 1, 0), O(c, -1, 0));
    if (!i) { quad(out, O(o, 1, 1), O(o, -1, 1), O(c, -1, 1), O(c, 1, 1)); quad(ins, I(1, 1, 0), I(1, 1, 1), I(1, -1, 1), I(1, -1, 0)); return; }      // (a little deck at the bow)
    quad(out, I(a, -1, 1), O(o, -1, 1), O(c, -1, 1), I(b, -1, 1)); quad(out, O(o, 1, 1), I(a, 1, 1), I(b, 1, 1), O(c, 1, 1));
    quad(ins, I(b, -1, 1), I(b, -1, 0), I(a, -1, 0), I(a, -1, 1)); quad(ins, I(b, 1, 0), I(b, 1, 1), I(a, 1, 1), I(a, 1, 0)); quad(ins, I(a, 1, 0), I(a, -1, 0), I(b, -1, 0), I(b, 1, 0)); });
  const l = cuts[last]; quad(out, O(l, 1, 0), O(l, 1, 1), O(l, -1, 1), O(l, -1, 0)); quad(out, I(last, 1, 1), I(last, -1, 1), O(l, -1, 1), O(l, 1, 1)); quad(ins, I(last, -1, 0), I(last, -1, 1), I(last, 1, 1), I(last, 1, 0));
  return [out, ins].map((p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g; });
}

function dynMesh(geo, tagName, col, bleed, parent, x = 0, y = 0, z = 0, s = 1, hull = 1.3) {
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

export function buildBlagajWorld(scene) {
  const b = new Builder(), R = rng(1520);
  const rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  // pieces that a redrawn thing no longer needs: every piece after it keeps its number, and with it its hair's breadth (see Builder.add)
  const skip = (n) => { b.nAdd += n; };
  // what the bird stands on or bumps into where a thing was redrawn as one piece: the shapes and flags it had before
  const blk = (geo, x, y, z, s, data, ry = 0, rx = 0, rz = 0) => b.block(geo, mat4(x, y, z, ry, rx, rz, s), data);

  // Bright, hot Herzegovinian summer light from the south-west on the pale cliff; the Buna flows south (+z)
  shared.uSunDir.value.copy(SUN_BLAGAJ);
  shared.uWaterDir.value.set(0, 1);
  shared.uSunShadow.value.set(0.55, 0.53, 0.62);
  shared.uSunGlow.value.set(1.0, 0.92, 0.7);
  shared.uSunTint.value.set(1.06, 0.99, 0.9);
  shared.uSkyGlow.value.set(0.95, 0.93, 0.88);

  const orbs = [], clouds = [], people = [], smoke = [], fish = [], birds = [], swallows = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  // Herzegovinian palette: pale limestone, whitewash, grey stone-slab roofs, dark wood, karst greens, emerald water
  const LIMESTONE = ['#d9d2c2', '#a9a08d'];
  const STONE = ['#cbc3b2', '#9d9584'];
  const WHITE = ['#f3eee2', '#d8d0bf'];
  const SLAB = { col: '#8f897d', bleed: '#676157', pat: PAT.roof, ps: 1.5 };
  const WOOD_D = ['#5a3c25', '#3b2617'];
  const WOOD_W = ['#93683e', '#6b4a29'];
  const KARST = ['#9d9f74', '#74764f'];
  const GRASS = ['#8fa04c', '#687a32'];

  // ==================== 1. SKY, SUN & CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#b9dbea', bleed: '#7fb6d6', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_BLAGAJ.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(28, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffe899', bleed: '#f5b84c', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [28, 29]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    scene.add(g);
  }
  for (const [x, y, z, s] of [[-150, 96, -60, 8], [130, 100, -150, 9], [170, 84, 70, 7], [-170, 82, 95, 8], [-20, 110, -230, 9], [60, 88, 200, 8]]) {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(ICO, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#fffcf2', bleed: '#ebe4d1', hull: true, hatch: 0.3, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  }

  // the big words colour as one sweeping wash; small things nearby wait a moment so the eye follows
  for (const t of ['stijena', 'vrelo', 'pecina', 'tekija', 'most', 'kamenjar', 'tvrdjava', 'staza', 'jaz', 'ograda', 'avlija', 'terasa']) {
    tag(t).mode = 'one'; tag(t).radius = 130; tag(t).holdRest = 2.4;
  }
  tag('stijena').holdRest = 0;      // (its nearest piece is only a ledge: the whole face starts at once)
  for (const t of ['loza', 'grozd', 'ploce', 'musebak', 'nisan', 'smilje', 'zalfija']) tag(t).waveDelay = 2.0;

  // ==================== 2. TERRAIN: BANKS, THE CLIFF, THE CAVE, THE KARST SLOPE ====================
  const BANK_M = { tag: 'riverbank', col: GRASS[0], bleed: GRASS[1], pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 };
  const HILL_M = { tag: 'hills', col: KARST[0], bleed: KARST[1], pat: PAT.grass };

  // ground under everything, so the sky never shows below the terrain
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: KARST[0], bleed: KARST[1], pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  // the riverbed (dark under the clear water)
  box(50, 2, 230, 0, -2.2, 40, { tag: 'riverbank', col: '#1d5f58', bleed: '#123f3b', ink: false });

  // banks: beside the spring pool (|x| > 24, z < -14) and beside the river (|x| > 12, z >= -14)
  box(126, 6, 34, -87, TOWN_Y - 3, -31, BANK_M);
  box(126, 6, 34, 87, TOWN_Y - 3, -31, BANK_M);
  box(138, 6, 164, -81, TOWN_Y - 3, 68, BANK_M);
  box(138, 6, 164, 81, TOWN_Y - 3, 68, BANK_M);
  // stone embankments along the water
  b.object(() => {
    for (const sx of [-1, 1]) {
      box(0.9, TOWN_Y + 1.6, 164, sx * 12.42, TOWN_Y / 2 - 0.8, 68, EMB_M);
      box(0.9, TOWN_Y + 1.6, 34, sx * 24.45, TOWN_Y / 2 - 0.8, -31, EMB_M);
      box(12.9, TOWN_Y + 1.6, 0.9, sx * 18.45, TOWN_Y / 2 - 0.8, -14.45, EMB_M);
    }
  });

  // THE CLIFF ('stijena'): tall slabs following the curve round the spring, their tops a little ragged
  const CL = { tag: 'stijena', col: LIMESTONE[0], bleed: LIMESTONE[1], orb: 'stijena', ink: false };      // (no ink on the slabs' seams: the rock reads as one face)
  b.object(() => {
    // the face's character: outcrops bulging from the rock, long ledges of strata, and rounded rocks along the crest
    const RK = { tag: 'stijena', col: '#d3cbba', bleed: '#a39a86', orb: 'stijena', hull: true };
    for (let x = -56; x <= 170; x += rr(5, 9)) {
      const z = cliffZ(x);
      for (let k = 0; k < 3; k++) {
        const y = rr(4, CLIFF_Y - 6);
        if (Math.abs(x) < 15 && y < 17) continue;      // (keep the cave mouth clear, and the Tekija, the turbe, the falcon's ledge and the nests)
        if ((x > 14 && x < 52 && y < 17) || (Math.abs(x + 22) < 6 && y > 24) || (Math.abs(x - 30) < 7 && y > 9)) continue;
        A(ICO0, x + rr(-2, 2), y, z - 0.2, RK, rr(0, 6), rr(-0.3, 0.3), rr(-0.4, 0.4), [rr(2.0, 5.5), rr(1.2, 3.5), rr(0.8, 1.6)]);
      }
      A(ICO0, x, CLIFF_Y + rr(-0.5, 1.0), z - 3, RK, rr(0, 6), 0, 0, [rr(3, 6), rr(1.5, 3.2), rr(3, 5)]);
    }
    for (const [x0, x1, y] of [[-56, -20, 22], [-40, -14, 44], [16, 60, 26], [30, 96, 48], [60, 112, 18], [-30, -16, 34]]) {
      for (let x = x0; x < x1; x += rr(3.5, 5.5)) A(ICO0, x, y + Math.sin(x * 0.7) * 1.2, cliffZ(x) + 0.1, { ...RK, col: '#c8bfac', bleed: '#9a917d' }, rr(-0.2, 0.2), 0, rr(-0.15, 0.15), [rr(2.6, 4.2), rr(0.4, 0.7), rr(0.9, 1.4)]);
    }
    for (let x = -58; x <= 175; x += 6.5) {
      const z = cliffZ(x), dz = x > -40 && x < 40 ? 14 * Math.sin(x / 40 * Math.PI / 2) * (Math.PI / 80) : 0;
      const n = Math.hypot(1, dz), nx = -dz / n, nz = 1 / n, push = 0, top = CLIFF_Y - 0.04;      // (just under the grass of the plateau, which they reach into: two tops at one height would flicker)
      const tone = R() < 0.35 ? { ...CL, col: '#cfc7b5', bleed: '#9b927f' } : CL;
      const fx = x + nx * push, fz = z + nz * push;
      if (Math.abs(x) < 13) {
        // above the cave: only the lintel of rock over the opening
        box(7.6, top - 15, 30, fx - nx * 15, 15 + (top - 15) / 2, fz - nz * 15, tone, -Math.atan(dz));
      } else {
        box(7.6, top + 2, 30, fx - nx * 15, top / 2 - 1, fz - nz * 15, tone, -Math.atan(dz));
      }
    }
    // rock filling the corner west of the cave mouth
    box(4.6, 17, 15, -14.2, 6.5, cliffZ(-14) - 7.5, CL);
    A(caveMouthGeo(27, 17, 20, 3.5, 9.5, 4.2), 0, -1.5, cliffZ(0) + 0.6, CL);      // the rock round the mouth is part of the cliff (one piece with it, so that the whole face takes its colour together)
  });
  // the plateau above (in parts, leaving the cave hollow), its top the karst
  box(50, 64, 180, -37, CLIFF_Y / 2 - 1, -142, { ...HILL_M, ink: false });
  box(168, 64, 180, 96, CLIFF_Y / 2 - 1, -142, { ...HILL_M, ink: false });
  box(24, CLIFF_Y - 15, 180, 0, 15 + (CLIFF_Y - 15) / 2, -142, { ...HILL_M, ink: false });
  box(24, 18, 158, 0, 7, -153, HILL_M);
  // karst scrub and rocks scattered over the plateau (clear of the fortress, the tower and the rocky patch)
  b.object(() => {
    for (let i = 0; i < 70; i++) {
      const x = rr(-60, 150), z = rr(-210, -56);
      if (x > -54 && x < 8 && z > -120 && z < -60) continue;
      if (x > 18 && x < 50 && z > -82 && z < -56) continue;
      if (Math.hypot(x - 12, z + 55.5) < 6) continue;
      if (i % 3) A(ICO, x, CLIFF_Y + 0.4, z, { tag: 'hills', col: i % 2 ? '#7f8d4c' : '#93936a', bleed: '#5c6634', hull: true, sway: 0.05 }, 0, 0, 0, [rr(0.8, 1.8), rr(0.5, 1.0), rr(0.8, 1.8)]);
      else A(ICO0, x, CLIFF_Y + 0.2, z, { tag: 'hills', col: '#cbc4b3', bleed: '#9b9483', hull: true }, rr(0, 6), 0, 0, [rr(0.8, 2.0), rr(0.5, 1.0), rr(0.8, 1.6)]);
    }
  });

  // THE CAVE ('pecina'): a broad arch in the cliff, dark inside, the Buna pouring out of it
  {
    const PC = { tag: 'pecina', col: '#b9b09c', bleed: '#8a826f', orb: 'pecina' };
    b.object(() => {      // (rim and hollow are one piece, so the cave gets its colour as one)
    // the arch itself, drawn by the rocks round its rim
    for (const [a, r, sx, sy] of [[3.05, 11.4, 2.6, 2.0], [2.62, 11.9, 3.4, 1.8], [2.2, 11.2, 2.4, 2.6], [1.78, 12.1, 3.8, 1.6], [1.38, 11.5, 2.8, 2.2], [0.98, 12.0, 3.2, 1.9], [0.52, 11.3, 2.5, 2.4], [0.1, 11.8, 2.9, 1.7]]) {
      const ry = rr(0, 6), rx = rr(-0.3, 0.3), turn = rr(-0.4, 0.4);      // (each lies along the arch: a rough lip of rock, not a ring of teeth)
      b.push(mat4(Math.cos(a) * r, 2.0 + Math.sin(a) * r * 0.92, cliffZ(0) + 2.3, 0, 0, a + Math.PI / 2 + turn * 0.45)); A(ICO0, 0, 0, 0, { ...PC, hull: true }, ry, rx, 0, [sx * 1.6, sy * 0.62, rr(0.7, 1.1) * 1.4]); b.pop();
    }
    [2.84, 2.4, 1.98, 1.57, 1.17, 0.74, 0.32].forEach((a, i) => { b.push(mat4(Math.cos(a) * 11.2, 2.0 + Math.sin(a) * 10.2, cliffZ(0) + 2.2, 0, 0, a + Math.PI / 2)); A(ICO0, 0, 0, 0, { ...PC, col: '#c3bba8', hull: true }, i * 1.7, 0.2, 0, [2.7, 0.85, 1.3]); b.pop(); });      // (smaller stones close the gaps)
    const IN = { tag: 'pecina', col: '#4d4740', bleed: '#2f2a25', orb: 'pecina' };
    box(1.2, 16, 26, -10.65, 6.5, -60, IN);      // (5 cm behind the legs of the mouth, so that the two never fight)
    box(1.2, 16, 26, 10.65, 6.5, -60, IN);
    box(22, 1.2, 26, 0, 13.4, -60, IN, 0, -0.12);
    box(22, 16, 1.2, 0, 6.5, -72.5, { tag: 'pecina', col: '#2d2924', bleed: '#1c1916' });
    // a dark mouth so the depth reads even before it is coloured
    box(19, 11, 0.3, 0, 4.5, -71.6, { tag: 'pecina', col: '#1e1b18', solid: false, ink: false });
    });
  }

  // THE KARST SLOPE ('kamenjar' lies at its top) west of the cliff, which the path climbs to the fortress
  {
    const L = Math.hypot(90, CLIFF_Y - TOWN_Y), h = 60, c = V(-84, (TOWN_Y + CLIFF_Y) / 2, -79);
    const cy = c.y - (h / 2) * Math.cos(RAMP_A), cz = c.z - (h / 2) * Math.sin(RAMP_A);
    A(BOX, -84, cy, cz, { tag: 'kamenjar', col: '#b0ab8c', bleed: '#858164', pat: PAT.grass, orb: 'kamenjar' }, 0, RAMP_A, 0, [44, h, L]);
    // round karst mounds along its west side, so the slope sits in the hills
    for (const [mz, r, hh] of [[-44, 16, 12], [-70, 18, 30], [-96, 18, 48], [-122, 20, 64]]) A(HEMI, -108, -2, mz, { tag: 'hills', col: '#a3a272', bleed: '#77774c', pat: PAT.grass, hull: true }, 0, 0, 0, [r, hh, r * 1.3]);
  }

  // enclosing karst hills round the valley
  for (const [hx, hz, rx, ry, rz] of [
    [-150, 10, 60, 30, 70], [-140, 100, 66, 34, 60], [150, 10, 60, 32, 72], [140, 104, 66, 34, 62],
    [-60, 168, 80, 30, 50], [60, 168, 80, 30, 50], [-150, -100, 60, 70, 60], [160, -100, 60, 74, 60],
  ]) {
    A(HEMI, hx, -2.5, hz, { tag: 'hills', col: '#a3a272', bleed: '#77774c', pat: PAT.grass, hull: true, solid: false }, 0, 0, 0, [rx, ry, rz]);
  }

  // ==================== 3. ZONE 1: VRELO BUNE — THE SPRING, THE BOAT, TROUT, MOSS, FOAM (10 words) ====================
  // The spring pool ('vrelo'): deep blue-green, reaching back into the cave
  box(47.4, 0.12, 60, 0, -0.06, -44, {
    tag: 'vrelo', col: '#1a8f8a', bleed: '#0f5f63', pat: PAT.water, hatch: 0, water: true, ink: false, orb: 'vrelo',
  });
  // The Buna below the pool (coloured with the finale)
  box(23.4, 0.12, 168, 0, -0.06, 70, {
    tag: 'rijeka', col: '#2a9f8c', bleed: '#17705f', pat: PAT.water, hatch: 0, water: true, ink: false,
  });

  // Foam ('pjena') where the water boils up at the cave mouth and tumbles round the rocks
  b.object(() => {
    const DOME = new THREE.SphereGeometry(1, 11, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.25, 0), DROP = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.25, 0);      // (half a ball, a little under water)
    const PJ = { tag: 'pjena', col: '#eef7f7', bleed: '#7fb8c6', hatch: 0.3, ink: false, solid: false, shadow: false, orb: 'pjena' };      // (an outline on some of the bubbles only: with one on each they look like pebbles)
    for (const [px, pz, r] of [[-6, -45.5, 2.4], [-1.5, -46.5, 2.8], [3.5, -45.6, 2.5], [7.8, -44.6, 2.0], [-9.2, -43.8, 1.6], [0.8, -43.2, 1.8], [5.6, -42.6, 1.4], [-4, -42.4, 1.5]]) {
      const turn = R() * 3;      // a heap of round bubbles that thins out towards its edge
      for (let i = 0; i < 8; i++) { const a = turn + i * 2.4, d = Math.sqrt(i / 8) * r, q = r * (0.42 - i * 0.03); A(i < 5 ? DOME : DROP, px + Math.cos(a) * d, 0.02, pz + Math.sin(a) * d * 0.62, { ...PJ, hull: i < 5 && i % 2 === 0, sway: 10.14 }, a, 0, 0, [q, q * (0.8 - i * 0.058), q * 0.85]); }
    }
  });

  // Moss ('mahovina') on the wet boulders either side of the cave mouth
  b.object(() => {
    for (const [mx, mz, r] of [[-16, -43.4, 2.2], [-18.8, -41.4, 1.6], [16, -43.6, 2.0], [18.6, -41.4, 1.5]]) {
      A(ICO, mx, 0.5, mz, { tag: 'gromade', col: '#a9a496', bleed: '#7b776b', hull: true }, R() * 3, 0, 0, [r, r * 0.7, r * 0.85]);      // (these boulders have a tag of their own: the moss needs them in its picture)
      const turn = R() * 3;
      A(MOSS, mx, 0.5 + r * 0.42, mz + 0.1, { tag: 'mahovina', hull: true, solid: false, orb: 'mahovina' }, turn, 0, 0, [r * 0.86, r * 0.42, r * 0.74]);
      blk(ICO, mx, 0.5 + r * 0.42, mz + 0.1, [r * 0.86, r * 0.42, r * 0.74], { orb: 'mahovina', tag: 'mahovina' }, turn);
    }
  });

  // The boat ('camac') and boatman ('camdzija') on the pool, off the cave mouth
  const boatG = new THREE.Group();
  boatG.position.set(-7.5, 0.12, -31.5);
  boatG.rotation.y = 0.5;
  scene.add(boatG);
  const HULL = [[-2.85, 0.03, 0.02, 0.74, 0.5], [-2.2, 0.4, 0.14, 0.54, 0.1], [-1.2, 0.68, 0.36, 0.43, 0], [0.4, 0.78, 0.5, 0.4, 0], [1.5, 0.7, 0.42, 0.43, 0.03], [2.05, 0.54, 0.32, 0.48, 0.1]];
  const [hullG, insideG] = boatGeo(HULL);
  dynMesh(hullG, 'camac', '#7e5532', '#573719', boatG, 0, 0, 0, 1, 1.2); dynMesh(insideG, 'camac', '#694729', '#40280f', boatG, 0, 0, 0, 1, 0);
  dynMesh(mergeGeometries([put(BOX, [1.5, 0.07, 0.36], 0, 0.415, -0.04), put(BOX, [1.42, 0.07, 0.36], 0, 0.47, 0.75), put(BOX, [1.3, 0.07, 0.34], 0, 0.5, -1.1), put(BOX, [0.7, 0.07, 0.3], 0, 0.56, -2.0)]), 'camac', '#a7794a', '#7a542c', boatG, 0, 0, 0, 1, 0.9);
  people.push({ kind: 'visRower', x: -7.5, y: 0.16, z: -31.5, ry: 0.5, tag: 'camdzija', rim: [0.76, 0.4] });

  // A small wooden jetty on the west side of the pool with a spare oar ('veslo') leaning on its post
  b.object(() => {
    box(4.6, 0.25, 3.0, -21.4, TOWN_Y - 0.25, -36.5, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const [jx, jz] of [[-19.4, -37.8], [-19.4, -35.2]]) A(CYL, jx, TOWN_Y - 1.2, jz, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.14, 2.6, 0.14]);
    A(CYL, -19.4, TOWN_Y + 0.6, -35.2, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.14, 1.4, 0.14]);
    const VS = { orb: 'veslo', tag: 'veslo' };
    b.push(mat4(-19.67, TOWN_Y + 1.06, -35.17, 0, 0, -0.43));      // its foot on the planks, its neck against the post, the blade up in the air
    A(OAR, 0, 0, 0, { tag: 'veslo', edge: 40, jitter: 0.012, solid: false, orb: 'veslo' }); skip(4);
    blk(CYL, 0, 0, 0, [0.045, 2.3, 0.045], VS); blk(CYL, 0, -1.12, 0, [0.065, 0.16, 0.065], VS); blk(BOX, 0, 1.42, 0, [0.3, 0.72, 0.07], VS); blk(CONE4, 0, 0.98, 0, [0.2, 0.2, 0.05], VS, Math.PI / 4, 0, Math.PI);
    b.pop();
  });

  // Trout ('pastrmka') turning in the icy pool
  for (const [hx, hz, rx, rz, sp, ph] of [[4, -33, 3.2, 2.2, 0.55, 0], [-2, -38, 2.6, 1.8, 0.7, 2.1], [9, -26, 2.4, 2.8, 0.5, 4.0]]) {
    const g = new THREE.Group(); g.position.set(hx, 0.1, hz); scene.add(g);
    moving('fish', {}, 'pastrmka', g, 2.2);
    fish.push({ g, home: V(hx, 0.1, hz), rx, rz, speed: sp, phase: ph });
  }

  // ==================== 4. ZONE 2: THE TEKIJA, THE TURBE, THE COURTYARD (12 words) ====================
  const TK = { tag: 'tekija', col: WHITE[0], bleed: WHITE[1], orb: 'tekija' };
  const TX = 29, TZ = -33;      // the middle of the house
  b.object(() => {
    // stone footing standing in the edge of the pool, against the cliff
    box(17.5, TOWN_Y + 1.2, 13.5, TX - 0.2, TOWN_Y / 2 - 0.6, TZ - 0.2, { tag: 'tekija', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65, orb: 'tekija' });
    // ground floor (whitewashed stone) and the wider wooden-framed upper floor
    box(15, 3.6, 12, TX + 0.5, TOWN_Y + 1.8, TZ, TK);
    box(16.4, 3.4, 12.8, TX, TOWN_Y + 5.3, TZ, TK);
    // dark timber beams round the upper floor
    for (const y of [TOWN_Y + 3.66, TOWN_Y + 6.94]) box(16.6, 0.22, 13.0, TX, y, TZ, { tag: 'tekija', col: WOOD_D[0], bleed: WOOD_D[1], solid: false });
    // grey stone-slab hipped roof with wide eaves
    A(hipRoofGeo(19, 15.4, 3.6), TX, TOWN_Y + 7.05, TZ, { tag: 'tekija', ...SLAB });
    // door (south face) and ground-floor windows
    box(1.5, 2.4, 0.2, TX + 3, TOWN_Y + 1.2, TZ + 6.05, { tag: 'tekija', col: '#4a3120', solid: false });
    for (const wx of [TX - 3, TX + 6]) box(1.0, 1.1, 0.2, wx, TOWN_Y + 2.1, TZ + 6.05, { tag: 'tekija', col: '#3c3a36', solid: false });
    // the guest house wing (musafirhana) stepping up the rock to the east
    box(7, 5.6, 9, TX + 10.5, TOWN_Y + 2.8, TZ - 2.5, TK);
    A(hipRoofGeo(8.6, 10.4, 2.6), TX + 10.5, TOWN_Y + 5.6, TZ - 2.5, { tag: 'tekija', ...SLAB });
  });

  // The bay window ('doksat'), a little wooden room jutting out over the water on brackets
  const DX = TX - 9.6;      // its middle (west of the house)
  b.object(() => {
    const DK = { tag: 'doksat', col: '#7a5233', bleed: '#55361e', pat: PAT.planks, ps: 2.5, orb: 'doksat' };
    box(2.6, 2.9, 5.2, DX, TOWN_Y + 5.25, TZ + 1, DK);
    box(3.4, 0.2, 5.9, DX - 0.1, TOWN_Y + 6.8, TZ + 1, { tag: 'doksat', ...SLAB, orb: 'doksat' }, 0, 0, 0.12);      // (a lean-to roof tucked under the main eave)
    for (const bz of [TZ - 1.0, TZ + 3.0]) box(2.9, 0.24, 0.24, DX + 0.2, TOWN_Y + 3.0, bz, DK, 0, 0, -0.588);
  });

  // The window lattices ('musebak'): fine wooden grilles on the bay window and the upper floor
  const lattice = (cx, cy, cz, w, h, face) => {
    // face 'x': on a west wall (looking -x); face 'z': on a south wall (looking +z). The dark window sits just behind the grille.
    const M = { tag: 'musebak', col: '#9a7048', bleed: '#6d4b2a', orb: 'musebak' };
    const along = (o) => face === 'x' ? [cx, cz + o] : [cx + o, cz];
    box(face === 'x' ? 0.08 : w, h, face === 'z' ? 0.08 : w, cx + (face === 'x' ? 0.07 : 0), cy, cz - (face === 'z' ? 0.07 : 0), { tag: 'musebak', col: '#3a3029', bleed: '#231c17', solid: false });
    for (let i = 0; i <= 4; i++) { const [px, pz] = along(-w / 2 + (i * w) / 4); box(face === 'x' ? 0.1 : 0.07, h, face === 'z' ? 0.1 : 0.07, px, cy, pz, { ...M, solid: false }); }
    for (let j = 0; j <= 4; j++) box(face === 'x' ? 0.1 : w, 0.07, face === 'z' ? 0.1 : w, cx, cy - h / 2 + (j * h) / 4, cz, { ...M, solid: false });
  };
  b.object(() => {
    for (const oz of [-1.2, 1.2]) lattice(DX - 1.36, TOWN_Y + 5.2, TZ + 1 + oz, 1.6, 1.6, 'x');
    for (const oz of [-4.4, 4.6]) lattice(TX - 8.26, TOWN_Y + 5.2, TZ + oz, 1.5, 1.5, 'x');
    for (const ox of [-5, -1.6, 1.8, 5.2]) lattice(TX + ox, TOWN_Y + 5.2, TZ + 6.46, 1.5, 1.5, 'z');
  });

  // The turbe ('turbe'): a small domed tomb beside the house, and its nišani ('nisan') outside
  b.object(() => {
    const TB = { tag: 'turbe', col: WHITE[0], bleed: WHITE[1], orb: 'turbe' };
    box(5.4, 3.6, 5.4, 46, TOWN_Y + 1.8, -29.5, TB);
    A(OCT, 46, TOWN_Y + 3.9, -29.5, TB, Math.PI / 8, 0, 0, [3.0, 0.6, 3.0]);
    A(HEMI, 46, TOWN_Y + 4.2, -29.5, { tag: 'turbe', col: '#8d9192', bleed: '#63686a', hull: true }, 0, 0, 0, [2.6, 2.3, 2.6]);
    A(CYL, 46, TOWN_Y + 6.9, -29.5, { tag: 'turbe', col: '#d5b043', bleed: '#9e7f22' }, 0, 0, 0, [0.06, 0.8, 0.06]);
    box(1.6, 1.9, 0.2, 46, TOWN_Y + 1.9, -26.75, { tag: 'turbe', col: '#2e5a3e', solid: false });
  });
  b.object(() => {
    box(6.4, 0.5, 4.2, 44, TOWN_Y + 0.25, -24.2, { tag: 'props', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8 });
    for (const [nx, nz, h, turban, ry, rx, rz] of [[42, -25.2, 1.5, true, 0.15, 0.03, -0.04], [43.6, -25.1, 1.2, false, -0.2, -0.02, 0.05], [45.3, -25.3, 1.6, true, 0.1, -0.03, 0.03], [46.6, -23.2, 1.1, false, -0.15, 0.04, -0.05], [42.2, -23.1, 1.3, true, 0.25, 0.02, 0.04]]) {
      const NS = { orb: 'nisan', tag: 'nisan' };      // each turned and leaning a little, as old stones are
      A(nisan(h, turban, nx > 45 ? '#e6e2d6' : '#efede6'), nx, TOWN_Y + 0.5, nz, { tag: 'nisan', edge: 40, jitter: 0.012, solid: false, orb: 'nisan' }, ry, rx, rz); skip(1);
      blk(BOX, nx, TOWN_Y + 0.5 + h / 2, nz, [0.42, h, 0.2], NS);
      if (turban) blk(SPHERE, nx, TOWN_Y + 0.5 + h + 0.16, nz, [0.3, 0.22, 0.26], NS);
      else blk(CONE8, nx, TOWN_Y + 0.5 + h + 0.15, nz, [0.22, 0.3, 0.13], NS);
    }
  });

  // The courtyard south of the house, paved, with the fountain ('sadrvan') and the copper ewer ('ibrik')
  box(26, 0.06, 12.5, 33, TOWN_Y + 0.03, -20.2, { tag: 'town', col: '#d9d0bd', bleed: '#b7ad98', pat: PAT.cobble, ps: 0.7 });
  b.object(() => {
    const SD = { tag: 'sadrvan', col: '#efe8d8', bleed: '#c9bfa9', pat: PAT.blocks, ps: 0.9, orb: 'sadrvan' };
    A(OCT, 35, TOWN_Y + 0.4, -19.5, SD, Math.PI / 8, 0, 0, [1.7, 0.8, 1.7]);
    A(OCT, 35, TOWN_Y + 0.78, -19.5, { tag: 'sadrvan', col: '#55b5b2', bleed: '#2f8784', pat: PAT.water, hatch: 0, ink: false, solid: false }, Math.PI / 8, 0, 0, [1.45, 0.06, 1.45]);
    A(CYL12, 35, TOWN_Y + 1.3, -19.5, SD, 0, 0, 0, [0.3, 1.2, 0.3]);
    A(CYL12, 35, TOWN_Y + 1.95, -19.5, SD, 0, 0, 0, [0.55, 0.12, 0.55]);
    A(JETS, 35, TOWN_Y, -19.5, { tag: 'sadrvan', ink: false, hull: true, solid: false, shadow: false }); skip(3);      // its spouts, and the water running from them
  });
  b.object(() => {
    const IB = { orb: 'ibrik', tag: 'ibrik' };
    A(IBRIK, 37.4, TOWN_Y + 0.8, -18.7, { tag: 'ibrik', edge: 40, jitter: 0.008, solid: false, orb: 'ibrik' }); skip(3);
    blk(SPHERE, 37.4, TOWN_Y + 1.06, -18.7, [0.2, 0.24, 0.2], IB); blk(CYL12, 37.4, TOWN_Y + 1.4, -18.7, [0.07, 0.3, 0.07], IB);
    blk(CYL, 37.18, TOWN_Y + 1.28, -18.7, [0.025, 0.38, 0.025], { tag: 'ibrik' }, 0, 0, 0.75); blk(new THREE.TorusGeometry(0.13, 0.025, 5, 10), 37.6, TOWN_Y + 1.2, -18.7, 1, { tag: 'ibrik' });
    box(0.7, 0.8, 0.7, 37.4, TOWN_Y + 0.4, -18.7, { tag: 'props', col: STONE[0], bleed: STONE[1] });
  });

  // Slippers ('papuce') lined up on a low shelf at the door, headscarves ('marama') on a rail beside it
  const SLIPPER = mergeGeometries([put(ICO, [0.1, 0.024, 0.25], 0, 0.024, 0), put(HEMI, [0.1, 0.105, 0.155], 0, 0.02, 0.085), put(CONE8, [0.034, 0.13, 0.034], 0, 0.075, 0.25, 0.7)]);      // (the sole, the closed front, the toe that turns up)
  b.object(() => {
    box(2.2, 0.36, 0.7, TX + 3, TOWN_Y + 0.18, TZ + 6.9, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const [px, c1, c2] of [[-0.7, '#b8452c', '#83301c'], [0, '#d9a62e', '#a37718'], [0.7, '#4f7d4a', '#33552f']]) {
      for (const s of [-0.12, 0.12]) A(SLIPPER, TX + 3 + px + s, TOWN_Y + 0.36, TZ + 6.9, { tag: 'papuce', col: c1, bleed: c2, hull: true, orb: 'papuce' });
    }
  });
  b.object(() => {
    for (const mx of [TX - 1.4, TX + 0.9]) A(CYL, mx, TOWN_Y + 0.8, TZ + 7.1, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.06, 1.6, 0.06]);
    A(CYL, TX - 0.25, TOWN_Y + 1.58, TZ + 7.1, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, Math.PI / 2, [0.04, 2.4, 0.04]);
    // four of them folded over the rail, and one tied on a wooden head on the rail's post, as it is worn (the head is no scarf: it stays a drawing)
    A(MARAMA, TX - 0.25, TOWN_Y + 1.58, TZ + 7.1, { tag: 'marama', ink: false, hull: true, solid: false, orb: 'marama' });
    A(HEADFORM, TX + 0.9, TOWN_Y + 1.6, TZ + 7.1, { tag: 'props', hull: true, solid: false }, 0, 0, 0, 1.25); skip(2);
    for (let i = 0; i < 4; i++) blk(BOX, TX - 1.15 + i * 0.55, TOWN_Y + 1.12, TZ + 7.1, [0.42, 0.9, 0.04], { orb: 'marama', tag: 'marama' });
    blk(SPHERE, TX + 0.9, TOWN_Y + 1.98, TZ + 7.1, [0.23, 0.37, 0.23], { wall: true, tag: 'marama' });
  });

  // The stone terrace on the water where the dervish prays: the prayer rug ('serdzada') and the beads ('tespih') on a bench
  b.object(() => {
    box(6.2, TOWN_Y + 1.0, 9.4, 21.1, TOWN_Y / 2 - 0.5, -21.6, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7 });
    box(0.4, 0.75, 9.4, 18.2, TOWN_Y + 0.37, -21.6, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8, wall: true });
    A(RUG, 21.0, TOWN_Y + 0.062, -22.8, { tag: 'serdzada', ink: false, hull: true, solid: false, orb: 'serdzada' });      // (on the paving, which lies 6 cm over the terrace: of the old rug only the top showed)
    blk(BOX, 21.0, TOWN_Y + 0.045, -22.8, [1.2, 0.08, 2.0], { orb: 'serdzada', tag: 'serdzada' });
    box(2.4, 0.42, 0.7, 21.8, TOWN_Y + 0.21, -18.0, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    A(TESPIH.geo, 21.6, TOWN_Y + 0.42, -18.0, { tag: 'tespih', ink: false, hull: true, solid: false, orb: 'tespih' }); skip(16);
    for (const [x, y, z] of TESPIH.beads) blk(SPHERE, 21.6 + x, TOWN_Y + 0.42 + y, -18.0 + z, TESPIH.rb, { orb: 'tespih', tag: 'tespih' });
    blk(BOX, 21.6 + 0.47, TOWN_Y + 0.45, -18.0, [0.34, 0.06, 0.08], { orb: 'tespih', tag: 'tespih' });
  });
  people.push({ kind: 'chat', robe: true, x: 22.4, y: TOWN_Y + 0.04, z: -24.6, ry: -Math.PI / 2 - 0.3, tag: 'dervis' });

  // ==================== 5. ZONE 3: THE STALLS ON THE PATH (10 words) ====================
  box(9, 0.06, 46, 31, TOWN_Y + 0.03, 9, { tag: 'town', col: '#ddd3bf', bleed: '#b9ae97', pat: PAT.cobble, ps: 0.7 });
  const stall = (sx, sz) => {
    const TZG = { tag: 'tezga', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3, orb: 'tezga' };
    box(1.3, 0.95, 3.8, sx, TOWN_Y + 0.48, sz, TZG);
    for (const dz of [-1.8, 1.8]) for (const dx of [-0.55, 1.1]) box(0.12, 2.6, 0.12, sx + dx, TOWN_Y + 1.3, sz + dz, TZG);
    for (let i = 0; i < 6; i++) box(2.3, 0.1, 0.68, sx + 0.25, TOWN_Y + 2.66 - 0.12 * 0, sz - 1.7 + i * 0.68, { tag: 'tezga', col: i % 2 ? '#f3ead6' : '#b8452c', bleed: i % 2 ? '#d6caae' : '#86301c', orb: 'tezga' }, 0, 0, -0.22);
  };
  b.object(() => stall(38.5, -5));
  b.object(() => stall(38.5, 4));
  // stall one: pomegranates ('nar') and their juice ('sok'): three glasses with a straw and a jug, all open at the top
  const turned = (pts, n) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
  const POM = mergeGeometries([put(ICO, [0.13, 0.12, 0.13], 0, 0, 0), put(new THREE.CylinderGeometry(0.05, 0.024, 0.07, 6), [1, 1, 1], 0, 0.14, 0)]);      // (with the little crown a pomegranate wears)
  const JUICE = turned([[0, 0], [0.054, 0], [0.066, 0.15], [0, 0.151]], 12), RIM = turned([[0.0675, 0.135], [0.0715, 0.21], [0.063, 0.21], [0.059, 0.138]], 12);      // (glass and juice overlap a little: two pieces never sit exactly)
  const JUG = turned([[0, 0], [0.1, 0], [0.135, 0.08], [0.13, 0.2], [0.1, 0.28], [0, 0.281]], 14);
  const JUGTOP = mergeGeometries([put(turned([[0.11, 0.262], [0.086, 0.34], [0.112, 0.42], [0.102, 0.42], [0.076, 0.34], [0.09, 0.268]], 14), [1, 1, 1], 0, 0, 0), put(new THREE.TorusGeometry(0.1, 0.015, 5, 8, Math.PI), [1, 1.15, 1], 0, 0.25, 0.1, 0, -Math.PI / 2, -Math.PI / 2)]);
  b.object(() => {
    [[0, 0, -1.2], [0.2, 0, -0.8], [-0.2, 0, -0.85], [0, 0, -0.45], [0.05, 0.2, -0.95], [0, 0.2, -0.6], [0.2, 0, -1.45], [-0.2, 0, -1.4]].forEach(([ox, oy, oz], i) => {
      A(POMEG, 38.5 + ox, TOWN_Y + 1.06 + oy, -5 + oz, { tag: 'nar', hull: true, solid: false, orb: 'nar' }, i * 1.9, (i % 3 - 1) * 0.55, 0.3);
      blk(POM, 38.5 + ox, TOWN_Y + 1.06 + oy, -5 + oz, 1, { orb: 'nar', tag: 'nar' }, i * 1.9, (i % 3 - 1) * 0.55, 0.3);
    });
    for (const oz of [0.6, 0.95, 1.3]) {
      A(JUICE, 38.35, TOWN_Y + 0.945, -5 + oz, { tag: 'sok', col: '#b3203f', bleed: '#741430', hull: true, orb: 'sok' });
      A(RIM, 38.35, TOWN_Y + 0.945, -5 + oz, { tag: 'sok', col: '#d9ecee', bleed: '#9dc3cb', hull: true, orb: 'sok' });
      A(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 4, 1, true), 38.36, TOWN_Y + 1.145, -4.985 + oz, { tag: 'sok', col: '#f4c531', bleed: '#c4930f', ink: false, solid: false, orb: 'sok' }, 0, 0.22, 0);
    }
    A(JUG, 38.75, TOWN_Y + 0.945, -4.1, { tag: 'sok', col: '#b3203f', bleed: '#741430', hull: true, orb: 'sok' });
    A(JUGTOP, 38.75, TOWN_Y + 0.945, -4.1, { tag: 'sok', col: '#d9ecee', bleed: '#9dc3cb', hull: true, orb: 'sok' });
  });
  people.push({ kind: 'sell', woman: true, scarfChoice: 'yes', x: 40.0, y: TOWN_Y + 0.04, z: -5.2, ry: -Math.PI / 2, tag: 'prodavacica' });
  // stall two: figs ('smokva'), honey ('med'), Turkish delight ('lokum')
  b.object(() => {
    A(new THREE.CylinderGeometry(0.42, 0.32, 0.24, 10), 38.5, TOWN_Y + 1.08, 2.7, { tag: 'props', col: '#b08a52', bleed: '#7f6233' });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; A(SPHERE, 38.5 + Math.cos(a) * 0.18, TOWN_Y + 1.26, 2.7 + Math.sin(a) * 0.18, { tag: 'smokva', col: '#6a3a5c', bleed: '#43213a', hull: true, orb: 'smokva' }, 0, 0, 0, [0.1, 0.12, 0.1]); }
    {      // two jars of honey, a piece of honeycomb on a board with the dipper over it (the board is no honey: it stays a drawing)
      const MD = { orb: 'med', tag: 'med' }, y = TOWN_Y + 0.957;
      A(HONEY, 38.4, y, 3.95, { tag: 'med', ink: false, hull: true, solid: false, orb: 'med' });
      A(BOARD, 38.4, y, 4.31, { tag: 'props', edge: 40, solid: false }); skip(4);
      blk(CYL12, 38.45, y + 0.15, 3.61, [0.12, 0.3, 0.12], MD); blk(CYL12, 38.45, y + 0.305, 3.61, [0.13, 0.07, 0.13], { tag: 'med' });
      blk(CYL12, 38.3, y + 0.125, 3.92, [0.1, 0.25, 0.1], MD); blk(BOX, 38.4, y + 0.045, 4.31, [0.3, 0.09, 0.3], MD);
    }
    A(CYL12, 38.5, TOWN_Y + 0.98, 5.2, { tag: 'props', col: WHITE[0], bleed: WHITE[1] }, 0, 0, 0, [0.4, 0.04, 0.4]);
    A(LOKUM.geo, 38.5, TOWN_Y + 1.0, 5.2, { tag: 'lokum', ink: false, hull: true, solid: false, orb: 'lokum' }); skip(4);
    for (const [x, y, z, ry] of LOKUM.cubes) blk(BOX, 38.5 + x, TOWN_Y + 1.0 + y, 5.2 + z, LOKUM.size, { orb: 'lokum', tag: 'lokum' }, ry);
  });
  // the fig tree ('smokva') behind the stalls, and a pomegranate tree heavy with fruit ('nar')
  b.object(() => {
    A(CYL, 44, TOWN_Y + 1.4, 8, { tag: 'smokva', col: '#a59e92', bleed: '#7a7468', orb: 'smokva' }, 0, 0, 0.12, [0.32, 2.8, 0.32]);
    for (const [ox, oy, oz, r] of [[0, 3.6, 0, 2.2], [-1.3, 3.0, 0.8, 1.5], [1.2, 3.2, -0.7, 1.6]]) A(ICO, 44 + ox, TOWN_Y + oy, 8 + oz, { tag: 'smokva', col: '#6f9640', bleed: '#4a6b26', hull: true, sway: 0.12 }, 0, 0, 0, [r, r * 0.7, r]);
  });
  b.object(() => {
    A(CYL, 44, TOWN_Y + 1.1, -11, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.22, 2.2, 0.22]);
    A(ICO, 44, TOWN_Y + 2.9, -11, { tag: 'props', col: '#7a9440', bleed: '#55702a', hull: true, sway: 0.12 }, 0, 0, 0, [1.6, 1.3, 1.6]);
    for (const [ox, oy, oz] of [[-0.9, -0.5, 0.9], [0.8, -0.3, 0.9], [0.1, 0.5, 1.2], [1.1, 0.1, -0.6], [-1.0, 0.3, -0.5], [-1.2, 0.1, 0.5], [1.2, 0.5, 0.4], [-0.4, 0.3, 1.2], [0.4, -0.5, -1.1]]) {      // each on the skin of the crown, with its little crown below
      const l = Math.hypot(ox / 1.6, oy / 1.3, oz / 1.6) * 1.05, x = 44 + ox / l, y = TOWN_Y + 2.9 + oy / l, z = -11 + oz / l;
      A(SPHERE, x, y, z, { tag: 'nar', col: '#c42a30', bleed: '#86161c', hull: true }, 0, 0, 0, 0.16); A(CONE4, x, y - 0.155, z, { tag: 'nar', col: '#7a3a24', bleed: '#4e2214', solid: false, ink: false }, 0, 0, 0, [0.05, 0.07, 0.05]);
    }
  });
  const POT = new THREE.LatheGeometry([[0, 0], [0.128, 0], [0.146, 0.035], [0.136, 0.09], [0.1, 0.16], [0.08, 0.205], [0.09, 0.235], [0.118, 0.285], [0.104, 0.285], [0.078, 0.23]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const CUP = new THREE.LatheGeometry([[0, -0.5], [0.64, -0.5], [1, 0.5], [0.87, 0.5], [0.79, 0.1], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 14), BAND = new THREE.CylinderGeometry(0.106, 0.095, 0.05, 14);
  // coffee on a low table by the path: the copper tray ('tepsija'), the pot ('dzezva'), little cups ('fildzan')
  b.object(() => {
    A(CYL12, 34.5, TOWN_Y + 0.3, 13, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.7, 0.6, 0.7]);
    A(TRAY, 34.5, TOWN_Y + 0.615, 13, { tag: 'tepsija', ink: false, hull: true, solid: false, orb: 'tepsija' }); blk(CYL16, 34.5, TOWN_Y + 0.64, 13, [0.82, 0.05, 0.82], { orb: 'tepsija', tag: 'tepsija' });
    const DZ = { tag: 'dzezva', col: '#d08646', bleed: '#985622', orb: 'dzezva' };      // the pot: broad below, a narrow neck, a lip that turns out, and the long handle
    A(POT, 34.3, TOWN_Y + 0.655, 12.85, { ...DZ, edge: 40 }); A(CYL16, 34.3, TOWN_Y + 0.895, 12.85, { ...DZ, col: '#4a2c1a', bleed: '#2b170c', solid: false, ink: false }, 0, 0, 0, [0.084, 0.04, 0.084]);
    A(BAND, 34.3, TOWN_Y + 0.735, 12.85, { ...DZ, col: '#a4602a', bleed: '#6f3a14', solid: false, ink: false }, 0, Math.PI, 0, [1.42, 0.7, 1.42]);
    A(CYL, 34.03, TOWN_Y + 0.95, 12.85, DZ, 0, 0, Math.PI / 2 - 0.35, [0.02, 0.44, 0.02]); A(ICO0, 33.8, TOWN_Y + 1.035, 12.85, { ...DZ, solid: false }, 0, 0, -0.35, [0.045, 0.03, 0.045]);
    for (const [ox, oz] of [[0.32, 13.15], [0.12, 13.38], [0.48, 12.8]]) {      // a little cup without a handle: wider at the top, a painted band, the coffee just below the brim
      const FI = { tag: 'fildzan', orb: 'fildzan' }, blue = ox !== 0.12;
      A(CUP, 34.5 + ox, TOWN_Y + 0.74, oz, { ...FI, col: '#fbf9f2', bleed: '#a9bac4', edge: 40 }, 0, 0, 0, [0.1, 0.15, 0.1]);
      A(BAND, 34.5 + ox, TOWN_Y + 0.755, oz, { ...FI, col: blue ? '#2f6fae' : '#b8352a', bleed: blue ? '#1d4a78' : '#7c1f18', solid: false, ink: false });
      A(CYL12, 34.5 + ox, TOWN_Y + 0.782, oz, { ...FI, col: '#4a2c1a', bleed: '#2b170c', solid: false, ink: false }, 0, 0, 0, [0.08, 0.036, 0.08]);
    }
    for (const [cx, cz] of [[33.2, 13], [35.8, 13]]) box(0.6, 0.4, 0.6, cx, TOWN_Y + 0.2, cz, { tag: 'props', col: '#a5382b', bleed: '#73241a', pat: PAT.kilim, ps: 2 });
  });
  const pigeons = { x: 31, y: TOWN_Y + 0.08, z: -1, fx: 29, fz: -33, fh: 9, count: 8, spread: 2.2, tag: 'golub' };

  // ==================== 6. ZONE 4: THE RESTAURANT TERRACE FACING THE TEKIJA (10 words) ====================
  const TER_Y = TOWN_Y + 0.12;
  b.object(() => {
    const TR = { tag: 'terasa', col: '#a77a4a', bleed: '#7a5530', pat: PAT.planks, ps: 3, orb: 'terasa' };
    box(13.5, 0.3, 22, -19.25, TER_Y - 0.15, -19, TR);
    for (let pz = -29; pz <= -9; pz += 4) A(CYL, -13.2, -0.4, pz, { tag: 'terasa', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.15, 3.6, 0.15]);
    for (let pz = -29.5; pz <= -8.5; pz += 2.1) box(0.12, 0.95, 0.12, -12.75, TER_Y + 0.47, pz, { ...TR, pat: 0 });
    box(0.14, 0.1, 21.2, -12.75, TER_Y + 0.95, -19, { ...TR, pat: 0, wall: true });
  });
  // the vine pergola ('odrina'), its vine ('loza') and the grapes ('grozd')
  const VINE = [];
  b.object(() => {
    const OD = { tag: 'odrina', col: '#6a4a2e', bleed: '#4a321c', orb: 'odrina' };
    for (const px of [-24.5, -19.6, -14.7]) for (const pz of [-28, -19, -10]) box(0.22, 3.3, 0.22, px, TER_Y + 1.65, pz, OD);
    for (const pz of [-28, -19, -10]) box(10.4, 0.2, 0.22, -19.6, TER_Y + 3.35, pz, OD);
    for (const px of [-24.5, -22.05, -19.6, -17.15, -14.7]) box(0.16, 0.16, 18.8, px, TER_Y + 3.5, -19, OD);
  });
  b.object(() => {
    for (let i = 0; i < 24; i++) {
      const lx = -24.4 + (i % 4) * 3.2 + rr(-0.7, 0.7), lz = -27.6 + Math.floor(i / 4) * 3.4 + rr(-0.7, 0.7), ly = TER_Y + 3.7 + rr(0, 0.25); VINE.push([lx, ly, lz]);
      A(ICO, lx, ly, lz, { tag: 'loza', col: i % 3 ? '#8aa040' : '#7d9a3c', bleed: i % 3 ? '#5d7326' : '#56702a', hull: true, sway: 0.08, orb: 'loza' }, R() * 3, 0, 0, [2.5, 0.42, 2.3]);
    }
  });
  b.object(() => {
    for (const [gx, gz] of [[-22.6, -25.5], [-17.4, -24.2], [-21.2, -21.4], [-16.2, -16.6], [-23.4, -14.2], [-18.6, -12.6]]) {
      A(CYL, gx, TER_Y + 3.52, gz, { tag: 'grozd', col: '#6a5a34', bleed: '#463a1e', solid: false }, 0, 0, 0, [0.02, 0.5, 0.02]);      // on its stalk under the vine: rounds of four, three, three and one
      for (let i = 0; i < 11; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3, n = [4, 3, 3, 1][row], a = i * 6.283 / n + row * 0.8, q = [0.145, 0.12, 0.075, 0][row];
        A(ICO, gx + Math.cos(a) * q, TER_Y + 3.24 - row * 0.155, gz + Math.sin(a) * q, { tag: 'grozd', col: i % 3 ? '#5a3270' : '#7a4a8e', bleed: '#2e183a', hull: true, shadow: false, orb: 'grozd' }, a, 0, 0, 0.112 - row * 0.006); }
    }
  });
  // tables ('sto') with plates ('tanjir'), grilled trout ('riba') and lemon ('limun')
  const tables = [[-16.8, -25], [-21.6, -21.5], [-16.8, -17], [-21.6, -13]];
  b.object(() => {
    for (const [tx, tz] of tables) {
      box(1.8, 0.08, 1.1, tx, TER_Y + 0.8, tz, { tag: 'sto', col: '#f3efe6', bleed: '#a9b4bf', orb: 'sto' });
      for (const [lx, lz] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]]) box(0.08, 0.78, 0.08, tx + lx, TER_Y + 0.39, tz + lz, { tag: 'sto', col: WOOD_D[0], bleed: WOOD_D[1], orb: 'sto' });
      for (const cx of [-1.3, 1.3]) {
        box(0.5, 0.06, 0.5, tx + cx, TER_Y + 0.46, tz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
        box(0.06, 0.6, 0.5, tx + cx * 1.2, TER_Y + 0.76, tz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
        for (const [lx, lz] of [[-0.2, -0.2], [0.2, 0.2], [-0.2, 0.2], [0.2, -0.2]]) box(0.05, 0.44, 0.05, tx + cx + lx, TER_Y + 0.22, tz + lz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
      }
    }
  });
  const FINS = new THREE.Shape([[0.022, -0.14], [0.09, -0.29], [0, -0.245], [-0.09, -0.29], [-0.022, -0.14], [-0.045, -0.09], [-0.1, -0.07], [-0.055, 0], [0, 0.1], [0.06, 0.06], [0.108, -0.05], [0.05, -0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
  const FRIED = mergeGeometries([put(ICO, [0.076, 0.042, 0.19], 0, 0, 0), put(new THREE.ExtrudeGeometry(FINS, { depth: 0.012, bevelEnabled: false }), [1, 1, 1], 0, -0.012, 0, Math.PI / 2)]);      // a trout on its side: body, tail and fins
  const CHAR = mergeGeometries([...[-0.07, 0, 0.07].map((z) => put(ICO0, [0.045, 0.009, 0.011], 0, 0.042 - Math.abs(z) * 0.05, z, 0, 0, 0.35)), put(ICO0, [0.013, 0.01, 0.013], 0.012, 0.032, 0.138)]);      // the marks of the grill, and its eye
  b.object(() => {
    for (const g of [FRIED, CHAR]) for (const [tx, tz] of tables) for (const ox of [-0.45, 0.45]) {      // (first the eight fish, then the eight sets of marks: so many pieces apart, marks and fish are shifted alike)
      A(g, tx + ox, TER_Y + 0.905, tz, { tag: 'riba', orb: 'riba', ...(g === FRIED ? { col: '#c48d49', bleed: '#8a5c28', hull: true } : { col: '#5c3a1c', bleed: '#38220f', ink: false, solid: false, shadow: false }) }, 0.4);
    }
    for (const [tx, tz] of tables) for (const ox of [-0.45, 0.45]) {
      // a plate with a blue line round its rim; two slices of lemon on it beside the fish; and in the middle of each table a whole lemon and a cut one
      A(things.PLATE, tx + ox, TER_Y + 0.842, tz, { tag: 'tanjir', edge: 40, jitter: 0.006, solid: false, orb: 'tanjir' }, 0, 0, 0, [1.43, 1.1, 1.43]);
      blk(CYL16, tx + ox, TER_Y + 0.86, tz, [0.3, 0.025, 0.3], { orb: 'tanjir', tag: 'tanjir' });
      A(SLICES2, tx + ox, TER_Y + 0.842, tz, { tag: 'limun', ink: false, hull: true, solid: false, orb: 'limun' });
      blk(HEMI, tx + ox + 0.18, TER_Y + 0.93, tz + 0.1, [0.08, 0.07, 0.08], { orb: 'limun', tag: 'limun' }, 0, Math.PI + 0.6, 0);
      if (ox < 0) { A(LEMONS, tx, TER_Y + 0.842, tz + 0.34, { tag: 'limun', ink: false, hull: true, solid: false, orb: 'limun' }, 0.4, 0, 0, 1.5); blk(BOX, tx + 0.02, TER_Y + 0.91, tz + 0.36, [0.36, 0.14, 0.22], { orb: 'limun', tag: 'limun' }, 0.5); skip(1); } else skip(2);
    }
  });
  // the charcoal grill ('rostilj') at the back of the terrace
  b.object(() => {
    box(1.8, 0.9, 1.0, -24.6, TER_Y + 0.45, -8.6, { tag: 'props', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.9 });
    // the firebox with its grate, the coals in it, and two trout on the grate (they are 'riba': the grill's own picture colours them along with it)
    const RS = { orb: 'rostilj', tag: 'rostilj' }, gy = TER_Y + 0.9;
    A(GRILL, -24.6, gy, -8.6, { tag: 'rostilj', edge: 40, jitter: 0.008, solid: false, orb: 'rostilj' });
    A(EMBERS, -24.6, gy, -8.6, { tag: 'rostilj', ink: false, hull: true, solid: false, orb: 'rostilj' });
    A(tinted([[-0.56, 0.02, 0.5], [-0.14, -0.03, 0.32]].flatMap(([x, z, ry]) => [[lay(FRIED, x, 0.27, z, 1, ry), '#c48d49', '#8a5c28'], [lay(CHAR, x, 0.272, z, 1, ry), '#5c3a1c', '#38220f']])), -24.6, gy, -8.6, { tag: 'riba', hull: true, solid: false }); skip(7);
    blk(BOX, -24.6 - 0.28, gy + 0.115, -8.6, [1.04, 0.23, 0.85], RS); blk(BOX, -24.6 + 0.52, gy + 0.07, -8.6, [0.56, 0.14, 0.85], RS);      // (the grate is higher than the old plate was: the bird stands on it, not in it)
    for (const [x, z, ry] of [[-0.56, 0.02, 0.5], [-0.14, -0.03, 0.32]]) blk(BOX, -24.6 + x, gy + 0.27, -8.6 + z, [0.16, 0.085, 0.46], RS, ry);
  });
  smoke.push(V(-24.6, TER_Y + 1.2, -8.6));
  people.push({ kind: 'trvWaitress', woman: true, scarfChoice: 'no', x: -19.2, y: TER_Y + 0.04, z: -15.2, ry: Math.PI / 2, tag: 'konobarica' });
  // the restaurant house behind the terrace
  b.object(() => {
    box(9, 4.2, 7, -33, TOWN_Y + 2.1, -21, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7 });
    A(hipRoofGeo(10.4, 8.4, 2.6), -33, TOWN_Y + 4.2, -21, { tag: 'town', ...SLAB });
    for (const oz of [-1.8, 1.8]) box(0.2, 1.1, 1.0, -28.45, TOWN_Y + 2.6, -21 + oz, { tag: 'town', col: '#4a3525', solid: false });
    box(0.2, 2.2, 1.2, -28.45, TOWN_Y + 1.1, -21, { tag: 'town', col: '#3d2818', solid: false });
  });

  // the little stone footbridge below the pool, from the terrace side to the stalls
  b.object(() => {
    const FB = { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7 };
    A(archBayGeo(26, TOWN_Y + 1.0, 18, 0.1, TOWN_Y + 0.2, 3.0), 0, -0.6, -4, FB);
    for (const pz of [-5.35, -2.65]) box(26, 0.55, 0.3, 0, TOWN_Y + 0.68, pz, { ...FB, wall: true });
  });

  // ==================== 7. ZONE 5: THE MILLS ON THE MILL RACE (9 words) ====================
  // the mill race ('jaz'): a stone channel along the east bank, fed from the river
  b.object(() => {
    const JZ = { tag: 'jaz', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8, orb: 'jaz' };
    for (const jx of [14.3, 18.7]) box(0.6, 0.9, 34, jx, TOWN_Y + 0.45, 33, JZ);
    box(3.8, 0.1, 34, 16.5, TOWN_Y + 0.6, 33, { tag: 'jaz', col: '#3fa69a', bleed: '#23766c', pat: PAT.water, hatch: 0, ink: false, orb: 'jaz' });
  });
  // the mill ('mlin') straddling the race, the millstone ('zrvanj') by its door
  b.object(() => {
    const ML = { tag: 'mlin', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65, orb: 'mlin' };
    box(5.6, 3.5, 5.4, 16.5, TOWN_Y + 1.75, 30, ML);
    A(hipRoofGeo(6.8, 6.6, 2.0), 16.5, TOWN_Y + 3.5, 30, { tag: 'mlin', ...SLAB, orb: 'mlin' });
    box(0.2, 1.9, 1.1, 19.35, TOWN_Y + 1.45, 30, { tag: 'mlin', col: '#4a3120', solid: false });
    for (const pz of [27.35, 32.65]) box(3.4, 0.5, 0.2, 16.5, TOWN_Y + 0.95, pz, { tag: 'mlin', col: '#2a2724', solid: false });
    A(MILLSTONE, 20.1, TOWN_Y + 0.85, 27.9, { tag: 'zrvanj', edge: 40, jitter: 0.012, solid: false, orb: 'zrvanj' }, 0, 0, Math.PI / 2 - 0.12, [0.85, 0.24, 0.85]); skip(1);
    blk(CYL16, 20.1, TOWN_Y + 0.85, 27.9, [0.85, 0.24, 0.85], { orb: 'zrvanj', tag: 'zrvanj' }, 0, 0, Math.PI / 2 - 0.12);
  });
  // sacks ('vreca') by the door, and flour ('brasno') in an open trough
  b.object(() => {
    for (const [vx, vz, s, open] of [[20.6, 32.0, 1], [21.4, 32.5, 0.9], [20.9, 32.9, 0.95, true]]) {      // two tied round the neck, one open and full of grain
      const ry = R();
      A(open ? SACK_OPEN : SACK, vx, TOWN_Y, vz, { tag: 'vreca', edge: 40, jitter: 0.012, solid: false, orb: 'vreca' }, open ? 2.2 : ry, 0, open ? 0 : (vx - 21) * 0.12, [s, s, 0.85 * s]); skip(2);
      blk(SPHERE, vx, TOWN_Y + 0.42 * s, vz, [0.4 * s, 0.45 * s, 0.34 * s], { orb: 'vreca', tag: 'vreca' }, ry);
    }
    // the trough, hollowed out; the flour in it, heaped up and a little spilt before it; a scoop full of it, two ears of wheat (trough, scoop and ears are coloured only in the flour's own picture, and in the finale)
    const BR = { orb: 'brasno', tag: 'brasno' };
    A(TROUGH, 21.4, TOWN_Y, 36.0, { tag: 'korito', edge: 40, solid: false }); blk(BOX, 21.4, TOWN_Y + 0.25, 36.0, [1.8, 0.5, 0.8], { tag: 'korito' });      // ('korito' is no word: white flour needs the brown wood in its picture, as the moss needs its boulders)
    A(FLOUR, 21.4, TOWN_Y, 36.0, { tag: 'brasno', ink: false, hull: true, solid: false, orb: 'brasno' }); skip(1);
    blk(HEMI, 21.2, TOWN_Y + 0.48, 36.0, [0.62, 0.4, 0.36], BR); blk(HEMI, 21.85, TOWN_Y + 0.48, 36.02, [0.4, 0.25, 0.34], BR, 1);
    A(SCOOP, 21.4, TOWN_Y, 36.0, { tag: 'korito', ink: false, hull: true, solid: false });
  });
  people.push({ kind: 'jajMiller', x: 22.6, y: TOWN_Y + 0.04, z: 30.2, ry: -Math.PI / 2, tag: 'mlinar' });
  // the donkey ('magarac') that brings the grain
  b.object(() => {
    const mx = 25.4, mz = 33.5;
    A(beast('donkey'), mx, TOWN_Y, mz, { tag: 'magarac', orb: 'magarac', hull: true }, 0, 0, 0, 1.1);
    A(LOAD, mx, TOWN_Y, mz, { tag: 'magarac', edge: 40, jitter: 0.01, solid: false, orb: 'magarac' }); skip(1);      // a sack of grain on either flank
    for (const s of [-1, 1]) blk(BOX, mx + s * 0.4, TOWN_Y + 1.05, mz, [0.24, 0.5, 0.6], { orb: 'magarac', tag: 'magarac' });
  });
  // the stamping mill ('stupa'): a wooden frame over the race with two heavy hammers, and the wool ('vuna') beside it
  const stupaG = new THREE.Group(); stupaG.position.set(16.5, TOWN_Y, 44.5); scene.add(stupaG);
  b.object(() => {
    const ST = { orb: 'stupa', tag: 'stupa' };
    A(STUPA_FRAME, 16.5, TOWN_Y, 44.5, { tag: 'stupa', edge: 40, solid: false, orb: 'stupa' }); skip(5);
    for (const dx of [-2.0, 2.0]) for (const dz of [-1.4, 1.4]) blk(BOX, 16.5 + dx, TOWN_Y + 1.5, 44.5 + dz, [0.24, 3.0, 0.24], ST);
    for (const dz of [-1.4, 1.4]) blk(BOX, 16.5, TOWN_Y + 3.0, 44.5 + dz, [4.3, 0.24, 0.24], ST);
    box(4.4, 0.18, 3.2, 16.5, TOWN_Y + 3.2, 44.5, { tag: 'stupa', ...SLAB, orb: 'stupa' }, 0, 0, 0.12); skip(1);
    blk(BOX, 16.5, TOWN_Y + 0.9, 44.8, [3.4, 0.7, 1.4], ST);      // the trough (now 0.3 further south, so that the hammers fall into it)
    blk(CYL16, 16.5, TOWN_Y + 1.65, 42.1, [1.25, 1.24, 1.25], { wall: true, tag: 'stupa' }, 0, 0, Math.PI / 2);      // the wheel: it turns, nobody sits on it
    for (const s of [-1, 1]) blk(BOX, 16.5 + s * 2.2, TOWN_Y + 1.3, 42.1, [0.4, 0.8, 0.4], { wall: true, tag: 'stupa' });
  });
  const hammers = [];
  for (const hx of [-0.8, 0.8]) {
    const arm = new THREE.Group(); arm.position.set(hx, 2.4, -1.2); stupaG.add(arm);
    dynMesh(MALLET, 'stupa', '#ffffff', '#ffffff', arm, 0, 0, 0, 1, 1.1);
    hammers.push({ g: arm, phase: hx > 0 ? Math.PI : 0 });
  }
  // the water wheel in the race that drives them: an undershot wheel, its shaft in two blocks on the race's walls
  const wheelG = new THREE.Group(); wheelG.position.set(0, 1.65, -2.4); stupaG.add(wheelG);
  dynMesh(WHEEL, 'stupa', '#ffffff', '#ffffff', wheelG, 0, 0, 0, 1, 1.1);
  b.object(() => {
    // a heap of curly fleece, and three balls of yarn where the roll of cloth lay
    const VN = { orb: 'vuna', tag: 'vuna' };
    A(FLEECE, 21.0, TOWN_Y, 44.0, { tag: 'vuna', ink: false, hull: true, solid: false, orb: 'vuna' }); skip(4);
    for (const [ox, oz, r] of FLEECE_AT) blk(ICO, 21.0 + ox, TOWN_Y + r * 0.58, 44.0 + oz, [r, r * 0.7, r], VN, R() * 3);
    A(YARN, 21.0, TOWN_Y, 44.0, { tag: 'vuna', ink: false, hull: true, solid: false, orb: 'vuna' });
    blk(CYL12, 21.6, TOWN_Y + 0.25, 45.6, [0.25, 1.2, 0.25], VN, 0.3, 0, Math.PI / 2); blk(SPHERE, 21.86, TOWN_Y + 0.2, 46.05, 0.2, VN);
  });

  // ==================== 8. ZONE 6: THE VELAGIĆ HOUSE AND THE KARAĐOZ-BEG BRIDGE (9 words) ====================
  const VX0 = -46, VX1 = -20, VZ0 = 30, VZ1 = 56;      // the walled compound on the west bank
  b.object(() => {
    const OG = { tag: 'ograda', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.6, wall: true, orb: 'ograda' };
    box(VX1 - VX0, 3.0, 0.7, (VX0 + VX1) / 2, TOWN_Y + 1.5, VZ0, OG);
    box(VX1 - VX0, 3.0, 0.7, (VX0 + VX1) / 2, TOWN_Y + 1.5, VZ1, OG);
    box(0.7, 3.0, VZ1 - VZ0, VX0, TOWN_Y + 1.5, (VZ0 + VZ1) / 2, OG);
    box(0.7, 3.0, 11.2, VX1, TOWN_Y + 1.5, VZ0 + 5.6, OG);
    box(0.7, 3.0, 11.2, VX1, TOWN_Y + 1.5, VZ1 - 5.6, OG);
  });
  // the gate ('kapija') with its own little stone-slab roof
  b.object(() => {
    const KP = { tag: 'kapija', col: '#6b4628', bleed: '#4a2f18', pat: PAT.planks, ps: 2.4, orb: 'kapija' };
    for (const s of [-1, 1]) box(0.16, 2.5, 1.7, VX1 + 0.05, TOWN_Y + 1.25, 43 + s * 0.87, KP);
    for (const s of [-1, 1]) box(0.9, 3.6, 0.9, VX1, TOWN_Y + 1.8, 43 + s * 2.2, { tag: 'kapija', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8, orb: 'kapija' });
    A(hipRoofGeo(2.4, 6.2, 1.2), VX1, TOWN_Y + 3.6, 43, { tag: 'kapija', ...SLAB, orb: 'kapija' });
  });
  // the courtyard ('avlija'), paved
  box(VX1 - VX0 - 0.8, 0.07, VZ1 - VZ0 - 0.8, (VX0 + VX1) / 2, TOWN_Y + 0.04, (VZ0 + VZ1) / 2, { tag: 'avlija', col: '#d8cfba', bleed: '#b3a991', pat: PAT.cobble, ps: 0.6, orb: 'avlija', solid: false });
  b.block(BOX, mat4((VX0 + VX1) / 2, TOWN_Y + 0.04, (VZ0 + VZ1) / 2, 0, 0, 0, [VX1 - VX0 - 0.8, 0.07, VZ1 - VZ0 - 0.8]), { tag: 'riverbank' });      // (the bird stands on the paving, not in it)
  // the house: stone ground floor, whitewashed upper floor; stone-slab roofs ('ploce') and the chimney ('dimnjak')
  b.object(() => {
    box(12, 3.0, 7.4, -36, TOWN_Y + 1.5, 50.5, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 });
    box(12.6, 3.0, 8.0, -36, TOWN_Y + 4.5, 50.5, { tag: 'town', col: WHITE[0], bleed: WHITE[1] });
    for (const ox of [-4, -1.3, 1.4, 4.1]) box(0.95, 1.2, 0.2, -36 + ox, TOWN_Y + 4.6, 46.45, { tag: 'town', col: '#4a3525', solid: false });
    box(1.2, 2.2, 0.2, -36, TOWN_Y + 1.1, 46.75, { tag: 'town', col: '#3d2818', solid: false });
    box(6.5, 3.0, 5.2, -40.5, TOWN_Y + 1.5, 35, { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 });
    box(1.0, 1.9, 0.2, -38.5, TOWN_Y + 0.95, 37.65, { tag: 'town', col: '#3d2818', solid: false });
  });
  b.object(() => {
    const PL = { tag: 'ploce', ...SLAB, orb: 'ploce' };
    A(hipRoofGeo(14.4, 9.8, 3.4), -36, TOWN_Y + 6.0, 50.5, PL);
    A(hipRoofGeo(8.0, 6.6, 2.2), -40.5, TOWN_Y + 3.0, 35, PL);
  });
  b.object(() => {
    const DM = { tag: 'dimnjak', col: '#c8bfae', bleed: '#9b927f', pat: PAT.blocks, ps: 1.0, orb: 'dimnjak' };
    box(0.9, 2.2, 0.9, -32.5, TOWN_Y + 8.4, 51.5, DM);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.16, 0.44, 0.16, -32.5 + sx * 0.34, TOWN_Y + 9.69, 51.5 + sz * 0.34, DM);      // (the smoke leaves between four little posts)
    box(1.3, 0.14, 1.3, -32.5, TOWN_Y + 9.95, 51.5, { tag: 'dimnjak', ...SLAB, orb: 'dimnjak' });
  });
  smoke.push(V(-32.5, TOWN_Y + 10.2, 51.5));
  // the well ('bunar') in the courtyard
  b.object(() => {
    const BN = { tag: 'bunar', col: '#d4ccbb', bleed: '#a99f8b', pat: PAT.blocks, ps: 1.1, orb: 'bunar' };
    A(CYL16, -29.5, TOWN_Y + 0.45, 42, BN, 0, 0, 0, [0.95, 0.9, 0.95]);
    A(CYL16, -29.5, TOWN_Y + 0.92, 42, { tag: 'bunar', col: '#2a3a3c', bleed: '#18232a', solid: false }, 0, 0, 0, [0.75, 0.04, 0.75]);
    for (const s of [-1, 1]) box(0.14, 1.6, 0.14, -29.5 + s * 0.9, TOWN_Y + 1.6, 42, { tag: 'bunar', col: WOOD_D[0], bleed: WOOD_D[1], orb: 'bunar' });
    A(CYL, -29.5, TOWN_Y + 2.3, 42, { tag: 'bunar', col: WOOD_W[0], bleed: WOOD_W[1], orb: 'bunar' }, 0, 0, Math.PI / 2, [0.08, 2.0, 0.08]);
    A(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 10), -29.5, TOWN_Y + 1.5, 42, { tag: 'bunar', col: '#7a6a52', bleed: '#544735', orb: 'bunar' });
    const RO = { tag: 'bunar', col: '#c9b48a', bleed: '#94805a', solid: false };      // the rope: wound round the beam, down to the bucket's handle
    A(CYL, -29.5, TOWN_Y + 2.3, 42, RO, 0, 0, Math.PI / 2, [0.115, 0.34, 0.115]); A(CYL, -29.5, TOWN_Y + 2.04, 42.1, RO, 0, 0.13, 0, [0.022, 0.5, 0.022]);
    A(new THREE.TorusGeometry(0.17, 0.015, 4, 10, Math.PI), -29.5, TOWN_Y + 1.63, 42, { ...RO, col: '#4a4d52', ink: false }); box(0.05, 0.4, 0.05, -28.42, TOWN_Y + 2.14, 42, { tag: 'bunar', col: WOOD_D[0], bleed: WOOD_D[1], solid: false });
  });
  // the mulberry ('dud') shading the courtyard; cypresses ('cempres') outside the wall
  b.object(() => {
    A(CYL, -25.5, TOWN_Y + 1.8, 51, { tag: 'dud', col: '#6b5340', bleed: '#4a3829', orb: 'dud' }, 0, 0, -0.1, [0.4, 3.6, 0.4]);
    for (const [ox, oy, oz, r] of [[0, 4.6, 0, 2.6], [-1.6, 4.0, 0.9, 1.8], [1.5, 4.2, -0.8, 1.9]]) A(ICO, -25.5 + ox, TOWN_Y + oy, 51 + oz, { tag: 'dud', col: '#5f8f3c', bleed: '#3f6526', hull: true, sway: 0.12, orb: 'dud' }, 0, 0, 0, [r, r * 0.72, r]);
  });
  b.object(() => {
    for (const [cx, cz, s] of [[-16.5, 30.5, 1.1], [-16.5, 55.5, 1.0], [-49, 59, 1.15]]) {
      A(CYL, cx, TOWN_Y + 0.6 * s, cz, { tag: 'cempres', col: WOOD_D[0], bleed: WOOD_D[1], orb: 'cempres' }, 0, 0, 0, [0.2, 1.2 * s, 0.2]);
      A(CYPRESS, cx, TOWN_Y + 4.6 * s, cz, { tag: 'cempres', col: '#2f5a36', bleed: '#1c3b22', hull: true, sway: 0.06, solid: false, orb: 'cempres' }, cx, 0, 0, [0.95 * s, 4.2 * s, 0.95 * s]);      // (a flame, not an egg)
      blk(SPHERE, cx, TOWN_Y + 4.6 * s, cz, [0.95 * s, 4.2 * s, 0.95 * s], { orb: 'cempres', tag: 'cempres' });
    }
  });

  // The Karađoz-beg bridge ('most'): five arches over the Buna, a little humped
  const MZ = 86;
  b.object(() => {
    const MS = { tag: 'most', col: '#ddd4c0', bleed: '#b5aa92', pat: PAT.blocks, ps: 0.65, pool: 0.85, orb: 'most' };
    const bay = archBayGeo(4.8, BRIDGE_Y, 3.7, 1.0, 3.3, 4.2);
    for (const cx of [-9.6, -4.8, 0, 4.8, 9.6]) A(bay, cx, 0, MZ, MS);
    // cutwaters on the upstream side (-z) of the four piers
    for (const px of [-7.2, -2.4, 2.4, 7.2]) {
      box(1.1, 2.4, 1.1, px, 0.9, MZ - 2.4, MS, Math.PI / 4);
      A(CONE4, px, 2.6, MZ - 2.4, { tag: 'most', col: '#e6ddca', bleed: '#bdb29b' }, 0, 0, 0, [0.82, 1.0, 0.82]);
    }
    box(25.4, 0.3, 4.4, 0, BRIDGE_Y + 0.15, MZ, { tag: 'most', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.cobble, ps: 0.7, orb: 'most' });
    for (const pz of [-2.05, 2.05]) box(25.4, 0.8, 0.3, 0, BRIDGE_Y + 0.7, MZ + pz, { ...MS, wall: true });
    // ramps down to the banks
    for (const s of [-1, 1]) box(7.6, 2.0, 4.2, s * 15.8, TOWN_Y + 0.55, MZ, { tag: 'most', col: '#ddd4c0', bleed: '#b5aa92', pat: PAT.blocks, ps: 0.7, orb: 'most' }, 0, 0, -s * 0.34);
  });

  // ==================== 9. ZONE 7: THE KARST, THE PATH, THE WILDLIFE AND STJEPAN GRAD (9 words) ====================
  // The path ('staza'): stone steps zigzagging up the karst slope to the fortress
  b.object(() => {
    const SZ = { tag: 'staza', col: '#ddd5c3', bleed: '#b4aa95', pat: PAT.cobble, ps: 0.8, orb: 'staza' };
    const pts = [[-67, -37], [-99, -58], [-69, -82], [-99, -104], [-70, -122]];
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2.2);
      for (let i = 0; i < n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = rampY(z);
        box(3.4, 1.6, 2.6, x, y - 0.7, z, SZ, Math.atan2(x1 - x0, z1 - z0));
      }
    }
  });
  // scattered boulders on the slope
  b.object(() => {
    for (let i = 0; i < 60; i++) {
      const x = rr(-104, -64), z = rr(-122, -38), r = rr(0.6, 1.8);
      if (i % 3 === 0) A(ICO, x, rampY(z) + 0.3, z, { tag: 'hills', col: '#7f8d4c', bleed: '#5c6634', hull: true, sway: 0.05 }, 0, 0, 0, [r, r * 0.55, r]);
      else A(ICO0, x, rampY(z) + r * 0.25, z, { tag: 'kamenjar', col: '#cbc4b3', bleed: '#9b9483', hull: true, orb: 'kamenjar' }, R() * 6, 0, 0, [r, r * 0.6, r * 0.9]);
    }
  });

  // On the plateau, east of the fortress: the rocky ground ('kamenjar'), sage ('zalfija'), immortelle ('smilje') and a tortoise ('kornjaca')
  b.object(() => {
    const KM = { tag: 'kamenjar', col: '#c3bca9', bleed: '#958e7b', pat: PAT.cobble, ps: 0.35, orb: 'kamenjar' };
    box(26, 0.3, 18, 34, CLIFF_Y + 0.12, -70, KM);
    for (let i = 0; i < 16; i++) {
      const x = rr(23, 45), z = rr(-78, -62), r = rr(0.5, 1.3);
      if (Math.hypot(x - 30, z + 66) < 2.5 || Math.hypot(x - 24, z + 63) < 2.2 || Math.hypot(x - 37, z + 64) < 2.2) continue;
      A(ICO0, x, CLIFF_Y + r * 0.3, z, { ...KM, pat: 0, hull: true }, R() * 6, 0, 0, [r, r * 0.55, r * 0.85]);
    }
  });
  // (a herb: stems that lean out of one root, narrow leaves at their feet and a flower on every tip)
  const TIPS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i * 2.4, 0.1 + 0.2 * Math.sqrt(i)]), BEAD = new THREE.SphereGeometry(1, 6, 4), lean = (g, a, t) => g.rotateZ(-t).rotateY(-a);
  const GREEN = mergeGeometries([...TIPS.map(([a, t]) => lean(put(new THREE.CylinderGeometry(0.012, 0.02, 1, 4, 1, true), [1, 1, 1], 0, 0.5, 0), a, t)), ...Array.from({ length: 14 }, (_, i) => lean(put(ICO0, [0.05, 0.27, 0.11], 0, 0.25, 0), i * 2.4 + 1, 0.35 + 0.055 * i))]);
  const heads = (s, y) => mergeGeometries(TIPS.map(([a, t]) => lean(put(BEAD, s, 0, y, 0), a, t)));
  for (const [t, L, spots, leaf, leaf2, col, bleed, g] of [
    ['zalfija', 1.36, [[23.5, -62.5, 0.7], [25, -63.6, 0.6], [22.6, -64.0, 0.55]], '#9fae9c', '#6f806d', '#8a62b0', '#5e3f80', heads([0.06, 0.2, 0.06], 1.08)],
    ['smilje', 1.0, [[36.5, -63.8, 0.8], [37.8, -64.8, 0.7], [36.2, -65.2, 0.65]], '#a8ab8a', '#7a7d5f', '#f0c52c', '#c49a12', heads([0.13, 0.07, 0.13], 1.0)],
  ]) b.object(() => {
    for (const [sx, sz, r] of spots) {
      const at = [sx, CLIFF_Y + 0.24, sz], size = [r * L, r * L, r * L], turn = sx * 3;
      A(GREEN, ...at, { tag: t, col: leaf, bleed: leaf2, hull: true, sway: 0.05, orb: t }, turn, 0, 0, size);
      A(g, ...at, { tag: t, col, bleed, hull: true, sway: 0.05, orb: t }, turn, 0, 0, size);
    }
  });
  const tortoise = new THREE.Group(); tortoise.position.set(30, CLIFF_Y + 0.27, -66); scene.add(tortoise);
  {
    moving('turtle', { land: true }, 'kornjaca', tortoise, 1.15);
  }

  // The falcon ('sokol') on a ledge high on the cliff west of the cave
  const LEDGE = V(-22, 30, cliffZ(-22) + 1.0);
  b.object(() => {
    A(CYL16, LEDGE.x, LEDGE.y - 0.3, LEDGE.z - 0.6, { tag: 'stijena', col: '#d3cbba', bleed: '#a39a86', hull: true, orb: 'stijena' }, 0.2, 0, 0, [2.4, 0.6, 2.0]);
  });
  {
    const g = new THREE.Group(); g.position.set(LEDGE.x + 0.6, LEDGE.y, LEDGE.z + 0.4); scene.add(g);
    moving('raptor', { kind: 'falcon' }, 'sokol', g, 1.2);
    birds.push({ g, ry: 0.3, phase: 0.4 });
  }

  // Swallows ('lasta'): mud nests under an overhang on the cliff east of the cave, and the birds darting along the rock
  const NEST = V(30, 13, cliffZ(30) + 0.4);
  b.object(() => {
    A(CYL16, NEST.x, NEST.y + 1.15, NEST.z - 0.4, { tag: 'stijena', col: '#d3cbba', bleed: '#a39a86', hull: true, orb: 'stijena' }, 0.1, 0, 0, [3.6, 0.6, 2.2]);
    for (const ox of [-2.0, -0.7, 0.6, 1.9]) A(HEMI, NEST.x + ox, NEST.y + 0.86, NEST.z + 0.05, { tag: 'lasta', col: '#8a6d4c', bleed: '#5f4a31', hull: true, orb: 'lasta' }, 0, Math.PI, 0, [0.42, 0.42, 0.36]);
  });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); scene.add(g);
    const wings = winging('swallow', {}, 'lasta', g, 1.35);
    // (they circle above the tekija's roof, some metres out from the rock; three of them wait at the nests in the sketch: two on the wing, one clinging to its nest)
    swallows.push({ g, wings, cx: 6 + i * 4.5, cy: 18.5 + (i % 3) * 3.5, r: 9 + (i % 2) * 4, speed: 0.55 + (i % 3) * 0.12, phase: i * 1.7, perch: [
      [NEST.x - 2.2, NEST.y + 0.35, NEST.z + 2.6, 1.2, 0.55, 0.25], [NEST.x + 2.3, NEST.y + 0.9, NEST.z + 2.2, -1.1, -0.6, 0.35], [NEST.x + 0.6, NEST.y + 0.78, NEST.z + 0.62, Math.PI, 0, 1.25]][i] });
  }

  // Stjepan grad ('tvrdjava'): ruined walls and the keep on the hill above the cliff; the lone tower ('kula') at the cliff edge
  b.object(() => {
    const TV = { tag: 'tvrdjava', col: '#d6ccb4', bleed: '#ada188', pat: PAT.blocks, ps: 0.6, pool: 0.85, orb: 'tvrdjava' };
    const ring = [[-42, -72], [-12, -66], [2, -80], [-2, -106], [-28, -114], [-48, -96]];
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length], len = Math.hypot(x1 - x0, z1 - z0), h = [6.5, 5.0, 7.0, 5.5, 6.0, 4.6][i];
      if (i === 4) {      // a breach in the south-west wall
        box(len * 0.4, h, 2.2, x0 + (x1 - x0) * 0.2, CLIFF_Y + h / 2, z0 + (z1 - z0) * 0.2, TV, -Math.atan2(z1 - z0, x1 - x0));
        box(len * 0.4, h * 0.7, 2.2, x0 + (x1 - x0) * 0.8, CLIFF_Y + h * 0.35, z0 + (z1 - z0) * 0.8, TV, -Math.atan2(z1 - z0, x1 - x0));
      } else box(len + 1.6, h, 2.2, (x0 + x1) / 2, CLIFF_Y + h / 2, (z0 + z1) / 2, TV, -Math.atan2(z1 - z0, x1 - x0));
      box(3.6, h + 2.2, 3.6, x0, CLIFF_Y + (h + 2.2) / 2, z0, TV);
    }
    box(9, 13, 9, -22, CLIFF_Y + 6.5, -92, TV);
    box(4.5, 3.5, 9, -24.2, CLIFF_Y + 14.75, -92, TV);
    box(2.2, 3.4, 0.4, -22, CLIFF_Y + 1.7, -87.4, { tag: 'tvrdjava', col: '#3d3833', solid: false });
  });
  b.object(() => {
    const KL = { tag: 'kula', col: '#d0c6ae', bleed: '#a69a80', pat: PAT.blocks, ps: 0.6, orb: 'kula' };
    A(CYL16, 12, CLIFF_Y + 4.5, -55.5, KL, 0, 0, 0, [3.0, 9, 3.0]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; if (i === 2) continue; box(1.1, 1.3, 0.9, 12 + Math.cos(a) * 2.6, CLIFF_Y + 9.65, -55.5 + Math.sin(a) * 2.6, KL, -a); }
    box(0.9, 1.6, 0.3, 12, CLIFF_Y + 5.5, -52.45, { tag: 'kula', col: '#3d3833', solid: false });
  });

  // ==================== 10. HOUSES, TREES AND PEOPLE OF THE VILLAGE ====================
  for (const [hx, hz, w, d, h, ry] of [
    [58, -6, 7.0, 5.6, 3.2, 0.1], [62, 18, 6.6, 5.4, 3.0, -0.08], [54, 56, 7.2, 5.8, 3.1, 0.15], [64, 38, 6.4, 5.2, 2.9, 0],
    [-56, -8, 6.8, 5.6, 3.0, -0.1], [-60, 12, 7.0, 5.6, 3.2, 0.05], [-58, 74, 6.6, 5.4, 3.0, 0.12], [-30, 74, 6.4, 5.2, 2.9, -0.06],
  ]) {
    b.object(() => {
      const s = hx > 0 ? -1 : 1, DARK = { tag: 'town', col: '#4a3525', solid: false, hull: true }, ST = { tag: 'town', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7 };
      b.push(mat4(hx, TOWN_Y, hz, ry));
      box(w, 1.4, d, 0, 0.7, 0, ST); box(w + 0.3, h, d + 0.3, 0, 1.4 + h / 2, 0, { tag: 'town', col: WHITE[0], bleed: WHITE[1] });
      A(hipRoofGeo(w + 1.2, d + 1.2, 2.6), 0, 1.4 + h, 0, { tag: 'town', ...SLAB });
      box(0.7, 1.9, 0.7, -s * 1.3, 1.4 + h + 2.1, 0.5, { ...ST, hull: true });      // a chimney
      for (const oz of [-1.5, 1.5]) box(0.18, 1.1, 0.9, s * (w / 2 + 0.17), 2.9, oz, DARK);      // door and windows on the side facing the river, two more windows to the south
      box(0.34, 2.1, 1.0, s * (w / 2 + 0.1), 1.05, 0, DARK);
      for (const ox of [-1.5, 1.5]) box(0.9, 1.1, 0.18, ox, 2.9, d / 2 + 0.17, DARK);
      b.pop();
    });
  }
  const trees = [
    // willows and poplars along the Buna below the bridge, figs and pomegranates in the gardens, cypresses and pines
    [-17, TOWN_Y, 10, 1.1, '#7aa045', '#52702a', 'riverbank', 'round'], [17, TOWN_Y, 60, 1.1, '#6f9a40', '#4a6b26', 'riverbank', 'round'],
    [-17, TOWN_Y, 68, 1.15, '#86a84a', '#5c7830', 'riverbank', 'round'], [17, TOWN_Y, 100, 1.2, '#6a943e', '#476a26', 'riverbank', 'round'],
    [-17, TOWN_Y, 104, 1.1, '#7ea446', '#56722c', 'riverbank', 'round'], [48, TOWN_Y, 24, 1.0, '#7e9a42', '#56702a', 'riverbank', 'round'],
    [-48, TOWN_Y, 0, 1.0, '#829c44', '#5a722b', 'riverbank', 'round'], [52, TOWN_Y, -20, 1.0, '#2f5a36', '#1c3b22', 'riverbank', 'cypress'],
    [-44, TOWN_Y, -30, 1.1, '#2f5a36', '#1c3b22', 'riverbank', 'cypress'], [70, TOWN_Y, 0, 1.15, '#2f5a36', '#1c3b22', 'riverbank', 'cypress'],
    [-68, TOWN_Y, 40, 1.1, '#2f5a36', '#1c3b22', 'riverbank', 'cypress'], [36, TOWN_Y, 70, 1.2, '#729c42', '#4d6e28', 'riverbank', 'round'],
    [-40, TOWN_Y, 88, 1.15, '#80a245', '#57742b', 'riverbank', 'round'], [74, TOWN_Y, 50, 1.2, '#3f6438', '#273f22', 'riverbank', 'pine'],
    [-74, TOWN_Y, -12, 1.2, '#3f6438', '#273f22', 'riverbank', 'pine'],
    // up on the plateau, between the fortress and the cliff edge
    [-4, CLIFF_Y, -62, 1.0, '#3f6438', '#273f22', 'hills', 'pine'], [48, CLIFF_Y, -58, 1.05, '#7f8f46', '#58662c', 'hills', 'round'],
    [56, CLIFF_Y, -82, 1.1, '#3f6438', '#273f22', 'hills', 'pine'], [-52, CLIFF_Y, -70, 1.0, '#3f6438', '#273f22', 'hills', 'pine'],
  ];
  for (const [tx, ty, tz, s, c1, c2, tg, kind] of trees) {
    b.object(() => {
      if (kind === 'cypress') {
        A(CYL, tx, ty + 0.6 * s, tz, { tag: tg, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.22, 1.2 * s, 0.22]);
        A(SPHERE, tx, ty + 5.0 * s, tz, { tag: tg, col: c1, bleed: c2, hull: true, sway: 0.06 }, 0, 0, 0, [1.0 * s, 4.6 * s, 1.0 * s]);
      } else if (kind === 'pine') {
        A(CYL, tx, ty + 1.8 * s, tz, { tag: tg, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.26 * s, 3.6 * s, 0.26 * s]);
        for (const [y, r] of [[3.2, 2.2], [4.6, 1.7], [5.8, 1.1]]) A(CONE8, tx, ty + y * s, tz, { tag: tg, col: c1, bleed: c2, hull: true, sway: 0.08 }, 0, 0, 0, [r * s, 1.9 * s, r * s]);
      } else {
        A(CYL, tx, ty + 2.0 * s, tz, { tag: tg, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.28 * s, 4.0 * s, 0.28 * s]);
        A(ICO, tx, ty + 4.6 * s, tz, { tag: tg, col: c1, bleed: c2, hull: true, sway: 0.14 }, 0, 0, 0, [2.1 * s, 1.8 * s, 2.1 * s]);
      }
    });
  }
  // visitors: on the path to the Tekija (the women in borrowed headscarves), taking photos, and crossing the bridges
  people.push({ kind: 'walk', x: 30.5, y: TOWN_Y + 0.04, z: 26, to: [30.5, -12], speed: 0.9, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'walk', x: 27.5, y: TOWN_Y + 0.04, z: -12, to: [27.5, 24], speed: 1.0, tag: 'passerby' });
  people.push({ kind: 'photo', x: -14.6, y: TER_Y + 0.04, z: -28.6, ry: Math.PI * 0.82, tag: 'passerby', woman: true, scarfChoice: 'no' });
  people.push({ kind: 'walk', x: -10, y: TOWN_Y + 0.44, z: -4.0, to: [10, -4.1], speed: 0.8, tag: 'passerby' });
  people.push({ kind: 'walk', x: 8, y: BRIDGE_Y + 0.34, z: MZ - 0.5, to: [-8, MZ - 0.5], speed: 0.85, tag: 'passerby', woman: true });
  people.push({ kind: 'chat', x: 27.6, y: TOWN_Y + 0.04, z: -20.4, ry: 0.6, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'chat', x: 28.6, y: TOWN_Y + 0.04, z: -19.6, ry: -2.4, tag: 'passerby' });

  // ==================== 11. ALL 69 ORBS ====================
  // Zone 1: Vrelo Bune (10)
  orbs.push({
    id: 'vrelo', focus: V(0, 0, -34), size: 26, tags: ['vrelo'], shot: 'combo',
    at: V(0, 2.4, -24), stage: 0,
    swim: { p: [0, 0, -24], r: 9.0 },
    view: { from: [-9, 6.4, -13], to: [-6, 6, -15], look: [0.5, 2.6, -46] }, also: ['pecina', 'pjena'],      // (a spring: the water comes out of the rock)
    wideView: { from: [-20, 20, 8], to: [20, 20, 8], look: [0, 2, -40], lookTo: [0, 4, -40] },
  });
  orb('pecina', [0, 6, -47], 20, ['pecina'], 'combo', 0.6, {
    at: V(-2, 3.2, -41), swim: { p: [-2, 0, -41], r: 3.5 },
    view: { from: [-10, 6, -24], to: [10, 6, -24], look: [0, 6, -50] },
    wideView: { from: [-18, 14, -10], to: [18, 14, -10], look: [0, 7, -50], lookTo: [0, 7, -50] },
  });
  orb('stijena', [0, 32, -46], 70, ['stijena'], 'combo', 3, {
    at: V(-30, 4.6, -26), near: { p: [-30, TOWN_Y, -26], r: 6.0 },
    view: { from: [-62, 12, 24], to: [-44, 16, 30], look: [2, 30, -46] },
    wideView: { from: [-50, 40, 40], to: [50, 40, 40], look: [0, 30, -46], lookTo: [0, 30, -46] },
  });
  orb('camac', [-7.5, 0.4, -31.5], 4.0, ['camac'], 'close', 1.0, { at: V(-11, 2.6, -29), swim: { p: [-11, 0, -29], r: 3.0 }, view: { from: [-3.2, 3.0, -25.4], to: [-4.0, 2.8, -25.9], look: [-7.4, 0.45, -31.4] } });
  orb('veslo', [-19.6, TOWN_Y + 1.1, -35.17], 2.2, ['veslo'], 'close', TOWN_Y + 1.6, { near: { p: [-21.8, TOWN_Y - 0.12, -36.5], r: 2.2 }, view: { from: [-21.6, TOWN_Y + 3.0, -29.4], to: [-20.6, TOWN_Y + 1.9, -30.6], look: [-19.5, TOWN_Y + 1.32, -35.17] } });
  orb('camdzija', [-7.5, 1.0, -31.5], 2.6, ['camdzija'], 'close', 2.0, { at: V(-5.5, 2.6, -35), swim: { p: [-5.5, 0, -35], r: 2.8 }, view: { from: [-3.4, 2.4, -27.2], to: [-4.1, 2.25, -26.9], look: [-7.4, 0.95, -31.4] }, also: ['camac'] });
  orb('pastrmka', [4, 0.1, -33], 3.5, ['pastrmka'], 'close', 0.8, { at: V(6, 2.2, -30), swim: { p: [6, 0, -30], r: 4.0 }, view: { from: [7.4, 1.5, -31.8], to: [7.2, 1.3, -33.8], look: [4, 0.2, -33] } });      // (one of them from its side, whole from the first second)
  orb('mahovina', [16, 1.4, -43.6], 3.0, ['mahovina'], 'close', 2.4, { near: { p: [16, 2.1, -43.6], r: 2.0 }, also: ['gromade'] });
  orb('pjena', [0, 0.1, -44.5], 9, ['pjena'], 'close', 0.5, {
    at: V(7, 2.3, -41), swim: { p: [7, 0, -41], r: 3.0 },
    view: { from: [-8, 4.5, -33], to: [6, 4.5, -33], look: [0, 0.2, -44.5] }, also: ['vrelo'],      // (white froth is seen only on its water)
  });
  orb('golub', [31, TOWN_Y + 0.2, -1], 4, ['golub'], 'close', TOWN_Y + 0.6, { near: { p: [30, TOWN_Y, -1], r: 2.0 } });

  // Zone 2: the Tekija (12)
  orb('tekija', [TX, TOWN_Y + 4, TZ], 20, ['tekija'], 'combo', TOWN_Y + 12.6, {
    view: { from: [8, 9, -6], to: [16, 10, 2], look: [TX, TOWN_Y + 4.5, TZ] },
    wideView: { from: [-14, 14, 0], to: [-4, 18, 10], look: [TX, TOWN_Y + 5, TZ], lookTo: [TX, TOWN_Y + 5, TZ] },
  });
  orb('doksat', [DX, TOWN_Y + 5.2, TZ + 1], 5, ['doksat'], 'close', TOWN_Y + 7.2, {
    at: V(DX - 0.6, TOWN_Y + 8.6, TZ + 1), near: { p: [DX - 0.5, TOWN_Y + 6.88, TZ + 1], r: 1.6 },
    view: { from: [11.4, 2.8, -20.8], to: [12.0, 2.8, -21.8], look: [20.2, 5.8, -32.4] }, also: ['musebak', 'tekija'],      // (from below and aside: only so one sees that it juts out of the house)
  });
  orb('musebak', [DX - 1.4, TOWN_Y + 5.2, TZ + 1], 4, ['musebak'], 'close', TOWN_Y + 7.0, {
    at: V(25.4, TOWN_Y + 2.2, -23.4), near: { p: [25.4, TOWN_Y, -23.4], r: 1.0 },
    view: { from: [DX - 6.5, TOWN_Y + 5.6, TZ + 3.5], to: [DX - 6.5, TOWN_Y + 5.6, TZ - 1.5], look: [DX - 1.4, TOWN_Y + 5.2, TZ + 1] },
  });
  orb('turbe', [46, TOWN_Y + 3.4, -29.5], 7, ['turbe'], 'close', TOWN_Y + 7.4);
  orb('nisan', [44, TOWN_Y + 1.4, -24.4], 4.5, ['nisan'], 'close', TOWN_Y + 2.4, { near: { p: [44, TOWN_Y, -20.8], r: 1.4 }, view: { from: [40.4, TOWN_Y + 2.8, -18.4], to: [41.3, TOWN_Y + 2.2, -19.8], look: [44, TOWN_Y + 1.25, -24.3] } });
  orb('dervis', [22.4, TOWN_Y + 1.0, -24.6], 2.6, ['dervis'], 'close', TOWN_Y + 2.2, { near: { p: [20.0, TOWN_Y, -25.6], r: 1.5 }, view: { from: [17.3, TOWN_Y + 2.3, -19.5], to: [17.5, TOWN_Y + 2.05, -20.0], look: [22.4, TOWN_Y + 0.98, -24.6] } });      // (from before him: the robe and the white cap)
  orb('serdzada', [21.0, TOWN_Y + 0.1, -22.8], 2.4, ['serdzada'], 'close', TOWN_Y + 0.8, { near: { p: [19.5, TOWN_Y, -22.4], r: 1.5 }, view: { from: [22.9, TOWN_Y + 2.7, -19.7], to: [22.5, TOWN_Y + 2.45, -20.1], look: [21.0, TOWN_Y + 0.1, -22.7] } });      // (near enough for its pattern)
  orb('tespih', [21.6, TOWN_Y + 0.47, -18.0], 1.4, ['tespih'], 'close', TOWN_Y + 1.1, { near: { p: [20.9, TOWN_Y + 0.42, -18.0], r: 1.0 }, view: { from: [21.2, TOWN_Y + 1.6, -16.5], to: [21.45, TOWN_Y + 1.45, -16.75], look: [21.75, TOWN_Y + 0.45, -18.0] } });      // (from above its bench, near enough to count the beads)
  orb('papuce', [TX + 3, TOWN_Y + 0.4, TZ + 6.9], 2.0, ['papuce'], 'close', TOWN_Y + 1.0, { near: { p: [TX + 3, TOWN_Y, TZ + 8.4], r: 1.1 }, view: { from: [TX + 1.5, TOWN_Y + 1.6, TZ + 8.8], to: [TX + 1.75, TOWN_Y + 1.5, TZ + 8.7], look: [TX + 3.0, TOWN_Y + 0.42, TZ + 6.95] } });
  orb('marama', [TX - 0.25, TOWN_Y + 1.15, TZ + 7.1], 2.4, ['marama'], 'close', TOWN_Y + 2.0, { near: { p: [TX - 0.4, TOWN_Y, TZ + 8.4], r: 1.1 }, view: { from: [TX + 2.2, TOWN_Y + 2.9, TZ + 10.6], to: [TX + 1.7, TOWN_Y + 2.6, TZ + 10.2], look: [TX - 0.1, TOWN_Y + 1.3, TZ + 7.1] } });      // (from the side of the one that is worn)
  orb('sadrvan', [35, TOWN_Y + 1.0, -19.5], 3.6, ['sadrvan'], 'close', TOWN_Y + 2.1, { view: { from: [39.2, TOWN_Y + 3.4, -13.6], to: [38.4, TOWN_Y + 2.8, -14.8], look: [35, TOWN_Y + 1.05, -19.5] } });      // (near enough to see the water run from its spouts)
  orb('ibrik', [37.4, TOWN_Y + 1.2, -18.7], 1.6, ['ibrik'], 'close', TOWN_Y + 1.9, { near: { p: [37.4, TOWN_Y, -16.8], r: 1.2 }, view: { from: [38.7, TOWN_Y + 2.0, -16.2], to: [38.3, TOWN_Y + 1.75, -16.6], look: [37.38, TOWN_Y + 1.2, -18.7] } });      // (from its side: spout to the left, handle to the right)

  // Zone 3: the stalls (10)
  orb('tezga', [38.8, TOWN_Y + 1.4, -0.5], 10, ['tezga'], 'combo', TOWN_Y + 3.0, {
    at: V(35.0, TOWN_Y + 2.4, -0.5), near: { p: [35.0, TOWN_Y, -0.5], r: 1.6 },
    view: { from: [25, 5.2, -6], to: [25, 5.2, 4], look: [38.8, TOWN_Y + 1.4, -0.5] },      // (both stalls whole)
    wideView: { from: [22, 12.5, 10], to: [20, 14, -8], look: [38.8, TOWN_Y + 1.0, -0.5], lookTo: [38.8, TOWN_Y + 1.0, -0.5] },
  });
  orb('prodavacica', [40.0, TOWN_Y + 1.0, -5.2], 2.6, ['prodavacica'], 'close', TOWN_Y + 2.2, { view: { from: [33.8, TOWN_Y + 2.6, -8.4], to: [33.8, TOWN_Y + 2.6, -2.5], look: [40, TOWN_Y + 1.3, -5.2] }, at: V(41.5, TOWN_Y + 2.4, -5.2), near: { p: [41.5, TOWN_Y, -5.2], r: 1.4 }, also: ['nar', 'sok'] });
  orb('nar', [38.5, TOWN_Y + 1.2, -5.95], 2.2, ['nar'], 'close', TOWN_Y + 2.0, { at: V(36.6, TOWN_Y + 2.0, -7.6), near: { p: [36.6, TOWN_Y, -7.6], r: 1.0 }, view: { from: [35.7, TOWN_Y + 2.5, -3.9], to: [35.4, TOWN_Y + 2.3, -4.9], look: [38.35, TOWN_Y + 1.15, -5.95] } });      // (from the path, over the counter: the heap and the two cut open before it)
  orb('sok', [38.4, TOWN_Y + 1.15, -4.0], 1.8, ['sok'], 'close', TOWN_Y + 1.9, { at: V(36.6, TOWN_Y + 2.0, -3.6), near: { p: [36.6, TOWN_Y, -3.6], r: 1.0 } });
  orb('smokva', [42.8, TOWN_Y + 1.6, 9.0], 5, ['smokva'], 'close', TOWN_Y + 3.4, {
    at: V(44.9, TOWN_Y + 2.4, 10.4), near: { p: [44.9, TOWN_Y, 10.4], r: 1.0 },
    view: { from: [39.0, 3.78, 13.7], to: [39.5, 3.58, 13.3], look: [42.9, 2.32, 9.3] }, also: ['pletivo'],      // (the basket with the fruit, the tree behind it)
  });
  orb('med', [38.4, TOWN_Y + 1.2, 3.95], 1.8, ['med'], 'close', TOWN_Y + 1.9, { at: V(36.6, TOWN_Y + 2.0, 4.0), near: { p: [36.6, TOWN_Y, 4.0], r: 1.0 }, view: { from: [36.6, TOWN_Y + 2.5, 4.6], to: [36.9, TOWN_Y + 2.3, 4.25], look: [38.36, TOWN_Y + 1.1, 3.98] } });      // (from the path, over the jars: their labels, the comb and the dipper)
  orb('lokum', [38.5, TOWN_Y + 1.07, 5.2], 1.4, ['lokum'], 'close', TOWN_Y + 1.8, { at: V(36.6, TOWN_Y + 2.0, 6.4), near: { p: [36.6, TOWN_Y, 6.4], r: 1.0 }, view: { from: [38.55, 3.8, 7.2], to: [38.68, 3.55, 6.2], look: [38.5, 2.62, 5.2] } });      // (from the end of the stall, over the plate)
  orb('tepsija', [34.5, TOWN_Y + 0.66, 13], 2.2, ['tepsija'], 'close', TOWN_Y + 1.4, { at: V(32.4, TOWN_Y + 1.8, 13.0), near: { p: [32.4, TOWN_Y, 13.0], r: 0.9 }, view: { from: [36.6, TOWN_Y + 2.2, 15.1], to: [35.8, TOWN_Y + 1.75, 14.5], look: [34.45, TOWN_Y + 0.72, 12.95] } });
  orb('dzezva', [34.2, TOWN_Y + 0.85, 12.85], 1.2, ['dzezva'], 'close', TOWN_Y + 1.5, { at: V(34.5, TOWN_Y + 1.8, 14.9), near: { p: [34.5, TOWN_Y, 14.9], r: 1.0 }, view: { from: [35.9, TOWN_Y + 2.1, 15.0], to: [34.95, TOWN_Y + 1.4, 13.95], look: [34.15, TOWN_Y + 0.82, 12.85] } });
  orb('fildzan', [34.8, TOWN_Y + 0.75, 13.1], 1.2, ['fildzan'], 'close', TOWN_Y + 1.5, { at: V(36.6, TOWN_Y + 1.8, 13.0), near: { p: [36.6, TOWN_Y, 13.0], r: 0.9 }, view: { from: [37.35, 3.14, 11.54], to: [35.54, 2.68, 12.39], look: [34.76, 2.33, 13.2] } });

  // Zone 4: the terrace (10)
  orb('terasa', [-19, TER_Y, -19], 16, ['terasa'], 'combo', TER_Y + 0.8, {
    at: V(-14.4, TER_Y + 2.2, -9.5), near: { p: [-14.4, TER_Y, -9.5], r: 1.4 },
    view: { from: [-2, 6, -2], to: [-2, 7, -30], look: [-19, TER_Y + 1, -19] },
    wideView: { from: [16, 10, 16], to: [20, 15, 2], look: [-14, 2, -18], lookTo: [-14, 2, -18] },
  });
  orb('odrina', [-19.6, TER_Y + 2.6, -19], 12, ['odrina'], 'close', TER_Y + 5.0, {
    at: V(-13.6, TER_Y + 2.2, -21.2), near: { p: [-13.6, TER_Y, -21.2], r: 1.3 },
    view: { from: [-5.5, 3.6, -7.5], to: [-6, 3.6, -9], look: [-19.4, 4.0, -19] }, also: ['loza', 'grozd'],      // (from below: over the vine one saw no beam)
  });
  orb('loza', [-19.6, TER_Y + 3.8, -19], 12, ['loza'], 'close', TER_Y + 5.5, {
    near: { p: [-19.6, TER_Y + 4.2, -19], r: 2.6 },
    view: { from: [-9.6, 4.0, -6.4], to: [-10.1, 4.0, -7.6], look: [-15.6, 4.55, -13.8] }, also: ['grozd'],
  });
  orb('grozd', [-21.2, TER_Y + 3.0, -21.4], 3.0, ['grozd'], 'close', TER_Y + 1.9, {
    at: V(-19.4, TER_Y + 1.9, -23.4), near: { p: [-19.4, TER_Y, -23.4], r: 1.3 },
    view: { from: [-18.2, TER_Y + 2.0, -18.4], to: [-17.6, TER_Y + 2.0, -23.6], look: [-21.2, TER_Y + 2.9, -21.4] },
  });
  orb('sto', [-16.8, TER_Y + 0.7, -25], 2.6, ['sto'], 'close', TER_Y + 1.5, { at: V(-14.4, TER_Y + 2.0, -25.6), near: { p: [-14.4, TER_Y, -25.6], r: 1.3 }, view: { from: [-13.7, TER_Y + 2.5, -21.7], to: [-14.6, TER_Y + 2.0, -22.7], look: [-16.75, TER_Y + 0.5, -25] } });
  orb('tanjir', [-16.8, TER_Y + 0.86, -17], 2.0, ['tanjir'], 'close', TER_Y + 1.6, { view: { from: [-14.2, TER_Y + 2.0, -15.4], to: [-14.2, TER_Y + 2.0, -18.6], look: [-16.8, TER_Y + 0.86, -17] }, at: V(-14.4, TER_Y + 2.0, -17.0), near: { p: [-14.4, TER_Y, -17.0], r: 1.3 } });
  orb('riba', [-21.6, TER_Y + 0.92, -21.5], 1.6, ['riba'], 'close', TER_Y + 1.7, { also: ['limun', 'tanjir'], view: { from: [-20.4, TER_Y + 1.98, -20.1], to: [-20.9, TER_Y + 1.95, -19.95], look: [-21.3, TER_Y + 0.9, -21.45] }, at: V(-21.6, TER_Y + 2.0, -19.9), near: { p: [-21.6, TER_Y, -19.9], r: 1.2 } });
  orb('limun', [-21.4, TER_Y + 0.9, -13], 1.4, ['limun'], 'close', TER_Y + 1.7, { at: V(-21.6, TER_Y + 2.0, -11.5), near: { p: [-21.6, TER_Y, -11.5], r: 1.2 }, view: { from: [-20.5, 4.3, -10.9], to: [-20.85, 3.35, -11.95], look: [-21.25, 2.62, -12.82] } });      // (the lemon and the cut one in the middle of the table, the slices on the plate beside them)
  orb('rostilj', [-24.6, TER_Y + 1.0, -8.6], 2.4, ['rostilj'], 'close', TER_Y + 2.0, { at: V(-22.8, TER_Y + 2.2, -8.6), near: { p: [-22.8, TER_Y, -8.6], r: 1.0 }, view: { from: [-22.3, TER_Y + 2.3, -5.8], to: [-23.1, TER_Y + 1.95, -6.5], look: [-24.6, TER_Y + 0.95, -8.6] }, also: ['riba'] });      // (a grill is known by what lies on it)
  orb('konobarica', [-19.2, TER_Y + 1.0, -15.2], 2.6, ['konobarica'], 'close', TER_Y + 2.2, { view: { from: [-13.8, TER_Y + 1.8, -12.6], to: [-13.8, TER_Y + 1.8, -17.4], look: [-19.2, TER_Y + 1.1, -15.2] }, at: V(-17.4, TER_Y + 2.4, -14.2), near: { p: [-17.4, TER_Y, -14.2], r: 1.3 } });

  // Zone 5: the mills (9)
  orb('jaz', [16.5, TOWN_Y + 0.6, 34], 16, ['jaz'], 'combo', TOWN_Y + 1.6, {
    at: V(16.5, TOWN_Y + 2.8, 21), near: { p: [16.5, TOWN_Y + 0.6, 20], r: 3.0 },
    view: { from: [21.5, 7, 9], to: [23, 7, 13], look: [16.5, TOWN_Y + 0.4, 21] },      // (along the open water, then the whole race with its two mills)
    wideView: { from: [37, 17, 8], to: [42, 18, 22], look: [16.5, TOWN_Y + 0.1, 30], lookTo: [16.5, TOWN_Y + 0.1, 30] },
  });
  orb('mlin', [16.5, TOWN_Y + 2.4, 30], 7, ['mlin'], 'close', TOWN_Y + 5.6, { view: { from: [27, 6.5, 18.5], to: [29.5, 6.5, 23], look: [17, 3.4, 30] }, also: ['zrvanj', 'jaz', 'vreca'] });      // (the side with the door, the millstone and the race)
  orb('mlinar', [22.6, TOWN_Y + 1.0, 30.2], 2.6, ['mlinar'], 'close', TOWN_Y + 2.2, { view: { from: [20.78, 3.57, 26.78], to: [20.35, 3.6, 27.0], look: [22.52, 2.8, 30.2] }, at: V(24.0, TOWN_Y + 2.4, 30.0), near: { p: [24.0, TOWN_Y, 30.0], r: 1.2 }, also: ['vreca'] });
  orb('zrvanj', [20.1, TOWN_Y + 0.85, 27.9], 2.0, ['zrvanj'], 'close', TOWN_Y + 2.0, { view: { from: [23.2, TOWN_Y + 1.6, 25.6], to: [23.6, TOWN_Y + 1.6, 28.6], look: [20.1, TOWN_Y + 0.85, 27.9] }, at: V(21.6, TOWN_Y + 2.2, 26.8), near: { p: [21.6, TOWN_Y, 26.8], r: 1.0 } });
  orb('brasno', [21.4, TOWN_Y + 0.55, 36.0], 2.0, ['brasno'], 'close', TOWN_Y + 1.4, { at: V(22.8, TOWN_Y + 1.8, 36.8), near: { p: [22.8, TOWN_Y, 36.8], r: 1.0 }, view: { from: [23.8, TOWN_Y + 2.1, 39.4], to: [22.5, TOWN_Y + 1.5, 38.2], look: [21.45, TOWN_Y + 0.55, 36.1] }, also: ['korito'] });      // (white flour in its brown trough)
  orb('vreca', [21.0, TOWN_Y + 0.4, 32.5], 2.0, ['vreca'], 'close', TOWN_Y + 1.3, { at: V(22.4, TOWN_Y + 1.8, 33.2), near: { p: [22.4, TOWN_Y, 33.2], r: 1.0 }, view: { from: [22.3, TOWN_Y + 2.1, 35.9], to: [21.9, TOWN_Y + 1.8, 35.5], look: [21.0, TOWN_Y + 0.5, 32.5] } });      // (near, and from the side of the open one)
  orb('stupa', [16.5, TOWN_Y + 2.0, 44.5], 6, ['stupa'], 'close', TOWN_Y + 4.4, { view: { from: [26.2, 4.9, 37.6], to: [27.0, 4.7, 41.6], look: [16.6, 3.0, 43.6] } });      // (from the side: the wheel in the race, the two hammers under their roof, the cloth in the trough)
  orb('vuna', [21.0, TOWN_Y + 0.5, 44.4], 2.4, ['vuna'], 'close', TOWN_Y + 1.6, { at: V(23.2, TOWN_Y + 1.8, 44.2), near: { p: [23.2, TOWN_Y, 44.2], r: 1.3 }, view: { from: [23.6, TOWN_Y + 2.6, 49.6], to: [22.9, TOWN_Y + 1.9, 48.1], look: [21.3, TOWN_Y + 0.4, 44.6] } });
  orb('magarac', [25.4, TOWN_Y + 1.1, 34], 3.0, ['magarac'], 'close', TOWN_Y + 2.4, { at: V(27.4, TOWN_Y + 2.4, 33.4), near: { p: [27.4, TOWN_Y, 33.4], r: 1.3 }, view: { from: [29.6, 4, 38], to: [29.9, 3.9, 36.6], look: [25.4, TOWN_Y + 1.0, 34] } });      // (from its side)

  // Zone 6: the Velagić house and the bridge (9)
  orb('ograda', [VX1, TOWN_Y + 1.5, 43], 20, ['ograda'], 'combo', TOWN_Y + 3.0, {
    at: V(VX1 + 1.6, TOWN_Y + 2.4, 36), near: { p: [VX1 + 1.6, TOWN_Y, 36], r: 1.4 }, view: { from: [-8, 7, 30], to: [-8, 7, 56], look: [VX1 - 6, TOWN_Y + 1.5, 43] }, wideView: { from: [0, 27, 20], to: [4, 30, 30], look: [-32, TOWN_Y, 43], lookTo: [-32, TOWN_Y, 43] },
  });
  orb('kapija', [VX1, TOWN_Y + 1.8, 43], 4.0, ['kapija'], 'close', TOWN_Y + 4.8, { near: { p: [VX1 + 2.6, TOWN_Y, 43], r: 2.6 } });
  orb('avlija', [-33, TOWN_Y + 0.1, 41], 16, ['avlija'], 'combo', TOWN_Y + 0.8, {
    at: V(-26, TOWN_Y + 2.2, 38), near: { p: [-26, TOWN_Y, 38], r: 3.0 },
    view: { from: [-10, 21, 30], to: [-11, 21, 33], look: [-33, 1.6, 43] }, also: ['ograda', 'bunar', 'kapija', 'dud'],      // (the yard with the wall round it)
  });
  orb('ploce', [-36, TOWN_Y + 7.5, 50.5], 12, ['ploce'], 'close', TOWN_Y + 9.6, { view: { from: [-23.2, 12.8, 42.4], to: [-24.4, 12.4, 43.8], look: [-33.6, 9.3, 50.2] } });
  orb('dimnjak', [-32.5, TOWN_Y + 8.6, 51.5], 2.6, ['dimnjak'], 'close', TOWN_Y + 10.6);
  orb('bunar', [-29.5, TOWN_Y + 1.0, 42], 2.6, ['bunar'], 'close', TOWN_Y + 2.8, { near: { p: [-27.4, TOWN_Y, 43.4], r: 2.2 } });
  orb('cempres', [-16.5, TOWN_Y + 4.5, 30.5], 9, ['cempres'], 'close', TOWN_Y + 9.6, { view: { from: [1, 7.5, 20], to: [-2, 7.2, 22.5], look: [-16.5, TOWN_Y + 5.0, 30.5] } });      // (from over the river: it fills the height of the picture)
  orb('dud', [-25.5, TOWN_Y + 4.2, 51], 7, ['dud'], 'close', TOWN_Y + 6.8, { view: { from: [-15.5, TOWN_Y + 5.0, 42.5], to: [-16.3, TOWN_Y + 4.7, 43.2], look: [-25.5, TOWN_Y + 3.9, 51] } });      // (over the yard, near enough to see its berries)
  orb('most', [0, BRIDGE_Y - 1, MZ], 26, ['most'], 'combo', BRIDGE_Y + 1.4, {
    at: V(0, BRIDGE_Y + 2.6, MZ), near: { p: [0, BRIDGE_Y + 0.3, MZ], r: 3.0 },
    view: { from: [-14, 6, MZ + 18], to: [14, 6, MZ + 18], look: [0, BRIDGE_Y - 1, MZ] },
    wideView: { from: [-24, 16, MZ + 34], to: [24, 16, MZ + 34], look: [0, 3, MZ], lookTo: [0, 3, MZ] },
  });

  // Zone 7: the karst and Stjepan grad (8 + the last word)
  orb('staza', [-84, rampY(-80) + 1, -80], 40, ['staza'], 'combo', rampY(-37) + 1, {
    at: V(-67, rampY(-37) + 2.6, -37), near: { p: [-67, rampY(-37), -37], r: 3.5 },
    view: { from: [-104, 20, -22], to: [-106, 21, -25], look: [-82, 20, -64] },      // (near enough to see that it is steps)
    wideView: { from: [-150, 58, 18], to: [-143, 65, 9], look: [-81, 33, -72], lookTo: [-81, 32, -72] },      // (the whole way up, the fortress at its top)
  });
  orb('kamenjar', [34, CLIFF_Y + 0.5, -70], 14, ['kamenjar'], 'combo', CLIFF_Y + 1.6, {
    at: V(40, CLIFF_Y + 3.0, -74),
    view: { from: [38, CLIFF_Y + 5.2, -58.5], to: [36.5, CLIFF_Y + 4.9, -59], look: [33.4, CLIFF_Y + 0.1, -71.5] },
    wideView: { from: [-68, 50, 48], to: [-78, 57, 56], look: [-84, 21, -78], lookTo: [-84, 21, -78] },      // (the rocky slope below the fortress, whole)
  });
  orb('zalfija', [23.8, CLIFF_Y + 0.8, -63.3], 2.6, ['zalfija'], 'close', CLIFF_Y + 1.6, { near: { p: [23.8, CLIFF_Y, -60.8], r: 2.2 }, view: { from: [26.0, CLIFF_Y + 1.9, -60.3], to: [25.1, CLIFF_Y + 1.5, -60.5], look: [23.95, CLIFF_Y + 0.74, -63.2] } });
  orb('smilje', [37, CLIFF_Y + 0.5, -64.5], 2.4, ['smilje'], 'close', CLIFF_Y + 1.4, { near: { p: [37, CLIFF_Y, -61.8], r: 2.2 }, view: { from: [39.2, CLIFF_Y + 1.75, -61.3], to: [38.2, CLIFF_Y + 1.35, -61.9], look: [36.9, CLIFF_Y + 0.62, -64.4] } });
  orb('kornjaca', [30, CLIFF_Y + 0.3, -66], 2.2, ['kornjaca'], 'close', CLIFF_Y + 1.2, { near: { p: [30, CLIFF_Y, -62.6], r: 2.6 }, view: { from: [33.4, CLIFF_Y + 2.3, -63], to: [32.3, CLIFF_Y + 1.5, -64.1], look: [30, CLIFF_Y + 0.42, -65.9] } });
  orb('sokol', [LEDGE.x + 0.6, LEDGE.y + 0.5, LEDGE.z + 0.4], 1.8, ['sokol'], 'close', LEDGE.y + 1.5, {
    near: { p: [LEDGE.x - 1.2, LEDGE.y, LEDGE.z + 0.2], r: 1.4 },
    view: { from: [LEDGE.x - 2.8, LEDGE.y + 1.5, LEDGE.z + 4.8], to: [LEDGE.x + 3.4, LEDGE.y + 1.1, LEDGE.z + 2.6], look: [LEDGE.x + 0.55, LEDGE.y + 0.48, LEDGE.z + 0.45] },
  });
  orb('lasta', [NEST.x, NEST.y + 0.7, NEST.z + 0.3], 5, ['lasta'], 'close', NEST.y + 3.0, {
    at: V(NEST.x, NEST.y + 3.2, NEST.z + 0.6), near: { p: [NEST.x, NEST.y + 1.45, NEST.z + 0.2], r: 2.6 },
    view: { from: [NEST.x - 4.4, NEST.y, NEST.z + 7.4], to: [NEST.x - 3.6, NEST.y + 0.1, NEST.z + 7.8], look: [NEST.x - 0.6, NEST.y + 0.7, NEST.z + 1.4] },
  });
  orb('kula', [12, CLIFF_Y + 4.5, -55.5], 10, ['kula'], 'close', CLIFF_Y + 10.4);
  // the last word: the fortress itself
  orb('tvrdjava', [-22, CLIFF_Y + 5, -90], 34, ['tvrdjava'], 'combo', CLIFF_Y + 1.0, {
    stage: 2, at: V(-12, CLIFF_Y + 2.6, -62), near: { p: [-12, CLIFF_Y, -62], r: 5.0 },
    view: { from: [14, CLIFF_Y + 14, -50], to: [-10, CLIFF_Y + 16, -48], look: [-22, CLIFF_Y + 5, -90] },
    wideView: { from: [30, CLIFF_Y + 26, -30], to: [-40, CLIFF_Y + 26, -30], look: [-22, CLIFF_Y + 4, -90], lookTo: [-22, CLIFF_Y + 4, -90] },
  });

  // ==================== 12. DRAWN LAST OF ALL (so that every piece before keeps its number) ====================
  tag('kamenjar').holdRest = 0;      // (its first picture must show the stones, not only the ground)
  // more stones on the rocky patch, close beside each other
  b.object(() => {
    for (let i = 0; i < 46; i++) {
      const x = 22.6 + 22.8 * ((i * 0.6180339887) % 1), z = -78.2 + 11.4 * ((i * 0.7548776662) % 1), r = 0.4 + 0.75 * ((i * 0.5698402910) % 1);
      if (Math.hypot(x - 40, z + 74) < 2.1 || Math.hypot(x - 30, z + 66) < 3.4 || Math.hypot(x - 37, z + 64.5) < 3) continue;
      A(ICO0, x, CLIFF_Y + 0.24 + r * 0.22, z, { tag: 'kamenjar', col: i % 3 ? '#cdc7b8' : '#b9b3a4', bleed: '#8f8979', hull: true, orb: 'kamenjar' }, i * 1.7, 0, 0, [r, r * 0.62, r * 0.85]);
    }
  });
  // the slippers' openings and soles
  {
    const each = (g, s, y, z, rx) => mergeGeometries([-0.7, 0, 0.7].flatMap((p) => [-0.12, 0.12].map((q) => put(g, s, p + q, y, z, rx))));
    A(each(ICO, [0.074, 0.012, 0.13], 0.046, -0.1, 0), TX + 3, TOWN_Y + 0.36, TZ + 6.9, { tag: 'papuce', col: '#f1ddb4', bleed: '#c7a873', solid: false, ink: false });
    A(each(ICO, [0.066, 0.034, 0.014], 0.075, -0.05, 0.9), TX + 3, TOWN_Y + 0.36, TZ + 6.9, { tag: 'papuce', col: '#4a2a1a', bleed: '#2c170d', solid: false, ink: false });
  }
  // the vine: broad leaves round the cushions over the water, stems that wind up the posts
  {
    const s = new THREE.Shape(); [[0.05, -0.5], [0.12, -0.3], [0.4, -0.36], [0.34, -0.06], [0.5, 0.12], [0.24, 0.16], [0.2, 0.34], [0, 0.5]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); [[0.2, 0.34], [0.24, 0.16], [0.5, 0.12], [0.34, -0.06], [0.4, -0.36], [0.12, -0.3], [0.05, -0.5]].forEach(([x, y]) => s.lineTo(-x, y)); s.closePath();
    const LEAF = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2), tones = [[], [], []];
    VINE.forEach(([x, y, z], i) => { if (i % 4 < 2) return; for (let j = 0; j < 30; j++) {
      const a = j * 2.39996 + i, e = -0.85 + 1.5 * ((j * 0.6180339887) % 1), p = [x + Math.cos(a) * Math.cos(e) * 2.5, y + Math.sin(e) * 0.46, z + Math.sin(a) * Math.cos(e) * 2.3];
      if (VINE.some(([X, Y, Z], o) => o !== i && ((p[0] - X) / 2.5) ** 2 + ((p[1] - Y) / 0.42) ** 2 + ((p[2] - Z) / 2.3) ** 2 < 1)) continue;
      const q = 0.36 + 0.16 * ((j * 0.37) % 1); tones[(i + j) % 3].push(put(LEAF, [q, 1, q * 1.05], ...p, 0.55 + 0.75 * ((j * 0.71) % 1), 0.3 * Math.sin(j), Math.atan2(Math.cos(a), Math.sin(a)) + 0.35 * Math.sin(j * 1.7)));
    } });
    tones.forEach((l, i) => A(mergeGeometries(l), 0, 0, 0, { tag: 'loza', col: ['#6f9033', '#9ab24a', '#587a2a'][i], bleed: ['#4a6420', '#6b8030', '#3b551b'][i], hull: true, solid: false, sway: 0.05, orb: 'loza' }));
    for (const pz of [-28, -19, -10]) {
      const way = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, k) => V(Math.cos(k * 0.95 + pz) * 0.21, k * 0.255, Math.sin(k * 0.95 + pz) * 0.21)));
      A(new THREE.TubeGeometry(way, 34, 0.05, 5), -14.7, TER_Y - 0.02, pz, { tag: 'loza', col: '#8a6a44', bleed: '#5c4428', hull: true, solid: false, orb: 'loza' });
    }
  }
  // the stone roofs of the Velagić house: rough slabs, as they came out of the quarry, laid row over row round the chimney. No two are alike: narrow and broad, thick and thin,
  // a corner broken off here and there, each lying a little askew (in even rows they were roof tiles)
  {
    const slabs = (w, d, h, gap) => {
      const X = w * 0.72 * Math.SQRT1_2, Z = d * 0.72 * Math.SQRT1_2, out = [0, 1, 2].map(() => ({ v: [], c: [], k: [] })), C = new THREE.Color(), D = new THREE.Color(); let q = 0;
      const h1 = (n) => { const s = Math.sin(q * 78.233 + n * 37.719 + w) * 43758.5453; return s - Math.floor(s); };
      for (const [nx, nz, run, half] of [[1, 0, X, Z], [-1, 0, X, Z], [0, 1, Z, X], [0, -1, Z, X]]) {
        const L = Math.hypot(run, h), up = V(-nx * run, h, -nz * run).divideScalar(L), face = V(nx * h, run, nz * h).divideScalar(L), side = V(0, 0, 0).crossVectors(face, up), rows = Math.round(L / 0.72);
        for (let r = 0; r < rows; r++) for (let hw = half * (1 - (r + 0.15) / rows), u = -hw; u < hw - 0.16; q++) {
          const wd = Math.min(0.4 + 1.05 * h1(1) ** 1.3, hw - u), len = 0.8 + 0.42 * h1(2), t = 0.07 + 0.075 * h1(3), c = V(nx * run, 0, nz * run).addScaledVector(up, (r + 0.38 + 0.2 * (h1(4) - 0.5)) * L / rows).addScaledVector(side, u + wd / 2).addScaledVector(face, 0.03 + (q % 2) * 0.03 + 0.025 * h1(5)); u += wd * (0.97 + 0.05 * h1(6));
          if (gap && Math.abs(c.x - gap[0]) < 0.55 + (nx ? 0.42 : wd / 2) && Math.abs(c.z - gap[1]) < 0.55 + (nx ? wd / 2 : 0.42)) continue;
          // its outline (a: along the eaves, b: up the roof), with one or two corners gone, turned a little; then its upper face and its rough edge
          const a = wd / 2 * 1.02, e = len / 2, j = (n) => 1 - 0.13 * h1(n), k1 = 0.1 + 0.2 * h1(7), k2 = 0.08 + 0.16 * h1(8), rim = [[-a * j(9), -e * j(10)], ...(h1(11) < 0.5 ? [[a * j(12) - k1 * a, -e * j(13)], [a * j(12), -e * j(13) + k1 * 0.9]] : [[a * j(12), -e * j(13)]]), [a * j(14), e * j(15)], ...(h1(16) < 0.3 ? [[-a * j(17) + k2 * a, e], [-a * j(17), e - k2]] : [[-a * j(17), e * j(18)]])];
          const turn = (h1(19) - 0.5) * 0.24, cs = Math.cos(turn), sn = Math.sin(turn), tip = 0.085 + 0.05 * (h1(20) - 0.5), roll = (h1(21) - 0.5) * 0.07, put = ([x, y], z) => { const p = x * cs - y * sn, s = x * sn + y * cs; return c.clone().addScaledVector(side, p).addScaledVector(up, s).addScaledVector(face, z - s * tip + p * roll); };
          rim.reverse(); const o = out[q % 3], top = rim.map((p) => put(p, t)), low = rim.map((p) => put(p, 0)), n0 = o.v.length;
          for (let i = 1; i < top.length - 1; i++) o.v.push(top[0], top[i], top[i + 1]);
          for (let i = 0; i < top.length; i++) { const m = (i + 1) % top.length; o.v.push(low[i], low[m], top[m], low[i], top[m], top[i]); }
          const g = h1(22), warm = h1(23); C.set(['#a8a497', '#857f73', '#bdb7a8', '#96907f', '#9da09a'][Math.floor(g * 5)]); if (warm < 0.14) C.lerp(D.set('#8f8a5a'), 0.45); D.copy(C).multiplyScalar(0.62);
          for (let i = n0; i < o.v.length; i++) { o.c.push(C.r, C.g, C.b); o.k.push(D.r, D.g, D.b); }
        }
      }
      return out.map(({ v, c, k }) => { const g = new THREE.BufferGeometry().setFromPoints(v); g.computeVertexNormals(); return g.setAttribute('tint', new THREE.Float32BufferAttribute(c, 3)).setAttribute('dark', new THREE.Float32BufferAttribute(k, 3)); });
    };
    for (const [g, x, y, z] of [[slabs(14.4, 9.8, 3.4, [3.5, 1.0]), -36, TOWN_Y + 6.0, 50.5], [slabs(8.0, 6.6, 2.2), -40.5, TOWN_Y + 3.0, 35]]) b.object(() => g.forEach((s) => A(s, x, y, z, { tag: 'ploce', solid: false, orb: 'ploce' })));
  }
  // under the fig tree: a basket full of figs, two of them cut open, and a few still on the tree
  b.object(() => {
    const WI = { tag: 'pletivo', col: '#c79a5a', bleed: '#8d6530' }, FG = { tag: 'smokva', col: '#6f3a66', bleed: '#43203f', hull: true, orb: 'smokva' }, bx = 42.5, bz = 9.9;
    A(new THREE.CylinderGeometry(0.5, 0.38, 0.42, 14), bx, TOWN_Y + 0.21, bz, { ...WI, pat: PAT.planks, ps: 5 });
    for (const [y, r] of [[0.14, 0.43], [0.28, 0.468], [0.42, 0.5]]) A(new THREE.TorusGeometry(r, 0.028, 5, 18).rotateX(Math.PI / 2), bx, TOWN_Y + y, bz, { ...WI, col: '#b3843f', hull: true, solid: false });
    for (let i = 0; i < 19; i++) { const a = i * 2.39996, d = 0.42 * Math.sqrt(i / 19); A(FIG, bx + Math.cos(a) * d, TOWN_Y + 0.62 - d * d * 0.95, bz + Math.sin(a) * d, { ...FG, col: i % 4 === 1 ? '#7f9a4a' : i % 3 ? '#6f3a66' : '#5a2c58' }, a, 0.35 * Math.sin(i), 0.35 * Math.cos(i)); }
    for (const [x, z, a] of [[41.75, 10.45, 0.5], [42.05, 10.75, 2.2]]) {      // cut open: the pale rind, the red flesh
      A(HEMI, x, TOWN_Y + 0.1, z, FG, a, Math.PI, 0, [0.12, 0.1, 0.12]);
      A(CYL12, x, TOWN_Y + 0.1, z, { ...FG, col: '#f3e2c4', bleed: '#d2b68a', hull: false, solid: false, ink: false }, 0, 0, 0, [0.118, 0.02, 0.118]);
      A(CYL12, x, TOWN_Y + 0.108, z, { ...FG, col: '#d8475c', bleed: '#9c2438', hull: false, solid: false, ink: false }, 0, 0, 0, [0.088, 0.02, 0.088]);
    }
    for (const [x, y, z] of [[42.1, 2.35, 9.7], [41.6, 2.75, 9.2], [42.9, 2.25, 9.9], [43.6, 2.5, 9.9], [44.4, 2.75, 9.8], [41.5, 2.95, 8.2], [45.1, 3.0, 9.3]]) A(FIG, x, TOWN_Y + y, z, FG, x * 3, 0, 0, 1.15);
  });

  // the mulberries on the mulberry tree ('dud'), dark and red, all over its crown
  b.object(() => {
    const L = [[0, 4.6, 0, 2.6], [-1.6, 4.0, 0.9, 1.8], [1.5, 4.2, -0.8, 1.9]];
    L.forEach(([ox, oy, oz, r], j) => { for (let i = 0; i < 32; i++) {
      const a = i * 2.39996 + j, e = -0.95 + (i % 7) * 0.22, x = ox + Math.cos(a) * Math.cos(e) * r, y = oy + Math.sin(e) * r * 0.72, z = oz + Math.sin(a) * Math.cos(e) * r;
      if (L.some(([X, Y, Z, q], k) => k !== j && Math.hypot(x - X, (y - Y) / 0.72, z - Z) < q)) continue;      // (inside another part of the crown)
      A(ICO0, -25.5 + x, TOWN_Y + y - 0.08, 51 + z, { tag: 'dud', col: i % 3 ? '#4b1f45' : '#b23a55', bleed: '#2a0f26', solid: false, ink: false, sway: 0.12 }, a, 0, 0, [0.085, 0.165, 0.085]);
    } });
  });

  // two pomegranates cut open before the heap on the stall, and a few seeds fallen out of them
  b.object(() => {
    const NR = { orb: 'nar', tag: 'nar' }, y = TOWN_Y + 0.957;
    A(mergeGeometries([lay(POMEGHALF, 38.06, 0.1, -5.62, 1, 0, 0.35, 0.95), lay(POMEGHALF, 38.1, 0.09, -6.04, 1, 0, -0.3, 0.8),
      tinted([[37.95, -5.84], [38.0, -5.4], [37.93, -6.2], [38.03, -5.83], [37.97, -5.47]].map(([x, z]) => [lay(SEED, x, 0.012, z, [0.0155, 0.012, 0.0155]), '#d81e3c', '#8a0f24']))]), 0, y, 0, { tag: 'nar', hull: true, solid: false, orb: 'nar' });
    blk(SPHERE, 38.06, y + 0.08, -5.62, 0.12, NR); blk(SPHERE, 38.1, y + 0.08, -6.04, 0.12, NR);
  });

  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals: [],
    clouds,
    smoke,
    pigeons,
    // perched on the parapet of the little footbridge, looking up the pool to the cave and the Tekija
    start: V(0, TOWN_Y + 0.96, -5.35),
    fleur: V(-22, CLIFF_Y + 24, -90),
    sunPos,
    movers: [],
    boat: { g: boatG, home: V(-7.5, 0.12, -31.5) },
    fish, leap: V(0, 0, 0),
    birds,
    swallows,
    hammers, wheel: wheelG,
    tortoise: { g: tortoise, home: V(30, CLIFF_Y + 0.27, -66) },
  };
}
