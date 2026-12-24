// Trebević (winter), built anew in December 2026: the mountain right above Sarajevo. North is -z. The mountain falls away to the
// north in a steep wooded face down to the valley, 64 m below, where the old town lies along the Miljacka (the Vijećnica, a mosque
// and its minaret, the stone bridge, red roofs, smoke from the chimneys). The cable car climbs that face from its lower station at
// Bistrik over five pylons to the upper station on the brow, with a terrace, a flag and binoculars; its cabins really travel round
// the two great wheels once the town is alive. East along the brow a wooden lookout stands on a crag. Above it the mountain rises
// gently to the south: the log lodge with its smoking chimney, the meadow where children sledge past a snowman and an igloo, the
// ruined observatory of Čolina kapa on its knoll, and in the west the Olympic bobsleigh track of 1984, winding down through the
// firs on its concrete pillars, every wall of it covered in graffiti; one can fly along inside it. Far to the south the summit.
import { town, THREE, PAT, V, G, PAL, mat4, clamp, gableRoofGeo, hipRoofGeo, dynMesh, archBayGeo as archBay } from './townkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { tinted } from './things.js';
import { jointed, moving } from '../fauna.js';

export const TOWN_Y = 0;                 // the shelf on the brow where the upper station stands
export const VAL_Y = -64;                // the valley floor (Sarajevo)
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const frac = (x) => x - Math.floor(x);
const rng2 = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const SNOW = ['#f6f8fc', '#cdd8e8'];

// ---------------------------------------------------------------- the land ----
// Level places cut into the mountain: [x, z, half width, half depth, radius of the corners, height (null: what the mountain has there), how far it blends out]
const PADS = [
  [28, -24, 62, 12.5, 0, 0, 9],          // the shelf of the station, the terrace and the lookout
  [50, 37, 0, 0, 14, null, 12],          // the lodge
  [13, 66, 0, 0, 7, null, 8],            // the snowman
  [88, 72, 0, 0, 8, null, 8],            // the igloo
  [112, 178, 0, 0, 14, 50, 46],          // Čolina kapa: the knoll of the observatory
  [-96, 201, 0, 0, 10, null, 10],        // the start of the bobsleigh track
  [-78, -8, 18, 5, 0, 0.6, 8],           // its finish
  [18, 132, 0, 0, 6, null, 7],           // the fox
  [92, 118, 0, 0, 6, null, 7],           // the roe deer
  [-8, 100, 0, 0, 5, null, 6],           // the hare
  [-150, 60, 0, 0, 6, null, 7],          // the owl's stump
  [136, 40, 0, 0, 7, null, 7],           // the woodcutter
  [-18, 36, 0, 0, 5, null, 6],           // the signpost where the ways part
];
const browZ = (x) => -37 + 7 * Math.sin(x / 67 + 0.5) * sm((Math.abs(x - 25) - 85) / 50);      // where the north face begins
export const RIVER = { z0: -249, z1: -237, y: VAL_Y - 2.3 };      // the Miljacka between its walls (its bed lies at VAL_Y - 3.2)
function wild(x, z) {      // the mountain as it would be without anybody's levelling
  const bz = browZ(x);
  if (z <= bz) {
    let y = VAL_Y * sm((bz - z) / 132);
    if (z < -322) { const d = -322 - z; y += 0.36 * d * sm(d / 70) + 9 * Math.sin(x / 83 + 1) * sm(d / 120); }      // the hills north of the city
    return y;
  }
  const r = z - bz - 26, on = sm(r / 30);
  let y = r <= 0 ? 0 : r < 20 ? r * r / 200 : 0.2 * (r - 10);
  y += on * (1.9 * Math.sin(x / 41 + 1.3) * Math.sin(z / 33 + 0.4) + 0.8 * Math.sin(x / 17 + z / 23));
  y -= 5.5 * Math.exp(-(((x + 80) / 22) ** 2)) * sm((z - 50) / 30) * (1 - sm((z - 135) / 30));      // the hollow the track crosses on its tallest pillars
  if (z > 232) y += 0.0017 * (z - 232) ** 2;      // up towards the summit
  const side = Math.abs(x) - 210; if (side > 0) y += 0.1 * side * on;      // the mountain's shoulders
  return y;
}
for (const p of PADS) if (p[5] === null) p[5] = wild(p[0], p[1]);
function level(x, z) {
  if (z >= RIVER.z0 && z <= RIVER.z1) return VAL_Y - 3.2;
  let y = wild(x, z);
  for (const [px, pz, hw, hd, r, py, bl] of PADS) { const d = Math.max(0, Math.hypot(Math.max(0, Math.abs(x - px) - hw), Math.max(0, Math.abs(z - pz) - hd)) - r); if (d < bl) y += (py - y) * (1 - sm(d / bl)); }
  return y;
}
// The snow is drawn as triangles between these lines (4 m apart where anything happens, wider far out); everything stands on exactly that.
const span = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step);
const XS = [-760, -560, -420, -330, -270, -232, -206, -190, -178, ...span(-168, 168, 4), 178, 190, 206, 232, 270, 330, 420, 560, 760];
const ZS = [-760, -600, -480, -410, -360, -322, -300, -280, -262, RIVER.z0 - 1, RIVER.z0, -243, RIVER.z1, RIVER.z1 + 1, -224, -212, -200, -190, -182, -176, ...span(-172, 244, 4), 252, 264, 280, 300, 330, 370, 420, 500, 600, 760];
const NX = XS.length, NZ = ZS.length, HY = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) HY[j * NX + i] = level(XS[i], ZS[j]);
const cellOf = (A, v) => { let lo = 0, hi = A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; } return lo; };
export function trebevicGroundY(x, z) {
  const i = cellOf(XS, x), j = cellOf(ZS, z), p = clamp((x - XS[i]) / (XS[i + 1] - XS[i]), 0, 1), q = clamp((z - ZS[j]) / (ZS[j + 1] - ZS[j]), 0, 1), y = (k, l) => HY[(j + l) * NX + i + k];
  return p + q <= 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * p + (y(0, 1) - y(0, 0)) * q : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - p) + (y(1, 0) - y(1, 1)) * (1 - q);
}
const gy = trebevicGroundY;
function landGeo() {
  const g = new THREE.BufferGeometry(), p = new Float32Array(NX * NZ * 3), idx = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) p.set([XS[i], HY[j * NX + i], ZS[j]], (j * NX + i) * 3);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- the cable car ----
// Its line runs straight down the north face at x = CX. [z, height of the cable]: the upper wheel, the mouth of the upper station, the
// five pylons, the mouth of the lower station, the lower wheel. The two cables run CW to either side of it.
export const CX = 0, CW = 2.5, CABLE_H = 4.6;
const LINE = [[-19, CABLE_H], [-37, CABLE_H], [-47, 4.5], [-82, -6.6], [-120, -31], [-158, -52.4], [-190, VAL_Y + CABLE_H + 0.2], [-200, VAL_Y + CABLE_H], [-214, VAL_Y + CABLE_H]];
const PYLONS = [2, 3, 4, 5, 6];
const LSEG = LINE.slice(1).map(([z, y], i) => Math.hypot(z - LINE[i][0], y - LINE[i][1])), LS = LSEG.reduce((a, b) => a + b, 0), LOOP = 2 * LS + 2 * Math.PI * CW;
const down = (s) => { for (let i = 0; i < LSEG.length; i++) { if (s <= LSEG[i] || i === LSEG.length - 1) { const u = clamp(s / LSEG[i], 0, 1); return [LINE[i][0] + (LINE[i + 1][0] - LINE[i][0]) * u, LINE[i][1] + (LINE[i + 1][1] - LINE[i][1]) * u]; } s -= LSEG[i]; } };      // (s metres down the line from the upper wheel: [z, y])
// where the cable is d metres round its loop, and which way a cabin there faces: up the west side, round the upper wheel, down the east side, round the lower wheel
export function cableAt(d) {
  d = ((d % LOOP) + LOOP) % LOOP; const PR = Math.PI * CW;
  if (d < LS) { const [z, y] = down(LS - d); return { x: CX - CW, y, z, ry: 0 }; }
  if (d < LS + PR) { const th = (d - LS) / CW; return { x: CX - CW * Math.cos(th), y: LINE[0][1], z: LINE[0][0] + CW * Math.sin(th), ry: th }; }
  if (d < 2 * LS + PR) { const [z, y] = down(d - LS - PR); return { x: CX + CW, y, z, ry: Math.PI }; }
  const th = (d - 2 * LS - PR) / CW, E = LINE[LINE.length - 1]; return { x: CX + CW * Math.cos(th), y: E[1], z: E[0] - CW * Math.sin(th), ry: Math.PI + th };
}
export const CABLE = { LOOP, LS, v: 3.2 };
const CABINS = 12, CAB_D0 = LS + Math.PI * CW + 14.2;      // (the first of them stands at the platform of the upper station, on the side that goes down)
const CAB_COL = [['#2a6fc4', '#1a4a8a'], ['#f2c230', '#b88a12'], ['#34383e', '#1c1f24'], ['#2f9a55', '#1c6a36'], ['#d8382c', '#961f16'], ['#f4f1e8', '#c4bdaa']];      // the five colours of the Olympic rings, and a white one

// ---------------------------------------------------------------- small shapes ----
const BOX = G.BOX, CYL = G.CYL, CYL12 = G.CYL12, CYL16 = G.CYL16;
const geoOf = (p, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; };
const stick = (p, q, r, r2 = r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r2)); };      // (a round stick from p to q)
const bx = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(mat4(x, y, z, ry, rx, rz));
// a fir's skirt of branches, its hem ragged (the point at +0.5, the hem at -0.5, radius 1), and a tree trunk
// (closed underneath, so that nothing gets up inside it: a bird that dived in between two skirts was held there)
const SKIRT = (() => { const n = 14, p = [0, 0.5, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 0.74 : 1; p.push(Math.sin(a) * r, i % 2 ? -0.3 : -0.5, Math.cos(a) * r); idx.push(0, 1 + i, 1 + (i + 1) % n); } p.push(0, -0.22, 0); for (let i = 0; i < n; i++) idx.push(n + 1, 1 + (i + 1) % n, 1 + i); const g = geoOf(p, idx).toNonIndexed(); g.computeVertexNormals(); return g; })();
const SKIRT_O = (() => { const n = 14, p = [0, 0.5, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 0.74 : 1; p.push(Math.sin(a) * r, i % 2 ? -0.3 : -0.5, Math.cos(a) * r); idx.push(0, 1 + i, 1 + (i + 1) % n); } return geoOf(p, idx); })();      // (the snow on it: open)
const SKIRT6 = (() => { const n = 8, p = [0, 0.5, 0], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 0.76 : 1; p.push(Math.sin(a) * r, i % 2 ? -0.32 : -0.5, Math.cos(a) * r); idx.push(0, 1 + i, 1 + (i + 1) % n); } return geoOf(p, idx); })();
const POLE = new THREE.CylinderGeometry(0.3, 1, 1, 7, 1, true), TRUNK = new THREE.CylinderGeometry(0.7, 1, 1, 8, 1, true);
const STONE0 = (() => { const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, n = []; for (let i = 0; i < P.count; i++) n.push(P.getX(i), P.getY(i), P.getZ(i)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
const CRAG = new THREE.CylinderGeometry(0.8, 1.08, 1, 6);
// half a ball with a floor under it (radius 1): what the bird feels of a dome
const DOME_SOLID = (() => { const d = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), f = new THREE.CircleGeometry(1, 12).rotateX(Math.PI / 2).toNonIndexed(); for (const g of [d, f]) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); } const g = mergeGeometries([d, f]); g.computeVertexNormals(); return g; })();
// a peak with ridges and gullies (radius 1, height 1, its foot at y = 0)
const PEAK = (() => {
  const n = 20, m = 6, RG = [0.2, -0.16, 0.06, -0.2, 0.24, -0.1, 0.02, -0.18, 0.16, -0.12, 0.22, -0.2, 0.08, -0.06, 0.18, -0.22, 0.1, -0.14, 0.12, -0.08], p = [], idx = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const t = j / m, a = i / n * Math.PI * 2, r = t ** 0.8 * (1 + RG[i] * Math.min(1, t * 1.8)); p.push(Math.sin(a) * r, 1 - t ** 1.25 + (t && t < 1 ? 0.03 * Math.sin(i * 2.3 + j * 1.7) : 0), Math.cos(a) * r); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, c = j * n + (i + 1) % n; idx.push(a, a + n, c, c, a + n, c + n); }
  return geoOf(p, idx);
})();

// a cover of snow: a slab with its upper edges rounded off (1 x 1 x 1, standing on y = 0)
const COVER = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 4, 1, 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = P.getY(i), e = Math.max(Math.abs(x), Math.abs(z)); P.setXYZ(i, x * (y > 0 ? 0.94 : 1), y > 0 ? (e > 0.45 ? 0.45 : 1) : 0, z * (y > 0 ? 0.94 : 1)); } g.computeVertexNormals(); return g; })();
// a board that ends in a point (1 long along +x, 1 high, 1 thick): a signpost's arm
const ARROW = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.lineTo(0.8, -0.5); s.lineTo(1, 0); s.lineTo(0.8, 0.5); s.lineTo(0, 0.5); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); })();
// an icicle: a thin point hanging down from y = 0, 1 long
const ICICLE = new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0);

// a ski, 1.8 m long, standing upright on its tail: its tip bent forward (+z), its waist a little narrower
const SKI = (() => { const s = new THREE.Shape(), L = [[0, 0], [0, 1.5], [0.03, 1.66], [0.1, 1.78], [0.2, 1.84]]; L.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); for (let i = L.length - 1; i >= 0; i--) s.lineTo(L[i][0] + 0.022, L[i][1] - (i > 2 ? 0.012 : 0)); const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05).rotateY(-Math.PI / 2); return g; })();
// a sled's runner, seen from the side (along +z, 1.3 long): flat on the snow, bent up and back in front
const RUNNER = (() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.62, 0.03], [0, 0.03], [0.42, 0.03], [0.6, 0.09], [0.7, 0.24], [0.66, 0.4], [0.52, 0.44]].map(([z, y]) => V(0, y, z)), false, 'centripetal'), 18, 0.028, 5))();
// the cone of a fir, 1 long, hanging from y = 0: its scales in rings
const CONE_FIR = (() => { const P = [[0, 0]], n = 9; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, r = 0.3 * Math.sin(Math.PI * (0.12 + 0.88 * u) ** 0.8); P.push([r * 0.72, -(i + 0.1) / n], [r, -(i + 0.75) / n]); } P.push([0, -1]); return new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 9); })();
// what is sprayed on the track's walls, each in a square of 1 x 1 round its middle
const shapeGeo = (draw, holes) => { const s = new THREE.Shape(); draw(s); for (const h of holes || []) { const q = new THREE.Path(); h(q); s.holes.push(q); } return new THREE.ShapeGeometry(s, 6); };
const MOTIF = {
  heart: shapeGeo((s) => { s.moveTo(0, -0.46); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.72, 0, 0.26); s.bezierCurveTo(0.5, 0.72, 0.9, 0.1, 0, -0.46); }),
  star: shapeGeo((s) => { for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.22 : 0.5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); }),
  bolt: shapeGeo((s) => { [[0.1, 0.5], [-0.34, -0.06], [-0.04, -0.06], [-0.18, -0.5], [0.34, 0.1], [0.04, 0.1], [0.3, 0.5]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); }),
  ring: shapeGeo((s) => s.absarc(0, 0, 0.5, 0, Math.PI * 2), [(h) => h.absarc(0, 0, 0.3, 0, Math.PI * 2, true)]),
  arrow: shapeGeo((s) => { [[-0.5, -0.16], [0.1, -0.16], [0.1, -0.42], [0.5, 0], [0.1, 0.42], [0.1, 0.16], [-0.5, 0.16]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); }),
  cloud: shapeGeo((s) => { s.moveTo(-0.34, -0.3); s.bezierCurveTo(-0.62, -0.3, -0.62, 0.06, -0.36, 0.06); s.bezierCurveTo(-0.4, 0.4, 0, 0.46, 0.08, 0.2); s.bezierCurveTo(0.24, 0.42, 0.56, 0.26, 0.42, 0.02); s.bezierCurveTo(0.64, -0.06, 0.56, -0.3, 0.34, -0.3); s.closePath(); }),
  crown: shapeGeo((s) => { [[-0.46, -0.3], [0.46, -0.3], [0.5, 0.34], [0.24, 0.02], [0, 0.42], [-0.24, 0.02], [-0.5, 0.34]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); }),
  flake: shapeGeo((s) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 0.16 : 0.5, w = i % 2 ? 0 : 0.09; if (i % 2) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else { const c = Math.cos(a), d = Math.sin(a); s[i ? 'lineTo' : 'moveTo'](c * 0.2 - d * w, d * 0.2 + c * w); s.lineTo(c * r - d * w, d * r + c * w); s.lineTo(c * r + d * w, d * r - c * w); s.lineTo(c * 0.2 + d * w, d * 0.2 - c * w); } } s.closePath(); }),
};
// big letters and numbers, written with seven strokes each
const GLYPH = (ch) => { const on = { 8: 'abcdefg', 4: 'bcfg', 1: 'bc', 9: 'abcdfg', S: 'acdfg', A: 'abcefg', E: 'adefg', O: 'abcdef', B: 'abcdefg', L: 'def', U: 'bcdef', P: 'abefg', H: 'bcefg', J: 'bcde', C: 'adef' }[ch], seg = { a: [0, 0.42, 0.6, 0.16], d: [0, -0.42, 0.6, 0.16], g: [0, 0, 0.6, 0.16], b: [0.22, 0.21, 0.16, 0.58], c: [0.22, -0.21, 0.16, 0.58], f: [-0.22, 0.21, 0.16, 0.58], e: [-0.22, -0.21, 0.16, 0.58] }; return mergeGeometries([...on].map((k) => { const [x, y, w, h] = seg[k]; return new THREE.PlaneGeometry(w, h).translate(x, y, 0); })); };

// ---------------------------------------------------------------- the bobsleigh track ----
// Its middle line, from the start house high in the south-west down to the finish west of the station
const TRACK_PTS = [[-96, 196], [-94, 176], [-82, 155], [-56, 143], [-34, 125], [-33, 102], [-56, 90], [-84, 99], [-110, 92], [-123, 70], [-111, 48], [-85, 40], [-58, 47], [-36, 37], [-27, 17], [-39, -1], [-62, -8], [-92, -8]];
const TW2 = 1.3, TWALL = 0.3, TFLOOR = 0.4;      // half the width of its floor, how thick its walls are and its floor
function trackLine() {
  const curve = new THREE.CatmullRomCurve3(TRACK_PTS.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), N = Math.round(curve.getLength() / 2.2), P = curve.getSpacedPoints(N), S = [];
  for (let i = 0; i <= N; i++) { const a = P[Math.max(0, i - 1)], c = P[Math.min(N, i + 1)], ry = Math.atan2(c.x - a.x, c.z - a.z); S.push({ x: P[i].x, z: P[i].z, ry, s: i * curve.getLength() / N }); }
  // how sharply it bends (1 / radius; to the right of the way it runs: +), evened out over a few steps
  const turn = S.map((q, i) => { const a = S[Math.max(0, i - 1)], c = S[Math.min(N, i + 1)]; let d = c.ry - a.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); return d / Math.max(0.1, c.s - a.s); });
  S.forEach((q, i) => { let t = 0, n = 0; for (let k = -3; k <= 3; k++) if (S[i + k]) { t += turn[i + k]; n++; } q.turn = t / n; q.bank = sm((Math.abs(q.turn) - 0.018) / 0.04) * sm(q.s / 12) * sm((S[N].s - q.s) / 12); });
  // its height: it keeps a metre or two over the snow where it can, and always runs downhill (between 3 and 17 in a hundred) but for the last run-out
  let y = gy(S[0].x, S[0].z) + 1.5;
  S.forEach((q, i) => { if (i) { const ds = q.s - S[i - 1].s, want = gy(q.x, q.z) + 2.7 + 1.5 * Math.sin(q.s / 34 + 0.6); y = clamp(want, y - 0.17 * ds, y - 0.03 * ds); } q.y = y; });
  for (const q of S) { let low = -1e9; for (const o of [-1.8, 0, 1.8]) low = Math.max(low, gy(q.x + Math.cos(q.ry) * o, q.z - Math.sin(q.ry) * o)); q.y = Math.max(q.y, low + 0.95); q.g = low; }
  return S;
}
// the track cut across: its floor and its two walls [x to the right of the way it runs, y]. hl, hr: how high the left and the right wall stand; bl, br: how far each leans out
function trackCut(hl, bl, hr, br) {
  const P = [], n = 5, xin = (b, t) => TW2 + b * Math.sin(t * 2.0), xo = (b) => TW2 + b + TWALL;
  P.push([-xo(bl), -TFLOOR], [xo(br), -TFLOOR], [xo(br), hr]);
  for (let k = n; k >= 0; k--) P.push([xin(br, k / n), hr * k / n]);
  for (let k = 0; k <= n; k++) P.push([-xin(bl, k / n), hl * k / n]);
  P.push([-xo(bl), hl]);
  return P;
}
const wallsAt = (q) => { const out = q.turn > 0 ? -1 : 1, hi = 1.15 + 2.1 * q.bank, lo = 1.15 - 0.2 * q.bank, lean = 0.6 * q.bank; return out < 0 ? [hi, lean, lo, 0] : [lo, 0, hi, lean]; };      // (the high wall stands on the outside of a bend)
const onTrack = (q, x, y) => [q.x + Math.cos(q.ry) * x, q.y + y, q.z - Math.sin(q.ry) * x];
// a closed piece of the track between the steps i0 and i1
function trackPiece(S, i0, i1) {
  const rings = [], p = [];
  for (let i = i0; i <= i1; i++) rings.push(trackCut(...wallsAt(S[i])).map(([x, y]) => onTrack(S[i], x, y)));
  const m = rings[0].length, tri = (a, b, c) => p.push(...a, ...b, ...c);
  for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < m; k++) { const a = rings[r][k], b = rings[r][(k + 1) % m], c = rings[r + 1][(k + 1) % m], d = rings[r + 1][k]; tri(a, b, c); tri(a, c, d); }
  const flat = trackCut(...wallsAt(S[i0])).map(([x, y]) => new THREE.Vector2(x, y)), cap = (ring, cut, front) => { for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(cut, [])) { const ccw = (cut[b].x - cut[a].x) * (cut[c].y - cut[a].y) - (cut[b].y - cut[a].y) * (cut[c].x - cut[a].x) > 0; if (ccw === front) tri(ring[a], ring[b], ring[c]); else tri(ring[a], ring[c], ring[b]); } };
  cap(rings[0], flat, false); cap(rings[rings.length - 1], trackCut(...wallsAt(S[i1])).map(([x, y]) => new THREE.Vector2(x, y)), true);
  return geoOf(p);
}

// where the floor of the track runs from its middle (under the lily) down to the finish, a point every 11 m: the bird's way in the finale
export function trackWay() { const S = trackLine(), i0 = Math.floor(S.length * 0.5), out = []; for (let i = i0; i < S.length - 2; i += 5) out.push([S[i].x, S[i].y, S[i].z, S[i].s - S[i0].s]); return out; }

export function buildTrebevicWorld(scene) {
  const k = town(scene, {
    seed: 1984, sun: [-0.62, 0.4, 0.67], water: [-1, 0],
    light: { shadow: [0.6, 0.65, 0.82], glow: [1.0, 0.88, 0.74], tint: [1.0, 1.0, 1.04], skyGlow: [0.97, 0.92, 0.9] },
    sky: ['#bcd4ea', '#8fb2d2'], cloudCol: '#f6f8fb',
    clouds: [[-190, 78, -260, 10], [150, 84, -300, 11], [230, 66, 40, 8], [-230, 70, 110, 9], [40, 96, 260, 10], [-60, 60, -420, 12]],
  });
  const { A, box, rr, R, orb, people, smoke, b } = k;
  const { STONE, WOOD_W } = PAL;
  const SN = { tag: 'snow', col: SNOW[0], bleed: SNOW[1] };
  const S = trackLine();

  // ==================== THE MOUNTAIN, THE VALLEY AND THE HILLS BEYOND ====================
  A(landGeo(), 0, 0, 0, { tag: 'hills', col: SNOW[0], bleed: SNOW[1], pat: PAT.grass, ps: 0.7, ink: false });
  const KEEP = [];      // where no tree of the forest may stand: [x, z, radius]
  const keepLine = (x0, z0, x1, z1, w) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / w); for (let i = 0; i <= n; i++) KEEP.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, w]); };
  for (const [px, pz, hw, hd, r] of PADS) { if (hw) keepLine(px - hw, pz, px + hw, pz, hd + 3); else KEEP.push([px, pz, r + 3]); }
  for (let i = 0; i < S.length; i += 2) KEEP.push([S[i].x, S[i].z, 6.5]);
  keepLine(CX, -12, CX, -226, 9);                                    // under the cable car
  keepLine(34, 64, 66, 132, 20);                                     // the meadow where the children sledge
  const free = (x, z, m = 0) => KEEP.every(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 > (r + m) ** 2);
  // a way trodden in the snow: a ribbon laid on the land along the points [x, z], hw wide to either side
  const way = (pts, hw = 1.1, col = '#dde5f0', low = '#a9b9d0') => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), n = Math.ceil(c.getLength() / 1.3), P = c.getSpacedPoints(n), p = [];
    const at = (i, s) => { const a = P[Math.max(0, i - 1)], e = P[Math.min(n, i + 1)], l = Math.hypot(e.x - a.x, e.z - a.z) || 1, x = P[i].x + (e.z - a.z) / l * s * hw * (1 + 0.12 * Math.sin(i * 1.7)), z = P[i].z - (e.x - a.x) / l * s * hw * (1 + 0.12 * Math.sin(i * 1.7)); return [x, gy(x, z) + 0.05, z]; };
    for (let i = 0; i < n; i++) { const a = at(i, -1), m = at(i, 0), e = at(i, 1), a2 = at(i + 1, -1), m2 = at(i + 1, 0), e2 = at(i + 1, 1); p.push(...a, ...a2, ...m, ...m, ...a2, ...m2, ...m, ...m2, ...e, ...e, ...m2, ...e2); KEEP.push([P[i].x, P[i].z, hw + 1.6]); }
    A(geoOf(p), 0, 0, 0, { tag: 'hills', col, bleed: low, solid: false, air: true, ink: false, shadow: false });
  };
  const FIRS = [['#2c5a40', '#183826'], ['#34634a', '#1c3e2a'], ['#27523f', '#15332a'], ['#3b6a4a', '#213f2a']];
  // (what is drawn of a skirt is open underneath; what the bird feels is closed, so that it cannot get up inside one. The far ones are drawn only)
  const firParts = (x, z, s = 1, t = 'suma', far = false, y = gy(x, z)) => {
    const h = frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), h2 = frac(h * 97.31), slim = 0.85 + h * 0.3, tall = 0.9 + h2 * 0.3, n = far ? 3 : 4, [c1, c2] = FIRS[Math.floor(h2 * 4)], SK = far ? SKIRT6 : SKIRT_O;
    A(POLE, x, y + 3.9 * tall * s, z, { tag: t, col: '#5d4634', bleed: '#3b2b1f', hull: !far, ink: false, solid: !far }, 0, 0, 0, [0.3 * s, 8.2 * tall * s, 0.3 * s]);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), r = (2.5 - 1.85 * u) * slim * (1 + 0.08 * Math.sin(i * 2.4 + h * 6)), hh = (3.5 - 1.3 * u) * tall, yy = y + (2.3 + u * 5.4) * tall * s, ry = h * 6 + i * 0.7;
      A(SK, x, yy, z, { tag: t, col: c1, bleed: c2, hull: true, sway: 0.04, solid: false }, ry, (h - 0.5) * 0.08, (h2 - 0.5) * 0.08, [r * s, hh * s, r * s]);
      if (!far) b.block(SKIRT, mat4(x, yy, z, ry, (h - 0.5) * 0.08, (h2 - 0.5) * 0.08, [r * s, hh * s, r * s]), { tag: t, obj: b.cur.id });
      if (!far || i) A(SK, x, yy + hh * 0.2 * s, z, { tag: t, col: SNOW[0], bleed: SNOW[1], solid: false, ink: false, sway: 0.04 }, ry + 0.22, (h - 0.5) * 0.08, (h2 - 0.5) * 0.08, [r * 0.8 * s, hh * 0.62 * s, r * 0.8 * s]);      // (the snow on its branches)
    }
  };
  const fir = (...a) => b.object(() => firParts(...a));
  // snow lying on something: a soft white cover w wide and d deep, its top at y
  const cover = (w, d, x, y, z, ry = 0, h = 0.16, o = {}) => A(COVER, x, y, z, { ...SN, solid: false, ink: false, hull: true, ...o }, ry, 0, 0, [w, h, d]);

  // ==================== THE CABLE CAR ====================
  const cableY = (z) => { for (let i = 0; i < LINE.length - 1; i++) if (z <= LINE[i][0] && z >= LINE[i + 1][0]) return LINE[i][1] + (LINE[i + 1][1] - LINE[i][1]) * (LINE[i][0] - z) / (LINE[i][0] - LINE[i + 1][0]); return LINE[0][1]; };
  const STEEL = ['#8d959e', '#5b626b'], DARK = ['#4a4f57', '#2b2f35'];
  b.object(() => {      // the two cables ('sajla'): from pylon to pylon, and round both wheels
    const SJ = { tag: 'sajla', col: '#5a6f84', bleed: '#2b3947', edge: 50, wall: true };
    for (const s of [-1, 1]) for (let i = 0; i < LINE.length - 1; i++) b.add(CYL, stick([CX + s * CW, LINE[i][1], LINE[i][0]], [CX + s * CW, LINE[i + 1][1], LINE[i + 1][0]], 0.07), SJ);
    for (const [e, turn] of [[LINE[0], Math.PI], [LINE[LINE.length - 1], 0]]) A(new THREE.TorusGeometry(CW, 0.07, 6, 20, Math.PI), CX, e[1], e[0], { ...SJ, solid: false }, turn, Math.PI / 2, 0);
  });
  b.object(() => {      // the pylons ('stub'): a steel mast on its footing, the arm across its head, and under each end of it the wheels the cable runs along
    const SB = { tag: 'stub', col: STEEL[0], bleed: STEEL[1] };
    for (const i of PYLONS) {
      const [z, cyv] = LINE[i], base = gy(CX, z) - 0.6, top = cyv + 1.0, pitch = Math.atan((LINE[i + 1][1] - LINE[i - 1][1]) / (LINE[i + 1][0] - LINE[i - 1][0]));      // (how steeply the cable climbs towards the mountain there)
      box(2.2, 1.0, 2.2, CX, base + 0.5, z, { ...SB, col: '#bdb8ae', bleed: '#8d887e' });
      A(new THREE.CylinderGeometry(0.3, 0.52, 1, 10), CX, (base + 1 + top) / 2, z, { ...SB, edge: 50 }, 0, 0, 0, [1, top - base - 1, 1]);
      box(2 * CW + 1.1, 0.42, 0.5, CX, top, z, SB);
      box(0.9, 0.08, 1.5, CX, top + 0.26, z, { ...SB, col: DARK[0], bleed: DARK[1] });      // (the little platform for whoever looks after it)
      for (const s of [-1, 1]) {
        b.push(mat4(CX + s * CW, cyv, z, 0, -pitch));
        box(0.2, 0.22, 2.6, 0, 0.5, 0, { ...SB, col: DARK[0], bleed: DARK[1] }); box(0.16, 0.36, 0.16, 0, 0.78, 0, { ...SB, solid: false });
        for (const oz of [-1.0, -0.34, 0.34, 1.0]) A(CYL12, 0, 0.25, oz, { ...SB, col: DARK[0], bleed: DARK[1], solid: false }, 0, 0, Math.PI / 2, [0.18, 0.12, 0.18]);
        b.pop();
      }
      for (let y = base + 1.6; y < top - 1; y += 0.9) box(0.5, 0.05, 0.05, CX, y, z + 0.5, { ...SB, col: DARK[0], bleed: DARK[1], solid: false, ink: false });      // (the rungs up its side)
    }
  });
  // the cabins ('kabina'): each a figure of its own, so that it can travel. A coloured body with big windows all round, hung on its arm from the grip on the cable
  const cabinGeo = ([col, low]) => tinted([
    [bx(1.9, 0.95, 2.1, 0, -3.12, 0), col, low], [bx(1.9, 0.2, 2.1, 0, -1.62, 0), col, low], [bx(1.7, 0.12, 1.9, 0, -1.48, 0), '#e9ecef', '#b3bac2'], [bx(1.96, 0.14, 2.16, 0, -3.62, 0), '#3a3f46', '#22262b'],
    ...[[-0.89, -0.99], [0.89, -0.99], [-0.89, 0.99], [0.89, 0.99]].map(([x, z]) => [bx(0.14, 1.0, 0.14, x, -2.2, z), col, low]),
    [bx(1.72, 0.94, 2.02, 0, -2.2, 0), '#bfe1f2', '#7fb0cc'], [bx(1.82, 0.94, 1.92, 0, -2.2, 0), '#bfe1f2', '#7fb0cc'],
    [bx(0.1, 1.16, 0.1, 0, -0.9, 0), '#3a3f46', '#22262b'], [bx(0.5, 0.1, 0.12, 0, -1.44, 0), '#3a3f46', '#22262b'], [bx(0.22, 0.3, 0.6, 0, -0.16, 0), '#3a3f46', '#22262b'],
    ...[-1, 1].map((s) => [bx(0.06, 0.5, 0.5, s * 0.96, -2.95, 0), '#f4f1e8', '#c9c2b0']),
  ]);
  const cabins = [];
  for (let i = 0; i < CABINS; i++) {
    const d0 = CAB_D0 + i * LOOP / CABINS, at = cableAt(d0), g = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.ry; scene.add(g);
    dynMesh(cabinGeo(CAB_COL[i % CAB_COL.length]), 'kabina', '#ffffff', '#ffffff', g, 0, 0, 0, 1, 1.3);
    const body = b.block(BOX, mat4(at.x, at.y - 2.57, at.z, at.ry, 0, 0, [1.96, 2.24, 2.16]), { wall: true, tag: 'kabina' }), arm = b.block(BOX, mat4(at.x, at.y - 0.75, at.z, at.ry, 0, 0, [0.22, 1.5, 0.6]), { wall: true, tag: 'kabina' });
    cabins.push({ g, d0, body, arm });
  }

  // ---- the upper station ('stanica'): a hall open to the north, where the cabins come in under its roof and turn round the great wheel ----
  const ST = { z0: -35.4, z1: -12.6, hw: 6.4, floor: 0.4, eave: 7.2 }, SZ = (ST.z0 + ST.z1) / 2, SD = ST.z1 - ST.z0;
  b.object(() => {
    const CO = { tag: 'stanica', col: '#cfcac0', bleed: '#9d988d' }, TI = { tag: 'stanica', col: '#b9824c', bleed: '#7d5226', pat: PAT.planks, ps: 2.2 }, AN = { tag: 'stanica', col: '#474c54', bleed: '#2a2e34' }, GL = { tag: 'stanica', col: '#c4e3f2', bleed: '#86b6d0', wall: true };
    box(2 * ST.hw + 0.8, ST.floor, SD + 0.8, CX, ST.floor / 2, SZ, CO);
    for (const s of [-1, 1]) for (const z of [ST.z0 + 0.5, SZ, ST.z1 - 0.5]) box(0.5, ST.eave - ST.floor, 0.5, CX + s * ST.hw, (ST.eave + ST.floor) / 2, z, { ...AN, wall: true });
    box(2 * ST.hw + 2.2, 0.5, SD + 2.4, CX, ST.eave + 0.25, SZ - 0.4, AN);                                                 // the flat roof, and the timber band under its edge
    for (const s of [-1, 1]) box(0.22, 1.1, SD + 2.0, CX + s * (ST.hw + 0.9), ST.eave - 0.55, SZ - 0.4, { ...TI, wall: true });
    box(2 * ST.hw + 2.0, 1.1, 0.22, CX, ST.eave - 0.55, ST.z1 + 0.7, { ...TI, wall: true });
    // the wall towards the mountain: glass to either side of the way in
    for (const s of [-1, 1]) { box(ST.hw - 1.9, 3.6, 0.14, CX + s * (ST.hw + 1.7) / 2, ST.floor + 1.8, ST.z1 - 0.5, GL); box(0.2, 3.6, 0.26, CX + s * 1.75, ST.floor + 1.8, ST.z1 - 0.5, { ...AN, wall: true }); }
    box(2 * ST.hw, 0.3, 0.3, CX, ST.floor + 3.75, ST.z1 - 0.5, { ...AN, wall: true });
    box(2 * ST.hw, ST.eave - ST.floor - 3.9, 0.2, CX, (ST.eave + ST.floor + 3.9) / 2, ST.z1 - 0.5, { ...TI, wall: true });
    // its sides: glass along the back half, a rail along the front
    for (const s of [-1, 1]) {
      box(0.14, 3.6, SD / 2 - 0.7, CX + s * ST.hw, ST.floor + 1.8, (SZ + ST.z1) / 2 - 0.2, GL); box(0.3, 0.3, SD / 2 - 0.5, CX + s * ST.hw, ST.floor + 3.75, (SZ + ST.z1) / 2 - 0.2, { ...AN, wall: true });
      box(0.1, 0.1, SD / 2 - 0.7, CX + s * ST.hw, ST.floor + 1.1, (SZ + ST.z0) / 2 + 0.2, { ...AN, wall: true }); box(0.06, 0.06, SD / 2 - 0.7, CX + s * ST.hw, ST.floor + 0.6, (SZ + ST.z0) / 2 + 0.2, { ...AN, wall: true, ink: false });
    }
    for (const [w, y, zz] of [[3.2, 0.13, 1.0], [3.2, 0.27, 0.5]]) box(w, 0.14, zz, CX, y - 0.07, ST.z1 + 0.4 + zz / 2, CO);      // (two steps up to the door)
    // the yellow line that keeps people back from the cabins
    for (const s of [-1, 1]) box(0.14, 0.02, SD - 6, CX + s * 4.3, ST.floor + 0.012, SZ - 2.4, { tag: 'stanica', col: '#f2c230', bleed: '#b88a12', solid: false, ink: false });
    // what drives the wheel hangs from the roof: its shaft and its housing
    A(CYL12, CX, (ST.eave + CABLE_H + 0.3) / 2, LINE[0][0], { ...AN, wall: true }, 0, 0, 0, [0.22, ST.eave - CABLE_H - 0.3, 0.22]);
    box(2.2, 0.8, 1.6, CX, ST.eave - 0.4, LINE[0][0], { ...AN, col: '#d8382c', bleed: '#961f16' });
  });
  box(2 * ST.hw + 2.3, 0.34, SD + 2.5, CX, ST.eave + 0.67, SZ - 0.4, { ...SN, orb: 'stanica' });      // (snow on its roof)
  // the great wheel ('kotac'): a red rim, six spokes and a hub, lying under the roof
  const wheel = (z, y, t = 'kotac') => b.object(() => {
    const KT = { tag: t, col: '#d8382c', bleed: '#961f16' }, KD = { tag: t, col: DARK[0], bleed: DARK[1] };
    A(new THREE.TorusGeometry(CW - 0.12, 0.17, 6, 28), CX, y, z, { ...KT, hull: true, solid: false }, 0, Math.PI / 2, 0, [1, 1, 1.3]);
    A(CYL16, CX, y, z, { ...KD, solid: false }, 0, 0, 0, [0.5, 0.44, 0.5]);
    for (let i = 0; i < 3; i++) box(2 * CW - 0.5, 0.2, 0.2, CX, y, z, { ...KT, solid: false }, i * Math.PI / 3 + 0.2);
    b.block(CYL16, mat4(CX, y, z, 0, 0, 0, [CW - 0.2, 0.36, CW - 0.2]), { tag: t, orb: t });      // (a hand's breadth inside the cable: the cabins' grips go round it)
  });
  wheel(LINE[0][0], CABLE_H); wheel(LINE[LINE.length - 1][0], LINE[LINE.length - 1][1], 'zicara');


  // ==================== SARAJEVO IN THE VALLEY ====================
  const CITY = VAL_Y, TILE = ['#c0563a', '#8c3a22'], QUAY = ['#cfc8b8', '#9a9382'];
  const WALLS = [['#f4ead6', '#cdbf9f'], ['#efd9aa', '#c2a468'], ['#eccbb2', '#bc9074'], ['#d6dfdc', '#a2b4b0'], ['#f1e2c0', '#c8b68a']];
  // the Miljacka ('rijeka') between its stone walls
  box(1500, 0.1, RIVER.z1 - RIVER.z0, 0, RIVER.y - 0.05, (RIVER.z0 + RIVER.z1) / 2, { tag: 'rijeka', col: '#6f9fae', bleed: '#44788a', pat: PAT.water, hatch: 0, water: true, ink: false });
  b.object(() => { for (const z of [RIVER.z0 - 0.5, RIVER.z1 + 0.5]) { box(620, 4.2, 0.9, 0, CITY - 3.2 + 2.1, z, { tag: 'grad', col: QUAY[0], bleed: QUAY[1], pat: PAT.blocks, ps: 0.5 }); box(620, 0.24, 1.1, 0, CITY + 1.0, z, { tag: 'grad', col: '#e2dccd', bleed: '#aaa392', wall: true }); } });
  // the streets along both banks, and the square before the mosque and the City Hall
  for (const [x, z, w, d] of [[0, -232.5, 420, 5], [0, -253.5, 420, 5], [0, -257.5, 110, 3]]) box(w, 0.06, d, x, CITY + 0.03, z, { tag: 'town', col: '#d9d3c6', bleed: '#a8a294', pat: PAT.cobble, ps: 0.5, ink: false, solid: false });
  // the old stone bridge ('most'): three arches, a parapet on either side
  const BR = { x: -14, w: 5.2 };
  b.object(() => {
    const MO = { tag: 'most', col: '#d6cfbf', bleed: '#9e9684', pat: PAT.blocks, ps: 0.45 }, L = RIVER.z1 - RIVER.z0 + 3, bay = L / 3, zm = (RIVER.z0 + RIVER.z1) / 2;
    for (let i = 0; i < 3; i++) A(archBay(bay, 4.0, bay - 1.3, 0.9, 3.1, BR.w), BR.x, CITY - 3.2, zm + (i - 1) * bay, MO, Math.PI / 2);
    for (const s of [-1, 1]) box(0.34, 0.8, L + 2.4, BR.x + s * (BR.w / 2 - 0.17), CITY + 1.2, zm, { ...MO, wall: true });
    for (const s of [-1, 1]) for (const z of [zm - bay / 2, zm + bay / 2]) A(new THREE.CylinderGeometry(0.2, 0.9, 3.4, 4), BR.x + s * (BR.w / 2 + 0.3), CITY - 1.5, z, { ...MO, solid: false }, Math.PI / 4);      // (cutwaters on its piers)
  });
  for (const x of [-118, 84]) b.object(() => {      // two plainer bridges farther along
    const zm = (RIVER.z0 + RIVER.z1) / 2; box(6, 0.7, 16, x, CITY + 0.45, zm, { tag: 'grad', col: '#bdb8ae', bleed: '#8a857a' });
    for (const s of [-1, 1]) { box(0.14, 0.9, 16, x + s * 2.9, CITY + 1.25, zm, { tag: 'grad', col: DARK[0], bleed: DARK[1], wall: true }); box(0.8, 3.8, 0.8, x + s * 2, CITY - 1.3, zm, { tag: 'grad', col: '#bdb8ae', bleed: '#8a857a' }); }
  });

  // the City Hall ('vijecnica'): striped in ochre and red, an arcade along its front, towers at its corners, a glass dome in the middle
  const VJ = { x: 46, z: -268, w: 24, d: 15, h: 11.2 };
  b.object(() => {
    const O = { tag: 'vijecnica', col: '#e2a74a', bleed: '#b47e26' }, Rd = { tag: 'vijecnica', col: '#c06a44', bleed: '#8a4526' }, C = { tag: 'vijecnica', col: '#f0e6cc', bleed: '#c4b690' }, DK = { tag: 'vijecnica', col: '#3c2c22', bleed: '#231811', solid: false, ink: false };
    b.push(mat4(VJ.x, CITY, VJ.z));
    const n = 8, bh = VJ.h / n; for (let i = 0; i < n; i++) box(VJ.w, bh, VJ.d, 0, bh * (i + 0.5), 0, i % 2 ? Rd : O);
    box(VJ.w + 0.7, 0.5, VJ.d + 0.7, 0, VJ.h + 0.25, 0, C);
    A(mergeGeometries([...span(-VJ.w / 2 + 0.3, VJ.w / 2 - 0.3, 1.3).flatMap((x) => [bx(0.6, 0.8, 0.5, x, VJ.h + 0.9, VJ.d / 2 + 0.05), bx(0.6, 0.8, 0.5, x, VJ.h + 0.9, -VJ.d / 2 - 0.05)]), ...span(-VJ.d / 2 + 1.2, VJ.d / 2 - 1.2, 1.3).flatMap((z) => [bx(0.5, 0.8, 0.6, VJ.w / 2 + 0.05, VJ.h + 0.9, z), bx(0.5, 0.8, 0.6, -VJ.w / 2 - 0.05, VJ.h + 0.9, z)])]), 0, 0, 0, { ...C, solid: false });      // (its battlements)
    // the arcade of the front, towards the river: seven arches on columns, dark behind them
    box(VJ.w - 5.6, 4.6, 0.3, 0, 2.4, VJ.d / 2 + 0.4, DK);
    for (let i = 0; i < 7; i++) A(archBay(2.6, 5.2, 1.9, 2.2, 4.3, 1.1, 0.7), (i - 3) * 2.6, 0, VJ.d / 2 + 1.0, C);
    box(7 * 2.6 + 0.4, 0.5, 1.5, 0, 5.45, VJ.d / 2 + 0.9, Rd);
    // the tall windows above it, and along the sides
    const win = (x, y, z, ry) => { b.push(mat4(x, y, z, ry)); box(0.9, 2.0, 0.16, 0, 0, 0, DK); A(CYL12, 0, 1.0, 0, DK, 0, Math.PI / 2, 0, [0.45, 0.16, 0.45]); box(1.3, 0.16, 0.2, 0, -1.08, 0.02, { ...C, solid: false, ink: false }); b.pop(); };
    for (let i = 0; i < 7; i++) win((i - 3) * 2.6, 8.0, VJ.d / 2 + 0.03, 0);
    for (const s of [-1, 1]) for (const z of [-4.4, -1.5, 1.4, 4.3]) for (const y of [3.0, 8.0]) win(s * (VJ.w / 2 + 0.03), y, z, s * Math.PI / 2);
    for (let i = 0; i < 8; i++) for (const y of [3.0, 8.0]) win((i - 3.5) * 2.7, y, -VJ.d / 2 - 0.03, Math.PI);
    // the corner towers
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (VJ.w / 2 - 1.2), z = sz * (VJ.d / 2 - 1.2); for (let i = 0; i < 2; i++) box(3.4, 1.3, 3.4, x, VJ.h + 0.65 + i * 1.3, z, i % 2 ? O : Rd); box(3.9, 0.4, 3.9, x, VJ.h + 2.8, z, C); A(hipRoofGeo(3.2, 3.2, 1.5), x, VJ.h + 3.0, z, { tag: 'vijecnica', col: '#7f96a0', bleed: '#50666f' }); }
    // the six-sided drum and its dome of glass
    A(new THREE.CylinderGeometry(4.6, 4.9, 2.6, 6), 0, VJ.h + 1.8, 0, O); A(new THREE.CylinderGeometry(4.8, 4.8, 0.4, 6), 0, VJ.h + 3.3, 0, C);
    A(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, VJ.h + 3.5, 0, { tag: 'vijecnica', col: '#8fb6c6', bleed: '#557f92', hull: true }, 0, 0, 0, [4.2, 2.6, 4.2]);
    A(CYL, 0, VJ.h + 6.5, 0, { ...C, solid: false }, 0, 0, 0, [0.12, 1.2, 0.12]);
    for (const [w, y, zz] of [[9, 0.15, 3.4], [8, 0.3, 2.8]]) box(w, 0.16, zz - 1.6, 0, y, VJ.d / 2 + 1.6 + (zz - 1.6) / 2, C);      // (the steps before it)
    b.pop();
  });
  box(VJ.w + 0.4, 0.3, VJ.d + 0.4, VJ.x, CITY + VJ.h + 0.66, VJ.z, { ...SN, solid: false, ink: false });

  // the mosque ('dzamija') with its great dome and its porch of little domes, and its minaret ('munara')
  const DZ = { x: -42, z: -269, w: 12, h: 8.2 }, MN = { x: -33.6, z: -262.4 };
  b.object(() => {
    const W = { tag: 'dzamija', col: '#f1ece0', bleed: '#c2baa6' }, LEAD = { tag: 'dzamija', col: '#8a959e', bleed: '#59646e' }, DK = { tag: 'dzamija', col: '#3c2c22', bleed: '#231811', solid: false, ink: false };
    b.push(mat4(DZ.x, CITY, DZ.z));
    box(DZ.w, DZ.h, DZ.w, 0, DZ.h / 2, 0, { ...W, pat: PAT.blocks, ps: 0.4 });
    A(new THREE.CylinderGeometry(5.3, 5.7, 2.0, 8), 0, DZ.h + 1.0, 0, W, Math.PI / 8);
    A(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, DZ.h + 2.0, 0, { ...LEAD, hull: true }, 0, 0, 0, [5.2, 4.4, 5.2]);
    A(CYL, 0, DZ.h + 7.1, 0, { tag: 'dzamija', col: '#e0b040', bleed: '#a07818', solid: false }, 0, 0, 0, [0.1, 1.5, 0.1]); A(G.SPHERE, 0, DZ.h + 6.7, 0, { tag: 'dzamija', col: '#e0b040', bleed: '#a07818', solid: false }, 0, 0, 0, 0.28);
    // the porch before its door (towards the river): five arches, five little domes
    box(DZ.w + 1.0, 0.4, 3.6, 0, 4.5, DZ.w / 2 + 1.8, W);
    for (let i = 0; i < 5; i++) { A(archBay(2.6, 4.3, 1.9, 2.0, 3.7, 0.5, 0.72), (i - 2) * 2.6, 0, DZ.w / 2 + 3.3, W); A(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), (i - 2) * 2.6, 4.7, DZ.w / 2 + 1.8, { ...LEAD, hull: true, solid: false }, 0, 0, 0, [1.15, 0.9, 1.15]); }
    box(DZ.w + 1.0, 0.3, 3.9, 0, 0.15, DZ.w / 2 + 1.8, { ...W, col: '#d9d3c6', bleed: '#a8a294' });
    box(1.5, 2.8, 0.14, 0, 1.6, DZ.w / 2 + 0.03, DK); A(CYL12, 0, 3.0, DZ.w / 2 + 0.03, DK, 0, Math.PI / 2, 0, [0.75, 0.14, 0.75]);
    for (const s of [-1, 1]) for (const x of [2.4, 4.6]) { box(0.8, 1.6, 0.14, s * x, 2.2, DZ.w / 2 + 0.03, DK); A(CYL12, s * x, 3.0, DZ.w / 2 + 0.03, DK, 0, Math.PI / 2, 0, [0.4, 0.14, 0.4]); }
    for (const s of [-1, 1]) for (const z of [-3, 0, 3]) for (const y of [2.4, 6.0]) { box(0.14, 1.5, 0.8, s * (DZ.w / 2 + 0.03), y, z, DK); }
    b.pop();
  });
  box(1.3, 0.1, 1.3, DZ.x, CITY + 0.1, DZ.z, { tag: 'dzamija', col: '#f1ece0', solid: false, ink: false });
  b.object(() => {
    const M = { tag: 'munara', col: '#f4f0e6', bleed: '#b9b3a2' }, LEAD = { tag: 'munara', col: '#8a959e', bleed: '#59646e' };
    b.push(mat4(MN.x, CITY, MN.z));
    box(2.4, 4.2, 2.4, 0, 2.1, 0, { ...M, pat: PAT.blocks, ps: 0.4 }); A(new THREE.CylinderGeometry(0.95, 1.7, 1.6, 8), 0, 5.0, 0, M, Math.PI / 8);
    A(new THREE.CylinderGeometry(0.82, 0.95, 14.4, 12), 0, 13.0, 0, { ...M, edge: 50 });
    A(new THREE.CylinderGeometry(1.5, 0.84, 1.1, 12), 0, 20.2, 0, M); A(new THREE.CylinderGeometry(1.56, 1.56, 0.9, 12, 1, true), 0, 21.2, 0, { ...M, col: '#e4dfd2', wall: true }); A(CYL12, 0, 20.8, 0, { ...M, orb: 'munara' }, 0, 0, 0, [1.5, 0.1, 1.5]);      // the balcony the muezzin calls from
    A(new THREE.CylinderGeometry(0.66, 0.72, 4.6, 12), 0, 23.1, 0, { ...M, edge: 50 });
    A(new THREE.ConeGeometry(0.86, 4.6, 12), 0, 27.7, 0, { ...LEAD, hull: true });
    A(CYL, 0, 30.5, 0, { tag: 'munara', col: '#e0b040', bleed: '#a07818', solid: false }, 0, 0, 0, [0.06, 1.2, 0.06]); A(G.SPHERE, 0, 30.2, 0, { tag: 'munara', col: '#e0b040', bleed: '#a07818', solid: false }, 0, 0, 0, 0.17);
    box(0.5, 1.5, 0.1, 0, 21.4, 0.74, { tag: 'munara', col: '#3c2c22', bleed: '#231811', solid: false, ink: false });
    b.pop();
  });
  // the yard of the mosque: its wall, and the fountain under its little roof
  b.object(() => {
    const W = { tag: 'town', col: '#e9e3d4', bleed: '#b3ab98' };
    for (const [x, z, w, d] of [[DZ.x - 9.4, DZ.z + 2, 0.5, 20], [DZ.x + 12.6, DZ.z - 3.4, 0.5, 9.2]]) box(w, 1.6, d, x, CITY + 0.8, z, W);
    const fx = DZ.x - 4.6, fz = DZ.z + 9.4;
    A(CYL12, fx, CITY + 0.45, fz, W, 0, 0, 0, [1.2, 0.9, 1.2]); A(CYL12, fx, CITY + 0.92, fz, { tag: 'town', col: '#8fc0d0', bleed: '#5a94a8', solid: false, ink: false }, 0, 0, 0, [1.05, 0.04, 1.05]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; A(CYL, fx + Math.cos(a) * 1.7, CITY + 1.4, fz + Math.sin(a) * 1.7, { tag: 'town', col: WOOD_W[0], bleed: WOOD_W[1], wall: true }, 0, 0, 0, [0.09, 2.8, 0.09]); }
    A(new THREE.ConeGeometry(2.5, 1.5, 6), fx, CITY + 3.5, fz, { tag: 'town', col: '#8a959e', bleed: '#59646e' });
  });

  // the houses of the old town: red roofs with a cap of snow, some windows lit. They climb the foot of the mountain on this side of the river and the hills beyond it
  const ROOF4 = hipRoofGeo(1, 1, 1), WIN = new THREE.PlaneGeometry(1, 1);
  const houseParts = (x, z, w, d, h, ry, n, far) => {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = (w * c + d * s) / 2, ez = (w * s + d * c) / 2, y = Math.min(gy(x - ex, z - ez), gy(x + ex, z - ez), gy(x - ex, z + ez), gy(x + ex, z + ez)) - 0.3, H = h + (gy(x, z) - y), rh = 1.9 + (n % 3) * 0.3, wc = WALLS[n % WALLS.length];
    b.push(mat4(x, y, z, ry));
    box(w, H, d, 0, H / 2, 0, { tag: 'grad', col: wc[0], bleed: wc[1], solid: !far, ink: !far });
    A(ROOF4, 0, H, 0, { tag: 'krovovi', col: n % 7 === 3 ? '#8f8a80' : TILE[0], bleed: n % 7 === 3 ? '#625d54' : TILE[1], pat: PAT.roof, ps: 1.1, solid: !far, ink: !far }, 0, 0, 0, [w + 0.9, rh, d + 0.9]);
    A(ROOF4, 0, H + rh * 0.42, 0, { ...SN, solid: false, ink: false }, 0, 0, 0, [(w + 0.9) * 0.6, rh * 0.6, (d + 0.9) * 0.6]);
    if (!far) {
      for (const [ox, f] of [[-w * 0.26, 0], [w * 0.26, 1]]) for (let fl = 0; fl < (h > 5 ? 2 : 1); fl++) { const lit = (n + f + fl * 3) % 3 === 0; A(WIN, ox, H - h + 1.7 + fl * 2.8, d / 2 + 0.03, { tag: 'grad', col: lit ? '#f6d782' : '#4a3a30', bleed: lit ? '#d9a83a' : '#2c211a', solid: false, ink: false }, 0, 0, 0, [0.95, 1.1, 1]); A(WIN, ox, H - h + 1.7 + fl * 2.8, -d / 2 - 0.03, { tag: 'grad', col: !lit ? '#f6d782' : '#4a3a30', bleed: !lit ? '#d9a83a' : '#2c211a', solid: false, ink: false }, Math.PI, 0, 0, [0.95, 1.1, 1]); }
      box(0.5, 1.2, 0.5, w * 0.22, H + rh * 0.62, d * 0.1, { tag: 'grad', col: '#b7afa0', bleed: '#847c6e', solid: false, ink: false });
    }
    b.pop();
  };
  const cityHouse = (...a) => b.object(() => houseParts(...a));
  const CITY_KEEP = [[CX, -212, 13, 22], [VJ.x, VJ.z + 2, VJ.w / 2 + 5, VJ.d / 2 + 9], [DZ.x + 1.5, DZ.z + 3, 13, 14], [BR.x, -243, 5, 18], [-118, -243, 5, 14], [84, -243, 5, 14]];
  const cityFree = (x, z, m) => CITY_KEEP.every(([kx, kz, hw, hd]) => Math.abs(x - kx) > hw + m || Math.abs(z - kz) > hd + m);
  const chimneys = [];
  {
    let n = 0;
    const farOnes = [];
    for (let z = -327; z <= -176; z += 10.5) for (let x = -214; x <= 214; x += 11.5) {
      const hx = x + rr(-2.6, 2.6), hz = z + rr(-2.4, 2.4), w = rr(6.2, 8.6), d = rr(5.4, 7); n++;
      if (hz > RIVER.z0 - 12 && hz < RIVER.z1 + 12) continue;                                // the river and its streets
      if (Math.abs(hx - CX) < 12 && hz > -200) continue;                                     // under the cable car
      if (!cityFree(hx, hz, 5) || R() < (hz > -200 ? 0.45 : 0.1)) continue;
      const far = Math.abs(hx) > 190 || hz < -300, a = [hx, hz, w, d, R() < 0.45 ? 6.2 : 3.6, rr(-0.14, 0.14), n, far];
      if (far) farOnes.push(a); else cityHouse(...a);
      if (!far && n % 9 === 0) chimneys.push([hx + w * 0.22, hz + d * 0.1]);
    }
    // the hills north of the city, and the valley on both sides: farther houses, only their shapes (one piece of the drawing, sent in one go)
    for (let i = 0; i < 260; i++) { const x = rr(-520, 520), z = rr(-470, -180); if ((Math.abs(x) < 220 && z > -334) || gy(x, z) > VAL_Y + 46) continue; farOnes.push([x, z, rr(7, 10), rr(6, 8), R() < 0.3 ? 7 : 4, rr(-0.3, 0.3), n++, true]); }
    b.object(() => { for (const a of farOnes) houseParts(...a); });
  }
  // bare limes and lamps along both quays
  b.object(() => {
    const TRE = { tag: 'town', col: '#7d6a55', bleed: '#4e4030' }, LMP = { tag: 'town', col: DARK[0], bleed: DARK[1] };
    for (const z of [RIVER.z1 + 2.6, RIVER.z0 - 2.6]) for (let x = -200; x <= 200; x += 13) {
      if (Math.abs(x - BR.x) < 6 || Math.abs(x + 118) < 6 || Math.abs(x - 84) < 6) continue;
      if ((x / 13) % 2) { A(CYL, x, CITY + 2.0, z, { ...LMP, wall: true }, 0, 0, 0, [0.07, 4.0, 0.07]); A(G.ICO0, x, CITY + 4.1, z, { tag: 'town', col: '#f6d782', bleed: '#d9a83a', solid: false, hull: true }, 0, 0, 0, [0.22, 0.26, 0.22]); }
      else { b.add(TRUNK, stick([x, CITY - 0.1, z], [x + 0.1, CITY + 3.2, z], 0.22, 0.22), { ...TRE, hull: true }); for (let j = 0; j < 5; j++) { const a = j * 1.26 + x; b.add(TRUNK, stick([x + 0.05, CITY + 2.0 + j * 0.3, z], [x + Math.cos(a) * 1.7, CITY + 3.6 + j * 0.5, z + Math.sin(a) * 1.3], 0.08, 0.08), { ...TRE, solid: false, hull: true }); } }
    }
  });
  // more minarets over the roofs, a church tower, and the tall blocks of the new town in the west
  b.object(() => {
    for (const [x, z, h] of [[-96, -284, 17], [96, -286, 16], [150, -264, 15], [-150, -300, 16], [24, -310, 18], [-70, -206, 14], [112, -210, 14]]) { const y = gy(x, z); A(CYL12, x, y + h / 2, z, { tag: 'grad', col: '#f2eee4', bleed: '#bdb6a4' }, 0, 0, 0, [0.62, h, 0.62]); A(CYL12, x, y + h * 0.8, z, { tag: 'grad', col: '#e4dfd2', bleed: '#bdb6a4', solid: false }, 0, 0, 0, [0.98, 0.5, 0.98]); A(G.CONE8, x, y + h + 1.5, z, { tag: 'grad', col: '#7d8790', bleed: '#58616a', solid: false }, 0, 0, 0, [0.68, 3.0, 0.68]); }
    for (const [x, z] of [[118, -276]]) { const y = gy(x, z); box(5, 14, 5, x, y + 7, z, { tag: 'grad', col: '#e6d9bd', bleed: '#b5a682' }); A(hipRoofGeo(5.6, 5.6, 5.5), x, y + 14, z, { tag: 'grad', col: '#6f8f86', bleed: '#44625a' }); box(9, 8, 16, x, y + 4, z - 9, { tag: 'grad', col: '#e6d9bd', bleed: '#b5a682' }); A(gableRoofGeo(16.6, 9.6, 3.4), x, y + 8, z - 9, { tag: 'krovovi', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, Math.PI / 2); }
    for (const [x, z, w, h] of [[-250, -270, 14, 34], [-282, -300, 16, 42], [-316, -262, 14, 30], [-352, -296, 18, 38], [-300, -340, 16, 26], [-400, -270, 16, 30]]) { box(w, h, w * 0.8, x, CITY + h / 2, z, { tag: 'grad', col: '#dcd9d2', bleed: '#a6a39b', pat: PAT.blocks, ps: 0.16, solid: false }); }
  });
  for (const [x, z] of chimneys.filter(([x, z]) => Math.abs(x) < 110 && z < -200).slice(0, 3)) smoke.push(V(x, gy(x, z) + 9.4, z));

  // the lower station at Bistrik ('zicara'): the cabins set out from here, round the lower wheel
  const LO = { z0: -226, z1: -198, hw: 6.4, floor: 0.4, eave: 7.2 }, LZ = (LO.z0 + LO.z1) / 2, LD = LO.z1 - LO.z0;
  b.object(() => {
    const CO = { tag: 'zicara', col: '#cfcac0', bleed: '#9d988d' }, AN = { tag: 'zicara', col: '#474c54', bleed: '#2a2e34' }, GL = { tag: 'zicara', col: '#c4e3f2', bleed: '#86b6d0', wall: true }, RD = { tag: 'zicara', col: '#d8382c', bleed: '#961f16' };
    b.push(mat4(CX, CITY, LZ));
    box(2 * LO.hw + 0.8, LO.floor, LD + 0.8, 0, LO.floor / 2, 0, CO);
    for (const s of [-1, 1]) for (const z of [-LD / 2 + 0.5, 0, LD / 2 - 0.5]) box(0.5, LO.eave - LO.floor, 0.5, s * LO.hw, (LO.eave + LO.floor) / 2, z, { ...AN, wall: true });
    box(2 * LO.hw + 2.2, 0.5, LD + 2.4, 0, LO.eave + 0.25, 0.4, AN);
    for (const s of [-1, 1]) box(0.22, 1.0, LD + 2.0, s * (LO.hw + 0.9), LO.eave - 0.5, 0.4, { ...RD, wall: true });
    box(2 * LO.hw + 2.0, 1.0, 0.22, 0, LO.eave - 0.5, -LD / 2 - 0.7, { ...RD, wall: true });
    for (const s of [-1, 1]) { box(LO.hw - 1.9, 3.6, 0.14, s * (LO.hw + 1.7) / 2, LO.floor + 1.8, -LD / 2 + 0.5, GL); box(0.14, 3.6, LD / 2 - 0.7, s * LO.hw, LO.floor + 1.8, -LD / 4 + 0.2, GL); box(0.1, 0.1, LD / 2 - 0.7, s * LO.hw, LO.floor + 1.1, LD / 4 - 0.2, { ...AN, wall: true }); }
    box(2 * LO.hw, LO.eave - LO.floor - 3.9, 0.2, 0, (LO.eave + LO.floor + 3.9) / 2, -LD / 2 + 0.5, { ...RD, wall: true });
    A(CYL12, 0, (LO.eave + CABLE_H + 0.3) / 2, LINE[LINE.length - 1][0] - LZ, { ...AN, wall: true }, 0, 0, 0, [0.22, LO.eave - CABLE_H - 0.3, 0.22]);
    b.pop();
  });
  box(2 * LO.hw + 2.3, 0.34, LD + 2.5, CX, CITY + LO.eave + 0.67, LZ + 0.4, { ...SN, orb: 'zicara' });


  // ==================== THE TERRACE BESIDE THE STATION ====================
  const TE = { x0: 6.9, x1: 33, z0: -40, z1: -16.5, y: 0.4 }, TXM = (TE.x0 + TE.x1) / 2, TZM = (TE.z0 + TE.z1) / 2;
  b.object(() => {      // ('terasa') a deck of planks out over the slope, a rail of steel and glass along its open sides
    const TR = { tag: 'terasa', col: '#b98a58', bleed: '#7e5a30' }, AN = { tag: 'terasa', col: DARK[0], bleed: DARK[1], wall: true }, GL = { tag: 'terasa', col: '#cfe8f4', bleed: '#8fbcd4', wall: true };
    box(TE.x1 - TE.x0, 0.3, TE.z1 - TE.z0, TXM, TE.y - 0.15, TZM, { ...TR, pat: PAT.planks, ps: 2.6 });
    box(TE.x1 - TE.x0 - 1, 0.2, 0.7, TXM + 0.5, 0.1, TE.z1 + 0.35, TR);      // (a step up to it from the mountain's side)
    for (const x of [TE.x0 + 0.6, TXM, TE.x1 - 0.4]) for (const z of [TE.z0 + 0.4, TE.z0 + 5]) { const g0 = gy(x, z) - 0.5; box(0.3, TE.y - 0.3 - g0, 0.3, x, (TE.y - 0.3 + g0) / 2, z, { ...TR, col: '#8a6238', bleed: '#573b1c' }); }
    box(TE.x1 - TE.x0 - 0.2, 0.08, 0.08, TXM, TE.y + 1.1, TE.z0 + 0.12, AN); box(TE.x1 - TE.x0 - 0.3, 0.86, 0.05, TXM, TE.y + 0.55, TE.z0 + 0.12, GL);
    box(0.08, 0.08, TE.z1 - TE.z0 - 0.2, TE.x1 - 0.12, TE.y + 1.1, TZM, AN); box(0.05, 0.86, TE.z1 - TE.z0 - 0.3, TE.x1 - 0.12, TE.y + 0.55, TZM, GL);
    for (let x = TE.x0 + 0.1; x < TE.x1; x += 2.36) box(0.09, 1.12, 0.09, x, TE.y + 0.56, TE.z0 + 0.12, AN);
    for (let z = TE.z0 + 2.4; z < TE.z1; z += 2.33) box(0.09, 1.12, 0.09, TE.x1 - 0.12, TE.y + 0.56, z, AN);
  });
  // the binoculars ('dvogled') on their post at the rail, looking down at the city: two tubes side by side, dark eyepieces, wide glasses in front
  const DVG = [20, TE.y, TE.z0 + 1.0];
  const binoculars = (x, y, z) => b.object(() => {
    const DV = { tag: 'dvogled', col: '#3f7fb5', bleed: '#234f78' }, DD = { tag: 'dvogled', col: '#2b3440', bleed: '#171d25' }, lie = (r, l, px, py, pz, m, r2 = r) => A(new THREE.CylinderGeometry(r2, r, 1, 12), px, py, pz, m, 0, Math.PI / 2, 0, [1, l, 1]);
    A(CYL12, x, y + 0.6, z, DD, 0, 0, 0, [0.09, 1.2, 0.09]); A(CYL12, x, y + 0.05, z, DD, 0, 0, 0, [0.3, 0.1, 0.3]);
    b.push(mat4(x, y + 1.5, z, Math.PI, 0.24));
    box(0.7, 0.08, 0.16, 0, -0.24, 0, DD); for (const s of [-1, 1]) box(0.07, 0.4, 0.16, s * 0.34, -0.06, 0, DD);
    for (const s of [-0.16, 0.16]) { lie(0.11, 0.5, s, 0, -0.02, DV); lie(0.11, 0.26, s, 0, 0.34, DV, 0.16); lie(0.17, 0.09, s, 0, 0.5, DD); lie(0.135, 0.02, s, 0, 0.552, { ...DD, col: '#a9d4ea', bleed: '#5c93b5', solid: false }); lie(0.07, 0.16, s, 0, -0.34, DD); lie(0.085, 0.05, s, 0, -0.44, DD); }
    box(0.22, 0.14, 0.34, 0, 0.02, 0, DV); lie(0.05, 0.1, 0, 0.12, 0.06, DD); box(0.2, 0.26, 0.16, 0, -0.42, 0, DD); box(0.08, 0.02, 0.02, 0, -0.38, 0.085, { ...DD, col: '#d8dde2', solid: false, ink: false });
    b.pop();
  });
  binoculars(...DVG);
  // two benches ('klupa') with snow on them, facing the view
  const bench = (x, y, z, ry, t = 'klupa') => b.object(() => {
    const W = { tag: t, col: '#a8743f', bleed: '#6f4a22' }, IR = { tag: t, col: DARK[0], bleed: DARK[1] };
    b.push(mat4(x, y, z, ry));
    for (const oz of [-0.17, 0, 0.17]) box(1.8, 0.05, 0.14, 0, 0.45, oz, { ...W, solid: false }); for (const oy of [0.66, 0.86]) box(1.8, 0.14, 0.05, 0, oy, -0.3 - (oy - 0.66) * 0.3, { ...W, solid: false });
    for (const s of [-0.78, 0.78]) { box(0.07, 0.45, 0.5, s, 0.225, 0, { ...IR, solid: false }); box(0.07, 0.56, 0.07, s, 0.7, -0.3, { ...IR, solid: false }, 0, -0.26); }
    b.block(BOX, mat4(0, 0.24, 0, 0, 0, 0, [1.8, 0.48, 0.52]), { tag: t, orb: t }); b.block(BOX, mat4(0, 0.72, -0.33, 0, 0, 0, [1.8, 0.5, 0.1]), { tag: t, wall: true });
    cover(1.7, 0.42, 0, 0.475, 0.02, 0, 0.1); cover(1.76, 0.12, 0, 0.93, -0.38, 0, 0.07);
    b.pop();
  });
  bench(13.4, TE.y, -19.2, Math.PI); bench(25.6, TE.y, -19.2, Math.PI);

  // ==================== THE LOOKOUT ON ITS CRAG ====================
  const VK = { x: 70, z0: -55, z1: -37, y: 0.9 };
  b.object(() => {      // the crag: split grey rock standing out of the slope, snow on its heads
    const RK = { tag: 'props', col: '#b9b4a8', bleed: '#7f7a70' };
    for (const [ox, oz, r, top] of [[0, -51, 3.4, 0.5], [-3.6, -49.6, 2.6, 0.1], [3.4, -50.4, 2.8, 0.2], [-1.6, -54.6, 2.6, -0.6], [2.4, -55, 2.4, -1.0], [-5, -53.6, 2.2, -1.6], [5.4, -53.4, 2.0, -1.8], [0.4, -45, 2.6, 0.3], [-3.2, -44.4, 2.0, -0.2], [3.6, -45.6, 2.2, -0.1], [0.6, -58, 2.2, -2.6], [-3.4, -57.6, 1.8, -3.2]]) {
      const x = VK.x + ox, z = oz, low = gy(x, z - r) - 2.5, h = top - low; A(CRAG, x, low + h / 2, z, { ...RK, col: (ox + oz) % 2 ? '#c2bdb1' : '#aaa59a' }, ox * 0.7 + oz, 0, 0, [r, h, r * 0.92]);
      if (Math.abs(ox) > 3 || oz < -56) A(STONE0, x, top + 0.02, z, { ...SN, solid: false, hull: true }, ox, 0, 0, [r * 0.74, 0.3, r * 0.7]);
    }
  });
  b.object(() => {      // ('vidikovac') a walk of planks out to a platform on the head of the crag, a rail all round, and a board that names what one sees
    const VI = { tag: 'vidikovac', col: '#a8743f', bleed: '#6f4a22' }, PO = { ...VI, col: '#8a6238', bleed: '#573b1c' }, R = { ...PO, wall: true };
    box(3.2, 0.24, 11.4, VK.x, VK.y - 0.12, -42.5, { ...VI, pat: PAT.planks, ps: 2.6 }); box(8.4, 0.24, 7.2, VK.x, VK.y - 0.12, -51.6, { ...VI, pat: PAT.planks, ps: 2.6 });
    box(3.2, 0.3, 0.6, VK.x, 0.3, -36.5, VI); box(3.2, 0.2, 0.6, VK.x, 0.1, -35.9, VI);      // (two steps up to it)
    for (const [ox, oz] of [[-1.4, -38], [1.4, -38], [-1.4, -47.6], [1.4, -47.6], [-4, -48.4], [4, -48.4], [-4, -54.8], [4, -54.8], [0, -54.8]]) { const g0 = Math.min(VK.y - 0.6, gy(VK.x + ox, oz) - 0.6); box(0.26, VK.y - 0.24 - g0, 0.26, VK.x + ox, (VK.y - 0.24 + g0) / 2, oz, PO); }
    const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.7)); for (const y of [0.55, 1.05]) box(0.08, 0.1, L, (x0 + x1) / 2, VK.y + y, (z0 + z1) / 2, R, ry); for (let i = 0; i <= n; i++) box(0.12, 1.1, 0.12, x0 + (x1 - x0) * i / n, VK.y + 0.55, z0 + (z1 - z0) * i / n, R); };
    for (const s of [-1, 1]) { rail(VK.x + s * 1.5, -36.9, VK.x + s * 1.5, -48.1); rail(VK.x + s * 1.5, -48.1, VK.x + s * 4.1, -48.1); rail(VK.x + s * 4.1, -48.1, VK.x + s * 4.1, -55.1); }
    rail(VK.x - 4.1, -55.1, VK.x + 4.1, -55.1);
    b.push(mat4(VK.x, VK.y + 1.02, -54.7, 0, 0.5));      // the board on the rail
    box(2.6, 0.06, 0.7, 0, 0, 0, { ...VI, col: '#efe6cf', bleed: '#bfb18a' }); box(2.3, 0.02, 0.1, 0, 0.04, -0.05, { ...VI, col: '#7f9fb8', bleed: '#4f6f88', solid: false, ink: false });
    for (const [x, h] of [[-0.9, 0.16], [-0.5, 0.28], [-0.1, 0.12], [0.3, 0.34], [0.8, 0.2]]) box(0.06, 0.02, h, x, 0.045, 0.1 - h / 2, { ...VI, col: '#4a3a30', solid: false, ink: false });
    b.pop();
  });
  binoculars(VK.x - 2.9, VK.y, -54.3);      // (another pair out on the lookout)
  cover(2.4, 5.6, VK.x + 2.8, VK.y, -51.6, 0, 0.08); cover(1.2, 9, VK.x - 0.9, VK.y, -42.6, 0, 0.06);

  // ==================== WHERE THE WAYS PART: THE SIGNPOST ====================
  const SP = { x: PADS[12][0], z: PADS[12][1], y: PADS[12][5] };
  b.object(() => {      // ('putokaz') three pointed boards on a post, each to another way; the red and white ring of the mountain trails painted on it
    const PU = { tag: 'putokaz', col: '#8a6238', bleed: '#573b1c' }, YL = { tag: 'putokaz', col: '#f2c230', bleed: '#b88a12' }, INK = { tag: 'putokaz', col: '#3a2c20', bleed: '#231811', solid: false, ink: false };
    box(0.17, 3.2, 0.17, SP.x, SP.y + 1.6, SP.z, PU); A(G.CONE4, SP.x, SP.y + 3.3, SP.z, PU, Math.PI / 4, 0, 0, [0.15, 0.22, 0.15]);
    for (const [y, c] of [[1.0, '#d8382c'], [1.13, '#f4f1e8'], [1.26, '#d8382c']]) box(0.19, 0.13, 0.19, SP.x, SP.y + y, SP.z, { tag: 'putokaz', col: c, bleed: c, solid: false, ink: false });
    for (const [y, ry, l] of [[2.85, 0.35, 1.5], [2.4, 2.5, 1.3], [1.95, -1.9, 1.4]]) {
      b.push(mat4(SP.x, SP.y + y, SP.z, ry)); A(ARROW, 0.06, 0, 0.12, { ...YL, wall: true }, 0, 0, 0, [l, 0.34, 0.06]);
      for (const [x, v, w] of [[0.42, 0.06, 0.6], [0.34, -0.07, 0.42]]) box(w * l * 0.7, 0.045, 0.012, x * l, v, 0.156, INK);
      box(0.12, 0.34, 0.012, 0.13, 0, 0.156, { ...INK, col: '#d8382c' }); box(0.04, 0.34, 0.014, 0.13, 0, 0.157, { ...INK, col: '#f4f1e8' });
      b.pop();
    }
    A(STONE0, SP.x, SP.y + 3.42, SP.z, { ...SN, solid: false, hull: true }, 0, 0, 0, [0.17, 0.1, 0.17]);
  });
  const BK = [SP.x + 2.6, SP.y, SP.z + 2.2];      // a bench by it, and somebody's backpack ('ruksak') left on it
  bench(BK[0], BK[1], BK[2], -2.2, 'props');
  b.object(() => {      // a walker's pack: its body, the lid strapped down over it, a pocket in front, the two shoulder straps, a rolled mat on top
    const RU = { tag: 'ruksak', col: '#d0582c', bleed: '#8f3414' }, RD = { tag: 'ruksak', col: '#8f3414', bleed: '#5a1e0a' }, GR = { tag: 'ruksak', col: '#3f4a55', bleed: '#222a32', solid: false };
    b.push(mat4(BK[0] - 0.3, BK[1] + 0.5, BK[2] - 0.06, -2.2 + 0.25, -0.06));
    A(G.SPHERE, 0, 0.36, 0, { ...RU, hull: true }, 0, 0, 0, [0.27, 0.4, 0.2]); A(G.SPHERE, 0, 0.66, 0.01, { ...RD, hull: true, solid: false }, 0, 0, 0, [0.26, 0.15, 0.2]);
    A(G.SPHERE, 0, 0.26, 0.17, { ...RD, hull: true, solid: false }, 0, 0, 0, [0.18, 0.17, 0.09]);
    for (const s of [-1, 1]) { b.add(CYL, stick([s * 0.13, 0.66, -0.16], [s * 0.16, 0.14, -0.19], 0.035, 0.014), GR); box(0.03, 0.3, 0.012, s * 0.1, 0.56, 0.2, { ...GR, col: '#f4f1e8', ink: false }); }
    A(CYL12, 0, 0.84, 0, { tag: 'ruksak', col: '#4a8f6a', bleed: '#2c5f42', solid: false }, 0, 0, Math.PI / 2, [0.09, 0.56, 0.09]);
    for (const s of [-0.16, 0.16]) A(CYL12, s, 0.84, 0, { ...GR, ink: false }, 0, 0, Math.PI / 2, [0.094, 0.03, 0.094]);
    b.pop();
  });

  // ==================== THE LODGE ====================
  const LG = { x: PADS[1][0], z: PADS[1][1], y: PADS[1][5], w: 10, d: 6.6, h: 3.24 };
  b.object(() => {      // ('brvnara') whole logs laid one on another, crossed at the corners; a stone foot, a porch in front (towards the mountain), a steep roof
    const LOG = { tag: 'brvnara', col: '#a8703a', bleed: '#6a4320' }, END = { tag: 'brvnara', col: '#dcb47a', bleed: '#a57c44', solid: false, ink: false }, ST = { tag: 'brvnara', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.6 }, DKW = { tag: 'brvnara', col: '#5a3a20', bleed: '#38220f' };
    b.push(mat4(LG.x, LG.y, LG.z));
    box(LG.w + 0.3, 0.6, LG.d + 0.3, 0, 0.3, 0, ST);
    for (let i = 0; i < 9; i++) {
      const y = 0.6 + 0.18 + i * 0.36;
      for (const s of [-1, 1]) { A(CYL, 0, y, s * LG.d / 2, { ...LOG, solid: false, edge: 50 }, 0, 0, Math.PI / 2, [0.19, LG.w + 0.9, 0.19]); A(CYL, s * LG.w / 2, y + 0.18, 0, { ...LOG, solid: false, edge: 50 }, 0, Math.PI / 2, 0, [0.19, LG.d + 0.9, 0.19]); }
      for (const s of [-1, 1]) for (const e of [-1, 1]) { A(CYL, e * (LG.w / 2 + 0.455), y, s * LG.d / 2, END, 0, 0, Math.PI / 2, [0.15, 0.01, 0.15]); A(CYL, s * LG.w / 2, y + 0.18, e * (LG.d / 2 + 0.455), END, 0, Math.PI / 2, 0, [0.15, 0.01, 0.15]); }
    }
    b.block(BOX, mat4(0, 0.6 + LG.h / 2, 0, 0, 0, 0, [LG.w + 0.38, LG.h + 0.2, LG.d + 0.38]), { tag: 'brvnara', wall: true });
    // the gables above the logs: upright boards
    for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(-LG.d / 2 - 0.2, 0); g.lineTo(LG.d / 2 + 0.2, 0); g.lineTo(0, 3.2); g.closePath(); A(new THREE.ExtrudeGeometry(g, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1), s * (LG.w / 2), 0.6 + LG.h, 0, { ...LOG, col: '#b98248', pat: PAT.planks, ps: 3 }, Math.PI / 2); }
    // door and windows of the front (+z): a plank door with a little window, shutters to either side of the lit panes
    box(1.2, 2.1, 0.12, 0.9, 0.6 + 1.05, LG.d / 2 + 0.2, { ...DKW, solid: false }); box(0.4, 0.4, 0.14, 0.9, 0.6 + 1.6, LG.d / 2 + 0.2, { tag: 'brvnara', col: '#f6d782', bleed: '#d9a83a', solid: false, ink: false }); A(G.SPHERE, 1.34, 0.6 + 1.05, LG.d / 2 + 0.28, { tag: 'brvnara', col: '#d8b040', solid: false, ink: false }, 0, 0, 0, 0.05);
    for (const x of [-2.9, 3.4]) { box(1.25, 1.15, 0.1, x, 0.6 + 1.75, LG.d / 2 + 0.2, { tag: 'brvnara', col: '#f6d782', bleed: '#d9a83a', solid: false }); box(0.06, 1.15, 0.12, x, 0.6 + 1.75, LG.d / 2 + 0.21, { ...DKW, solid: false, ink: false }); box(1.25, 0.06, 0.12, x, 0.6 + 1.75, LG.d / 2 + 0.21, { ...DKW, solid: false, ink: false }); for (const s of [-1, 1]) box(0.5, 1.25, 0.07, x + s * 0.9, 0.6 + 1.75, LG.d / 2 + 0.22, { tag: 'brvnara', col: '#3f7a56', bleed: '#235038', solid: false }); box(1.5, 0.1, 0.26, x, 0.6 + 1.1, LG.d / 2 + 0.3, { ...DKW, solid: false }); }
    for (const s of [-1, 1]) { box(0.1, 1.0, 1.1, s * (LG.w / 2 + 0.2), 0.6 + 1.8, 0.6, { tag: 'brvnara', col: '#f6d782', bleed: '#d9a83a', solid: false }); box(0.12, 1.0, 0.06, s * (LG.w / 2 + 0.21), 0.6 + 1.8, 0.6, { ...DKW, solid: false, ink: false }); }
    box(1.2, 0.95, 0.1, -1.6, 0.6 + 1.8, -LG.d / 2 - 0.2, { tag: 'brvnara', col: '#f6d782', bleed: '#d9a83a', solid: false });
    // the porch: a floor of planks, four posts under the eave, a rail with a gap before the door
    box(LG.w + 0.3, 0.3, 2.6, 0, 0.45, LG.d / 2 + 1.45, { tag: 'brvnara', col: '#b98a58', bleed: '#7e5a30', pat: PAT.planks, ps: 2.6 }); box(2.0, 0.3, 0.6, 0.9, 0.15, LG.d / 2 + 3.05, { tag: 'brvnara', col: '#b98a58', bleed: '#7e5a30' });
    for (const x of [-LG.w / 2 + 0.1, -1.6, 2.9, LG.w / 2 - 0.1]) box(0.2, 1.95, 0.2, x, 0.6 + 0.975, LG.d / 2 + 2.45, { ...DKW, wall: true });
    for (const [x0, x1] of [[-LG.w / 2 + 0.1, -0.3], [2.1, LG.w / 2 - 0.1]]) { box(x1 - x0, 0.09, 0.09, (x0 + x1) / 2, 0.6 + 0.95, LG.d / 2 + 2.45, { ...DKW, wall: true }); for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.42) box(0.06, 0.9, 0.06, x, 0.6 + 0.48, LG.d / 2 + 2.45, { ...DKW, wall: true, ink: false }); }
    b.pop();
  });
  // its roof: dark shingles at the eaves, deep snow over all of it
  const RF = { rise: 3.4, half: LG.d / 2 + 1.0, front: LG.d / 2 + 2.7, y: LG.y + 0.6 + LG.h };
  const roofGeo = (ov, lift, cut) => { const g = new THREE.Shape(), yb = -RF.rise * (RF.front - RF.half) / RF.half; g.moveTo(-RF.half * cut, lift + RF.rise * (1 - cut)); g.lineTo(RF.front * cut, lift + (cut === 1 ? yb : RF.rise * (1 - cut))); g.lineTo(RF.front * cut, lift + (cut === 1 ? yb : RF.rise * (1 - cut)) + 0.02); g.lineTo(0, lift + RF.rise + 0.32); g.lineTo(-RF.half * cut, lift + RF.rise * (1 - cut) + 0.3); g.closePath(); return new THREE.ExtrudeGeometry(g, { depth: LG.w + ov, bevelEnabled: false }).translate(0, 0, -(LG.w + ov) / 2).rotateY(-Math.PI / 2); };
  A(roofGeo(1.6, 0, 1), LG.x, RF.y, LG.z, { tag: 'brvnara', col: '#6a4a30', bleed: '#3f2a18', pat: PAT.roof, ps: 1.2, solid: false });
  A(roofGeo(1.9, 0.14, 1), LG.x, RF.y + 0.1, LG.z, { ...SN, orb: 'brvnara', hull: true });
  b.object(() => {      // the icicles ('ledenica') along the back eave, long and short
    for (let i = 0; i < 16; i++) { const x = LG.x - LG.w / 2 - 0.5 + i * 0.74 + rr(-0.12, 0.12), l = rr(0.45, 1.25), IC = { tag: 'ledenica', col: '#d6eefb', bleed: '#7fb8d8', solid: false, ink: i % 2 === 0 }; A(ICICLE, x, RF.y + 0.06, LG.z - RF.half - 0.04, IC, rr(0, 3), 0, 0, [0.085, l, 0.085]); A(ICICLE, x + 0.3, RF.y + 0.05, LG.z - RF.half - 0.02, { ...IC, ink: false }, rr(0, 3), 0, 0, [0.05, l * 0.45, 0.05]); }
    b.block(BOX, mat4(LG.x, RF.y - 0.5, LG.z - RF.half - 0.03, 0, 0, 0, [LG.w + 1.6, 1.1, 0.2]), { tag: 'ledenica', wall: true });
  });
  // the chimney ('dimnjak') of stone on the roof, a cap of snow on it, and the smoke ('dim') that curls out of it
  const CHM = [LG.x + 3.0, RF.y + RF.rise + 1.5, LG.z - 1.2];
  b.object(() => {
    const DM = { tag: 'dimnjak', col: '#b3aa9a', bleed: '#7c7466', pat: PAT.blocks, ps: 1.4 };
    box(1.1, 3.4, 1.1, CHM[0], CHM[1] - 1.7, CHM[2], DM); box(1.4, 0.24, 1.4, CHM[0], CHM[1] + 0.06, CHM[2], { ...DM, pat: PAT.none }); box(0.7, 0.1, 0.7, CHM[0], CHM[1] + 0.2, CHM[2], { tag: 'dimnjak', col: '#3a3430', solid: false, ink: false });
    for (const s of [-1, 1]) A(STONE0, CHM[0] + s * 0.5, CHM[1] + 0.24, CHM[2] + s * 0.42, { ...SN, solid: false, hull: true }, s, 0, 0, [0.34, 0.14, 0.3]);
  });
  b.object(() => { for (const [oy, ox, r] of [[0.7, 0.1, 0.46], [1.5, 0.36, 0.6], [2.5, 0.8, 0.76], [3.6, 1.4, 0.9]]) A(G.ICO, CHM[0] + ox, CHM[1] + oy, CHM[2] + ox * 0.3, { tag: 'dim', col: '#c2c6cc', bleed: '#868d97', hull: true, solid: false, sway: 0.12 }, ox * 3, 0, 0, [r, r * 0.8, r]); });
  smoke.push(V(CHM[0], CHM[1] + 0.4, CHM[2]));
  // the firewood ('drva') stacked along the east wall, under the eave: split logs, their pale ends outwards
  const DRV = [LG.x + LG.w / 2 + 0.75, LG.y, LG.z - 0.4];
  b.object(() => {
    const D = { tag: 'drva', col: '#9a6c3c', bleed: '#5f3f1e' };
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - (r > 3 ? 2 : 0); i++) { const z = DRV[2] - 1.6 + i * 0.4 + (r % 2) * 0.2, y = DRV[1] + 0.2 + r * 0.33, rad = 0.17 + ((i * 7 + r * 3) % 5) * 0.012; A(CYL, DRV[0], y, z, { ...D, solid: false, col: (i + r) % 3 ? '#9a6c3c' : '#86592e' }, 0, 0, Math.PI / 2, [rad, 0.9, rad]); A(CYL, DRV[0] + 0.455, y, z, { tag: 'drva', col: '#e3c08c', bleed: '#ad8650', solid: false, ink: false }, 0, 0, Math.PI / 2, [rad * 0.82, 0.01, rad * 0.82]); }
    b.block(BOX, mat4(DRV[0], DRV[1] + 0.92, DRV[2], 0, 0, 0, [0.92, 1.84, 3.9]), { tag: 'drva', orb: 'drva' });
    for (const z of [-2.1, 2.1]) box(0.1, 2.0, 0.1, DRV[0] + 0.3, DRV[1] + 1.0, DRV[2] + z, { ...D, col: '#5a3a20', wall: true });
  });
  cover(0.9, 3.7, DRV[0], DRV[1] + 1.84, DRV[2], 0, 0.14);
  // the lantern ('fenjer') on its hook by the door: a little flame behind glass, a wire cage round it, a ring to carry it by
  const FJ = [LG.x + 2.0, LG.y + 0.6 + 1.78, LG.z + LG.d / 2 + 0.62];
  b.object(() => {
    const F = { tag: 'fenjer', col: '#2f6b52', bleed: '#1a4232' }, BR = { tag: 'fenjer', col: '#3a3430', bleed: '#1f1b18', solid: false };
    b.add(CYL, stick([FJ[0], FJ[1] + 0.62, FJ[2] - 0.42], [FJ[0], FJ[1] + 0.62, FJ[2]], 0.025), BR); b.add(CYL, stick([FJ[0], FJ[1] + 0.3, FJ[2] - 0.42], [FJ[0], FJ[1] + 0.62, FJ[2] - 0.2], 0.02), BR);
    A(new THREE.TorusGeometry(0.1, 0.014, 5, 12), FJ[0], FJ[1] + 0.5, FJ[2], { ...BR, ink: false });
    A(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 10), FJ[0], FJ[1] - 0.3, FJ[2], F); A(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 10), FJ[0], FJ[1], FJ[2], { tag: 'fenjer', col: '#fdf0b8', bleed: '#f2c860', solid: false });
    A(G.CONE8, FJ[0], FJ[1] - 0.04, FJ[2], { tag: 'fenjer', col: '#f59a26', bleed: '#dd4a16', solid: false, ink: false }, 0, 0, 0, [0.05, 0.24, 0.05]);
    A(new THREE.CylinderGeometry(0.05, 0.16, 0.14, 10), FJ[0], FJ[1] + 0.32, FJ[2], F); A(CYL, FJ[0], FJ[1] + 0.42, FJ[2], { ...F, solid: false }, 0, 0, 0, [0.045, 0.08, 0.045]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.add(CYL, stick([FJ[0] + Math.cos(a) * 0.15, FJ[1] - 0.24, FJ[2] + Math.sin(a) * 0.15], [FJ[0] + Math.cos(a) * 0.12, FJ[1] + 0.26, FJ[2] + Math.sin(a) * 0.12], 0.011), { ...BR, ink: false }); }
    b.block(BOX, mat4(FJ[0], FJ[1] + 0.05, FJ[2], 0, 0, 0, [0.36, 0.9, 0.36]), { tag: 'fenjer', wall: true });
  });
  // a table and two benches out in the snow before the lodge, and on it a glass of hot tea ('caj') with its pot
  const TB = [LG.x - 9.5, LG.y, LG.z + 9.5];
  b.object(() => {
    const W = { tag: 'props', col: '#a8743f', bleed: '#6f4a22' };
    b.push(mat4(TB[0], TB[1], TB[2], 0.5));
    box(1.9, 0.08, 0.9, 0, 0.78, 0, W); for (const s of [-1, 1]) { box(0.1, 0.76, 0.7, s * 0.75, 0.38, 0, W); box(1.9, 0.06, 0.34, 0, 0.45, s * 0.86, W); for (const e of [-1, 1]) box(0.08, 0.44, 0.3, e * 0.75, 0.22, s * 0.86, W); }
    b.pop();
  });
  cover(0.9, 0.84, TB[0] + 0.42, TB[1] + 0.82, TB[2] - 0.24, 0.5, 0.09);
  const CJ = [TB[0] - 0.36, TB[1] + 0.82, TB[2] + 0.2];
  b.object(() => {      // (a glass in a holder with a handle: the tea amber in it, a slice of lemon on its rim, steam over it; the little pot beside it)
    const TEA = { tag: 'caj', col: '#c8802e', bleed: '#8a4e14' }, GLS = { tag: 'caj', col: '#e6eef2', bleed: '#a9bcc8', solid: false };
    A(new THREE.CylinderGeometry(0.105, 0.085, 0.26, 12), CJ[0], CJ[1] + 0.13, CJ[2], { ...TEA, hull: true }); A(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 12), CJ[0], CJ[1] + 0.27, CJ[2], { ...GLS, ink: false });
    A(new THREE.TorusGeometry(0.07, 0.018, 5, 10), CJ[0] + 0.14, CJ[1] + 0.14, CJ[2], { ...GLS, col: '#c9a23a', bleed: '#8f6f1c' }); A(CYL12, CJ[0], CJ[1] + 0.012, CJ[2], { ...GLS, col: '#f4f1e8' }, 0, 0, 0, [0.17, 0.024, 0.17]);
    A(CYL12, CJ[0] - 0.08, CJ[1] + 0.29, CJ[2] + 0.05, { tag: 'caj', col: '#f4d83a', bleed: '#c8a818', solid: false, ink: false }, 0.6, 0, 1.2, [0.055, 0.014, 0.055]);
    A(small.STEAM, CJ[0], CJ[1] + 0.62, CJ[2], { tag: 'caj', col: '#dfe8ef', bleed: '#93a9bb', solid: false, sway: 0.03, ink: false }, 0.7, 0, 0, [0.24, 0.6, 0.18]);
    const px = CJ[0] + 0.5, pz = CJ[2] - 0.22;
    A(G.SPHERE, px, CJ[1] + 0.17, pz, { tag: 'caj', col: '#d8382c', bleed: '#961f16', hull: true }, 0, 0, 0, [0.19, 0.17, 0.19]); A(G.SPHERE, px, CJ[1] + 0.33, pz, { tag: 'caj', col: '#961f16', solid: false }, 0, 0, 0, [0.11, 0.04, 0.11]); A(G.SPHERE, px, CJ[1] + 0.38, pz, { tag: 'caj', col: '#f4f1e8', solid: false, ink: false }, 0, 0, 0, 0.03);
    b.add(CYL, stick([px + 0.16, CJ[1] + 0.16, pz], [px + 0.34, CJ[1] + 0.27, pz], 0.035, 0.022), { tag: 'caj', col: '#d8382c', bleed: '#961f16', solid: false }); A(new THREE.TorusGeometry(0.09, 0.02, 5, 10, Math.PI), px - 0.18, CJ[1] + 0.18, pz, { tag: 'caj', col: '#d8382c', bleed: '#961f16', solid: false }, 0, 0, Math.PI / 2);
    for (const [ox, oz] of [[-0.14, 0.04], [0.02, -0.12], [0.1, 0.1]]) A(G.ICO0, px + ox, CJ[1] + 0.2 + oz * 0.3, pz + 0.17 + Math.abs(ox) * 0.05, { tag: 'caj', col: '#f4f1e8', solid: false, ink: false }, 0, 0, 0, 0.024);
  });


  // ==================== THE MEADOW: A SNOWMAN, SNOWBALLS, THE SLEDGING HILL, AN IGLOO ====================
  const SM = { x: PADS[2][0], z: PADS[2][1], y: PADS[2][5] };
  b.object(() => {      // the snowman ('snjegovic'): three balls of snow, eyes and buttons of coal, two sticks for arms, an old pot for a hat. He looks up the mountain (+z)
    const W = { tag: 'snjegovic', col: '#fbfcfe', bleed: '#c4d2e6', hull: true }, K = { tag: 'snjegovic', col: '#2a2826', bleed: '#16130f', solid: false, ink: false };
    for (const [y, r] of [[0.8, 0.95], [2.1, 0.7], [3.1, 0.48]]) A(G.SPHERE, SM.x, SM.y + y, SM.z, W, 0, 0, 0, [r, r * 0.94, r]);
    for (const y of [1.86, 2.16, 2.46]) A(G.ICO0, SM.x, SM.y + y, SM.z + 0.69 - Math.abs(y - 2.16) * 0.14, K, 0, 0, 0, 0.07);
    for (const s of [-1, 1]) A(G.ICO0, SM.x + s * 0.17, SM.y + 3.24, SM.z + 0.42, K, 0, 0, 0, 0.06);
    for (let i = 0; i < 5; i++) A(G.ICO0, SM.x + (i - 2) * 0.085, SM.y + 2.94 - Math.cos((i - 2) * 0.75) * 0.07 + 0.07, SM.z + 0.44, K, 0, 0, 0, 0.032);      // (a smile of little coals)
    for (const s of [-1, 1]) { const h = [SM.x + s * 1.5, SM.y + 2.72, SM.z + 0.1]; b.add(CYL, stick([SM.x + s * 0.6, SM.y + 2.2, SM.z], h, 0.035, 0.035), { tag: 'snjegovic', col: '#6a4a2a', bleed: '#3f2a14' }); for (const [dx, dy] of [[0.26, 0.2], [0.3, -0.06]]) b.add(CYL, stick(h, [h[0] + s * dx, h[1] + dy, h[2]], 0.022, 0.022), { tag: 'snjegovic', col: '#6a4a2a', bleed: '#3f2a14', solid: false }); }
    A(new THREE.CylinderGeometry(0.34, 0.3, 0.42, 12), SM.x, SM.y + 3.72, SM.z, { tag: 'snjegovic', col: '#5a6672', bleed: '#333c46' }, 0, 0.1, 0.12); A(CYL12, SM.x - 0.03, SM.y + 3.52, SM.z, { tag: 'snjegovic', col: '#5a6672', bleed: '#333c46', solid: false }, 0, 0.1, 0.12, [0.42, 0.03, 0.42]);
  });
  A(G.CONE8, SM.x, SM.y + 3.12, SM.z + 0.72, { tag: 'mrkva', col: '#f07e22', bleed: '#b0500c' }, 0, Math.PI / 2 + 0.08, 0, [0.085, 0.56, 0.085]);      // his nose: a carrot ('mrkva')
  b.object(() => {      // his scarf ('sal'): red and white, wound round his neck, its two ends hanging down in front
    const R1 = { tag: 'sal', col: '#d8382c', bleed: '#961f16' }, W1 = { tag: 'sal', col: '#f6f1e6', bleed: '#c9bda6' };
    A(new THREE.TorusGeometry(0.47, 0.13, 6, 16), SM.x, SM.y + 2.7, SM.z, { ...R1, hull: true }, 0, Math.PI / 2, 0, [1, 1, 1.2]);
    for (const [ox, len, rz] of [[0.2, 5, -0.1], [-0.12, 4, 0.14]]) for (let i = 0; i < len; i++) box(0.2, 0.17, 0.07, SM.x + ox + i * 0.17 * rz, SM.y + 2.52 - i * 0.165, SM.z + 0.56 + i * 0.035, { ...(i % 2 ? W1 : R1), solid: false, ink: i === len - 1 }, 0, 0, rz);
    for (const ox of [0.2 + 5 * 0.17 * -0.1, -0.12 + 4 * 0.17 * 0.14]) for (const d of [-0.07, 0, 0.07]) box(0.03, 0.12, 0.02, SM.x + ox + d, SM.y + (ox > 0 ? 1.62 : 1.8), SM.z + 0.72, { ...R1, solid: false, ink: false });
  });
  const GR = [SM.x + 3.6, SM.y, SM.z + 3.0];      // snowballs ('grudva') in a heap, ready to be thrown
  b.object(() => { for (const [ox, oy, oz] of [[0, 0, 0], [0.5, 0, 0.06], [0.24, 0, 0.44], [-0.26, 0, 0.42], [0.74, 0, 0.5], [0.24, 0.4, 0.2], [0.5, 0.4, 0.34], [0.0, 0.4, 0.34], [0.26, 0.8, 0.3], [-0.5, 0, -0.1]]) A(G.SPHERE, GR[0] + ox, GR[1] + 0.26 + oy * 1.0, GR[2] + oz, { tag: 'grudva', col: '#fbfcfe', bleed: '#b9cbe4', hull: true, solid: oy === 0 }, ox * 9, 0, 0, 0.26); });
  // the sledging hill: the children's two runs, and a wooden sled ('sanke') waiting at the foot of it
  const RUN_A = [[56, 126], [53, 110], [50, 94], [47, 78]].map(([x, z]) => [x, gy(x, z) + 0.04, z]), RUN_B = RUN_A.map(([x, , z]) => [x + 3.6, gy(x + 3.6, z + 2) + 0.04, z + 2]);
  for (const r of [RUN_A, RUN_B]) way(r.map(([x, , z]) => [x, z]), 0.5, '#d5dfee', '#9fb2cf');
  const SLD = [41, gy(41, 73), 73];
  const sled = (x, y, z, ry) => b.object(() => {      // (two runners bent up in front, uprights, a seat of slats, a red cord to pull it by)
    const SA = { tag: 'sanke', col: '#b07a42', bleed: '#74491f' }, SL = { tag: 'sanke', col: '#c99556', bleed: '#8a5d2a' };
    b.push(mat4(x, y + 0.01, z, ry));
    for (const s of [-1, 1]) { A(RUNNER, s * 0.24, 0, 0, { ...SA, hull: true, solid: false }); for (const oz of [-0.42, 0.3]) box(0.05, 0.3, 0.06, s * 0.24, 0.2, oz, { ...SA, solid: false }); box(0.05, 0.05, 1.16, s * 0.24, 0.36, -0.05, { ...SA, solid: false }); }
    for (const oz of [-0.42, 0.3]) box(0.56, 0.04, 0.07, 0, 0.33, oz, { ...SA, solid: false });
    for (const ox of [-0.2, -0.07, 0.07, 0.2]) box(0.1, 0.03, 1.12, ox, 0.395, -0.05, { ...SL, solid: false, ink: Math.abs(ox) > 0.1 });
    A(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.24, 0.44, 0.52], [-0.2, 0.2, 0.86], [-0.08, 0.04, 1.12], [0.08, 0.04, 1.12], [0.2, 0.2, 0.86], [0.24, 0.44, 0.52]].map((q) => V(...q))), 20, 0.014, 5), 0, 0, 0, { tag: 'sanke', col: '#c8402f', bleed: '#8e2a1e', solid: false, ink: false });
    b.block(BOX, mat4(0, 0.21, -0.04, 0, 0, 0, [0.58, 0.42, 1.2]), { tag: 'sanke', orb: 'sanke' });
    b.pop();
  });
  sled(SLD[0], SLD[1], SLD[2], -2.3); sled(LG.x - LG.w / 2 - 1.5, LG.y, LG.z + 1.2, 0.2);      // (the other one waits by the lodge's wall)
  people.push({ kind: 'jahSledRide', tag: 'djeca', sledTag: 'sanke', x: 51.6, y: gy(51.6, 101) + 0.04, z: 101, ry: Math.PI + 0.3, sc: 0.72, path: RUN_A, groundY: (x, z) => gy(x, z) + 0.04, beanie: true, hatCol: '#e8b830', top: '#c8452c' });
  people.push({ kind: 'jahSledRide', tag: 'djeca', sledTag: 'sanke', x: 53.7, y: gy(53.7, 102.4) + 0.04, z: 102.4, ry: Math.PI - 0.1, sc: 0.66, woman: true, scarfChoice: 'no', path: RUN_B, groundY: (x, z) => gy(x, z) + 0.04, beanie: true, hatCol: '#d24a7a', top: '#3c8fa8' });
  people.push({ kind: 'jahThrow', tag: 'djeca', x: GR[0] + 1.6, y: SM.y + 0.04, z: GR[2] + 0.6, ry: -1.9, sc: 0.74, beanie: true, hatCol: '#3c70a8', top: '#3f8a5a' });
  people.push({ kind: 'chat', x: 36.2, y: gy(36.2, 78.6) + 0.04, z: 78.6, ry: 1.0, tag: 'passerby', beanie: true, hatCol: '#2f4f6a', top: '#6a4a8a' });
  people.push({ kind: 'chat', x: 37.4, y: gy(37.4, 79.5) + 0.04, z: 79.5, ry: -2.1, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c8452c', top: '#2f6f8a' });
  // the igloo ('iglu'): a round house of blocks of snow, a low tunnel for its door; and the shovel ('lopata') it was dug with leaning on it
  const IG = { x: PADS[3][0], z: PADS[3][1], y: PADS[3][5], r: 2.3 };
  b.object(() => {
    const I = { tag: 'iglu', col: '#f3f7fc', bleed: '#9db8dc', edge: 8, jitter: 0.012 };
    A(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), IG.x, IG.y - 0.05, IG.z, { ...I, solid: false }, 0.2, 0, 0, [IG.r, IG.r * 0.9, IG.r]);
    b.block(DOME_SOLID, mat4(IG.x, IG.y - 0.05, IG.z, 0.2, 0, 0, [IG.r, IG.r * 0.9, IG.r]), { tag: 'iglu', orb: 'iglu' });
    b.push(mat4(IG.x, IG.y, IG.z, -2.5));      // (its door towards the lodge and the meadow)
    A(new THREE.CylinderGeometry(1, 1, 1, 8, 2, true, -Math.PI / 2, Math.PI), 0, 0, IG.r + 0.2, { ...I, solid: false }, 0, Math.PI / 2, 0, [0.85, 1.5, 0.95]);
    A(new THREE.CircleGeometry(1, 8, 0, Math.PI), 0, 0, IG.r + 0.96, { tag: 'iglu', col: '#3e4a5c', bleed: '#222a36', solid: false, ink: false }, 0, 0, 0, [0.72, 0.8, 1]);
    b.block(BOX, mat4(0, 0.5, IG.r + 0.3, 0, 0, 0, [1.7, 1.0, 1.5]), { tag: 'iglu', orb: 'iglu' });      // (nobody flies in at its door)
    b.pop();
  });
  const LP = [IG.x + 2.5, IG.y, IG.z - 1.5];
  b.object(() => {      // (a wide red blade for snow, a wooden shaft, a grip like a D)
    const SH = { tag: 'lopata', col: '#b0804a', bleed: '#74491f' }, BL = { tag: 'lopata', col: '#d8382c', bleed: '#961f16' };
    b.push(mat4(LP[0], LP[1] + 0.02, LP[2], 2.1, -0.3));
    box(0.5, 0.56, 0.04, 0, 0.3, 0, BL); for (const s of [-1, 1]) box(0.04, 0.56, 0.1, s * 0.25, 0.3, 0.03, { ...BL, solid: false }); box(0.5, 0.05, 0.1, 0, 0.59, 0.03, { ...BL, solid: false });
    A(CYL, 0, 1.12, 0.03, SH, 0, 0, 0, [0.03, 1.1, 0.03]); A(new THREE.TorusGeometry(0.09, 0.024, 5, 10), 0, 1.76, 0.03, { ...BL, solid: false });
    b.block(BOX, mat4(0, 0.9, 0.03, 0, 0, 0, [0.52, 1.8, 0.14]), { tag: 'lopata', wall: true });
    b.pop();
  });
  A(STONE0, LP[0] + 1.1, LP[1] + 0.1, LP[2] + 0.9, { ...SN, hull: true, solid: false }, 0.4, 0, 0, [0.9, 0.36, 0.7]);
  people.push({ kind: 'jahShovel', tag: 'passerby', x: IG.x - 3.4, y: IG.y + 0.04, z: IG.z + 1.8, ry: 1.3, sc: 0.8, beanie: true, hatCol: '#e07a2a', top: '#2f6fa8' });
  // a pair of skis ('skije') stuck upright in the snow where the way to the meadow begins, crossed, and the two poles beside them
  const SK = [33, gy(33, 55), 55];
  b.object(() => {
    const K1 = { tag: 'skije', col: '#2a6fc4', bleed: '#1a4a8a' }, KD = { tag: 'skije', col: '#2c3138', bleed: '#16191e', solid: false }, KW = { tag: 'skije', col: '#f2c230', bleed: '#b88a12', solid: false, ink: false };
    for (const s of [-1, 1]) {
      b.push(mat4(SK[0] + s * 0.16, SK[1] - 0.22, SK[2], 2.6 + s * 0.12, 0, s * 0.2));
      A(SKI, 0, 0, 0, K1); box(0.11, 0.2, 0.06, 0, 0.92, 0.04, KD); box(0.11, 0.09, 0.08, 0, 0.72, 0.05, KD); for (const y of [1.34, 0.44]) box(0.103, 0.14, 0.026, 0, y, 0.012, KW);
      b.pop();
      b.push(mat4(SK[0] + s * 0.62, SK[1] - 0.12, SK[2] + 0.2, 0, s * 0.05, s * -0.08));
      A(CYL, 0, 0.66, 0, { ...KD, col: '#8fa3b6', bleed: '#55697c' }, 0, 0, 0, [0.016, 1.32, 0.016]); A(CYL12, 0, 0.24, 0, KD, 0, 0, 0, [0.07, 0.02, 0.07]); A(CYL, 0, 1.3, 0, KD, 0, 0, 0, [0.028, 0.2, 0.028]);
      b.pop();
    }
    b.block(BOX, mat4(SK[0], SK[1] + 0.8, SK[2], 2.6, 0, 0, [0.9, 1.7, 0.2]), { tag: 'skije', wall: true });
  });

  // ==================== ČOLINA KAPA: THE RUINED OBSERVATORY ====================
  const OB = { x: PADS[4][0], z: PADS[4][1], y: PADS[4][5] };
  b.object(() => {      // ('zvjezdarnica') bare concrete: a long low house with empty windows, a round tower at either end. The east tower has lost its dome: only the ribs stand
    const CN = { tag: 'zvjezdarnica', col: '#cdc8bc', bleed: '#948e80' }, DK = { tag: 'zvjezdarnica', col: '#3a3632', bleed: '#1f1c1a', solid: false, ink: false };
    b.push(mat4(OB.x, OB.y, OB.z, 0.5));
    box(12, 4.4, 6.4, 0, 2.2, 0, { ...CN, pat: PAT.blocks, ps: 0.3 }); box(12.5, 0.4, 6.9, 0, 4.6, 0, CN);
    A(new THREE.CylinderGeometry(3.3, 3.5, 7.4, 14), -7.2, 3.7, 0, CN); A(new THREE.CylinderGeometry(3.55, 3.55, 0.4, 14), -7.2, 7.5, 0, CN);
    A(new THREE.CylinderGeometry(2.5, 2.7, 5.6, 12), 7.0, 2.8, 0.4, CN); A(new THREE.CylinderGeometry(2.7, 2.7, 0.36, 12), 7.0, 5.7, 0.4, CN);
    for (let i = 0; i < 3; i++) A(new THREE.TorusGeometry(2.5, 0.1, 5, 14, Math.PI), 7.0, 5.86, 0.4, { ...CN, col: '#8b8f96', bleed: '#565a61', solid: false }, i * Math.PI / 3);
    for (const z of [3.22, -3.22]) { for (const x of [-3.6, -1.2, 3.6]) box(1.1, 1.7, 0.1, x, 2.5, z, DK); box(1.3, 2.4, 0.1, 1.3, 1.2, z, DK); }
    for (const a of [0.5, 2.0, 3.6, 5.2]) box(0.9, 1.5, 0.12, -7.2 + Math.sin(a) * 3.36, 5.0, Math.cos(a) * 3.36, DK, a);
    box(1.2, 2.2, 0.12, -7.2 + Math.sin(0.9) * 3.42, 1.1, Math.cos(0.9) * 3.42, DK, 0.9);
    // what is left of the paint and of the sprayers who came later
    for (const [x, y, w, h, c] of [[-4.6, 1.2, 1.8, 1.3, '#e8473a'], [-2.6, 0.9, 1.2, 0.9, '#2f8fd0'], [4.6, 1.3, 1.6, 1.5, '#f2c230'], [2.6, 0.8, 0.9, 0.8, '#3ab06a']]) box(w, h, 0.04, x, y, 3.24, { tag: 'zvjezdarnica', col: c, bleed: c, solid: false, hatch: 0.2 });
    b.pop();
  });
  b.object(() => {      // the dome ('kupola') of the west tower: half a ball of sheet metal, the slit the telescope looked through standing open
    A(new THREE.SphereGeometry(3.4, 16, 6, 0.5, Math.PI * 2 - 0.62, 0, Math.PI / 2), OB.x - 7.2 * Math.cos(0.5), OB.y + 7.7, OB.z + 7.2 * Math.sin(0.5), { tag: 'kupola', col: '#9aa7b0', bleed: '#5f6c76', edge: 14, jitter: 0.012, hull: true, solid: false }, 2.2);
    b.block(DOME_SOLID, mat4(OB.x - 7.2 * Math.cos(0.5), OB.y + 7.7, OB.z + 7.2 * Math.sin(0.5), 0, 0, 0, 3.4), { tag: 'kupola', orb: 'kupola' });      // (for the bird it is whole: nobody flies in at the slit)
    A(new THREE.TorusGeometry(3.42, 0.12, 5, 20), OB.x - 7.2 * Math.cos(0.5), OB.y + 7.74, OB.z + 7.2 * Math.sin(0.5), { tag: 'kupola', col: '#6f7b85', bleed: '#444e57', solid: false }, 0, Math.PI / 2);
  });
  cover(11.6, 6, OB.x, OB.y + 4.8, OB.z, 0.5, 0.26); A(STONE0, OB.x + 7.0 * Math.cos(0.5) + 0.4 * Math.sin(0.5), OB.y + 5.9, OB.z - 7.0 * Math.sin(0.5) + 0.4 * Math.cos(0.5), { ...SN, hull: true, solid: false }, 0, 0, 0, [2.3, 0.3, 2.3]);
  // a stargazer's telescope ('teleskop') on its three legs beside the ruin, pointed at the sky
  const TL = [OB.x - 6, OB.y, OB.z + 9.5];
  b.object(() => {
    const TU = { tag: 'teleskop', col: '#f0f2f4', bleed: '#9fb0c2' }, TD = { tag: 'teleskop', col: '#3a4450', bleed: '#202831' }, dir = V(0.5, 0.78, 0.38).normalize(), at = (u) => [TL[0] + dir.x * u, TL[1] + 1.55 + dir.y * u, TL[2] + dir.z * u];
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; b.add(CYL, stick([TL[0] + Math.cos(a) * 0.75, TL[1], TL[2] + Math.sin(a) * 0.75], [TL[0], TL[1] + 1.3, TL[2]], 0.045, 0.045), { ...TD, col: '#b0804a', bleed: '#74491f' }); }
    A(CYL12, TL[0], TL[1] + 1.36, TL[2], TD, 0, 0, 0, [0.14, 0.2, 0.14]); A(G.SPHERE, TL[0], TL[1] + 1.52, TL[2], { ...TD, solid: false }, 0, 0, 0, 0.16);
    b.add(CYL12, stick(at(-0.75), at(0.95), 0.15), { ...TU, hull: true }); b.add(CYL12, stick(at(0.95), at(1.2), 0.18), TD); b.add(CYL12, stick(at(1.2), at(1.22), 0.15), { tag: 'teleskop', col: '#8cc4e0', bleed: '#4a86a8', solid: false, ink: false });
    b.add(CYL12, stick(at(-0.75), at(-0.9), 0.1), TD); b.add(CYL12, stick(at(-0.84), [at(-0.84)[0] - 0.05, at(-0.84)[1] + 0.26, at(-0.84)[2] - 0.2], 0.04), TD);
    b.add(CYL12, stick([at(-0.3)[0], at(-0.3)[1] + 0.22, at(-0.3)[2]], [at(0.35)[0], at(0.35)[1] + 0.22, at(0.35)[2]], 0.045), TD);      // (the little finder on its back)
    b.block(BOX, mat4(TL[0], TL[1] + 1.2, TL[2], 0, 0, 0, [1.3, 2.4, 1.3]), { tag: 'teleskop', wall: true });
  });
  people.push({ kind: 'stand', x: TL[0] - 1.3, y: OB.y + 0.04, z: TL[2] - 0.5, ry: 0.9, tag: 'passerby', beanie: true, hatCol: '#3a4a6a', top: '#7a4a2a' });
  // the stone steps ('stepenice') up the knoll, a rail of poles beside them
  const STEPS = [];
  b.object(() => {
    const ST2 = { tag: 'stepenice', col: '#b3aa98', bleed: '#7a715f', pat: PAT.blocks, ps: 0.9 }, dx = -0.74, dz = -0.67, ry = Math.atan2(dx, dz);
    for (let t = 15.2; t < 44; t += 0.62) { const x = OB.x + dx * t, z = OB.z + dz * t, y = gy(x, z); if (OB.y - y < 0.2) continue; box(2.6, 0.7, 0.72, x, y - 0.1, z, ST2, ry); STEPS.push([x, y + 0.25, z]); KEEP.push([x, z, 3]); }
    box(3.4, 0.5, 3.0, OB.x + dx * 13.4, OB.y - 0.09, OB.z + dz * 13.4, ST2, ry);      // (the landing at their head)
    STEPS.forEach(([x, y, z], i) => { if (i % 6 === 2) { const px = x - dz * 1.45, pz = z + dx * 1.45; A(CYL, px, y + 0.5, pz, { tag: 'stepenice', col: '#8a6238', bleed: '#573b1c', wall: true }, 0, 0, 0, [0.06, 1.3, 0.06]); } });
  });

  // ==================== THE BOBSLEIGH TRACK ====================
  const KR = [0, 0];      // the steps of the great bend ('krivina'): found below
  { let a = -1; S.forEach((q, i) => { const in_ = q.bank > 0.72 && q.s > 60 && q.s < S[S.length - 1].s - 60; if (in_ && a < 0) a = i; if (!in_ && a >= 0) { if (i - a > KR[1] - KR[0]) { KR[0] = a; KR[1] = i; } a = -1; } }); }
  const CH = 4, trackTag = (i) => (i >= KR[0] - 2 && i < KR[1] + 2 ? 'krivina' : 'staza'), CONC = ['#c6c2b8', '#928d82'];
  for (let i0 = 0; i0 < S.length - 1; i0 += CH) {
    const i1 = Math.min(S.length - 1, i0 + CH), t = trackTag(i0);
    b.object(() => {
      A(trackPiece(S, i0, i1), 0, 0, 0, { tag: t, col: CONC[0], bleed: CONC[1], edge: 40 });
      // the snow that lies in it
      const p = []; for (let i = i0; i < i1; i++) { const a = onTrack(S[i], -TW2 + 0.04, 0.07), c = onTrack(S[i], TW2 - 0.04, 0.07), d = onTrack(S[i + 1], TW2 - 0.04, 0.07), e = onTrack(S[i + 1], -TW2 + 0.04, 0.07); p.push(...a, ...e, ...c, ...c, ...e, ...d); }
      A(geoOf(p), 0, 0, 0, { ...SN, orb: t, ink: false });
      // a pillar under it
      const q = S[i0], h = q.y - TFLOOR - (q.g - 0.7); if (h > 1.0 && i0) box(2.3, h, 0.8, q.x, q.g - 0.7 + h / 2, q.z, { tag: t, col: '#b3aea3', bleed: '#827d72' }, q.ry);
    });
  }


  // ---- what is sprayed on its walls ('grafit'): fields of colour from end to end, and on them hearts, stars, arrows, rings, crowns, letters and the year of the Games ----
  const SPRAY = ['#e8473a', '#2f8fd0', '#f2c230', '#3ab06a', '#c858c8', '#f07a2a', '#35c0c0', '#f4f1e8', '#e85a9a', '#7a5ad0'], LOW = (c) => '#' + new THREE.Color(c).multiplyScalar(0.66).getHexString();
  // a place on a wall: step i and u (0 to 1) along to the next; side -1 the left wall, 1 the right; out: its outer face (or its inner one); v metres up from the floor; off: how far before the concrete
  const wallAt = (i, u, side, out, v, off = 0.03) => {
    const P = (q) => { const [hl, bl, hr, br] = wallsAt(q), h = side < 0 ? hl : hr, bn = side < 0 ? bl : br, x = out ? TW2 + bn + TWALL + off : TW2 + bn * Math.sin(clamp(v / h, 0, 1) * 2.0) - off; return onTrack(q, side * x, v); };
    const a = P(S[i]), c = P(S[Math.min(S.length - 1, i + 1)]); return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u];
  };
  const wallH = (i, side) => { const [hl, , hr] = wallsAt(S[i]); return side < 0 ? hl : hr; };
  const GQ = rng2(8419), gq = (lo, hi) => lo + GQ() * (hi - lo), pick = (l) => l[Math.floor(GQ() * l.length)];
  const colours = (g, c) => { const n = g.attributes.position.count, C = new THREE.Color(c), D = new THREE.Color(LOW(c)), t = new Float32Array(n * 3), d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C.toArray(t, i * 3); D.toArray(d, i * 3); } g.setAttribute('tint', new THREE.BufferAttribute(t, 3)); g.setAttribute('dark', new THREE.BufferAttribute(d, 3)); return g; };
  // a flat shape (drawn round 0, 0 in a square of 1) laid on a wall: w metres along it round the place (i, u), h high round v
  const onWall = (shape, i, u, side, out, v, w, h, col, tilt = 0, off = 0.055) => {
    const g = shape.index ? shape.toNonIndexed() : shape.clone(), P = g.attributes.position, len = S[Math.min(S.length - 1, i + 1)].s - S[i].s || 2.2, flip = (out ? -1 : 1) * side, c = Math.cos(tilt), sn = Math.sin(tilt);
    for (let k = 0; k < P.count; k++) { const x = P.getX(k) * c - P.getY(k) * sn, y = P.getX(k) * sn + P.getY(k) * c; let uu = u + flip * x * w / len, ii = i; while (uu > 1 && ii < S.length - 2) { uu -= 1; ii++; } while (uu < 0 && ii > 0) { uu += 1; ii--; } P.setXYZ(k, ...wallAt(ii, uu, side, out, v + y * h, off)); }
    g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.computeVertexNormals(); return colours(g, col);
  };
  const QUAD = new THREE.PlaneGeometry(1, 1, 3, 2);
  for (let i0 = 0; i0 < S.length - 1; i0 += CH) {
    const i1 = Math.min(S.length - 1, i0 + CH), fields = [], marks = [];
    for (const side of [-1, 1]) for (const out of [true, false]) {
      for (let i = i0; i < i1; i++) {
        const h = Math.min(wallH(i, side), wallH(i + 1, side)), top = out ? h - 0.06 : h - 0.1, lo = out ? -TFLOOR + 0.06 : 0.1;
        if (GQ() < 0.74) { const a = lo + (GQ() < 0.3 ? gq(0, 0.3) : 0), e = top - (GQ() < 0.35 ? gq(0, 0.35) : 0); fields.push(onWall(QUAD, i, 0.5, side, out, (a + e) / 2, 2.26, e - a, pick(SPRAY), 0, 0.03)); }
        if (GQ() < 0.5) {
          const kind = GQ(), big = Math.min(1.5, top - lo - 0.1), v = (lo + top) / 2 + gq(-0.08, 0.08), c = pick(SPRAY);
          if (kind < 0.62) { const name = pick(Object.keys(MOTIF)); marks.push(onWall(MOTIF[name], i, gq(0.3, 0.7), side, out, v, big * gq(0.8, 1.0), big * gq(0.8, 1.0), c, name === 'arrow' ? 0 : gq(-0.3, 0.3))); }
          else { const word = pick(['84', 'SA', 'BOB', '1984', 'OLE', 'HA', 'UP', 'SOS', 'JA']), cw = big * 0.62; [...word].forEach((ch, n) => marks.push(onWall(GLYPH(ch), i, 0.5 + (n - (word.length - 1) / 2) * cw * 1.08 / 2.2 * (out ? -side : side), side, out, v, cw, big * 0.9, c, gq(-0.08, 0.08)))); }
        }
      }
    }
    if (fields.length) A(mergeGeometries(fields), 0, 0, 0, { tag: 'grafit', hatch: 0.15, solid: false, ink: false, shadow: false });
    if (marks.length) A(mergeGeometries(marks), 0, 0, 0, { tag: 'grafit', hatch: 0, solid: false, edge: 16, jitter: 0.012, shadow: false });
  }
  // ---- the start: a concrete stand level with the head of the track, the starter's house on it, and an old bobsleigh ('bob') left on the stand ----
  const S0 = S[0], SH = { x: S0.x, z: S0.z + 5.2, y: S0.y };
  b.object(() => {
    const CN = { tag: 'staza', col: CONC[0], bleed: CONC[1] };
    box(11, 0.5, 9.6, SH.x - 1, SH.y - 0.25, SH.z, CN);
    for (const [ox, oz] of [[-5.6, -4], [3.6, -4], [-5.6, 4], [3.6, 4]]) { const g0 = gy(SH.x + ox, SH.z + oz) - 0.6; box(0.8, SH.y - 0.5 - g0, 0.8, SH.x + ox, (SH.y - 0.5 + g0) / 2, SH.z + oz, { ...CN, col: '#b3aea3', bleed: '#827d72' }); }
    box(3.8, 3.0, 3.2, SH.x - 4.2, SH.y + 1.5, SH.z + 2.6, { ...CN, col: '#d9d3c5', bleed: '#a39c8c' }); box(4.4, 0.3, 3.8, SH.x - 4.2, SH.y + 3.15, SH.z + 2.6, CN);
    box(2.2, 1.1, 0.1, SH.x - 4.2, SH.y + 1.9, SH.z + 0.98, { tag: 'staza', col: '#3e4a5c', bleed: '#222a36', solid: false });
    for (const [i, c] of ['#2a6fc4', '#f2c230', '#34383e', '#2f9a55', '#d8382c'].entries()) box(0.62, 0.3, 0.06, SH.x - 5.6 + i * 0.7, SH.y + 0.7, SH.z + 0.98, { tag: 'staza', col: c, bleed: c, solid: false, ink: false });      // (the five colours of the Games, faded on its wall)
    for (let i = 0; i < 4; i++) box(2.4, 0.26, 0.5, SH.x + 2.4, SH.y - 0.13 - i * 0.26 - 0.13, SH.z + 5.05 + i * 0.5, CN);      // (steps up to it from the mountain's side)
    box(0.12, 1.0, 9.4, SH.x - 6.4, SH.y + 0.5, SH.z, { ...CN, col: DARK[0], bleed: DARK[1], wall: true });
  });
  cover(4.4, 3.8, SH.x - 4.2, SH.y + 3.3, SH.z + 2.6, 0, 0.24); cover(5.2, 3.6, SH.x + 1.4, SH.y, SH.z + 2.8, 0, 0.07, { orb: 'staza', solid: true });
  const BOB = [SH.x + 2.4, SH.y, SH.z - 1.6];
  b.object(() => {      // (a rounded nose, the open seat for its crew, four steel runners, the bars to push it off by)
    const BL = { tag: 'bob', col: '#2a6fc4', bleed: '#1a4a8a' }, YL = { tag: 'bob', col: '#f2c230', bleed: '#b88a12' }, ST3 = { tag: 'bob', col: '#6a7078', bleed: '#3e434a' };
    b.push(mat4(BOB[0], BOB[1], BOB[2], Math.PI - 0.5));
    A(G.SPHERE, 0, 0.52, 0.2, { ...BL, hull: true }, 0, 0, 0, [0.42, 0.34, 1.5]);
    A(G.SPHERE, 0, 0.74, -0.34, { tag: 'bob', col: '#23282e', bleed: '#101318', solid: false }, 0, 0, 0, [0.29, 0.14, 0.82]);
    A(new THREE.TorusGeometry(1, 0.09, 5, 18), 0, 0.52, 0.86, { ...YL, solid: false, hull: true }, 0, 0, 0, [0.37, 0.3, 0.8]); A(new THREE.TorusGeometry(1, 0.07, 5, 18), 0, 0.52, 1.1, { ...YL, col: '#f4f1e8', bleed: '#c4bdaa', solid: false, hull: true }, 0, 0, 0, [0.3, 0.25, 0.8]);
    for (const s of [-1, 1]) {
      for (const [z, l] of [[0.84, 0.86], [-0.82, 0.8]]) { box(0.05, 0.07, l, s * 0.36, 0.05, z, ST3); box(0.05, 0.07, 0.2, s * 0.36, 0.1, z + l / 2 + 0.07, { ...ST3, solid: false }, 0, -0.6); box(0.06, 0.26, 0.1, s * 0.34, 0.2, z, { ...ST3, solid: false }); }
      box(0.44, 0.05, 0.05, s * 0.52, 0.66, -1.08, { ...ST3, solid: false }); A(G.SPHERE, s * 0.74, 0.66, -1.08, { ...YL, solid: false }, 0, 0, 0, 0.06);
      A(CYL12, s * 0.415, 0.56, 0.25, { tag: 'bob', col: '#f4f1e8', bleed: '#c4bdaa', solid: false, ink: false }, 0, 0, Math.PI / 2, [0.17, 0.02, 0.17]);
    }
    for (const z of [0.84, -0.82]) box(0.74, 0.05, 0.06, 0, 0.3, z, { ...ST3, solid: false });
    b.block(BOX, mat4(0, 0.45, 0.1, 0, 0, 0, [0.9, 0.9, 3.0]), { tag: 'bob', orb: 'bob' });
    b.pop();
  });
  // the tins of paint ('boja') a sprayer has left in the snow beside the track: red, blue and yellow, a brush across one of them, two spray cans
  const GS = S.findIndex((q) => q.s > 318), BJ = (() => { const q = S[GS], x = q.x - Math.cos(q.ry) * 4.4, z = q.z + Math.sin(q.ry) * 4.4; return [x, gy(x, z), z]; })();
  b.object(() => {
    const TIN = { tag: 'boja', col: '#b9c0c8', bleed: '#727a84' };
    for (const [ox, oz, c] of [[0, 0, '#e8473a'], [0.62, 0.2, '#2f8fd0'], [0.2, 0.62, '#f2c230']]) {
      A(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 14), BJ[0] + ox, BJ[1] + 0.17, BJ[2] + oz, TIN); A(CYL12, BJ[0] + ox, BJ[1] + 0.35, BJ[2] + oz, { tag: 'boja', col: c, bleed: LOW(c), solid: false }, 0, 0, 0, [0.2, 0.03, 0.2]); A(CYL12, BJ[0] + ox, BJ[1] + 0.15, BJ[2] + oz, { tag: 'boja', col: c, bleed: LOW(c), solid: false, ink: false }, 0, 0, 0, [0.224, 0.14, 0.224]);
      for (const a of [0.6, 2.4, 4.4]) box(0.07, 0.16 + (a % 1) * 0.1, 0.012, BJ[0] + ox + Math.sin(a) * 0.222, BJ[1] + 0.25 - (a % 1) * 0.05, BJ[2] + oz + Math.cos(a) * 0.222, { tag: 'boja', col: c, bleed: LOW(c), solid: false, ink: false }, a);      // (it has run down the side)
      A(new THREE.TorusGeometry(0.21, 0.012, 4, 12, Math.PI), BJ[0] + ox, BJ[1] + 0.3, BJ[2] + oz, { ...TIN, solid: false, ink: false }, ox * 3 + 0.4, 0.5, 0);
    }
    b.push(mat4(BJ[0] + 0.62, BJ[1] + 0.36, BJ[2] + 0.2, 0.8)); box(0.05, 0.03, 0.44, 0, 0, 0.05, { tag: 'boja', col: '#b0804a', bleed: '#74491f', solid: false }); box(0.11, 0.03, 0.14, 0, 0, -0.24, { tag: 'boja', col: '#2f8fd0', bleed: '#1c5a8a', solid: false }); b.pop();
    for (const [ox, oz, c] of [[-0.5, 0.5, '#3ab06a'], [-0.3, 0.86, '#c858c8']]) { A(CYL12, BJ[0] + ox, BJ[1] + 0.2, BJ[2] + oz, { tag: 'boja', col: c, bleed: LOW(c) }, 0, 0, 0, [0.075, 0.4, 0.075]); A(CYL12, BJ[0] + ox, BJ[1] + 0.43, BJ[2] + oz, { ...TIN, solid: false }, 0, 0, 0, [0.04, 0.07, 0.04]); }
    for (const [ox, oz, c, r] of [[0.9, 0.7, '#e8473a', 0.2], [-0.2, 0.3, '#f2c230', 0.14], [0.4, -0.3, '#2f8fd0', 0.12]]) A(CYL12, BJ[0] + ox, BJ[1] + 0.045, BJ[2] + oz, { tag: 'boja', col: c, bleed: LOW(c), solid: false, ink: false }, 0, 0, 0, [r, 0.01, r * 0.8]);      // (and dripped on the snow)
  });
  KEEP.push([BJ[0], BJ[2], 5]);
  { const q = S[GS]; people.push({ kind: 'sarPaint', x: q.x - Math.cos(q.ry) * 2.75, y: gy(q.x - Math.cos(q.ry) * 2.75, q.z + Math.sin(q.ry) * 2.75) + 0.04, z: q.z + Math.sin(q.ry) * 2.75, ry: q.ry + Math.PI / 2, tag: 'passerby', beanie: true, hatCol: '#3a3a3a', top: '#c858c8' }); }

  // ==================== THE TREES THAT HAVE A NAME, AND THE ANIMALS ====================
  const JL = [[104, 96, 1.9], [111, 101, 1.55], [100, 104, 1.4]];      // the firs ('jela') at the edge of the meadow
  for (const [x, z, sc] of JL) { fir(x, z, sc, 'jela'); KEEP.push([x, z, 6]); }
  // the pine ('bor') on the brow beside the lookout: a long bare trunk, red towards the top, a flat crown of dark needles under snow
  const BO = [84, 0, -21];
  b.object(() => {
    const BK = { tag: 'bor', col: '#8a5a3a', bleed: '#54341e' }, RD = { tag: 'bor', col: '#c8743a', bleed: '#8a4a1e' }, ND = { tag: 'bor', col: '#2f5f44', bleed: '#1a3c28', hull: true, sway: 0.05 };
    b.add(TRUNK, stick([BO[0], BO[1] - 0.3, BO[2]], [BO[0] + 0.5, BO[1] + 6, BO[2] + 0.1], 0.5, 0.5), { ...BK, hull: true }); b.add(TRUNK, stick([BO[0] + 0.5, BO[1] + 6, BO[2] + 0.1], [BO[0] + 0.2, BO[1] + 11.6, BO[2] - 0.1], 0.36, 0.36), { ...RD, hull: true });
    for (const [a, y, l] of [[0.5, 9.4, 3.2], [2.6, 10.2, 3.0], [4.4, 9.8, 2.6], [1.5, 11.0, 2.2], [3.6, 11.3, 2.0]]) b.add(TRUNK, stick([BO[0] + 0.3, BO[1] + y - 0.8, BO[2]], [BO[0] + 0.3 + Math.cos(a) * l, BO[1] + y + 0.5, BO[2] + Math.sin(a) * l], 0.16, 0.16), { ...RD, hull: true, solid: false });
    for (const [ox, oy, oz, r] of [[0.3, 12.4, 0, 2.6], [2.6, 10.6, 1.4, 1.9], [-2.2, 11.0, 0.6, 1.8], [0.4, 10.7, -2.4, 1.7], [-1.0, 12.0, 2.2, 1.5], [1.8, 12.2, -1.4, 1.6]]) { A(G.ICO, BO[0] + ox, BO[1] + oy, BO[2] + oz, ND, ox, 0, 0, [r, r * 0.42, r]); A(G.ICO, BO[0] + ox, BO[1] + oy + r * 0.3, BO[2] + oz, { ...SN, tag: 'bor', hull: true, solid: false, sway: 0.05 }, ox, 0, 0, [r * 0.82, r * 0.2, r * 0.82]); }
    b.add(TRUNK, stick([BO[0] + 0.3, BO[1] + 4.4, BO[2]], [BO[0] - 1.4, BO[1] + 5.3, BO[2] + 0.5], 0.1, 0.1), { ...BK, solid: false });      // (a dead bough lower down)
  });
  KEEP.push([BO[0], BO[2], 7]);
  // cones ('sisarka') of the firs, fallen in the snow, and one still on its twig
  const SI = [97.4, gy(97.4, 98.6), 98.6];
  b.object(() => {
    const C = { tag: 'sisarka', col: '#9a6432', bleed: '#5a3414', edge: 20, jitter: 0.006 };
    for (const [ox, oz, ry, rz, l] of [[0, 0, 0.4, 1.4, 0.56], [0.5, 0.3, 2.2, 1.5, 0.48], [-0.3, 0.5, 4.0, 1.34, 0.52]]) A(CONE_FIR, SI[0] + ox, SI[1] + 0.13, SI[2] + oz, C, ry, 0, rz, [l * 0.9, l, l * 0.9]);
    b.add(CYL, stick([SI[0] - 0.9, SI[1] + 0.02, SI[2] - 0.2], [SI[0] + 0.3, SI[1] + 0.16, SI[2] - 0.5], 0.025), { tag: 'sisarka', col: '#5d4634', bleed: '#3b2b1f', solid: false });
    for (let i = 0; i < 7; i++) { const u = 0.15 + i * 0.12, x = SI[0] - 0.9 + 1.2 * u, z = SI[2] - 0.2 - 0.3 * u; for (const s of [-1, 1]) b.add(G.CONE4, stick([x, SI[1] + 0.04 + 0.14 * u, z], [x + 0.08 + s * 0.06, SI[1] + 0.1 + 0.14 * u, z + s * 0.26], 0.03), { tag: 'sisarka', col: '#2f5f44', bleed: '#1a3c28', solid: false, ink: false }); }
    b.block(BOX, mat4(SI[0] + 0.1, SI[1] + 0.14, SI[2] + 0.25, 0, 0, 0, [1.1, 0.28, 0.9]), { tag: 'sisarka', wall: true });
  });
  KEEP.push([SI[0], SI[2], 4]);
  // the squirrel ('vjeverica') on a stump among the firs
  const SQ = [116, gy(116, 88), 88];
  b.object(() => { A(TRUNK, SQ[0], SQ[1] + 0.4, SQ[2], { tag: 'props', col: '#7d6a55', bleed: '#4e4030', hull: true }, 0, 0, 0, [0.52, 0.86, 0.52]); A(CYL12, SQ[0], SQ[1] + 0.84, SQ[2], { tag: 'props', col: '#d8b888', bleed: '#a07a4a', solid: false, ink: false }, 0, 0, 0, [0.36, 0.02, 0.36]); A(STONE0, SQ[0] - 0.14, SQ[1] + 0.86, SQ[2] - 0.12, { ...SN, hull: true, solid: false }, 0, 0, 0, [0.24, 0.07, 0.2]); });
  { const g = new THREE.Group(); g.position.set(SQ[0] + 0.06, SQ[1] + 0.85, SQ[2] + 0.08); g.rotation.y = 2.7; scene.add(g); moving('squirrel', {}, 'vjeverica', g, 1.25); k.birds.push({ g, ry: 2.7, phase: 2.0 }); }
  KEEP.push([SQ[0], SQ[2], 5]);
  // the woodpecker ('djetlic') on a dead trunk in the western wood, knocking
  const DJ = [-132, gy(-132, 128), 128];
  b.object(() => { A(TRUNK, DJ[0], DJ[1] + 2.7, DJ[2], { tag: 'props', col: '#a59c8e', bleed: '#675f54', hull: true }, 0, 0.03, 0.02, [0.42, 5.6, 0.42]); A(G.CONE4, DJ[0], DJ[1] + 5.8, DJ[2], { tag: 'props', col: '#a59c8e', bleed: '#675f54', solid: false }, 0.5, 0, 0.1, [0.28, 0.9, 0.2]); b.add(TRUNK, stick([DJ[0], DJ[1] + 3.6, DJ[2]], [DJ[0] - 1.3, DJ[1] + 4.4, DJ[2] + 0.4], 0.1, 0.1), { tag: 'props', col: '#a59c8e', bleed: '#675f54', solid: false, hull: true }); A(STONE0, DJ[0], DJ[1] + 0.1, DJ[2], { ...SN, hull: true, solid: false }, 0, 0, 0, [0.9, 0.3, 0.9]); });
  { const g = new THREE.Group(); g.position.set(DJ[0] + 0.36, DJ[1] + 2.5, DJ[2]); g.rotation.y = -Math.PI / 2; scene.add(g); const hd = jointed('woodpecker', {}, 'hd', 'djetlic', g, 1.25); k.swing.push({ g: hd, axis: 'x', base: 0, amp: 0.5, speed: 15, pound: true }); }
  KEEP.push([DJ[0], DJ[2], 6]);
  // the owl ('sova') on a broken snag, the fox ('lisica'), the hare ('zec') and the tracks it has left ('tragovi'), the roe deer ('srna'), a crow ('vrana') by the lodge's table
  const OW = { x: PADS[10][0], z: PADS[10][1], y: PADS[10][5] };
  b.object(() => { A(TRUNK, OW.x, OW.y + 1.2, OW.z, { tag: 'props', col: '#7d6a55', bleed: '#4e4030', hull: true }, 0, 0, 0.03, [0.55, 2.5, 0.55]); A(CYL12, OW.x, OW.y + 2.46, OW.z, { tag: 'props', col: '#c9ac80', bleed: '#94744a', solid: false, ink: false }, 0, 0, 0.03, [0.39, 0.03, 0.39]); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.add(TRUNK, stick([OW.x + Math.cos(a) * 0.4, OW.y + 0.3, OW.z + Math.sin(a) * 0.4], [OW.x + Math.cos(a) * 1.1, OW.y - 0.05, OW.z + Math.sin(a) * 1.1], 0.14, 0.14), { tag: 'props', col: '#7d6a55', bleed: '#4e4030', hull: true, solid: false }); } });
  people.push({ kind: 'owl', tag: 'sova', x: OW.x, y: OW.y + 2.48, z: OW.z, ry: 2.2 });
  people.push({ kind: 'fox', tag: 'lisica', x: PADS[7][0], y: PADS[7][5], z: PADS[7][1], ry: 0.9, r: 2.2 });
  people.push({ kind: 'roe', tag: 'srna', x: PADS[8][0], y: PADS[8][5], z: PADS[8][1], ry: 2.4 });
  const HA = { x: PADS[9][0], z: PADS[9][1], y: PADS[9][5] };
  people.push({ kind: 'hare', tag: 'zec', x: HA.x, y: HA.y, z: HA.z, ry: 2.0 });
  people.push({ kind: 'crow', tag: 'vrana', x: TB[0] + 3.2, y: gy(TB[0] + 3.2, TB[2] + 2.2), z: TB[2] + 2.2, ry: -2.2 });
  KEEP.push([TB[0] + 3.2, TB[2] + 2.2, 4]);
  const TRK = [];
  b.object(() => {      // (a hare's tracks: the two long hind feet side by side in front, the two small forefeet one behind the other after them; group after group, in a bend out of the wood)
    const T = { tag: 'tragovi', col: '#8ea5c8', bleed: '#58739e', solid: false, ink: false, hatch: 0.4, shadow: false }, at = (t) => [HA.x - 4 - t * 26 + Math.sin(t * 4) * 2.2, HA.z + 5 + t * 15 + Math.cos(t * 3) * 1.6];
    for (let i = 0; i < 17; i++) {
      const t = i / 16, [x, z] = at(t), [x1, z1] = at(t - 0.01), ry = Math.atan2(x1 - x, z1 - z), put = (f, sd, l, w) => { const px = x + Math.sin(ry) * f + Math.cos(ry) * sd, pz = z + Math.cos(ry) * f - Math.sin(ry) * sd; A(CYL12, px, gy(px, pz) + 0.035, pz, T, ry, 0, 0, [w, 0.01, l]); };
      put(0.28, -0.12, 0.17, 0.065); put(0.28, 0.12, 0.17, 0.065); put(-0.1, 0.02, 0.075, 0.055); put(-0.34, -0.03, 0.075, 0.055); TRK.push([x, z]); KEEP.push([x, z, 3.2]);
    }
  });

  // ==================== THE SUMMIT ('planina') AND THE MOUNTAINS ROUND THE VALLEY ====================
  b.object(() => {
    for (const [x, z, r, h, ry] of [[40, 540, 230, 250, 0.3], [-230, 560, 190, 190, 1.4], [270, 570, 180, 170, 2.6]]) { A(PEAK, x, gy(x, z - r * 0.7) - 30, z, { tag: 'planina', col: '#eef2f8', bleed: '#8fa3c0', hull: true, solid: false }, ry, 0, 0, [r, h, r * 0.8]); A(PEAK, x, gy(x, z - r * 0.7) - 30, z, { tag: 'planina', col: '#9aa3b0', bleed: '#5f6a7a', solid: false, ink: false }, ry + 0.16, 0, 0, [r * 0.985, h * 0.93, r * 0.79]); }
  });
  b.object(() => {
    for (const [x, z, r, h, ry] of [[-260, -760, 300, 210, 0.5], [180, -800, 340, 250, 2.1], [620, -620, 280, 200, 4.0], [-640, -560, 280, 190, 3.1], [700, -80, 240, 170, 1.0], [-720, 60, 260, 190, 5.2], [640, 420, 260, 210, 2.0], [-600, 460, 260, 200, 0.2]]) A(PEAK, x, -90, z, { tag: 'hills', col: '#e9eef6', bleed: '#9fb0c8', hull: true, solid: false }, ry, 0, 0, [r, h, r * 0.85]);
  });

  // ==================== THE WAYS TRODDEN IN THE SNOW ====================
  way([[0, -10.5], [-5, 6], [-15, 28], [-17, 33]]); way([[-14, 37], [8, 44], [30, 47.5], [50.9, 46.6]]); way([[33, -15], [50, -17], [64, -27], [70, -34.5]]); way([[-7, -12], [-40, -15.5], [-64, -15]]);
  way([[52, 48], [48, 60], [44, 72]]); way([[58, 130], [70, 142], [79, 148.5]]);
  // a few poles with orange tops show where they run when it snows
  b.object(() => { for (const [x, z] of [[-3.4, -2], [-12.6, 18], [3, 40.6], [22, 44.6], [40, 44.4], [44.6, -14.4], [59, -20], [52, 60]]) { const y = gy(x, z); A(CYL, x, y + 0.9, z, { tag: 'props', col: '#b0845a', bleed: '#7c5836', wall: true }, 0, 0, 0.04, [0.05, 1.9, 0.05]); A(CYL, x - 0.03, y + 1.66, z, { tag: 'props', col: '#f07a2a', bleed: '#a8460e', wall: true }, 0, 0, 0.04, [0.065, 0.4, 0.065]); KEEP.push([x, z, 2.5]); } });

  // ==================== THE PEOPLE OF THE MOUNTAIN AND OF THE CITY ====================
  people.push(
    { kind: 'chat', x: 15.6, y: TE.y, z: -31, ry: 2.4, tag: 'passerby', beanie: true, hatCol: '#c8452c', top: '#2f6f8a' },
    { kind: 'chat', x: 16.9, y: TE.y, z: -31.9, ry: -1.0, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#e8b830', top: '#7a4a6a' },
    { kind: 'photo', x: 25, y: TE.y, z: TE.z0 + 1.2, ry: Math.PI, tag: 'passerby', beanie: true, hatCol: '#3f8a5a', top: '#a85a2a' },
    { kind: 'walk', x: 38, y: 0.04, z: -15.6, to: [60, -18.6], speed: 0.75, dog: true, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#7a5ad0', top: '#c8452c' },
    { kind: 'stand', x: 4.4, y: ST.floor, z: -15.4, ry: Math.PI, tag: 'passerby', top: '#34383e', beanie: true, hatCol: '#d8382c' },
    { kind: 'chat', x: -4.8, y: ST.floor, z: -25.4, ry: 1.2, tag: 'passerby', beanie: true, hatCol: '#2a6fc4', top: '#8a6a2a' },
    { kind: 'chat', x: -4.9, y: ST.floor, z: -23.8, ry: 2.9, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#f4f1e8', top: '#3f8a5a' },
    { kind: 'stand', x: VK.x - 2.2, y: VK.y, z: -53.6, ry: Math.PI, tag: 'passerby', beanie: true, hatCol: '#e07a2a', top: '#2f4f6a' },
    { kind: 'stand', x: VK.x + 1.6, y: VK.y, z: -53.8, ry: Math.PI - 0.3, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#d24a7a', top: '#6a8a9a' },
    { kind: 'livHiker', tag: 'planinar', x: SP.x - 2.2, y: SP.y + 0.04, z: SP.z - 1.6, ry: 0.9 },
    { kind: 'stand', x: LG.x - 2.6, y: LG.y + 0.6, z: LG.z + LG.d / 2 + 1.4, ry: 0.3, tag: 'passerby', top: '#8a3a2a', beanie: true, hatCol: '#3a3a3a' },
    { kind: 'jahChop', tag: 'passerby', x: PADS[11][0] - 1.0, y: PADS[11][5] + 0.04, z: PADS[11][1] + 0.5, ry: 1.2, beanie: true, hatCol: '#8a3a2a', top: '#3f5a3a' },
    { kind: 'ski', x: -96, y: 0.02, z: -25, run: { from: [-46, 0.02, -25], to: [-150, 0.02, -25], dur: 17 }, ry: -Math.PI / 2, tag: 'skijas', beanie: true, hatCol: '#f2c230', top: '#2a6fc4', toolCol: '#d8382c' },
    { kind: 'ski', x: -70, y: 0.02, z: -21.4, run: { from: [-48, 0.02, -21.4], to: [-146, 0.02, -21.4], dur: 19 }, still: 0.22, ry: -Math.PI / 2, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#d24a7a', top: '#3f8a5a', toolCol: '#f2c230' },
    { kind: 'chat', x: SH.x + 1.2, y: SH.y + 0.08, z: SH.z + 3.2, ry: 2.6, tag: 'passerby', beanie: true, hatCol: '#3f8a5a', top: '#5a4a7a' },
    { kind: 'chat', x: SH.x + 2.5, y: SH.y + 0.08, z: SH.z + 2.4, ry: -1.6, tag: 'passerby', woman: true, scarfChoice: 'no', beanie: true, hatCol: '#e8473a', top: '#34383e' },
    // down in the city: along the quays, on the bridge, before the City Hall
    { kind: 'walk', x: -60, y: CITY + 0.08, z: -232.4, to: [40, -232.4], speed: 0.8, tag: 'passerby', beanie: true, hatCol: '#3a4a6a' },
    { kind: 'walk', x: 70, y: CITY + 0.08, z: -253.6, to: [-70, -253.6], speed: 0.7, tag: 'passerby', woman: true },
    { kind: 'stand', x: BR.x + 1.2, y: CITY + 0.82, z: -243, ry: Math.PI / 2, tag: 'passerby', beanie: true, hatCol: '#8a3a2a' },
    { kind: 'chat', x: VJ.x - 3, y: CITY + 0.08, z: VJ.z + VJ.d / 2 + 6, ry: 0.7, tag: 'passerby', woman: true, scarf: true },
    { kind: 'chat', x: VJ.x - 1.8, y: CITY + 0.08, z: VJ.z + VJ.d / 2 + 6.6, ry: -2.3, tag: 'passerby' },
    { kind: 'stand', x: 9.4, y: CITY + 0.08, z: -229, ry: Math.PI, tag: 'passerby', beanie: true, hatCol: '#2f6f8a' },
  );
  // the chopping block ('panj') with a log on it, and the axe ('sjekira') driven into it; split wood lies round it
  const PJ = { x: PADS[11][0], z: PADS[11][1], y: PADS[11][5] };
  b.object(() => {
    const P1 = { tag: 'panj', col: '#8a6a48', bleed: '#553d24' };
    A(new THREE.CylinderGeometry(0.5, 0.58, 0.8, 12), PJ.x + 1.4, PJ.y + 0.4, PJ.z + 1.6, { ...P1, edge: 50, hull: true }); A(CYL12, PJ.x + 1.4, PJ.y + 0.805, PJ.z + 1.6, { tag: 'panj', col: '#dcb47a', bleed: '#a57c44', solid: false, ink: false }, 0, 0, 0, [0.47, 0.012, 0.47]);
    for (const r of [0.14, 0.26, 0.37]) A(new THREE.TorusGeometry(r, 0.008, 3, 18), PJ.x + 1.4, PJ.y + 0.815, PJ.z + 1.6, { tag: 'panj', col: '#a57c44', bleed: '#7a5a2a', solid: false, ink: false }, 0, Math.PI / 2);      // (the rings of its years)
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; b.add(TRUNK, stick([PJ.x + 1.4 + Math.cos(a) * 0.46, PJ.y + 0.22, PJ.z + 1.6 + Math.sin(a) * 0.46], [PJ.x + 1.4 + Math.cos(a) * 0.9, PJ.y - 0.04, PJ.z + 1.6 + Math.sin(a) * 0.9], 0.13, 0.13), { ...P1, hull: true, solid: false }); }
  });
  b.object(() => {      // (its blade in the wood, the handle up and out)
    b.push(mat4(PJ.x + 1.4, PJ.y + 0.8, PJ.z + 1.6, 0.9));
    A(small.AXE, 0, 0.2, 0, { tag: 'sjekira', col: '#7d8894', bleed: '#444c56', wall: true }, 0, 0, 0.95, [0.44, 0.4, 0.1]); box(0.075, 1.0, 0.055, -0.36, 0.52, 0, { tag: 'sjekira', col: '#b07a42', bleed: '#6f4a22', wall: true }, 0, 0, 0.95);
    b.pop();
  });
  b.object(() => {      // (the block the woodcutter is splitting on, and what he has split)
    A(new THREE.CylinderGeometry(0.42, 0.48, 0.6, 10), PJ.x + 0.1, PJ.y + 0.3, PJ.z + 0.75, { tag: 'props', col: '#8a6a48', bleed: '#553d24' }); A(CYL, PJ.x + 0.1, PJ.y + 0.82, PJ.z + 0.75, { tag: 'props', col: '#b08a5a', bleed: '#74552e' }, 0, 0, 0, [0.14, 0.44, 0.14]);
    for (const [ox, oz, ry] of [[1.6, -0.8, 0.3], [2.1, -0.3, 1.2], [1.2, -1.4, 2.2], [2.6, -1.1, 0.8], [-0.9, 2.0, 1.7], [-1.5, 1.2, 0.2]]) A(new THREE.CylinderGeometry(0.15, 0.15, 0.7, 6, 1, false, 0, Math.PI), PJ.x + ox, PJ.y + 0.06, PJ.z + oz, { tag: 'props', col: '#c8a06a', bleed: '#8a6234', solid: false }, ry, 0, Math.PI / 2);
  });

  // ==================== THE ORBS ====================
  const G0 = (x, z) => gy(x, z), CAB0 = cableAt(CAB_D0), at3 = (from, to, look) => ({ from, to, look });
  // the first: the cable car, the whole line of it down to the city
  orb('zicara', [CX, -22, -112], 90, 'wide', 9, { stage: 0, at: V(-9, 2.5, -7), near: { p: [-9, 0, -7], r: 1.8 }, also: ['kabina', 'sajla', 'stub', 'kotac', 'stanica'], wideView: { from: [64, 4, -62], to: [72, 8, -76], look: [0, -20, -112], lookTo: [0, -20, -112] } });
  orb('kabina', [CAB0.x, CAB0.y - 2.6, CAB0.z], 3.4, 'close', 4, { at: V(5.2, 2.6, -31.4), near: { p: [5.2, ST.floor, -31.4], r: 0.9 }, view: at3([10.6, 2.9, -29.4], [10.9, 2.6, -34.6], [CAB0.x, CAB0.y - 2.3, CAB0.z]) });
  orb('sajla', [CX + CW, cableY(-45), -45], 9, 'close', 6, { at: V(8.6, gy(8.6, -45.5) + 2.3, -45.5), near: { p: [8.6, gy(8.6, -45.5), -45.5], r: 1.1 }, also: ['stub'], view: at3([13, 2.4, -39.6], [14.6, 3.0, -44], [1, 4.6, -52]) });
  orb('stub', [CX, 1.6, LINE[2][0]], 11, 'close', 8, { at: V(CX, LINE[2][1] + 3.6, LINE[2][0]), near: { p: [CX, LINE[2][1] + 1.3, LINE[2][0]], r: 0.9 }, view: at3([-17, 3.6, -40], [-19, 5, -54], [CX, 1.2, LINE[2][0]]) });
  orb('kotac', [CX, CABLE_H, LINE[0][0]], 5.4, 'close', 5, { at: V(CX, 2.4, LINE[0][0]), near: { p: [CX, ST.floor, LINE[0][0]], r: 1.3 }, view: at3([-3.6, 1.5, -28.4], [3.4, 1.6, -28.6], [CX, CABLE_H + 0.2, LINE[0][0]]) });
  orb('stanica', [CX, 4, SZ], 22, 'close', ST.eave + 1.0, { at: V(CX - 3, ST.eave + 3.0, SZ + 4), view: at3([-26, 6.5, 10], [-14, 7.5, 14], [CX, 3.4, SZ]) });
  orb('terasa', [TXM, TE.y, TZM], 22, 'close', 2, { at: V(TXM + 2, TE.y + 2.2, TZM - 2), near: { p: [TXM + 2, TE.y, TZM - 2], r: 1.6 }, view: at3([46, 9, -6], [50, 10, -18], [TXM, 0.4, TZM - 1]) });
  orb('klupa', [13.4, TE.y + 0.5, -19.2], 2.6, 'close', 1.4, { at: V(13.4, TE.y + 2.2, -21.2), near: { p: [13.4, TE.y, -21.2], r: 0.9 }, view: at3([11.2, 1.7, -23.6], [15.8, 1.6, -23.4], [13.4, 0.85, -19.2]) });
  orb('zastava', [31.6, TE.y + 6.4, -38.4], 4, 'close', 8, { tags: ['flag'], at: V(28, TE.y + 2.2, -36.6), near: { p: [28, TE.y, -36.6], r: 1.0 }, view: at3([24.5, 3.2, -30], [28.5, 3.6, -28.6], [31.4, TE.y + 6.3, -38.4]) });
  orb('dvogled', [DVG[0], DVG[1] + 1.45, DVG[2]], 1.7, 'close', 2.2, { at: V(DVG[0] + 1.7, TE.y + 2.1, DVG[2] + 0.5), near: { p: [DVG[0] + 1.7, TE.y, DVG[2] + 0.5], r: 0.8 }, view: at3([DVG[0] - 1.9, 2.4, DVG[2] + 1.7], [DVG[0] - 1.4, 2.2, DVG[2] + 2.3], [DVG[0], DVG[1] + 1.42, DVG[2]]) });

  orb('vidikovac', [VK.x, 0.6, -50], 15, 'close', 2.4, { at: V(VK.x, VK.y + 2.2, -45), near: { p: [VK.x, VK.y, -45], r: 1.2 }, view: at3([92, 4.5, -38], [95, 6, -48], [VK.x, 0, -50]) });
  orb('putokaz', [SP.x, SP.y + 2.4, SP.z], 3.6, 'close', 3.6, { at: V(SP.x + 0.5, SP.y + 2.2, SP.z - 2.4), near: { p: [SP.x + 0.5, SP.y, SP.z - 2.4], r: 0.8 }, view: at3([SP.x + 3.4, SP.y + 2.9, SP.z - 5.4], [SP.x - 1.4, SP.y + 2.9, SP.z - 6.2], [SP.x, SP.y + 2.35, SP.z]) });
  orb('ruksak', [BK[0] - 0.3, BK[1] + 0.9, BK[2]], 1.3, 'close', BK[1] + 1.8, { at: V(BK[0] - 1.9, BK[1] + 2.0, BK[2] - 0.6), near: { p: [BK[0] - 1.9, BK[1], BK[2] - 0.6], r: 0.8 }, also: ['props'], view: at3([BK[0] - 2.9, BK[1] + 1.5, BK[2] - 1.2], [BK[0] - 2.3, BK[1] + 1.4, BK[2] - 2.2], [BK[0] - 0.3, BK[1] + 0.82, BK[2]]) });

  // the city in the valley
  orb('grad', [0, CITY + 6, -266], 160, 'wide', CITY + 2, { at: V(13, CITY + 2.4, -231.6), near: { p: [13, CITY, -231.6], r: 1.6 }, also: ['krovovi', 'rijeka', 'most', 'vijecnica', 'dzamija', 'munara'], wideView: { from: [-110, -22, -178], to: [-70, -16, -168], look: [6, CITY + 4, -268], lookTo: [6, CITY + 4, -268] } });
  cityHouse(-84, -272, 8, 6.4, 6.2, 0.06, 4, false);
  orb('krovovi', [-84, CITY + 7, -272], 44, 'close', CITY + 9, { at: V(-84, CITY + 11, -272), also: ['snow'], view: at3([-66, CITY + 26, -238], [-92, CITY + 24, -240], [-86, CITY + 5, -280]) });
  orb('dzamija', [DZ.x, CITY + 7, DZ.z], 17, 'close', CITY + 3, { at: V(DZ.x + 7, CITY + 2.4, DZ.z + 13.4), near: { p: [DZ.x + 7, CITY, DZ.z + 13.4], r: 1.4 }, also: ['munara'], view: at3([-62, CITY + 12, -226], [-42, CITY + 13, -222], [DZ.x + 3, CITY + 11, DZ.z]) });
  orb('munara', [MN.x, CITY + 17, MN.z], 9, 'close', CITY + 31, { at: V(MN.x + 3.0, CITY + 2.4, MN.z + 2.2), near: { p: [MN.x + 3.0, CITY, MN.z + 2.2], r: 1.0 }, view: at3([-14, CITY + 22, -238], [-10, CITY + 26, -232], [MN.x, CITY + 17.5, MN.z]) });
  orb('rijeka', [14, RIVER.y, -243], 34, 'wide', CITY, { at: V(14, RIVER.y + 2.3, -243), swim: { p: [14, RIVER.y, -243], r: 3.0 }, wideView: { from: [-66, CITY + 15, -226], to: [-40, CITY + 13, -224], look: [24, RIVER.y, -243], lookTo: [24, RIVER.y, -243] } });
  orb('most', [BR.x, CITY - 0.6, -243], 13, 'close', CITY + 1, { at: V(BR.x, CITY + 3.0, -243), near: { p: [BR.x, CITY + 0.8, -243], r: 1.4 }, view: at3([BR.x - 21, RIVER.y + 3.2, -240.6], [BR.x - 17, RIVER.y + 4.4, -245.4], [BR.x, CITY - 1.1, -243]) });
  orb('vijecnica', [VJ.x, CITY + 6.5, VJ.z], 25, 'close', CITY + 3, { at: V(VJ.x + 3, CITY + 2.4, VJ.z + VJ.d / 2 + 6.4), near: { p: [VJ.x + 3, CITY, VJ.z + VJ.d / 2 + 6.4], r: 1.6 }, view: at3([18, CITY + 8, -237], [34, CITY + 9, -232], [VJ.x, CITY + 6.6, VJ.z]) });

  // the lodge
  const RIDGE = RF.y + 0.1 + 0.14 + RF.rise + 0.3;
  orb('brvnara', [LG.x, LG.y + 3, LG.z], 12.5, 'close', LG.y + 3, { at: V(LG.x - 2.6, LG.y + 2.3, LG.z + 7.4), near: { p: [LG.x - 2.6, LG.y, LG.z + 7.4], r: 1.0 }, view: at3([LG.x - 13, LG.y + 4, LG.z + 14], [LG.x - 5, LG.y + 3.6, LG.z + 18], [LG.x, LG.y + 3.2, LG.z]) });
  orb('dimnjak', [CHM[0], CHM[1] - 1.2, CHM[2]], 3.4, 'close', RIDGE, { at: V(LG.x + 8.6, LG.y + 2.3, LG.z - 4.6), near: { p: [LG.x + 8.6, LG.y, LG.z - 4.6], r: 1.0 }, also: ['brvnara'], view: at3([CHM[0] + 6.4, CHM[1] + 1.4, CHM[2] + 6.6], [CHM[0] + 3.4, CHM[1] + 1.8, CHM[2] + 8.4], [CHM[0], CHM[1] - 1.0, CHM[2]]) });
  orb('dim', [CHM[0] + 0.6, CHM[1] + 2.2, CHM[2]], 3.6, 'close', CHM[1] + 3, { at: V(LG.x - 7.8, LG.y + 2.3, LG.z - 4.4), near: { p: [LG.x - 7.8, LG.y, LG.z - 4.4], r: 1.0 }, also: ['dimnjak', 'smoke'], view: at3([LG.x - 7, RF.y + 5, LG.z + 12], [LG.x - 3, RF.y + 6.2, LG.z + 13.4], [CHM[0] + 0.5, CHM[1] + 1.9, CHM[2]]) });
  orb('drva', [DRV[0], DRV[1] + 0.95, DRV[2]], 3.6, 'close', DRV[1] + 2, { at: V(DRV[0] + 2.2, DRV[1] + 2.1, DRV[2]), near: { p: [DRV[0] + 2.2, DRV[1], DRV[2]], r: 0.9 }, view: at3([DRV[0] + 6, DRV[1] + 2.1, DRV[2] + 3.4], [DRV[0] + 6.6, DRV[1] + 2.3, DRV[2] - 2], [DRV[0], DRV[1] + 0.95, DRV[2]]) });
  orb('ledenica', [LG.x, RF.y - 0.45, LG.z - RF.half], 8, 'close', RF.y, { at: V(LG.x, LG.y + 2.2, LG.z - RF.half - 2.4), near: { p: [LG.x, LG.y, LG.z - RF.half - 2.4], r: 1.0 }, view: at3([LG.x - 4.4, LG.y + 2.7, LG.z - RF.half - 6], [LG.x + 3.6, LG.y + 2.5, LG.z - RF.half - 6.4], [LG.x, RF.y - 0.5, LG.z - RF.half]) });
  orb('fenjer', [FJ[0], FJ[1], FJ[2]], 1.3, 'close', FJ[1] + 0.6, { at: V(LG.x + 1.6, LG.y + 2.2, LG.z + LG.d / 2 + 4.7), near: { p: [LG.x + 1.6, LG.y, LG.z + LG.d / 2 + 4.7], r: 0.9 }, view: at3([FJ[0] + 1.5, FJ[1] + 0.1, FJ[2] + 2.5], [FJ[0] + 0.5, FJ[1], FJ[2] + 2.8], [FJ[0], FJ[1] + 0.05, FJ[2]]) });
  orb('caj', [CJ[0] + 0.2, CJ[1] + 0.25, CJ[2] - 0.1], 1.3, 'close', CJ[1] + 0.8, { at: V(TB[0] - 1.3, TB[1] + 2.3, TB[2] + 2.1), near: { p: [TB[0] - 1.3, TB[1], TB[2] + 2.1], r: 0.9 }, view: at3([CJ[0] - 1.0, CJ[1] + 0.9, CJ[2] + 1.7], [CJ[0] + 0.9, CJ[1] + 0.8, CJ[2] + 1.9], [CJ[0] + 0.22, CJ[1] + 0.26, CJ[2] - 0.1]) });
  orb('vrana', [TB[0] + 3.2, gy(TB[0] + 3.2, TB[2] + 2.2) + 0.25, TB[2] + 2.2], 1.2, 'close', gy(TB[0] + 3.2, TB[2] + 2.2) + 0.8, { at: V(TB[0] + 4.9, gy(TB[0] + 4.9, TB[2] + 3) + 2, TB[2] + 3), near: { p: [TB[0] + 4.9, gy(TB[0] + 4.9, TB[2] + 3), TB[2] + 3], r: 0.8 } });
  orb('pas', [38.67, 0.42, -16.25], 1.7, 'close', 1.2, { tags: ['dog'], at: V(40.6, 2.1, -14.0), near: { p: [40.6, 0, -14.0], r: 0.9 }, view: at3([41.8, 1.1, -18.4], [40.2, 0.9, -19.2], [38.67, 0.36, -16.25]) });
  orb('sjekira', [PJ.x + 1.3, PJ.y + 1.2, PJ.z + 1.6], 1.6, 'close', PJ.y + 2, { at: V(PJ.x + 3.2, PJ.y + 2.1, PJ.z + 2.4), near: { p: [PJ.x + 3.2, PJ.y, PJ.z + 2.4], r: 0.8 }, also: ['panj'], view: at3([PJ.x + 3.6, PJ.y + 1.8, PJ.z + 4.4], [PJ.x + 1.0, PJ.y + 1.7, PJ.z + 4.9], [PJ.x + 1.3, PJ.y + 1.05, PJ.z + 1.6]) });
  orb('panj', [PJ.x + 1.4, PJ.y + 0.42, PJ.z + 1.6], 1.5, 'close', PJ.y + 1.6, { at: V(PJ.x + 1.2, PJ.y + 2.0, PJ.z + 3.8), near: { p: [PJ.x + 1.2, PJ.y, PJ.z + 3.8], r: 0.8 }, also: ['sjekira'], view: at3([PJ.x + 4.2, PJ.y + 1.5, PJ.z + 3.4], [PJ.x + 3.2, PJ.y + 1.4, PJ.z + 4.4], [PJ.x + 1.4, PJ.y + 0.55, PJ.z + 1.6]) });

  // the meadow
  orb('snjegovic', [SM.x, SM.y + 2, SM.z], 4.6, 'close', SM.y + 4.2, { at: V(SM.x - 2.6, SM.y + 2.3, SM.z + 2.0), near: { p: [SM.x - 2.6, SM.y, SM.z + 2.0], r: 0.9 }, view: at3([SM.x - 3.4, SM.y + 2.7, SM.z + 7], [SM.x + 2.6, SM.y + 2.4, SM.z + 7.4], [SM.x, SM.y + 2.05, SM.z]) });
  orb('mrkva', [SM.x, SM.y + 3.12, SM.z + 0.86], 1.0, 'close', SM.y + 3.6, { at: V(SM.x + 0.1, SM.y + 2.1, SM.z + 3.0), near: { p: [SM.x + 0.1, SM.y, SM.z + 3.0], r: 0.7 }, also: ['snjegovic'], view: at3([SM.x - 1.7, SM.y + 3.4, SM.z + 3.3], [SM.x + 1.5, SM.y + 3.3, SM.z + 3.5], [SM.x, SM.y + 3.1, SM.z + 0.5]) });
  orb('sal', [SM.x, SM.y + 2.5, SM.z + 0.4], 1.5, 'close', SM.y + 3.4, { at: V(SM.x + 2.5, SM.y + 2.1, SM.z + 1.4), near: { p: [SM.x + 2.5, SM.y, SM.z + 1.4], r: 0.7 }, also: ['snjegovic'], view: at3([SM.x + 2.4, SM.y + 2.8, SM.z + 4.0], [SM.x - 0.6, SM.y + 2.7, SM.z + 4.6], [SM.x, SM.y + 2.45, SM.z + 0.3]) });
  orb('grudva', [GR[0] + 0.2, GR[1] + 0.5, GR[2] + 0.25], 1.9, 'close', GR[1] + 1.4, { at: V(GR[0] - 0.2, GR[1] + 2.1, GR[2] + 2.2), near: { p: [GR[0] - 0.2, GR[1], GR[2] + 2.2], r: 0.8 }, view: at3([GR[0] - 1.6, GR[1] + 1.5, GR[2] + 3.3], [GR[0] + 1.4, GR[1] + 1.3, GR[2] + 3.6], [GR[0] + 0.2, GR[1] + 0.5, GR[2] + 0.25]) });
  orb('sanke', [SLD[0], SLD[1] + 0.3, SLD[2]], 1.9, 'close', SLD[1] + 1.2, { at: V(SLD[0] - 1.0, SLD[1] + 2.1, SLD[2] - 1.8), near: { p: [SLD[0] - 1.0, gy(SLD[0] - 1.0, SLD[2] - 1.8), SLD[2] - 1.8], r: 0.8 }, view: at3([SLD[0] - 3.0, SLD[1] + 1.4, SLD[2] - 1.2], [SLD[0] - 2.4, SLD[1] + 1.3, SLD[2] + 1.6], [SLD[0], SLD[1] + 0.34, SLD[2]]) });
  orb('djeca', [52.65, gy(52.65, 101.7) + 0.5, 101.7], 3.4, 'close', gy(52.65, 101.7) + 2, { crowd: 2, at: V(58.6, gy(58.6, 101) + 2.2, 101), near: { p: [58.6, gy(58.6, 101), 101], r: 1.0 }, also: ['sanke'], view: at3([50.6, gy(50.6, 97.4) + 1.2, 97.4], [54.2, gy(54.2, 97.2) + 1.25, 97.2], [52.65, gy(52.65, 101.7) + 0.5, 101.7]) });
  orb('iglu', [IG.x, IG.y + 1, IG.z], 5.6, 'close', IG.y + 2.4, { at: V(IG.x - 3.1, IG.y + 2.2, IG.z - 4.2), near: { p: [IG.x - 3.1, IG.y, IG.z - 4.2], r: 1.0 }, view: at3([IG.x - 8.4, IG.y + 2.4, IG.z - 4.4], [IG.x - 4.4, IG.y + 2.2, IG.z - 8.6], [IG.x, IG.y + 0.9, IG.z]) });
  orb('lopata', [LP[0], LP[1] + 0.9, LP[2]], 1.8, 'close', LP[1] + 2, { at: V(LP[0] + 1.9, LP[1] + 2.1, LP[2] - 1.0), near: { p: [LP[0] + 1.9, LP[1], LP[2] - 1.0], r: 0.8 }, also: ['iglu'], view: at3([LP[0] + 3.6, LP[1] + 1.5, LP[2] - 0.6], [LP[0] + 2.7, LP[1] + 1.4, LP[2] - 2.9], [LP[0] - 0.1, LP[1] + 0.9, LP[2] + 0.1]) });
  orb('skije', [SK[0], SK[1] + 0.8, SK[2]], 2.0, 'close', SK[1] + 1.9, { at: V(SK[0] + 1.6, SK[1] + 2.1, SK[2] - 1.5), near: { p: [SK[0] + 1.6, gy(SK[0] + 1.6, SK[2] - 1.5), SK[2] - 1.5], r: 0.8 }, view: at3([SK[0] + 3.4, SK[1] + 1.5, SK[2] - 2.6], [SK[0] + 1.4, SK[1] + 1.4, SK[2] - 3.9], [SK[0], SK[1] + 0.8, SK[2]]) });
  orb('skijas', [-94.8, 1.0, -25], 2.6, 'close', 2.2, { at: V(-92.4, 2.2, -22.6), near: { p: [-92.4, 0, -22.6], r: 0.9 }, view: at3([-99.6, 1.8, -21.4], [-100.6, 1.6, -27.4], [-94.8, 1.0, -25]) });
  orb('planinar', [SP.x - 2.2, SP.y + 1.0, SP.z - 1.6], 2.6, 'close', SP.y + 2.2, { at: V(SP.x - 4.2, SP.y + 2.2, SP.z + 0.2), near: { p: [SP.x - 4.2, gy(SP.x - 4.2, SP.z + 0.2), SP.z + 0.2], r: 0.8 }, view: at3([SP.x + 2.4, SP.y + 1.9, SP.z - 4.4], [SP.x + 0.6, SP.y + 1.8, SP.z - 5.4], [SP.x - 2.2, SP.y + 1.05, SP.z - 1.6]) });

  // the forest and its animals
  orb('jela', [JL[0][0], G0(JL[0][0], JL[0][1]) + 8, JL[0][1]], 18, 'close', G0(JL[0][0], JL[0][1]) + 16, { at: V(98.6, G0(98.6, 91.4) + 2.2, 91.4), near: { p: [98.6, G0(98.6, 91.4), 91.4], r: 1.0 }, view: at3([84, G0(84, 82) + 8, 82], [92, G0(92, 78) + 9, 78], [105, G0(104, 96) + 8, 98]) });
  orb('bor', [BO[0] + 0.3, 7, BO[2]], 15, 'close', 14, { at: V(BO[0] + 2.4, 2.2, BO[2] + 2.0), near: { p: [BO[0] + 2.4, 0, BO[2] + 2.0], r: 1.0 }, view: at3([BO[0] + 14, 6, BO[2] + 15], [BO[0] + 18, 7, BO[2] + 9], [BO[0] + 0.3, 6.6, BO[2]]) });
  orb('sisarka', [SI[0] + 0.1, SI[1] + 0.2, SI[2] + 0.25], 1.3, 'close', SI[1] + 0.9, { at: V(SI[0] + 1.6, G0(SI[0] + 1.6, SI[2] + 1.2) + 1.9, SI[2] + 1.2), near: { p: [SI[0] + 1.6, G0(SI[0] + 1.6, SI[2] + 1.2), SI[2] + 1.2], r: 0.8 }, view: at3([SI[0] + 1.5, SI[1] + 0.9, SI[2] + 1.9], [SI[0] - 0.6, SI[1] + 0.85, SI[2] + 2.1], [SI[0] + 0.1, SI[1] + 0.16, SI[2] + 0.2]) });
  orb('planina', [40, 150, 540], 320, 'wide', 60, { at: V(64, G0(64, 136) + 2.3, 136), near: { p: [64, G0(64, 136), 136], r: 1.4 }, wideView: { from: [24, 58, 30], to: [0, 64, 10], look: [20, 96, 420], lookTo: [20, 96, 420] } });
  { const [tx, tz] = TRK[7], [nx, nz] = [TRK[5][0] + 1.6, TRK[5][1] + 1.6];
    orb('tragovi', [tx, G0(tx, tz) + 0.05, tz], 9, 'wide', G0(tx, tz) + 0.6, { at: V(nx, G0(nx, nz) + 2.0, nz), near: { p: [nx, G0(nx, nz), nz], r: 0.9 }, wideView: { from: [TRK[1][0] + 2.4, G0(TRK[1][0], TRK[1][1]) + 2.6, TRK[1][1] - 2.4], to: [TRK[2][0] + 2.6, G0(TRK[2][0], TRK[2][1]) + 2.9, TRK[2][1] - 2.0], look: [TRK[6][0], G0(TRK[6][0], TRK[6][1]), TRK[6][1]], lookTo: [TRK[7][0], G0(TRK[7][0], TRK[7][1]), TRK[7][1]] } }); }
  orb('lisica', [PADS[7][0], PADS[7][5] + 0.5, PADS[7][1]], 2.4, 'close', PADS[7][5] + 1.3, { at: V(PADS[7][0] + 3.0, PADS[7][5] + 2.0, PADS[7][1] - 2.4), near: { p: [PADS[7][0] + 3.0, PADS[7][5], PADS[7][1] - 2.4], r: 0.9 } });
  orb('zec', [HA.x, HA.y + 0.35, HA.z], 1.9, 'close', HA.y + 1.2, { at: V(HA.x + 2.0, HA.y + 2.0, HA.z - 1.6), near: { p: [HA.x + 2.0, HA.y, HA.z - 1.6], r: 0.8 } });
  orb('sova', [OW.x, OW.y + 2.9, OW.z], 1.7, 'close', OW.y + 3.6, { at: V(OW.x + 2.4, OW.y + 2.1, OW.z + 1.6), near: { p: [OW.x + 2.4, OW.y, OW.z + 1.6], r: 0.9 } });
  orb('srna', [PADS[8][0], PADS[8][5] + 0.9, PADS[8][1]], 3, 'close', PADS[8][5] + 2.2, { at: V(PADS[8][0] - 2.8, PADS[8][5] + 2.2, PADS[8][1] + 1.8), near: { p: [PADS[8][0] - 2.8, PADS[8][5], PADS[8][1] + 1.8], r: 0.9 } });
  orb('vjeverica', [SQ[0] + 0.06, SQ[1] + 1.15, SQ[2] + 0.08], 1.3, 'close', SQ[1] + 1.7, { at: V(SQ[0] - 1.6, G0(SQ[0] - 1.6, SQ[2] + 1.4) + 2.0, SQ[2] + 1.4), near: { p: [SQ[0] - 1.6, G0(SQ[0] - 1.6, SQ[2] + 1.4), SQ[2] + 1.4], r: 0.8 } });
  orb('djetlic', [DJ[0] + 0.4, DJ[1] + 2.6, DJ[2]], 1.3, 'close', DJ[1] + 3.2, { at: V(DJ[0] + 2.2, G0(DJ[0] + 2.2, DJ[2] + 1.2) + 2.1, DJ[2] + 1.2), near: { p: [DJ[0] + 2.2, G0(DJ[0] + 2.2, DJ[2] + 1.2), DJ[2] + 1.2], r: 0.8 }, view: at3([DJ[0] + 3.0, DJ[1] + 2.9, DJ[2] - 2.0], [DJ[0] + 3.4, DJ[1] + 2.8, DJ[2] + 1.0], [DJ[0] + 0.4, DJ[1] + 2.6, DJ[2]]) });

  // Čolina kapa
  const OC = Math.cos(0.5), OS = Math.sin(0.5), obs = (x, y, z) => [OB.x + x * OC + z * OS, OB.y + y, OB.z - x * OS + z * OC];
  orb('zvjezdarnica', obs(0, 3.6, 0), 24, 'close', OB.y + 5, { at: V(...obs(2.6, 2.3, 8.6)), near: { p: obs(2.6, 0, 8.6), r: 1.2 }, also: ['kupola'], view: at3(obs(9, 5, 25), obs(-5, 5.6, 26), obs(-1, 3.8, 0)) });
  orb('kupola', obs(-7.2, 9.2, 0), 9, 'close', OB.y + 11.2, { at: V(...obs(-7.2, 13.3, 0)), also: ['zvjezdarnica'], view: at3(obs(-17, 9.6, 14), obs(-10, 10.4, 17), obs(-7.2, 8.6, 0)) });
  orb('teleskop', [TL[0] + 0.2, TL[1] + 1.7, TL[2] + 0.15], 2.6, 'close', TL[1] + 3, { at: V(TL[0] + 1.9, TL[1] + 2.2, TL[2] + 1.3), near: { p: [TL[0] + 1.9, TL[1], TL[2] + 1.3], r: 0.8 }, view: at3([TL[0] + 3.4, TL[1] + 2.1, TL[2] + 3.6], [TL[0] - 0.6, TL[1] + 2.0, TL[2] + 4.6], [TL[0] + 0.2, TL[1] + 1.6, TL[2] + 0.15]) });
  { const m = STEPS[STEPS.length >> 1], top = [OB.x - 0.74 * 13.4, OB.y + 0.16, OB.z - 0.67 * 13.4];
    orb('stepenice', m, 18, 'close', m[1] + 1, { at: V(top[0], top[1] + 2.2, top[2]), near: { p: top, r: 1.2 }, view: at3([m[0] - 15, m[1] - 3, m[2] - 4], [m[0] - 13, m[1] - 1, m[2] - 9], [m[0] + 1.5, m[1] + 1, m[2] + 1.5]) }); }

  // the bobsleigh track
  orb('bob', [BOB[0], BOB[1] + 0.5, BOB[2]], 3.2, 'close', BOB[1] + 1.4, { at: V(BOB[0] - 2.0, BOB[1] + 2.2, BOB[2] + 0.2), near: { p: [BOB[0] - 2.0, BOB[1], BOB[2] + 0.2], r: 0.8 }, view: at3([BOB[0] + 4.4, BOB[1] + 1.8, BOB[2] - 2.8], [BOB[0] + 4.8, BOB[1] + 1.6, BOB[2] + 1.2], [BOB[0], BOB[1] + 0.5, BOB[2]]) });
  { const q = S[(KR[0] + KR[1]) >> 1], c = onTrack(q, 0, 0.07), o = q.turn > 0 ? 1 : -1;
    orb('krivina', [c[0], c[1] + 1, c[2]], 22, 'wide', c[1] + 2, { at: V(c[0], c[1] + 2.2, c[2]), near: { p: c, r: 1.2 }, also: ['grafit'], wideView: { from: [c[0] + Math.cos(q.ry) * o * 22, c[1] + 16, c[2] - Math.sin(q.ry) * o * 22 + 6], to: [c[0] + Math.cos(q.ry) * o * 26, c[1] + 19, c[2] - Math.sin(q.ry) * o * 26 - 4], look: [c[0], c[1] + 0.5, c[2]], lookTo: [c[0], c[1] + 0.5, c[2]] } }); }
  { const c = onTrack(S[GS + 2], 0, 0.07), q = S[GS], f = wallAt(GS, 0.5, -1, true, 0.5), out = (d, a, h) => [q.x - Math.cos(q.ry) * d + Math.sin(q.ry) * a, gy(q.x - Math.cos(q.ry) * d + Math.sin(q.ry) * a, q.z + Math.sin(q.ry) * d + Math.cos(q.ry) * a) + h, q.z + Math.sin(q.ry) * d + Math.cos(q.ry) * a];
    orb('grafit', f, 8, 'close', c[1] + 2, { at: V(c[0], c[1] + 2.1, c[2]), near: { p: c, r: 1.1 }, also: ['staza'], view: at3(out(7.5, -15, 2.6), out(7, -12, 2.5), wallAt(GS + 2, 0.5, -1, true, 0.4)) }); }
  orb('boja', [BJ[0] + 0.25, BJ[1] + 0.2, BJ[2] + 0.3], 1.6, 'close', BJ[1] + 1.0, { at: V(BJ[0] - 1.0, G0(BJ[0] - 1.0, BJ[2] + 1.9) + 2.0, BJ[2] + 1.9), near: { p: [BJ[0] - 1.0, G0(BJ[0] - 1.0, BJ[2] + 1.9), BJ[2] + 1.9], r: 0.8 }, view: at3([BJ[0] - 1.3, BJ[1] + 1.9, BJ[2] + 2.0], [BJ[0] + 1.2, BJ[1] + 1.8, BJ[2] + 2.3], [BJ[0] + 0.25, BJ[1] + 0.2, BJ[2] + 0.3]) });
  // the last: the whole track
  { const q = S[Math.floor(S.length * 0.5)], c = onTrack(q, 0, 0.07);
    orb('staza', [-74, 18, 96], 90, 'wide', c[1] + 2, { stage: 2, at: V(c[0], c[1] + 2.3, c[2]), near: { p: c, r: 1.2 }, also: ['krivina', 'grafit'], wideView: { from: [36, 110, 66], to: [28, 120, 110], look: [-76, 12, 96], lookTo: [-76, 12, 96] } }); }

  // (nor where the finale's cameras travel low over the snow: src/maps/trebevic.js)
  keepLine(-30, 128, -36, 96, 7); keepLine(-10, 58, -6, 24, 7); keepLine(-60, -4, -34, -8, 7); keepLine(34, -52, 40, -118, 7);
  // (where a word's picture is taken from low down, no tree may stand in its way)
  for (const o of k.orbs) for (const v of [o.view, o.wideView]) if (v) for (const e of [v.from, v.to]) for (let u = 0; u <= 1; u += 0.05) { const x = e[0] + (v.look[0] - e[0]) * u, y = e[1] + (v.look[1] - e[1]) * u, z = e[2] + (v.look[2] - e[2]) * u; if (y - gy(x, z) < 13.5) KEEP.push([x, z, 3.4]); }
  for (const o of k.orbs) { const n = o.near || o.swim; KEEP.push([o.at.x, o.at.z, 3.6]); if (n) KEEP.push([n.p[0], n.p[2], 3.6]); }

  // ==================== THE FOREST ====================
  {
    for (let i = 0; i < 640; i++) { const x = rr(-196, 196), z = rr(-30, 246), sc = rr(0.95, 1.5); if (z < browZ(x) + 3 || !free(x, z, sc * 2.6)) continue; fir(x, z, sc); KEEP.push([x, z, sc * 1.1]); }
    for (let i = 0; i < 250; i++) { const x = rr(-196, 196), z = rr(-166, -40), sc = rr(0.95, 1.4); if (z > browZ(x) - 3 || !free(x, z, sc * 2.6)) continue; fir(x, z, sc); KEEP.push([x, z, sc * 1.1]); }
    // boulders under caps of snow, and a few bare beeches among the firs
    b.object(() => { for (let i = 0; i < 46; i++) { const x = rr(-190, 190), z = rr(-28, 240), sc = rr(0.7, 1.7); if (z < browZ(x) + 4 || !free(x, z, sc + 1)) continue; const y = gy(x, z), ry = rr(0, 6); A(STONE0, x, y + 0.25 * sc, z, { tag: 'suma', col: '#aaa59a', bleed: '#6f6a60', hull: true }, ry, 0.2, 0, [sc, sc * 0.62, sc * 0.84]); A(STONE0, x, y + 0.6 * sc, z, { ...SN, hull: true, solid: false }, ry + 0.3, 0, 0, [sc * 0.84, sc * 0.34, sc * 0.72]); KEEP.push([x, z, sc + 1.5]); } });
    for (let i = 0; i < 30; i++) {
      const x = rr(-190, 190), z = rr(-28, 240), sc = rr(0.9, 1.4); if (z < browZ(x) + 4 || !free(x, z, 3)) continue; const y = gy(x, z), BE = { tag: 'suma', col: '#a39a8c', bleed: '#5f574c', hull: true }; KEEP.push([x, z, 4]);
      b.object(() => { b.add(TRUNK, stick([x, y - 0.2, z], [x + 0.2, y + 5.2 * sc, z], 0.3 * sc, 0.3 * sc), BE); for (let j = 0; j < 6; j++) { const a = j * 1.05 + x, h0 = (2.4 + j * 0.5) * sc, l = (2.6 - j * 0.24) * sc, e = [x + Math.cos(a) * l, y + h0 + l * 0.9, z + Math.sin(a) * l]; b.add(TRUNK, stick([x + 0.1, y + h0, z], e, 0.11 * sc, 0.11 * sc), { ...BE, solid: false }); b.add(TRUNK, stick(e, [e[0] + Math.cos(a + 0.7) * l * 0.5, e[1] + l * 0.5, e[2] + Math.sin(a + 0.7) * l * 0.5], 0.05 * sc, 0.05 * sc), { ...BE, solid: false, hull: false, ink: false }); } });
    }
    b.object(() => { for (let i = 0; i < 340; i++) { const x = rr(-420, 420), z = rr(-170, 420); if ((Math.abs(x) < 204 && z < 254) || !free(x, z)) continue; firParts(x, z, rr(1.3, 2.2), 'suma', true); } });      // (the far ones are one piece of the drawing: sent in one go)
  }

  const LILY = S[Math.floor(S.length * 0.5)];
  return k.finish({ start: V(-3, gy(-3, 3) + 0.02, 3), fleur: V(LILY.x, LILY.y + 13, LILY.z), pigeons: { x: DZ.x + 7, y: CITY + 0.06, z: DZ.z + 11, count: 6, spread: 2.4, tag: 'pigeon', fh: 14, fx: DZ.x + 16, fz: DZ.z + 18, fr: 9 }, flag: { x: 31.6, y: TE.y, z: -38.4, h: 7.6 }, cable: { cabins, at: cableAt, v: CABLE.v, clock: 0 }, track: S.map((q) => [q.x, q.y, q.z]) });      // (track: the floor of the bobsleigh track along its middle, for whoever wants to check a flight inside it)
}
