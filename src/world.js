// Mostar, stylised: the Neretva in its gorge, Stari Most with its two towers, the
// Kujundžiluk bazaar and the Koski Mehmed-pasha mosque on the east bank, the Crooked
// Bridge over the Radobolja creek on the west bank, old houses with stone-slab roofs.
// North is -z; the river flows south (+z). East bank is +x.
import * as THREE from 'three';
import S from './settings.js';
import { Builder, tag, PAT, rng, SUN_DIR } from './paper.js';
import { STEAM } from './maps/small.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BANK = 12; // height of the bank tops; the Neretva is at 0
const { Matrix4, Vector3, Quaternion, Euler } = THREE;
const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new Matrix4().compose(new Vector3(x, y, z),
  new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s));

const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), CYL12 = new THREE.CylinderGeometry(1, 1, 1, 12);
const CONE4 = new THREE.ConeGeometry(1, 1, 4), CONE8 = new THREE.ConeGeometry(1, 1, 8);
const ICO0 = new THREE.IcosahedronGeometry(1, 0), ICO = new THREE.IcosahedronGeometry(1, 1), ICO2 = new THREE.IcosahedronGeometry(1, 2);
const DODE = new THREE.DodecahedronGeometry(1, 0), HEMI = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const TAPER = new THREE.CylinderGeometry(0.7, 1, 1, 7), CYPRESS = new THREE.SphereGeometry(1, 9, 8), POT = new THREE.CylinderGeometry(0.8, 1, 1, 8);

// a hipped or gabled roof: eaves w x d, ridge along z with length rl, height rh. UVs are in metres.
function roofGeo(w, d, rh, rl, open = false) {
  const hw = w / 2, hd = d / 2, hr = rl / 2, pos = [], uv = [], sl = Math.hypot(hw, rh), se = Math.hypot(hd - hr, rh);
  const E = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]], R0 = [0, rh, -hr], R1 = [0, rh, hr];
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
  tri(E[2], E[1], R0, [hd, 0], [-hd, 0], [-hr, sl]); tri(E[2], R0, R1, [hd, 0], [-hr, sl], [hr, sl]);
  tri(E[0], E[3], R1, [-hd, 0], [hd, 0], [hr, sl]); tri(E[0], R1, R0, [-hd, 0], [hr, sl], [-hr, sl]);
  if (!open) { tri(E[3], E[2], R1, [-hw, 0], [hw, 0], [0, se]); tri(E[1], E[0], R0, [hw, 0], [-hw, 0], [0, se]); }
  tri(E[0], E[1], E[2], [0, 0], [0, 0], [0, 0]); tri(E[0], E[2], E[3], [0, 0], [0, 0], [0, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

// a rocky cliff face sloping from the bank edge down into the river, between z0 and z1
export const cliffX = (y) => 13.25 - 4.7 * (12.02 - y) / 13.2;      // how far from the river's middle the cliff is at height y
function triGeo(a, b, c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals(); return g; }
function cliffGeo(side, z0, z1, R) {
  const rows = Math.max(2, Math.round((z1 - z0) / 4)), K = 6, P = [], pos = [];
  for (let i = 0; i <= rows; i++) {
    const z = z0 + (z1 - z0) * i / rows, end = i === 0 || i === rows, row = [];
    for (let k = 0; k < K; k++) {
      const t = k / (K - 1), mid = k > 0 && k < K - 1;
      row.push([side * (13.25 - 4.7 * t - (mid ? (R() - 0.42) * 2.1 : 0)), 12.02 - 13.2 * t + (mid ? (R() - 0.5) * 1.9 : 0), z + (end || !mid ? 0 : (R() - 0.5) * 2.4)]);
    }
    P.push(row);
  }
  const tri = (a, b, c) => (side > 0 ? pos.push(...a, ...c, ...b) : pos.push(...a, ...b, ...c));
  for (let i = 0; i < rows; i++) for (let k = 0; k < K - 1; k++) { const a = P[i][k], b = P[i + 1][k], c = P[i + 1][k + 1], d = P[i][k + 1]; tri(a, b, c); tri(a, c, d); }
  for (const row of [P[0], P[rows]]) for (let k = 0; k < K - 1; k++) {   // close the ends
    const a = row[k], b = row[k + 1], c = [side * 13.25, b[1], b[2]], d = [side * 13.25, a[1], a[2]];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

// a blossom seen from near: five round petals, a little cupped, over a green-dark calyx, facing up (+y). It fills a box of 1 x 1 x 1, as the shapes in maps/small.js do;
// its yellow eye is a piece of its own (bloom, below)
const BLOSSOM = (() => {
  const pos = [], nor = [], P = [], A5 = Math.PI * 2 / 5, tri = (a, b, c, na, nb, nc) => { pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); };
  for (let i = 0; i < 5; i++) for (const [da, r] of [[-0.5, 0.46], [-0.24, 0.97], [0.24, 0.97]]) { const a = (i + da) * A5; P.push([Math.cos(a) * r / 2, r ** 1.4 * 0.7 - 0.2, Math.sin(a) * r / 2]); }
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = (v, up, out) => { const l = Math.hypot(v[0], v[2]); return [v[0] / l * out, up, v[2] / l * out]; };
    tri([0, -0.2, 0], q, p, [0, 1, 0], n(q, 0.85, 0.5), n(p, 0.85, 0.5)); tri([0, -0.5, 0], p, q, [0, -1, 0], n(p, -0.4, 0.9), n(q, -0.4, 0.9)); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
})();

// several shapes in one piece, each in its own colours: [shape, colour, colour of the paint's edge] (as in maps/things.js)
const tinted = (parts) => mergeGeometries(parts.map(([g, col, low]) => {
  const q = g.index ? g.toNonIndexed() : g.clone(), n = q.attributes.position.count, c = new THREE.Color(col), d = new THREE.Color(low);
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  for (const [k, v] of [['tint', c], ['dark', d]]) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([v.r, v.g, v.b], i * 3); q.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  return q;
}));
const brick = (x, y, z, w, h, d) => BOX.clone().applyMatrix4(mat4(x, y, z, 0, 0, 0, [w, h, d]));
// what tells a door from a board on a wall: the stone frame round it, the two iron straps of its hinges, a brass knob on its plate. Made for a leaf 1.25 wide and
// 2.15 high that stands 0.13 out of the wall, on a step 0.3 high; x = 0 is the middle of the leaf, z = 0 the wall, y = 0 the ground
const DOOR_TRIM = (() => {
  const STONE = ['#d8cdb6', '#bfb092'], IRON = ['#3a3632', '#22201e'], BRASS = ['#d9a93a', '#a87a22'];
  return tinted([
    ...[-0.695, 0.695].map((x) => [brick(x, 1.24, 0.07, 0.17, 1.92, 0.22), ...STONE]), [brick(0, 2.28, 0.08, 1.74, 0.28, 0.24), ...STONE],
    ...[0.8, 1.72].map((y) => [brick(-0.2, y, 0.15, 0.8, 0.075, 0.04), ...IRON]),
    [brick(0.43, 1.32, 0.147, 0.1, 0.3, 0.035), ...IRON], [new THREE.CylinderGeometry(0.055, 0.045, 0.07, 10).rotateX(Math.PI / 2).translate(0.43, 1.32, 0.2), ...BRASS],
  ]);
})();
// the lamps of the bus: two headlights under its windscreen, two red ones behind (x = 0 its middle, y = 0 the road, its front at z = 4.2)
const BUS_LAMPS = tinted([...[-0.8, 0.8].flatMap((x) => [[brick(x, 0.6, 4.215, 0.36, 0.2, 0.05), '#f8ecc6', '#e6cf8a'], [brick(x, 0.6, -4.215, 0.28, 0.2, 0.05), '#8f2420', '#6a1a17']])]);
// what tells a window from a blue board: its white frame and the bars that part it into panes (w x h: the glass, which stands 0.07 out of z = 0)
const paneBars = (w, h, upright) => { const W = ['#fbf7ec', '#d9d2c2'], t = 0.07, z = 0.075, d = 0.06; return tinted([...[-1, 1].flatMap((s) => [[brick(s * (w - t) / 2, 0, z, t, h, d), ...W], [brick(0, s * (h - t) / 2, z, w, t, d), ...W]]), [brick(0, 0, z, w, 0.05, d), ...W], ...upright.map((x) => [brick(x * w, 0, z, x ? 0.05 : t, h, d), ...W])]); };
const PANES = { small: paneBars(0.95, 1.25, [0]), big: paneBars(2.4, 1.6, [-0.25, 0, 0.25]) };
// what tells a street lamp from a box on a pole: the dark frame of its lantern, the cup it stands in, the crossbar under it (x = z = 0 the pole, y = 0 the ground)
const LAMP_TRIM = (() => {
  const D = ['#3f4a4a', '#2c3838'];
  return tinted([...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [brick(sx * 0.275, 3.95, sz * 0.275, 0.06, 0.7, 0.06), ...D])), [brick(0, 3.61, 0, 0.67, 0.06, 0.67), ...D],
    [new THREE.CylinderGeometry(0.22, 0.09, 0.26, 8).translate(0, 3.45, 0), ...D], [brick(0, 3.05, 0, 0.62, 0.045, 0.045), ...D], ...[-1, 1].map((sx) => [new THREE.IcosahedronGeometry(0.045, 0).translate(sx * 0.31, 3.05, 0), ...D])]);
})();
// a shape drawn from the side as (z, y) and made `width` wide across (as in maps/things.js)
const profile = (draw, width, curve = 8) => { const sh = new THREE.Shape(); draw(sh); return new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -width / 2).rotateY(-Math.PI / 2); };
// The car is two boxes (they stay, and so do their colliders). What makes a car of them: a windscreen and a rear window that slope down to the bonnet and the boot (CAR_SLOPES,
// solid like the boxes), and on them bumpers with number plates, a radiator grille, mudguards over the wheels, hubcaps, the seams and handles of the doors, mirrors (CAR_MORE).
// x = 0 its middle, y = 0 the road, its front at z = 2
const CAR_RED = ['#d2402f', '#a82f24'], CAR_SLOPES = tinted([[0.85, 1.4], [-1.25, -1.7]].map(([z0, z1]) => [profile((sh) => { sh.moveTo(z0, 0.92); sh.lineTo(z1, 0.92); sh.lineTo(z0, 1.455); }, 1.5), ...CAR_RED]));
const CAR_MORE = (() => {
  const GLASS = ['#7fb0c9', '#4f86a3'], CHROME = ['#d3d8dc', '#8f979d'], DARK = ['#3a3632', '#22201e'], SEAM = ['#8f2420', '#6a1a17'], PLATE = ['#fbf7ec', '#d9d2c2'], parts = [];
  const pane = (z0, z1, w) => { const dz = z0 - z1, dy = 0.535, L = Math.hypot(dz, dy), th = Math.atan2(dz, dy), n = [0, Math.abs(dz) / L, -dy / L * Math.sign(dz)];      // on the slope from (z1, 0.92) up to (z0, 1.455), a little out of it
    return BOX.clone().applyMatrix4(mat4(0, 1.1875 + n[1] * 0.02, (z0 + z1) / 2 + n[2] * 0.02, 0, th, 0, [w, L - 0.14, 0.03])); };
  parts.push([pane(0.85, 1.4, 1.3), ...GLASS], [pane(-1.25, -1.7, 1.3), ...GLASS]);
  for (const s of [-1, 1]) {
    parts.push([brick(0, 0.44, s * 2.04, 1.8, 0.15, 0.12), ...CHROME], [brick(0, 0.44, s * 2.105, 0.42, 0.1, 0.02), ...PLATE]);      // bumper and number plate
    parts.push([brick(s * 0.857, 0.63, 0.8, 0.016, 0.5, 0.02), ...SEAM], [brick(s * 0.857, 0.63, -0.3, 0.016, 0.5, 0.02), ...SEAM], [brick(s * 0.864, 0.82, -0.12, 0.022, 0.035, 0.16), ...CHROME]);      // a door: its two seams, its handle
    parts.push([brick(s * 0.778, 1.2, -0.25, 0.03, 0.36, 0.09), ...CAR_RED], [brick(s * 0.84, 1.0, 0.72, 0.16, 0.09, 0.06), ...CAR_RED]);      // the post between the side windows; a mirror
    for (const zw of [-1.25, 1.3]) {
      parts.push([profile((sh) => { sh.absarc(zw, 0.34, 0.45, 0, Math.PI, false); sh.absarc(zw, 0.34, 0.375, Math.PI, 0, true); }, 0.15, 10).translate(s * 0.905, 0, 0), ...CAR_RED]);      // a mudguard
      parts.push([new THREE.CylinderGeometry(0.17, 0.17, 0.03, 10).rotateZ(Math.PI / 2).translate(s * 0.974, 0.34, zw), ...CHROME], [new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8).rotateZ(Math.PI / 2).translate(s * 0.99, 0.34, zw), ...DARK]);      // a hubcap
    }
  }
  parts.push([brick(0, 0.72, 2.02, 0.62, 0.13, 0.04), ...DARK]);      // the grille between the headlights
  return tinted(parts);
})();

// palettes: [colour, colour it bleeds into]
const WALLS = [['#f3e7cd', '#e9d3a8'], ['#ecd29f', '#e0b97c'], ['#f4dccd', '#eac3ab'], ['#f6f1e6', '#e6dccb'], ['#efdf9c', '#e2c874'], ['#e6cbaa', '#d6b189'], ['#dde3d3', '#c5d0bb'], ['#f0c9a8', '#e3ad8a']];
const STONES = [['#d9ceb6', '#bfb092'], ['#c4beb4', '#a29c94'], ['#d6ba90', '#b3956a'], ['#bcafa2', '#978a7c'], ['#e6dfd0', '#cbc2ad']];   // masonry
const BOULDERS = [['#8f8578', '#6d665d'], ['#b39468', '#8a6e4a'], ['#6f7f8c', '#55626e'], ['#a8785e', '#84584a'], ['#8b8f72', '#667052'], ['#a59a8c', '#7d7468'], ['#7b6a5e', '#5a4c44'], ['#c2b08a', '#9c8a62'], ['#66696b', '#4a4d50']];   // natural rock: ochre, slate, rust, moss, grey
// the bazaar shops' stone-slab roofs: a wider range, weathered and mossy, taken in turn so neighbours differ
const SHOP_SLABS = [['#9c978c', '#827e76'], ['#b39a76', '#93795a'], ['#7e8790', '#646d78'], ['#a8826a', '#86634e'], ['#8f9a7c', '#737e62'], ['#6f6a64', '#57524d'], ['#c2b49a', '#a1927a']];
const SLABS = [['#9c978c', '#827e76'], ['#8d9197', '#757b85'], ['#a79f90', '#8e8474'], ['#96958a', '#7c8076']];
const TILES = [['#cf5433', '#a8452f'], ['#c7643c', '#a44b2c'], ['#b9482f', '#96392a'], ['#d4734a', '#b4552f']];
const TRIMS = ['#4f8068', '#3f6f9a', '#8a4b2c', '#a3402f', '#c69a3a', '#5d7b8a'];
const DOORS = ['#7c4a26', '#5f6f4a', '#3d5f7a', '#8c3f2a', '#6a4a36'];
const GREENS = [['#5a9148', '#3f7a45'], ['#6f9f45', '#55883c'], ['#48845a', '#356b4c'], ['#80a851', '#62903f'], ['#5f8f3c', '#4a7634']];
const GRASS = [['#8fb05a', '#7aa04c'], ['#9cb866', '#86a653'], ['#86a85c', '#6f9650'], ['#a3ba6c', '#8aa858']];
const FLOWERS = ['#e0453a', '#f08fb0', '#f2c230', '#8f6fd0', '#f6f0e6', '#ee7a2e', '#d94f8a'];
const KILIMS = [['#b3312c', '#28406e'], ['#8f2b3a', '#d9a23a'], ['#2f5f7a', '#b8452c'], ['#a8402a', '#3f6b4a'], ['#6a2f5a', '#d0a040']];
const STREET = { tag: 'street', col: '#bfa88e', bleed: '#9a8068', pat: PAT.cobble, ps: 1.1 };

export function buildWorld(scene) {
  const C = S.colors, b = new Builder(), R = rng(7), R2 = rng(23);   // R2: for things added later, so the older ones keep their colours
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);
  const slab = (x0, x1, z0, z1, o, y = BANK + 0.05, h = 0.1) => box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, o);
  const orbs = [], doors = [], panes = [], flues = [], lamps = [], later = {};      // doors, panes, flues, lamps, later: what is added at the very end to things built long before (see there)
  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({ id, focus: new Vector3(...focus), size, tags, shot,
    at: new Vector3(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra });
  const SL = { x: 57, y: BANK + 0.12, z: 72.5 };   // where the playground slide stands
  const local = (h, lx, ly, lz) => new Vector3(lx, ly, lz).applyMatrix4(mat4(h.x, BANK, h.z, h.rot || 0));

  // ---------- sky, sun, clouds ----------
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 60; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(700, 32, 20), 0, 0, 0, { tag: 'sky', col: '#f8a55a', bleed: '#6577b6', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_DIR.clone().multiplyScalar(520);
  const sunM = new Matrix4().lookAt(sunPos, new Vector3(0, 20, 0), new Vector3(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(30, 40).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffc23a', bleed: '#ff9a2e', hatch: 0, ink: false, solid: false });
  const sun = new THREE.Group(); sun.applyMatrix4(sunM);
  const inkBasic = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
  for (const [r0, ox, oy] of [[30, 0, 0], [30.8, 0.9, -0.6]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.75, 56), inkBasic); ring.position.set(ox, oy, -0.5); sun.add(ring); }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.1, len = 8 + R() * 7, ray = new THREE.Mesh(new THREE.PlaneGeometry(0.75, len), inkBasic);
    ray.position.set(Math.cos(a) * (38 + len / 2), Math.sin(a) * (38 + len / 2), -0.5); ray.rotation.z = a - Math.PI / 2 + (R() - 0.5) * 0.08; sun.add(ray);
  }
  scene.add(sun);

  tag('cloud').hullWidth = 2;
  const clouds = [];
  const cloud = (x, y, z, s, o = {}) => b.object(() => {
    clouds.push({ c: new Vector3(x, y, z), r: 4.1 * s });
    const drift = 14 + R() * 22;
    for (const [px, py, pz, r] of [[-2.2, 0, 0, 1.5], [-0.8, 0.5, 0.2, 1.9], [0.9, 0.45, -0.2, 2.1], [2.4, 0, 0, 1.5], [0.2, -0.25, 0.5, 1.8], [0.5, 0.1, -0.9, 1.6]])
      A(ICO2, x + px * s, y + py * s * (o.flat ?? 1), z + pz * s, { tag: 'cloud', col: '#ffffff', bleed: '#dfe7f4', hull: true, hatch: 0.6, solid: !!o.orb, orb: o.orb, sway: o.orb ? 0 : -drift }, 0, 0, 0, [r * s, r * s * 0.62, r * s]);
  });
  for (const [x, y, z, s] of [[-110, 70, -150, 7], [80, 78, -190, 9], [170, 62, 40, 7], [-180, 70, 70, 8], [20, 88, 200, 8], [-40, 84, -260, 10], [120, 74, -80, 6], [-78, 60, -92, 4.6], [34, 64, -84, 5], [-66, 68, 6, 4.4]]) cloud(x, y, z, s);
  cloud(-24, 46, -34, 2.6, { orb: 'oblak', flat: 0.5 });
  orb('oblak', [-24, 46, -34], 9, ['cloud'], 'combo', 50.3);

  // ---------- ground: two banks, the creek, the river ----------
  tag('rock').mode = 'one'; tag('rock').radius = 130; tag('river').mode = 'one'; tag('river').radius = 110;
  tag('grass').mode = 'one'; tag('grass').radius = 170; tag('street').mode = 'one'; tag('street').radius = 90;
  const ROCK = { tag: 'rock', col: '#9a8c7c', bleed: '#746a5e' };
  // the tops of the two banks are the town's paved ground: pale grey flagstones
  const GROUND = { tag: 'street', col: '#d3d1ca', bleed: '#b3b9bb', pat: PAT.blocks, ps: 0.3 };
  box(400, 14, 383, -213, BANK - 7, -158.5, GROUND); box(400, 14, 309, -213, BANK - 7, 195.5, GROUND);
  box(403.4, 5, 8.2, -211.3, 0.5, 37, ROCK); box(400, 14, 700, 213, BANK - 7, 0, GROUND);
  // the gorge: rocky cliffs sloping down to the water on both sides
  const CLIFF = { tag: 'rock', col: '#ab9c8a', bleed: '#7c7468', wall: false, edge: 14, jitter: 0.05 };
  const cliffs = [A(cliffGeo(-1, -350, 32.9, R), 0, 0, 0, CLIFF), A(cliffGeo(-1, 41.1, 350, R), 0, 0, 0, CLIFF), A(cliffGeo(1, -350, 350, R), 0, 0, 0, CLIFF)];
  const WATER = { tag: 'river', col: C.river, bleed: C.riverDeep, pat: PAT.water, hatch: 0, water: true, ink: false };
  box(26.4, 0.1, 700, 0, -0.05, 0, WATER);
  // the Radobolja creek and the waterfall where it drops into the Neretva
  tag('creek').mode = 'one'; tag('creek').radius = 70; tag('waterfall').mode = 'one'; tag('waterfall').radius = 6; tag('foam').hullWidth = 1.3;
  box(290.3, 0.1, 8, -154.85, 3.45, 37, { ...WATER, tag: 'creek', col: '#3fa3a0', bleed: '#2b8793' });
  box(0.5, 3.6, 7.4, -9.75, 1.75, 37, { tag: 'waterfall', col: '#9fd6d2', bleed: '#4fa9ac', pat: PAT.fall, hatch: 0, solid: false, ink: false });
  const FOAM = { tag: 'foam', col: '#fbfdfa', bleed: '#9cc6cf', hull: true, hatch: 0.3, solid: false, shadow: false, sway: 10.1 };      // the foam: round heaps under the fall, small bubbles drifting off in front of them
  for (let i = 0; i < 10; i++) A(ICO, -9.3 + R2() * 0.5, 0.04, 33.8 + i * 0.72, FOAM, R2() * 6, 0, 0, [0.42 + R2() * 0.2, 0.34 + (i * 7 % 5) * 0.05, 0.44 + R2() * 0.18]);
  for (let i = 0; i < 17; i++) { const q = 0.16 + 0.12 * Math.abs(Math.sin(i * 1.7)); A(i % 3 ? ICO0 : ICO, -8.62 + Math.sin(i * 2.3) * 0.3 + (i % 4 === 1 ? 0.4 : 0), 0.02, 33.6 + i * 0.42, FOAM, i * 1.3, 0, 0, [q * 1.1, q * 0.75, q]); }
  A(DODE, -5.9, 0.25, 37.4, { tag: 'rock', col: BOULDERS[2][0], bleed: '#6f7a66', orb: 'vodopad' }, 1.1, 0, 0, [1.9, 0.85, 1.6]);
  orb('vodopad', [-9.5, 1.8, 37], 4.6, ['waterfall'], 'close', 1.4, { also: ['river'], near: { p: [-5.9, 1.1, 37.4], r: 3 }, at: new Vector3(-8.4, 4.4, 37.6) });
  orb('pjena', [-8.8, 0.3, 35.6], 3.4, ['foam'], 'close', 0.4, { also: ['river'], near: { p: [-7.7, 0.2, 35], r: 2.6 }, at: new Vector3(-8.2, 1.7, 34.8) });
  A(DODE, -24, 3.55, 36.2, { tag: 'rock', col: BOULDERS[5][0], bleed: '#6f7a66' }, 0.5, 0, 0, [1.4, 0.75, 1.2]);
  orb('potok', [-24, 3.6, 38.2], 7, ['creek'], 'close', 3.7, { swim: { p: [-24, 3.5, 38], r: 8 } });
  // pebble beach under the bridge and the stone steps up from it
  box(5.6, 1.7, 16, -7.6, -0.15, 13, { tag: 'shore', col: '#dfddd6', bleed: '#a7b2b6', pat: PAT.cobble, ps: 1.7, orb: 'obala' });
  orb('obala', [-7.6, 0.7, 13], 8, ['shore'], 'close', 1.2, { also: ['river'], view: { from: [1.5, 5.6, 23.5], to: [1.2, 5.2, 22.6], look: [-6.9, 0.4, 12.4] } });      // (land is a shore only beside its water)
  for (let i = 0; i < 15; i++) { const y = 0.7 + (i + 1) * 0.753; box(2.6, 1.3, 0.78, -cliffX(y) + 0.75, y - 0.65, 21.4 + i * 0.75, { tag: 'stairs', col: '#b89478', bleed: '#8d6a55', orb: 'stepenice' }); }
  orb('stepenice', [-10.4, 6.4, 26.8], 7, ['stairs'], 'close', 7.4);
  // boulders at the foot of the cliffs and one big outcrop
  for (const side of [-1, 1]) for (let i = 0; i < 30; i++) {
    const z = rr(-140, 140); if (Math.abs(z) < 5 || (side < 0 && z > 2 && z < 44) || (side > 0 && z > -30 && z < -17)) continue;
    const y = rr(-0.2, 4.5), sc = rr(0.9, 2.2), st = BOULDERS[Math.floor(R() * 3) + (i % 7)];
    A(DODE, side * (cliffX(y) - rr(0, 0.6)), y, z, { tag: 'rock', col: st[0], bleed: st[1] }, R() * 6, 0, 0, [sc * 1.3, sc * 0.9, sc * 1.5]);
  }
  A(DODE, 9.7, 4.6, -23.5, { tag: 'rock', col: '#93877a', bleed: '#6c645b', orb: 'stijena' }, 0.3, 0, 0, [3.6, 2.9, 4.6]);
  // more stones of different colours at the foot of the cliffs, on the shore and in the river
  for (const side of [-1, 1]) for (let i = 0; i < 24; i++) {
    const z = -138 + R2() * 276, y = -0.2 + R2() * 3.2, sc = 0.6 + R2() * 1.3, st = BOULDERS[(i * 2 + (side > 0 ? 1 : 0)) % BOULDERS.length];
    if (Math.abs(z) < 5 || (side < 0 && z > 2 && z < 44) || (side > 0 && z > -30 && z < -17)) continue;
    A(DODE, side * (cliffX(y) - 0.2 - R2() * 0.8), y, z, { tag: 'rock', col: st[0], bleed: st[1] }, R2() * 6, 0, 0, [sc * 1.2, sc * 0.85, sc * 1.4]);
  }
  for (const [x, z, sc, c] of [[-9.3, 7, 0.5, 1], [-8.9, 18.5, 0.45, 3], [-9.0, 11.2, 0.35, 2], [-9.6, 14.5, 0.4, 7], [5, -62, 1.1, 3], [-4, -100, 1.2, 1], [3, 104, 1.3, 2], [-6, 118, 1, 4], [7, 12, 0.8, 7]])
    A(DODE, x, x < -5 && z > 5 && z < 21 ? 0.85 : 0.2, z, { tag: 'rock', col: BOULDERS[c][0], bleed: BOULDERS[c][1] }, R2() * 6, 0, 0, [1.6 * sc, 0.8 * sc, 1.3 * sc]);
  // long grass growing out of the cliff faces: a tuft springs from one root in the rock, fans out and leans over the water
  const cray = new THREE.Raycaster(), YEL = ['#b5bd62', '#9cb866', '#7fa64f', '#a8b45a', '#6f9a48'];
  for (const side of [-1, 1]) for (let i = 0; i < 640; i++) {
    const z = -138 + R2() * 276, y = 0.5 + R2() * 11;
    if (Math.abs(z) < 4.5 || (side < 0 && z > 20.5 && z < 44.5)) continue;
    cray.set(new Vector3(0, y, z), new Vector3(side, 0, 0)); cray.far = 20;
    const h = cray.intersectObjects(cliffs, false)[0]; if (!h) continue;
    const n = 4 + Math.floor(R2() * 5), c = YEL[Math.floor(R2() * YEL.length)];
    b.object(() => {
      for (let j = 0; j < n; j++) {
        const L = 0.9 + R2() * 1.7;
        const fan = (j - (n - 1) / 2) * 0.19 + (R2() - 0.5) * 0.16, r = L / 2 - 0.02 * R2(), e = side * (0.25 + R2() * 0.6);
        A(CONE4, h.point.x + side * 0.12 - Math.sin(e) * r, y + Math.cos(e) * Math.cos(fan) * r, z + Math.cos(e) * Math.sin(fan) * r, { tag: 'grass', col: c, bleed: '#5d8a44', solid: false, ink: false, hatch: 0, sway: (v) => 0.06 * Math.max(0, v.y - y) }, 0, fan, e, [0.07, L, 0.07]);
      }
    });
  }
  // weeping willows along the edge of the gorge, their branches hanging down over the rock
  const willow = (x, z, s = 1) => b.object(() => {     // ordinary trees now, of the same size and greens
    const d = -Math.sign(x), top = BANK + 5.3 * s, cx = x + d * 0.5 * s, g = [['#8cb862', '#6f9f4f'], ['#7fae58', '#5f9446'], ['#9bbf6a', '#7aa652']][Math.floor(R2() * 3)];
    A(TAPER, x + d * 0.2 * s, BANK + 2.4 * s, z, { tag: 'tree', col: '#7a6248', bleed: '#5a4634', edge: 50, wall: true }, R2() * 6, 0, -d * 0.08, [0.42 * s, 5 * s, 0.42 * s]);
    for (const [px, py, pz, r] of [[0, 0.5, 0, 2.8], [-1.9, -0.5, 0.7, 2], [1.8, -0.3, -0.5, 2.1], [0.3, -0.6, 1.9, 1.9], [-0.4, -0.5, -1.9, 1.9]])
      A(ICO, cx + px * s, top + py * s, z + pz * s, { tag: 'tree', col: g[0], bleed: g[1], hull: true, sway: (v) => 0.03 * Math.max(0, v.y - top + 2) }, R2() * 6, 0, 0, [r * s, r * s * 0.82, r * s]);
  });
  for (const z of [-112, -86, -62, -42, 24, 46, 72, 98, 120]) willow(14.4, z, 0.9 + R2() * 0.25);
  for (const z of [-114, -90, -66, -44, -24, 56, 76, 100, 120]) willow(-14.4, z, 0.9 + R2() * 0.25);
  orb('stijena', [9.7, 5.6, -23.5], 6, ['rock'], 'combo', 7.6);
  tag('rock').holdRest = 2.9;      // its own rock first; the rest of the rocks and cliffs start just after the cut to the wide shot
  // boulders in the river
  let ri = 0;
  for (const [x, z, s] of [[3, 30, 1.5], [-5, -18, 1.1], [6, -42, 1.3], [-3, 64, 1.2], [6, 50, 0.9], [-6, 86, 1.4], [4, -80, 1.2]])
    A(DODE, x, 0.25, z, { tag: 'rock', col: BOULDERS[Math.floor(R() * 3) + ri++ % 6][0], bleed: ri % 2 ? '#6f7a66' : '#5c6468' }, R() * 6, 0, 0, [2 * s, 0.9 * s, 1.6 * s]);
  orb('rijeka', [2, 0.3, 25], 5, ['river'], 'wide', 0.4, { swim: { p: [2, 0, 25], r: 8 } });

  // streets (kaldrma) and squares
  for (const [x0, x1, z0, z1, id] of [[17, 64, -2.6, 2.6], [38, 43, -64, -2.6], [17, 21, 2.6, 62], [52, 67, -22, -8.5], [-64, -17, -2.6, 2.6], [-42, -37, 2.6, 33.2], [-42, -37, 40.8, 72, 'kaldrma'],
    [-45, -40, -64, -2.6], [-61, -45, 3, 19], [43, 52, -17, -13]]) slab(x0, x1, z0, z1, { ...STREET, orb: id }, BANK + 0.06, 0.12);
  orb('kaldrma', [-39.5, BANK, 52], 8, ['street'], 'combo', BANK + 1.2, { view: { from: [-39.2, BANK + 5, 38.6], to: [-39.3, BANK + 4.6, 39.4], look: [-39.5, BANK + 0.6, 52] } });      // a quiet street on the west bank (near enough to see its stones)
  tag('street').holdRest = 2.9;      // that street first; the rest of the cobbles start just after the cut to the wide shot

  // grass: the outskirts and a few gardens, each a slightly different green
  const grass = (x0, x1, z0, z1, id) => { const g = pick(GRASS); slab(x0, x1, z0, z1, { tag: 'grass', col: g[0], bleed: g[1], pat: PAT.grass, orb: id }, BANK + 0.03, 0.06); };
  for (const r of [[-413, -72, -350, 33], [-413, -72, 41, 350], [78, 413, -350, 350], [-72, -13.6, -350, -70], [13.6, 78, -350, -68], [-72, -13.6, 76, 350], [13.6, 78, 66, 350],
    [-36, -14, 41.2, 76], [-72, -43, 41.2, 76], [-72, -62, -30, -4], [-30, -15, 26.5, 32.5], [22, 37, 46, 64], [64, 78, -68, 66]]) grass(...r);
  R();   // (keeps the older colours as they were)
  grass(40, 62, 36, 60, 'trava');
  orb('trava', [46, BANK, 54], 8, ['grass'], 'combo', BANK + 1, { wideView: { from: [88, BANK + 82, 135], to: [-88, BANK + 82, 135], look: [42, BANK, 38], lookTo: [-42, BANK, 38] } });      // then a pan across the whole town: grass is everywhere
  tag('grass').holdRest = 2.9;      // the fenced meadow first; the rest of the grass starts just after the cut to the wide shot
  // far hills: Hum to the south-west, the long ridge of Velež to the east
  tag('grass').hullWidth = 1.8;
  for (const [x, z, r, h, c] of [[-250, 210, 110, 78, '#8faa6c'], [-330, 40, 120, 60, '#9db57c'], [-290, -170, 130, 70, '#88a878'], [-120, -330, 120, 55, '#a3b88a'], [80, -350, 140, 66, '#93ad84'],
    [290, -230, 150, 105, '#a9b3a4'], [360, -40, 170, 125, '#b3b8ad'], [330, 170, 150, 100, '#a4b09c'], [150, 330, 130, 62, '#96b07c'], [-60, 350, 130, 58, '#8eac70']])
    A(ICO2, x, BANK - 4, z, { tag: 'grass', col: c, bleed: '#7d9a78', hull: true, solid: false }, R() * 6, 0, 0, [r, h, r * rr(0.7, 1)]);

  // ---------- small things ----------
  // one flower head, w wide, leaning towards dir (0: +z), with its eye
  const bloom = (x, y, z, col, turn, w, lean = 0.75, dir = 0, tg = 'flower') => {
    b.push(mat4(x, y, z, dir + (turn - 3) * 0.22, lean));
    A(BLOSSOM, 0, 0, 0, { tag: tg, col, bleed: '#c2456e', hull: true, hatch: 0, solid: false }, turn, 0, 0, [w, w * 0.42, w]);
    A(ICO0, 0, w * 0.02, 0, { tag: tg, col: col === '#f2c230' ? '#b0602a' : '#ffd54a', bleed: '#e0a02a', ink: false, hatch: 0, solid: false, shadow: false }, turn, 0, 0, [w * 0.15, w * 0.1, w * 0.15]);
    b.pop();
  };
  const LEAFY = { tag: 'flower', col: '#6f9f45', bleed: '#4f8238', hull: true, hatch: 0.5, solid: false };
  const stalk = (x, z, h) => { A(CONE4, x, BANK + h * 0.7, z, { ...LEAFY, hull: false, ink: false }, 0, 0, 0, [0.032, h * 1.4, 0.032]); A(ICO0, x, BANK + 0.09, z, LEAFY, x * 3, 0, 0, [0.2, 0.1, 0.2]); };
  const flowers = (x, y, z, len, n = 5, lean = 0.75) => {
    for (let i = 0; i < n; i++) { const up = rr(0, 0.1), dz = rr(-0.06, 0.06), col = pick(FLOWERS), turn = R() * 6; bloom(x + (i / (n - 1) - 0.5) * len, y + up, z + dz, col, turn, rr(0.13, 0.19) * 2.1, lean); }
  };
  tag('flower').hullWidth = 1.2; tag('tree').hullWidth = 1.8; tag('cat').hullWidth = 1.5;

  function tree(x, z, s = 1, o = {}) {
    b.object(() => {
      const g = pick(GREENS), th = 3.2 * s, T = { tag: 'tree', orb: o.orb };
      A(TAPER, x, BANK + th / 2, z, { ...T, col: '#7a5636', bleed: '#5f4028', edge: 50 }, R() * 6, 0, 0, [0.42 * s, th, 0.42 * s]);
      const blobs = o.big ? [[0, 1.6, 0, 2.6], [-1.9, 0.7, 0.6, 1.9], [1.8, 0.9, -0.4, 2.0], [0.4, 0.6, 1.9, 1.8], [-0.3, 0.8, -1.9, 1.8]] : [[0, 1.0, 0, 1.7], [-1.1, 0.3, 0.3, 1.25], [1.0, 0.4, -0.3, 1.3]];
      for (const [px, py, pz, r] of blobs) A(ICO, x + px * s, BANK + th + py * s, z + pz * s, { ...T, col: g[0], bleed: g[1], hull: true, sway: (v) => 0.03 * (v.y - BANK - th + 1) }, R() * 6, 0, 0, [r * s, r * s * 0.85, r * s]);
      if (o.big) { // a branch to perch on
        A(CYL, x + 2.7, BANK + th * 0.62 + 0.05, z + 0.4, { ...T, col: '#7a5636', bleed: '#5f4028', edge: 50 }, 0, 0, Math.PI / 2 - 0.12, [0.2 * s, 5.2, 0.2 * s]);
        A(ICO, x + 5.3, BANK + th * 0.62 + 0.75, z + 0.4, { ...T, col: g[0], bleed: g[1], hull: true, sway: 0.05 }, 1, 0, 0, [1.0, 0.75, 1.0]);
      }
    });
  }
  function cypress(x, z, s = 1) {
    b.object(() => {
      A(CYL, x, BANK + 0.5, z, { tag: 'tree', col: '#6a4a30', ink: false }, 0, 0, 0, [0.16 * s, 1, 0.16 * s]);
      A(CYPRESS, x, BANK + 0.8 + 3.6 * s, z, { tag: 'tree', col: pick(['#2f6146', '#35684e', '#2a5a40']), bleed: '#1f4a36', hull: true, wall: true, sway: (v) => 0.02 * (v.y - BANK) }, R() * 6, 0, 0, [0.95 * s, 3.6 * s, 0.95 * s]);
    });
  }
  function bush(x, z, s = 1) {
    b.object(() => { const g = pick(GREENS); for (const [px, pz, r] of [[0, 0, 1], [0.8, 0.3, 0.75], [-0.7, -0.2, 0.7]]) A(ICO, x + px * s, BANK + 0.5 * s, z + pz * s, { tag: 'tree', col: g[0], bleed: g[1], hull: true, sway: 0.02 }, R() * 6, 0, 0, [r * s, r * s * 0.7, r * s]); });
  }
  function lamp(x, z, id) {
    b.object(() => {
      const L = { tag: 'lamp', col: '#3f4a4a', bleed: '#2c3838', orb: id }; lamps.push({ M: b.M, cur: b.cur, x, z });
      A(CYL, x, BANK + 1.8, z, { ...L, edge: 50 }, 0, 0, 0, [0.09, 3.6, 0.09]); box(0.5, 0.2, 0.5, x, BANK + 0.1, z, L);
      box(0.55, 0.7, 0.55, x, BANK + 3.95, z, { ...L, col: '#f4d77a', bleed: '#eeb84a', pool: 1 }); A(CONE4, x, BANK + 4.5, z, L, Math.PI / 4, 0, 0, [0.55, 0.4, 0.55]);
    });
  }
  function bench(x, z, ry, id) {
    b.push(mat4(x, BANK, z, ry));
    b.object(() => {
      const W = { tag: 'bench', col: pick(['#8a5a34', '#6f7f52', '#7a4a3a']), bleed: '#5f4028', pat: PAT.planks, ps: 3, orb: id };
      box(2.3, 0.12, 0.65, 0, 0.47, 0, W); box(2.3, 0.55, 0.1, 0, 0.97, -0.3, W, 0, -0.12);
      for (const sx of [-0.95, 0.95]) { box(0.12, 0.47, 0.6, sx, 0.235, 0, { ...W, pat: 0, col: '#4a4a48' }); box(0.1, 0.72, 0.06, sx, 0.81, -0.35, { ...W, pat: 0, col: '#4a4a48', solid: false }, 0, -0.12); }
    });
    b.pop();
  }
  const wall = (x0, x1, z0, z1, h = 1.3, id, tg = 'wall') => { const s = pick(STONES); slab(x0, x1, z0, z1, { tag: tg, col: s[0], bleed: s[1], pat: PAT.blocks, ps: 1.1, pool: 1, orb: id }, BANK + h / 2, h); };

  // ---------- houses ----------
  function house(o) {
    const { x, z, rot = 0, w, d, h, rh = 2.3, roof = 'hip', kind = 'slab', tagH = 'house' } = o;
    let chimTop = null;
    const wl = o.wall || pick(WALLS), st = pick(STONES), rc = o.roofC || (kind === 'slab' ? pick(SLABS) : pick(TILES)), trim = pick(TRIMS), dc = pick(DOORS);
    b.push(mat4(x, BANK, z, rot));
    b.object(() => {
      const H = { tag: tagH, orb: o.orb }, sh = o.stone === false ? 0 : Math.min(3, h * 0.42), j = sh ? 0.3 : 0;
      if (sh) box(w, sh, d, 0, sh / 2, 0, { ...H, col: st[0], bleed: st[1], pat: PAT.blocks, ps: 0.55, pool: 1 });
      box(w + j, h - sh, d + j, 0, sh + (h - sh) / 2, 0, { ...H, col: wl[0], bleed: wl[1], pool: 1 });
      const fz = d / 2 + j / 2, fx = w / 2 + j / 2, ov = 1.3, long = Math.max(w, d), short = Math.min(w, d), ry = d >= w ? 0 : Math.PI / 2;
      const hip = roof === 'hip', RO = { tag: 'roof', orb: o.roofOrb ?? o.orb, col: rc[0], bleed: rc[1], pat: PAT.roof, ps: kind === 'slab' ? 0.8 : 1.5 };
      A(roofGeo(short + ov, long + ov, rh, hip ? Math.max(0.01, long - short + 0.8) : long + ov, !hip), 0, h, 0, RO, ry);
      if (!hip) A(roofGeo(short + j, long + j, rh * 0.92, long + j), 0, h, 0, { ...H, col: wl[0], bleed: wl[1] }, ry);
      if (o.chimney !== false) {
        const cw = o.bigChimney ? 1.5 : 0.85, cx = ry ? -long * 0.16 : short * 0.2, cz = ry ? short * 0.18 : -long * 0.16, cy = h + rh * 0.5, CH = { tag: 'chimney', orb: o.chimneyOrb };
        const cc = pick([['#c9bda2', '#b0a184'], ['#c98a66', '#a8674a'], ['#d6d0c2', '#b9b2a2']]);
        chimTop = new Vector3(cx, cy + 2.01, cz).applyMatrix4(mat4(x, BANK, z, rot)); flues.push({ M: b.M, cur: b.cur, cx, cy, cz, cw, orb: o.chimneyOrb });
        box(cw, 2.6, cw, cx, cy + 0.5, cz, { ...CH, col: cc[0], bleed: cc[1], pat: PAT.blocks, ps: 1.4, pool: 1 });
        box(cw + 0.4, 0.22, cw + 0.4, cx, cy + 1.9, cz, { ...CH, col: cc[1], bleed: cc[1] });
      }
      const dx = o.doorX ?? -w * 0.22; doors.push({ M: b.M, cur: b.cur, dx, z: d / 2 });
      box(1.25, 2.15, 0.16, dx, 1.08, d / 2 + 0.05, { tag: 'door', col: dc, bleed: '#4a3020', pat: PAT.planks, ps: 4, pool: 1, wall: true });
      box(2.1, 0.3, 1.2, dx, 0.15, d / 2 + 0.6, { tag: 'door', col: '#cfc4ad', bleed: '#b4a688', orb: o.doorOrb });
      const win = (px, py, pz, wr, big, fl, open) => {
        const ww = big ? 2.4 : 0.95, wh = big ? 1.6 : 1.25, Wn = { tag: 'window', pool: 1, wall: true };      // (solid: the bird keeps clear of the glass and shutters; wall: it cannot stand on their thin tops)
        b.push(mat4(px, py, pz, wr)); if (!open) panes.push({ M: b.M, cur: b.cur, big });
        box(ww, wh, 0.1, 0, 0, 0.02, { ...Wn, col: open ? '#54463c' : '#6a93ad', bleed: open ? '#3c322b' : '#44708f' });
        for (const sg of [-1, 1]) box(ww * 0.25, wh, 0.07, sg * ww * 0.63, 0, 0.04, { ...Wn, col: trim, bleed: trim, pat: PAT.planks, ps: 3 });
        box(ww * 1.55, 0.14, big ? 1.1 : 0.34, 0, -wh / 2 - 0.07, big ? 0.55 : 0.17, { tag: 'window', col: '#d8cdb6', bleed: '#bfb092', orb: big ? o.windowOrb : undefined });      // (solid, small ones too: the bird can perch on a ledge)
        if (fl) { box(ww * 0.95, 0.22, 0.3, 0, -wh / 2 + 0.11, 0.33, { tag: 'window', col: '#b9683e', bleed: '#96502e' }); flowers(0, -wh / 2 + 0.32, 0.33, ww * 0.8); }
        b.pop();
      };
      const uy = sh + (h - sh) * 0.52, fl = o.flowers ?? R() < 0.5;
      if (o.windowOrb) win(w * 0.12, uy, fz, 0, true, false);
      else { win(w * 0.25, uy, fz, 0, false, fl && !o.openWin, o.openWin); if (w > 6.4) win(-w * 0.25, uy, fz, 0, false, fl); }
      if (sh > 2.2 && w > 6) {      // a ground-floor window, on whichever side keeps clear of the door
        const clear = (px) => Math.abs(px - dx) > 0.95 / 2 + 1.25 / 2 + 0.25, px = clear(w * 0.25) ? w * 0.25 : clear(-w * 0.25) ? -w * 0.25 : null;
        if (px !== null) win(px, sh * 0.56, d / 2, 0, false, false);
      }
      win(fx, uy, 0, Math.PI / 2, false, false); win(-fx, uy, 0, -Math.PI / 2, false, false); win(0, uy, -fz, Math.PI, false, false);
    });
    b.pop();
    return { ...o, top: BANK + h + rh, chimTop };
  }

  const tut = house({ x: -30, z: 22, rot: 0.6, w: 8, d: 7, h: 5.5, rh: 3, roof: 'gable', kind: 'tile', wall: WALLS[0], roofC: TILES[0], roofOrb: 'krov', flowers: true });
  orbs.push({ id: 'krov', focus: new Vector3(-30, BANK + 6.5, 22), size: 6.5, tags: ['roof'], shot: 'combo', at: new Vector3(-30, tut.top + S.orb.hoverHeight, 22), stage: 0 });
  // west bank
  house({ x: -30, z: -9.5, w: 7, d: 6, h: 6, openWin: true });
  const hChim = house({ x: -53, z: -9.5, w: 8.5, d: 6.5, h: 5.2, bigChimney: true, chimneyOrb: 'dimnjak' });
  const hSmoke = house({ x: -64.5, z: -10.5, w: 6, d: 6, h: 7, roof: 'gable', kind: 'tile' });
  const hWin = house({ x: -25, z: 9.8, rot: Math.PI, w: 6.5, d: 6, h: 5.8, windowOrb: 'prozor', doorX: 2 });
  house({ x: -50.5, z: -24, rot: Math.PI / 2, w: 7, d: 6, h: 5.5 });
  const hSmoke2 = house({ x: -50.5, z: -39, rot: Math.PI / 2, w: 7.5, d: 6.5, h: 6.4, kind: 'tile' });
  house({ x: -34, z: -22, rot: -Math.PI / 2, w: 7, d: 6, h: 5 });
  house({ x: -34, z: -37, rot: -Math.PI / 2, w: 7, d: 6.5, h: 6.6, roof: 'gable' });
  const hTall = house({ x: -50.5, z: -54, rot: Math.PI / 2, w: 5.2, d: 5.2, h: 13, rh: 2.6, tagH: 'tallHouse', orb: 'visoka', kind: 'tile', wall: WALLS[3] });
  const hSmall = house({ x: -34.5, z: -52, rot: -Math.PI / 2, w: 4.2, d: 3.8, h: 2.9, rh: 1.5, tagH: 'smallHouse', orb: 'mala', stone: false, wall: WALLS[4], chimney: false });
  const hDoor = house({ x: -48, z: 26, rot: Math.PI / 2, w: 7, d: 6, h: 5.6, kind: 'tile', doorOrb: 'vrata', doorX: 0 });
  house({ x: -28, z: 52, rot: -0.5, w: 7, d: 6, h: 5.2, kind: 'tile' });
  house({ x: -50, z: 51, rot: Math.PI / 2, w: 7.5, d: 6, h: 6 });
  const hSmoke4 = house({ x: -49, z: 65, rot: Math.PI / 2, w: 6.5, d: 6, h: 5, roof: 'gable', kind: 'tile' });
  house({ x: -26, z: 67, rot: Math.PI, w: 7, d: 6, h: 5.5 });
  // east bank
  house({ x: 49, z: -27.5, rot: -Math.PI / 2, w: 7, d: 6, h: 5.6 });
  house({ x: 49, z: -41, rot: -Math.PI / 2, w: 7.5, d: 6.5, h: 6.2, kind: 'tile' });
  house({ x: 49.5, z: -55, rot: -Math.PI / 2, w: 7, d: 6, h: 5, roof: 'gable' });
  const hSmoke3 = house({ x: 63, z: -34, rot: 0.3, w: 7, d: 6, h: 6, kind: 'tile' });
  house({ x: 66, z: -52, rot: -0.4, w: 6.5, d: 6, h: 5.4 });
  house({ x: 28.5, z: 17, rot: -Math.PI / 2, w: 7, d: 6, h: 5.8 });
  house({ x: 28.5, z: 29.5, rot: -Math.PI / 2, w: 7.5, d: 6, h: 5.2, kind: 'tile' });
  house({ x: 29, z: 41, rot: -Math.PI / 2, w: 6.5, d: 6, h: 6.2, roof: 'gable' });
  const hKuca = house({ x: 47, z: 19, rot: 0, w: 7, d: 6, h: 5.5, orb: 'kuca' });
  house({ x: 60, z: 22, rot: 0.2, w: 7, d: 6.5, h: 6, kind: 'tile' });
  house({ x: 70, z: 6, rot: -Math.PI / 2, w: 7, d: 6, h: 5.4 });
  orb('visoka', [-50.5, BANK + 7, -54], 9, ['tallHouse'], 'close', hTall.top);
  orb('mala', [-34.5, BANK + 1.6, -52], 4, ['smallHouse'], 'close', hSmall.top);
  const chimP = local(hChim, -8.5 * 0.16, 5.2 + 3.2, 6.5 * 0.18);
  // the second pictures of the things that are all over the town: a street where many of them are
  const over = (from, to, look, lookTo = look) => ({ wideView: { from, to, look, lookTo } });
  orb('dimnjak', [chimP.x, chimP.y, chimP.z], 3, ['chimney'], 'combo', chimP.y + 0.4, over([-42, 30, 11], [-42.5, 29.2, 6], [-43.5, 18, -30]));
  const winP = local(hWin, 6.5 * 0.12, 3.9, 3.7);
  orb('prozor', [winP.x, winP.y, winP.z], 3.5, ['window'], 'combo', winP.y + 1, { near: { p: [winP.x, BANK + 1, winP.z - 2.5], r: 3.2 }, front: Math.PI, ...over([-42.5, 18, 2], [-42.5, 16, -5.5], [-42.7, 14.8, -40]) });
  const doorP = local(hDoor, 0, 1.1, 3.6);
  orb('vrata', [doorP.x, doorP.y, doorP.z], 3.2, ['door'], 'combo', doorP.y + 1.3, { at: new Vector3(doorP.x + 0.9, BANK + 2.55, doorP.z), near: { p: [doorP.x + 1.5, BANK + 0.6, doorP.z], r: 3 }, front: Math.PI / 2, frame: { focus: [doorP.x - 0.3, BANK + 1.15, doorP.z], r: 1.65 }, ...over([-38.6, 17, -10], [-39.4, 15.8, -14.5], [-49.5, 13.2, -35]) });      // (frame: the whole door and its step)
  for (const t of ['house', 'chimney', 'window', 'door', 'tree', 'flower', 'lamp', 'bench', 'wall', 'tower', 'shop', 'carpet', 'cloud', 'roof']) tag(t).waveDelay = 2.6;
  orb('kuca', [47, BANK + 4, 19], 6.5, ['house'], 'combo', hKuca.top);
  { const c = hSmoke.chimTop;      // dim: the smoke rising from this chimney (the puffs are built in people.js)
    orb('dim', [c.x + 0.6, c.y + 2, c.z], 3.2, ['smoke'], 'combo', c.y + 1, { near: { p: [c.x, c.y + 0.2, c.z], r: 1.2 }, at: new Vector3(c.x - 1.7, c.y + 1.4, c.z), ...over([-73, 26, -65], [-70, 25.5, -61], [-57, 21.5, -18]) }); }

  // ---------- Kujundžiluk: the bazaar shops with stone-slab roofs ----------
  let shopN = 0;
  function shop(x, z, rot, o = {}) {
    const idx = shopN++, lift = (idx % 2) * 0.05;      // neighbouring roofs overlap: every other one sits a little higher, so they never flicker
    b.push(mat4(x, BANK, z, rot));
    b.object(() => {
      const st = pick(STONES), sl = (pick(SLABS), SHOP_SLABS[(idx * 3) % SHOP_SLABS.length]), Sh = { tag: 'shop', orb: o.orb }, aw = pick(['#b8452c', '#d9a23a', '#3f6b4a', '#2f5f7a', '#c9b48a']);
      box(5.2, 3.1, 4.4, 0, 1.55, 0, { ...Sh, col: st[0], bleed: st[1], pat: PAT.blocks, ps: 0.6, pool: 1 });
      A(roofGeo(5.4, 6.4, 1.1, 2.2), 0, 3.1 + lift, 0.35, { ...Sh, tag: 'roof', col: sl[0], bleed: sl[1], pat: PAT.roof, ps: 0.8 }, Math.PI / 2);
      box(3.7, 1.9, 0.1, 0, 1.75, 2.22, { ...Sh, col: '#5a4030', bleed: '#3a2a20', pool: 1, solid: false });
      box(3.9, 0.14, 1.0, 0, 0.85, 2.7, { ...Sh, col: '#8a5a34', bleed: '#5f4028', pat: PAT.planks, ps: 5 });
      box(4.7, 0.08, 1.9, 0, 2.75, 3.1, { ...Sh, col: aw, bleed: aw, pool: 1, orb: o.awningOrb ?? o.orb }, 0, 0.2);
      for (const sx of [-2.2, 2.2]) A(CYL, sx, 1.3, 3.9, { ...Sh, col: '#6a4a30', edge: 50 }, 0, 0, 0, [0.06, 2.6, 0.06]);
      const n = o.carpets ?? (R() < 0.7 ? 2 : 1);
      for (let i = 0; i < n; i++) { const k = pick(KILIMS); box(1.1, 1.7, 0.05, (i - (n - 1) / 2) * 1.7, 1.6, 3.95, { tag: 'carpet', col: k[0], bleed: k[1], pat: PAT.kilim, ps: 7, hatch: 0.3, sway: (v) => 0.05 * Math.max(0, BANK + 2.5 - v.y) }); }
      for (let i = 0; i < 3; i++) A(POT, -1.2 + i * 1.2, 1.1, 2.75, { ...Sh, col: '#c98a4a', bleed: '#a8672f', edge: 50 }, 0, 0, 0, [0.16, 0.36, 0.16]);
    });
    b.pop();
  }
  shop(28.5, -5.4, 0, { orb: 'ducan', carpets: 1 }); shop(34.2, -5.4, 0); shop(47, -5.4, 0); shop(26.5, 5.4, Math.PI); shop(32.2, 5.4, Math.PI, { awningOrb: 'cilim', carpets: 2 });
  shop(38, 5.4, Math.PI); shop(43.8, 5.4, Math.PI); shop(49.6, 5.4, Math.PI); shop(55.4, 5.4, Math.PI);
  orb('ducan', [28.5, BANK + 2, -5.4], 4.5, ['shop'], 'combo', BANK + 4.3, { front: 0, view: { from: [33.6, BANK + 6.6, 9.6], to: [33.1, BANK + 6.4, 9.2], look: [31.3, BANK + 1.5, -4.2] } });      // (over the roofs across the street, nearer: the awnings, the counters and the copper on them)
  orb('cilim', [32.2, BANK + 1.7, 1.4], 3, ['carpet'], 'combo', BANK + 3.4, { requires: ['ducan'], near: { p: [32.2, BANK + 0.6, 0.6], r: 3.2 }, front: Math.PI, visibleFirst: true, secondView: { from: [62.5, BANK + 2.1, 0.2], to: [59.5, BANK + 2.2, 0], look: [40, BANK + 1.6, 0] } });      // the rest: looking down the bazaar street, both rows of shops

  // ---------- the bridge towers, the clock tower ----------
  // what makes a tower of a block: a foot of bigger stones, a ledge half way up (y: how high) and narrow windows with a stone sill, [which way (0: +z), how high, how far aside]
  const towerTrim = (x, z, w, s, windows, [ledge, foot], tg = 'tower') => {
    const T = { tag: tg, solid: false, bleed: s[1] };
    if (foot) box(w + 0.24, foot, w + 0.24, x, BANK + foot / 2, z, { ...T, col: s[1], pat: PAT.blocks, ps: 0.4 });
    if (ledge) box(w + 0.3, 0.24, w + 0.3, x, BANK + ledge, z, { ...T, col: s[0] });
    for (const [ry, y, dx] of windows) { b.push(mat4(x, BANK + y, z, ry)); box(0.62, 1.2, 0.08, dx, 0, w / 2 + 0.01, { ...T, col: '#4a3f36', bleed: '#352c26' }); box(0.95, 0.16, 0.24, dx, -0.68, w / 2 + 0.06, { ...T, col: s[0] }); box(0.9, 0.2, 0.16, dx, 0.7, w / 2 + 0.03, { ...T, col: s[0] }); b.pop(); }
  };
  b.object(() => { // Halebija, west
    const T = { tag: 'tower', orb: 'kula' }, s = STONES[1];
    box(6, 11, 6, -21.2, BANK + 5.5, -6.2, { ...T, col: s[0], bleed: s[1], pat: PAT.blocks, ps: 0.5, pool: 1 });
    box(6.5, 0.5, 6.5, -21.2, BANK + 11.2, -6.2, { ...T, col: s[1] }); A(CONE4, -21.2, BANK + 12.9, -6.2, { ...T, tag: 'roof', col: SLABS[0][0], bleed: SLABS[0][1] }, Math.PI / 4, 0, 0, [4.5, 3, 4.5]);
    for (const dz of [-1.5, 1.5]) box(0.1, 1.2, 0.6, -18.15, BANK + 7.5, -6.2 + dz, { tag: 'tower', col: '#4a3f36', solid: false });
    towerTrim(-21.2, -6.2, 6, s, [[0, 7.5, 1.4], [0, 7.5, -1.4], [0, 3.4, 0], [Math.PI, 7.5, 0], [-Math.PI / 2, 7.5, 1.2], [-Math.PI / 2, 4, -1.2]], [6.1, 0.95]);
  });
  b.object(() => { // Tara, east: the round one
    const s = STONES[0];
    A(CYL12, 21.2, BANK + 5.5, -6.2, { tag: 'tower', col: s[0], bleed: s[1], pat: PAT.blocks, ps: 0.5, edge: 40 }, 0, 0, 0, [3.5, 11, 3.5]);
    A(new THREE.ConeGeometry(1, 1, 12), 21.2, BANK + 12.4, -6.2, { tag: 'roof', col: SLABS[2][0], bleed: SLABS[2][1], edge: 40 }, 0, 0, 0, [4, 2.8, 4]);
    const T = { tag: 'tower', solid: false, bleed: s[1] };
    A(CYL12, 21.2, BANK + 0.5, -6.2, { ...T, col: s[1], pat: PAT.blocks, ps: 0.4, edge: 40 }, 0, 0, 0, [3.63, 1, 3.63]); A(CYL12, 21.2, BANK + 6.3, -6.2, { ...T, col: s[0], edge: 40 }, 0, 0, 0, [3.66, 0.26, 3.66]);
    for (const k of [0, 2, 4, 7, 9, 10]) for (const y of k % 2 ? [8.4] : [8.4, 3.6]) { b.push(mat4(21.2, BANK + y, -6.2, Math.PI / 12 + k * Math.PI / 6)); box(0.55, 1.15, 0.08, 0, 0, 3.39, { ...T, col: '#4a3f36', bleed: '#352c26' }); box(0.85, 0.16, 0.24, 0, -0.66, 3.44, { ...T, col: s[0] }); b.pop(); }      // (a window in every other side)
  });
  b.object(() => { // Sahat-kula, the clock tower
    const s = STONES[2];
    const CT = { tag: 'clockTower', orb: 'sahat' }, both = ['sat', 'pola', 'sahat'];
    box(4.6, 20, 4.6, 59.5, BANK + 10, -15, { ...CT, col: s[0], bleed: s[1], pat: PAT.blocks, ps: 0.5, pool: 1 });
    box(7, 0.5, 7, 59.5, BANK + 16.6, -15, { ...CT, col: s[1], orb: both }); box(5.2, 0.5, 5.2, 59.5, BANK + 20.2, -15, { ...CT, col: s[1] });
    A(CONE4, 59.5, BANK + 22.4, -15, { ...CT, tag: 'roof', col: SLABS[1][0], bleed: SLABS[1][1] }, Math.PI / 4, 0, 0, [3.8, 4, 3.8]);
    towerTrim(59.5, -15, 4.6, s, [[0, 11.6, 0], [0, 5.4, 0], [Math.PI / 2, 11.6, 0], [Math.PI / 2, 5.4, 0], [Math.PI, 11.6, 0], [-Math.PI / 2, 11.6, 0], [-Math.PI / 2, 5.4, 0]], [8.4, 1.1], 'clockTower');
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { b.push(mat4(59.5, BANK + 18.5, -15, ry)); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(i % 3 ? 0.06 : 0.1, i % 3 ? 0.16 : 0.26, 0.03, Math.sin(a) * 0.93, Math.cos(a) * 0.93, 2.385, { tag: 'clock', col: '#3b352f', solid: false, ink: false, hatch: 0 }, 0, 0, -a); } b.pop(); }
    for (const [dx, dz, ry] of [[0, 2.33, 0], [2.33, 0, Math.PI / 2], [0, -2.33, Math.PI], [-2.33, 0, -Math.PI / 2]])
      A(CYL12, 59.5 + dx, BANK + 18.5, -15 + dz, { tag: 'clock', col: '#f6efd9', bleed: '#e6d6a6', solid: false, edge: 40 }, ry, Math.PI / 2, 0, [1.15, 0.08, 1.15]);
  });
  orb('kula', [-21.2, BANK + 7, -6.2], 8, ['tower'], 'combo', BANK + 14.4);
  orb('sat', [59.5, BANK + 18.2, -12.2], 3.2, ['clock'], 'close', BANK + 17.6, { at: new Vector3(59.5, BANK + 18.5, -11.9), view: { from: [62.6, BANK + 19.8, -5.2], to: [60.6, BANK + 19.2, -7.4], look: [59.5, BANK + 18.45, -12.6] } });      // (straight at the face over the square, the bird on the ledge below it)
  orb('pola', [59.5, BANK + 18.5, -12.6], 2.6, ['time'], 'close', BANK + 17.6, { at: new Vector3(59.5, BANK + 18.6, -11.9), requires: ['sat'], also: ['clock'], view: { from: [61.8, BANK + 19.6, -6.2], to: [60.1, BANK + 19, -8.6], look: [59.5, BANK + 18.5, -12.6] } });
  orb('sahat', [59.5, BANK + 12, -15], 13, ['clockTower'], 'close', BANK + 24.6, { requires: ['sat', 'kula'], also: ['clock'] });

  // ---------- Koski Mehmed-pasha mosque ----------
  tag('mosque').hullWidth = 1.7; tag('minaret').hullWidth = 1.5;
  b.object(() => {
    const Mq = { tag: 'mosque', orb: 'dzamija' }, s = ['#e9e1cf', '#d3c6a8'], lead = ['#8e979c', '#737d86'];
    box(10, 7, 10, 27, BANK + 3.5, -42, { ...Mq, col: s[0], bleed: s[1], pat: PAT.blocks, ps: 0.45, pool: 1 });
    A(CYL, 27, BANK + 7.6, -42, { ...Mq, col: s[0], bleed: s[1], edge: 40 }, Math.PI / 8, 0, 0, [5.1, 1.3, 5.1]);
    A(HEMI, 27, BANK + 8.2, -42, { ...Mq, col: lead[0], bleed: lead[1], hull: true }, 0, 0, 0, 4.6);
    A(CONE8, 27, BANK + 13.3, -42, { ...Mq, col: '#c9a23a', edge: 60 }, 0, 0, 0, [0.14, 1.3, 0.14]);
    box(10.4, 0.4, 3.8, 27, BANK + 4.4, -35.1, { ...Mq, col: s[1], bleed: s[1] });
    for (const dx of [-3.3, 0, 3.3]) A(HEMI, 27 + dx, BANK + 4.6, -35.1, { ...Mq, col: lead[0], bleed: lead[1], hull: true }, 0, 0, 0, 1.45);
    for (const dx of [-4.9, -1.65, 1.65, 4.9]) A(CYL, 27 + dx, BANK + 2.1, -33.5, { ...Mq, col: s[0], edge: 50 }, 0, 0, 0, [0.24, 4.2, 0.24]);
    box(1.5, 2.6, 0.12, 27, BANK + 1.3, -36.95, { tag: 'mosque', col: '#5f4a32', pat: PAT.planks, ps: 4, solid: false });
    for (const [dx, dz, ry] of [[-5.05, 0, -Math.PI / 2], [5.05, 0, Math.PI / 2], [0, -5.05, Math.PI]]) for (const k of [-2.3, 2.3])
      box(0.9, 2.2, 0.1, 27 + dx + (dx ? 0 : k), BANK + 3.6, -42 + dz + (dz ? 0 : k), { tag: 'mosque', col: '#6a93ad', bleed: '#44708f', solid: false }, ry);
  });
  b.object(() => {
    const Mn = { tag: 'minaret', orb: ['munara', 'mujezin'] }, s = ['#ece4d2', '#d6c9aa'];
    box(2.2, 3.4, 2.2, 34, BANK + 1.7, -35.6, { ...Mn, col: s[0], bleed: s[1], pat: PAT.blocks, ps: 0.6 });
    A(CYL, 34, BANK + 10, -35.6, { ...Mn, col: s[0], bleed: s[1], edge: 60 }, 0, 0, 0, [0.9, 13.4, 0.9]);
    A(new THREE.CylinderGeometry(1, 0.55, 1, 10), 34, BANK + 16.9, -35.6, { ...Mn, col: s[1], bleed: s[1], edge: 40 }, 0, 0, 0, [2.2, 0.8, 2.2]);
    A(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), 34, BANK + 17.6, -35.6, { tag: 'minaret', col: s[1], edge: 40, hull: false, wall: true, twoSided: true }, 0, 0, 0, [2.15, 0.6, 2.15]);      // (low enough that a bird coming from above gets over it)
    A(CYL, 34, BANK + 19.5, -35.6, { ...Mn, col: s[0], bleed: s[1], edge: 60 }, 0, 0, 0, [0.78, 4.4, 0.78]);
    A(CONE8, 34, BANK + 24.2, -35.6, { ...Mn, col: '#8e979c', bleed: '#737d86', wall: true, edge: 20 }, 0, 0, 0, [1, 5, 1]);
  });
  b.object(() => { // šadrvan, the courtyard fountain
    const F = { tag: 'fountain', orb: 'cesma' };
    A(CYL, 24, BANK + 0.4, -28, { ...F, col: '#ddd3bd', bleed: '#c2b594', edge: 40 }, 0, 0, 0, [1.8, 0.8, 1.8]);
    A(CYL, 24, BANK + 0.78, -28, { tag: 'fountain', col: C.river, bleed: C.riverDeep, solid: false, ink: false, hatch: 0 }, 0, 0, 0, [1.55, 0.06, 1.55]);
    A(CYL, 24, BANK + 1.2, -28, { ...F, col: '#ddd3bd', edge: 50 }, 0, 0, 0, [0.28, 1.6, 0.28]);
    A(new THREE.CylinderGeometry(1, 0.4, 1, 8), 24, BANK + 2.15, -28, { ...F, col: '#d0c4a8', bleed: '#b8a888', edge: 40 }, 0, 0, 0, [0.85, 0.35, 0.85]);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; A(CYL, 24 + Math.cos(a) * 2.2, BANK + 1.6, -28 + Math.sin(a) * 2.2, { tag: 'fountain', orb: 'cesma', col: '#7a5636', edge: 60 }, 0, 0, 0, [0.09, 3.2, 0.09]); }
    A(new THREE.ConeGeometry(1, 1, 6), 24, BANK + 3.85, -28, { ...F, col: SLABS[3][0], bleed: SLABS[3][1] }, 0, 0, 0, [2.9, 1.3, 2.9]);
  });
  const M_FEET = BANK + 17.3;      // the muezzin's feet, on the minaret balcony
  orb('dzamija', [27, BANK + 6, -41], 10, ['mosque'], 'close', BANK + 14, { requires: ['munara'], front: 0 });
  orb('munara', [34, BANK + 14, -35.6], 10, ['minaret'], 'close', BANK + 27.2);
  orb('mujezin', [35.2, BANK + 18.4, -34.7], 2.2, ['muezzin'], 'close', BANK + 19.6, { requires: ['munara'], also: ['minaret'], at: new Vector3(36.6, BANK + 20.6, -33.6),
    view: { from: [38.5, M_FEET + 2.3, -34.05], to: [37.7, M_FEET + 2.1, -32.85], look: [35.2, M_FEET + 1.35, -34.7] } });      // close, in front of him, the whole of him above the balcony wall in frame
  orb('cesma', [24, BANK + 2, -28], 4, ['fountain'], 'close', BANK + 4.7);
  const wallNoOrb = (...a) => wall(...a, 1.3, 'dvoriste', 'yard');
  wallNoOrb(17.3, 37.6, -53, -52.5); wallNoOrb(17.3, 17.8, -52.5, -21.5); wallNoOrb(17.3, 37.6, -21.5, -21); wallNoOrb(37.1, 37.6, -52.5, -40); wallNoOrb(37.1, 37.6, -31, -21.5);
  for (const [x, z, s] of [[19.5, -24, 1.15], [19.5, -49.5, 1.3], [35, -50, 1.1], [35.3, -24, 0.95]]) cypress(x, z, s);

  // ---------- walls, promenade, lamps, benches ----------
  wall(15.6, 16.2, 3.2, 62, 1.25, 'zid');
  orb('zid', [15.9, BANK + 0.7, 33], 6, ['wall'], 'combo', BANK + 1.3, { view: { from: [22, BANK + 3.2, 33.5], to: [21.7, BANK + 3.1, 32.7], look: [15.9, BANK + 0.4, 25.5] } });      // (from the promenade, along it: its stones, its top and how low it is. From over the river it was a stripe)
  wall(-16.2, -15.6, 3.2, 20, 1.25); wall(-16.2, -15.6, -60, -9.5, 1.25); wall(15.6, 16.2, -20.5, -9.5, 1.25);
  wall(30.5, 37, 12.2, 12.7, 1.1); wall(-72, -62, -3.6, -3.1, 1.1); wall(-36.5, -14, 75.98, 76.48, 1); wall(40, 62, 60.2, 60.7, 0.9);
  for (const [x, z, id] of [[-29.5, 3.4], [-46, -3.3], [-60, 3.2, 'lampa'], [-36.3, 18], [-45.6, -30], [-45.6, -50], [22.5, 3.3], [43.3, -3.3], [62, 3.2], [43.7, -26], [43.7, -48], [21.6, 22], [21.6, 44], [-36.4, 55]]) lamp(x, z, id);
  orb('lampa', [-60, BANK + 3.8, 3.2], 3.5, ['lamp'], 'combo', BANK + 4.7, { near: { p: [-60, BANK + 0.6, 3.2], r: 2.6 }, ...over([-40, 17.2, 32], [-41.4, 16.2, 24], [-42.4, 15, -8]) });
  bench(18.6, 34, Math.PI / 2, 'klupa'); bench(18.6, 50, Math.PI / 2); bench(-52, 17.6, Math.PI); bench(-57, 16.5, Math.PI); bench(60, -10, Math.PI); bench(30, -24, Math.PI); bench(-35.5, 60, -Math.PI / 2);
  orb('klupa', [18.6, BANK + 0.8, 34], 2.6, ['bench'], 'combo', BANK + 1.4, { near: { p: [18.6, BANK + 0.6, 34], r: 2.2 }, view: { from: [23.0, BANK + 2.3, 36.6], to: [23.2, BANK + 2.1, 32.6], look: [18.6, BANK + 0.8, 34] }, groupPaint: true,      // (first from the front, not from behind;) a close look at every other bench, each coloured in its own shot
    groups: [[18.6, 50, 1.6, 4.5], [-35.5, 60, 1.6, -4.4], [-54.5, 17, 3.4], [30, -24, 1.6, 0, -4.4], [60, -10, 1.6]].map(([x, z, size, dx, dz]) => ({ focus: [x, BANK + 0.6, z], size, view: dx || dz ? { from: dx ? [x + dx, BANK + 2.2, z + 2.3] : [x - 2.3, BANK + 2.2, z + dz], to: dx ? [x + dx * 1.03, BANK + 2, z - 0.8] : [x + 0.8, BANK + 2, z + dz * 1.03], look: [x, BANK + 0.7, z] } : undefined })) });

  // ---------- trees, bushes, flowers ----------
  tree(-53, 11, 1.5, { big: true, orb: 'drvo' });
  orb('drvo', [-53, BANK + 6, 11], 7, ['tree'], 'combo', BANK + 11, { near: { p: [-53, BANK + 0.6, 11], r: 3.8 } });
  for (const [x, z, s] of [[-20, -22, 1], [-64, 22, 1.2], [-27, 45.5, 0.9], [-58, 46, 1.1], [-20, 58, 1], [-33, 70, 1.2], [-66, -44, 1.1], [-22, -46, 0.9], [-68, -70, 1.3],
    [22, 54, 1], [33, 58, 1.1], [68, 44, 1.2], [56, 34.4, 0.8], [58, -62, 1.2], [30, -64, 1], [72, -66, 1.3], [-30, -70, 1.1], [45, 70, 1.2], [-55, 78, 1.2], [66, 30, 1]]) tree(x, z, s);
  for (const [x, z, s] of [[-66, 12, 1.2], [-70, 14.5, 1], [57, -24.5, 1.1], [70, -30, 1.3], [-22, 26, 0.9], [38, 27, 1]]) cypress(x, z, s);
  for (const [x, z, s] of [[-18, 30, 1], [-60, 60, 1.2], [-44, 74, 1], [24, 62.5, 1], [35, 49, 0.9], [66, 14, 1.1], [18.5, -60, 1.2], [-20, -62, 1], [75, 50, 1.2], [-22, 43, 0.8]]) bush(x, z, s);
  b.object(() => { // a stone trough of flowers in the square
    box(2.8, 0.7, 1.2, -48.5, BANK + 0.35, 6, { tag: 'props', col: '#c4beb4', bleed: '#a29c94', pat: PAT.blocks, ps: 1.4, pool: 1, orb: 'cvijet' });      // (the stone waits for the finale: the word names the flowers)
    for (const dz of [-0.3, 0.3]) flowers(-48.5, BANK + (dz < 0 ? 1.06 : 0.92), 6 + dz, 2.2, 7, dz < 0 ? 0.45 : 0.9);
    for (let i = 0; i < 7; i++) A(ICO, -49.6 + i * 0.367, BANK + (i % 2 ? 0.76 : 0.8), 6 + (i % 2 ? 0.2 : -0.22), LEAFY, i, 0, 0, i % 2 ? [0.32, 0.18, 0.36] : [0.34, 0.28, 0.34]);      // (their leaves)
  });
  orb('cvijet', [-48.5, BANK + 0.8, 6], 2.6, ['flower'], 'combo', BANK + 1.2, { near: { p: [-48.5, BANK + 0.6, 6], r: 2.6 }, view: { from: [-44.6, BANK + 2.6, 10.6], to: [-46.2, BANK + 1.9, 9], look: [-48.5, BANK + 0.75, 6] }, ...over([-19.5, 16, 38.5], [-21, 15.2, 36], [-25.6, 13.6, 28]) });      // (then the garden by the creek, that one sees from the start)
  for (const [x, z] of [[45, 40], [-60, 50], [70, 20]]) b.object(() => {
    for (let i = 0; i < 4; i++) { const a = R2() * 6.28, r = R2() * 1.4, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, col = FLOWERS[Math.floor(R2() * FLOWERS.length)], turn = R2() * 6, w = (0.15 + R2() * 0.1) * 1.9; stalk(px, pz, 0.36); bloom(px, BANK + 0.4, pz, col, turn, w, 0.6); }
    for (let i = 0; i < 1; i++) A(ICO, x + (R2() - 0.5) * 2.4, BANK + 0.16, z + (R2() - 0.5) * 2.4, { tag: 'flower', col: '#6f9f45', bleed: '#55883c', hull: true, solid: false }, R2() * 6, 0, 0, [0.3, 0.16, 0.3]);
  });
  for (const [x, z, n] of [[-22, 30, 6], [-26, 29, 5], [28, 55, 6], [33, 52, 5], [-55, 58, 6], [-64, -18, 5], [20, -27, 5], [34, -45, 5], [-20, 48, 5]]) b.object(() => {
    for (let i = 0; i < n; i++) { const px = x + rr(-1.4, 1.4), pz = z + rr(-1.4, 1.4), col = pick(FLOWERS), turn = R() * 6, w = rr(0.16, 0.24) * 1.8, h = 0.32 + (turn % 1) * 0.16; stalk(px, pz, h); bloom(px, BANK + h + 0.03, pz, col, turn, w, 0.6); }
  });

  // ---------- boats ----------
  const boatShape = new THREE.Shape(); boatShape.moveTo(-2.3, 0); boatShape.quadraticCurveTo(-1, 0.85, 1, 0.75); boatShape.quadraticCurveTo(2, 0.5, 2.5, 0); boatShape.quadraticCurveTo(2, -0.5, 1, -0.75); boatShape.quadraticCurveTo(-1, -0.85, -2.3, 0);
  const boatGeo = new THREE.ExtrudeGeometry(boatShape, { depth: 0.55, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
  const rim = boatShape.clone(); rim.holes.push(new THREE.Path(boatShape.getPoints(5).map((p) => new THREE.Vector2(p.x * 0.92, p.y * 0.78))));      // (the sides only: it is an open boat)
  const rimGeo = new THREE.ExtrudeGeometry(rim, { depth: 0.55, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
  const boat = (x, z, ry, id, c, tg = 'boat') => b.object(() => {
    A(rimGeo, x, 0.02, z, { tag: tg, col: c[0], bleed: c[1], pat: PAT.planks, ps: 2, orb: id, edge: 40 }, ry);
    A(rimGeo, x, 0.46, z, { tag: tg, col: '#c8372d', bleed: '#9c2a22', edge: 40, hull: false }, ry, 0, 0, [1.04, 0.26, 1.07]);     // a red gunwale
    b.push(mat4(x, 0, z, ry)); for (const sx of [-0.9, 0.5]) box(0.3, 0.1, 1.3, sx, 0.5, 0, { tag: tg, col: '#c8372d', bleed: '#9c2a22' }); b.pop();
  });

  boat(-3.75, 15.2, Math.PI / 2, 'camac', ['#2f6fb0', '#234f86']);
  A(CYL, -5.05, 1.1, 17.4, { tag: 'boat', col: '#7a5636', bleed: '#5f4028', edge: 50 }, 0, 0, 0, [0.07, 0.8, 0.07]);                              // the mooring post
  box(1.5, 0.035, 0.035, -4.35, 0.95, 17.4, { tag: 'boat', col: '#c9b48a', bleed: '#a8905a', solid: false, ink: false }, 0, 0, -0.55);      // and the rope
  orb('camac', [-3.75, 0.5, 15.2], 3.2, ['boat'], 'close', 1, { also: ['river'], near: { p: [-5.4, 0.9, 15.2], r: 2.4 }, view: { from: [2.2, 3.4, 19.3], to: [1.7, 3.0, 18.8], look: [-3.9, 0.35, 15.2] } });      // (from the river side, all of it, on the green water)

  // ---------- the cat on a wall (the animal itself is built in people.js) ----------
  const catBlock = b.block(BOX, mat4(33.5, BANK + 1.5, 12.45, 0, 0, 0, [1.1, 0.8, 0.5]), { orb: 'macka', wall: true });
  orb('macka', [33.5, BANK + 1.6, 12.45], 2.2, ['cat'], 'close', BANK + 2.2, { near: { p: [33.5, BANK + 1.6, 12.45], r: 2.8 }, view: { from: [36.5, BANK + 2.9, 14.8], to: [35.7, BANK + 2.55, 14.1], look: [33.5, BANK + 1.75, 12.45] } });

  // ---------- Stari Most and the Crooked Bridge ----------
  tag('bridge').mode = 'one'; tag('bridge').radius = 30; tag('bridge').dur = 5.5;
  const BR = { tag: 'bridge', col: '#efe3c8', bleed: '#c2aa7f', pat: PAT.blocks, ps: 0.5, orb: 'most' }, BR2 = { ...BR, tag: 'street', col: '#cfc8ba', bleed: '#a9a297', orb: 'kaldrma' };      // the little bridge over the creek is part of the cobbled street: kaldrma colours it
  const arch = new THREE.Shape();
  arch.moveTo(-17, 12.4); arch.lineTo(0, 18); arch.lineTo(17, 12.4); arch.lineTo(17, 4); arch.lineTo(13, 4);
  arch.absarc(0, 2.4, 13.1, 0.1225, Math.PI - 0.1225, false); arch.lineTo(-17, 4); arch.closePath();
  A(new THREE.ExtrudeGeometry(arch, { depth: 4, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -2), 0, 0, 0, BR);
  const rail = new THREE.Shape();
  rail.moveTo(-17, 12.4); rail.lineTo(0, 18); rail.lineTo(17, 12.4); rail.lineTo(17, 13.3); rail.lineTo(0, 18.9); rail.lineTo(-17, 13.3); rail.closePath();
  const railGeo = new THREE.ExtrudeGeometry(rail, { depth: 0.32, bevelEnabled: false });
  A(railGeo, 0, 0, -2, BR); A(railGeo, 0, 0, 1.68, BR);
  {     // the ring of wedge stones round the arch, and the thin ledge along under both parapets (they stand 6 to 9 cm out of the wall)
    const N = 27, a0 = 0.1225, da = (Math.PI - 2 * a0) / N, wedge = new THREE.Shape(), hw = Math.tan(da / 2), RING = { ...BR, col: '#e0cda6', bleed: '#ad9166', pat: 0, solid: false, jitter: 0.015 };
    wedge.moveTo(-13.06 * hw, 13.06); wedge.lineTo(-14 * hw, 14); wedge.lineTo(14 * hw, 14); wedge.lineTo(13.06 * hw, 13.06); wedge.closePath();
    const wg = new THREE.ExtrudeGeometry(wedge, { depth: 4.12, bevelEnabled: false }).translate(0, 0, -2.06);
    for (let i = 0; i < N; i++) A(wg, 0, 2.4, 0, i % 2 ? RING : { ...RING, col: '#eadbba', bleed: '#bfa67b' }, 0, 0, a0 + da * (i + 0.5) - Math.PI / 2);
    for (const s of [-1, 1]) for (const zz of [-2.02, 2.02]) box(Math.hypot(17, 5.6), 0.2, 0.14, s * 8.5, 15.02, zz, RING, 0, 0, -s * Math.atan2(5.6, 17));
  }
  for (let i = -5; i <= 5; i++) if (i) box(0.5, 0.12, 3.4, i * 3, 18 - Math.abs(i * 3) * 0.329 + 0.02, 0, { ...BR, pat: 0 }, 0, 0, -Math.sign(i) * 0.318);
  const crook = new THREE.Shape();
  crook.moveTo(-5.5, 12); crook.lineTo(0, 13.3); crook.lineTo(5.5, 12); crook.lineTo(5.5, 7); crook.lineTo(3.6, 7); crook.absarc(0, 7, 3.6, 0, Math.PI, false); crook.lineTo(-5.5, 7); crook.closePath();
  A(new THREE.ExtrudeGeometry(crook, { depth: 4.6, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -2.3), -39.5, 0, 37, BR2, -Math.PI / 2);
  for (const dx of [-2.25, 2.25]) box(0.3, 0.8, 11, -39.5 + dx, 12.9, 37, { ...BR2, pat: 0 });
  orb('most', [0, 12, 0], 16, ['bridge'], 'bridge', 19.2, { stage: 2 });
  // the diver stands on the ledge; his spot and the invisible obstacle around him
  const diverPos = new Vector3(0, 18.9, 1.84);
  const diverBlock = b.block(BOX, mat4(0, 20.1, 1.84, 0, 0, 0, [2.8, 2.5, 0.8]), { wall: true, diver: true });
  orb('skakac', [0, 20, 1.84], 2.6, ['diver'], 'close', 21.5, { near: { p: [0, 19.2, 1.84], r: 4.2 } });
  // people: frozen until the finale. Their figures are built in people.js from this list.
  // (also, on their words further down: what a picture needs beside the thing it names, or it shows something else: the water a fish leaps out of and a kayak lies on,
  // the river the waterfall drops into and its white foam lies on, the door the postman knocks at, the ice cream she eats, the third sheep to be counted. All of them go back to paper after the scene.)
  const deckY = (x) => 18.02 - Math.abs(x) * 0.329;
  const street = BANK + 0.12, kid = 0.66;
  // Who colours whom: a word for a thing colours only the thing (dog, bicycle, raft, ice cream, ball, fez);
  // the people themselves are coloured by a word for them (ljudi, djeca, mujezin) or for what they are doing.
  const people = [
    { kind: 'watch', tag: 'people', x: -6.2, y: deckY(-6.2), z: 0.9, ry: 1.35, look: 0 }, { kind: 'watch', tag: 'people', x: -7.5, y: deckY(-7.5), z: 0.95, ry: 1.3, woman: true }, { kind: 'watch', tag: 'people', x: -8.8, y: deckY(-8.8), z: 0.45, ry: 1.4 },
    { kind: 'sell', tag: 'people', x: 36, y: street, z: -1.95, ry: 0.3, fes: true }, { kind: 'sell', tag: 'people', x: 42.02, y: street, z: 1.3, ry: Math.PI - 0.3 },
    { kind: 'walk', tag: 'people', x: 41, y: street, z: 0.3, to: [58, -0.3], woman: true }, { kind: 'walk', tag: 'run', x: -57, y: street, z: 0.5, to: [-34, -0.5], speed: 3.3, top: '#8cc63f' },
    { kind: 'walk', tag: 'people', x: -39.5, y: street, z: 7, to: [-39.5, 30], dog: true },
    { kind: 'walk', tag: 'people', x: 27, y: street, z: -32.1, to: [27, -36.2], fes: true, fesAt: 4 - S.cutscene.paintDelay + 0.15 }, { kind: 'walk', tag: 'people', x: 36.4, y: street, z: -31.6, to: [29.6, -31.6], woman: true, scarf: true },
    { kind: 'sit', tag: 'sit', x: 18.5, y: BANK + 0.12, z: 49.45, ry: Math.PI / 2 - 0.3, woman: true }, { kind: 'sit', tag: 'sit', x: 18.5, y: BANK + 0.12, z: 50.55, ry: Math.PI / 2 + 0.3 },
    { kind: 'sit', tag: 'sit', x: 30.4, y: BANK + 0.1, z: -23.92, ry: Math.PI },
    { kind: 'muezzin', tag: 'muezzin', x: 35.2, y: BANK + 17.3, z: -34.7, ry: 0.9, robe: true },
    { kind: 'girl', tag: 'lovers', x: -28.25, y: BANK + 2.74, z: -6.52, ry: 0, woman: true }, { kind: 'boy', tag: 'lovers', x: -28.25, y: BANK, z: -3.7, ry: Math.PI },
    { kind: 'eat', tag: 'eat', x: -46.3, y: street, z: 14.2, ry: -2.2, woman: true },
    { kind: 'bike', tag: 'ride', x: 40.5, y: street, z: -56, to: [40.5, -9], speed: 4.2 },
    { kind: 'raft', tag: 'row', x: -3, y: -0.22, z: -34.05, ry: 0 },
    // a photo on the shore, with the bridge behind
    { kind: 'photo', tag: 'photo', x: -7.3, y: 0.7, z: 12.2, ry: Math.PI }, { kind: 'pose', tag: 'photo', x: -7.8, y: 0.7, z: 8.6, ry: 0.1, woman: true }, { kind: 'pose', tag: 'photo', x: -6.9, y: 0.7, z: 8.5, ry: -0.1 },
    { kind: 'swimmer', tag: 'swimmer', x: -3.5, y: -0.08, z: 44, to: [-3.5, 54], speed: 0.9, trunks: true },
    { kind: 'fisher', tag: 'fisher', x: -5.3, y: 0.7, z: 19.6, ry: Math.PI / 2 },
    { kind: 'drink', tag: 'drink', x: -58.42, y: BANK + 0.245, z: 8.2, ry: Math.PI / 2 },
    { kind: 'argue', tag: 'argue', x: -58.42, y: BANK + 0.245, z: 12.2, ry: Math.PI / 2 }, { kind: 'argue', tag: 'argue', x: -56.78, y: BANK + 0.245, z: 12.2, ry: -Math.PI / 2, woman: true },
    { kind: 'wait', tag: 'wait', x: 82.7, y: BANK + 0.15, z: 10.4, ry: Math.PI / 2, woman: true },
    // children: football on the pitch, the slide in the playground
    { kind: 'walk', tag: 'kids', x: 26.5, y: street, z: 73.6, to: [35, 78.4], speed: 2.7, sc: kid, ball: 0 }, { kind: 'walk', tag: 'kids', x: 36, y: street, z: 73.8, to: [28, 79.4], speed: 2.4, sc: kid, woman: true, sport: true, ball: 1 },
    { kind: 'keeper', tag: 'kids', x: 23.5, y: street, z: 76, ry: Math.PI / 2, sc: kid, top: '#4f8068' },
    { kind: 'slide', tag: 'kids', x: SL.x - 0.45, y: SL.y + 1.96, z: SL.z, ry: -Math.PI / 2, sc: kid, top: '#3f6f9a' }, { kind: 'cheer', tag: 'kids', x: SL.x + 2.7, y: SL.y, z: SL.z - 0.9, ry: -1.9, sc: kid, woman: true },
    { kind: 'swing', tag: 'kids', x: 53.2, y: BANK + 2.5, z: 76.4, ry: 0, sc: kid, woman: true, first: true },
    { kind: 'post', tag: 'post', x: -24.46, y: BANK + 0.3, z: 63.22, ry: 0, top: '#2f5578' },
  ];
  orb('pas', [-39, BANK + 0.5, 7.8], 1.6, ['dog'], 'close', BANK + 0.8, { near: { p: [-38.2, BANK + 0.6, 8.2], r: 2.2 }, at: new Vector3(-38.9, BANK + 1.7, 7.9), view: { from: [-36.8, BANK + 1.7, 5.7], to: [-36.6, BANK + 1.6, 6.1], look: [-39, BANK + 0.5, 8] } });      // (near, and from where the bird that stands beside it is before its nose, not before its head)
  orb('trcati', [-57, BANK + 1, 0.5], 2.6, ['run'], 'close', BANK + 2.1, { near: { p: [-57, BANK + 0.6, 1.7], r: 2.6 }, view: { from: [-51.6, BANK + 2, -2.6], to: [-53, BANK + 1.75, -1.6], look: [-56.8, BANK + 1.05, 0.7] } });      // (he runs towards us)
  orb('bicikl', [40.5, BANK + 0.6, -56], 2.2, ['bike'], 'close', BANK + 1, { near: { p: [41.6, BANK + 0.6, -57.3], r: 3.2 }, at: new Vector3(40.5, BANK + 1.5, -54.8), view: { from: [36.4, BANK + 1.7, -54.4], to: [36.6, BANK + 1.6, -53.9], look: [40.5, BANK + 0.75, -55.95] } });      // (near, from its side: two wheels, the frame, the bars)
  orb('voziti', [40.5, BANK + 1.2, -56], 2.4, ['ride'], 'close', BANK + 2.2, { requires: ['bicikl'], also: ['bike'], near: { p: [41.6, BANK + 0.6, -57.3], r: 3.2 }, view: { from: [44.9, BANK + 1.8, -54.2], to: [44.7, BANK + 1.7, -53.7], look: [40.5, BANK + 1.15, -55.9] } });      // (near, from his side: his hands on the bars, his feet on the pedals)
  orb('sjediti', [18.75, BANK + 1, 50], 2.8, ['sit'], 'combo', BANK + 1.9, { also: ['bench'], near: { p: [20.2, BANK + 0.6, 50], r: 2.6 }, view: { from: [22.9, BANK + 2.4, 52.6], to: [22.5, BANK + 2.2, 52.1], look: [18.6, BANK + 0.9, 50] }, second: { focus: [30.4, BANK + 0.9, -23.92], size: 1.6, front: Math.PI } });      // then a close look at the man on the other bench
  // fes: the shopkeeper under his awning, seen from the street in front of him at head height (from above the awning hides
  // him); then a close look at the other fes, on the man walking in the mosque courtyard, coloured as that shot begins
  orb('fes', [36, BANK + 1.9, -1.95], 1.2, ['fes'], 'combo', BANK + 2.2, { near: { p: [36.3, BANK + 0.6, -0.4], r: 2.3 }, at: new Vector3(36, BANK + 2.9, -1.95),
    view: { from: [37.6, BANK + 1.95, 0.75], to: [36.7, BANK + 2.0, 0.9], look: [36, BANK + 1.8, -1.95] }, groups: [{ focus: [27, BANK + 1.8, -32.1], size: 1.1, view: { from: [27.8, BANK + 2.3, -34.5], to: [27.5, BANK + 2.25, -34], look: [27, BANK + 1.72, -32.1] } }] });
  orb('plivati', [-3.5, 0.3, 44.6], 2.6, ['swimmer'], 'close', 0.5, { also: ['river'], near: { p: [-3.5, 0.2, 43.2], r: 3.4 }, at: new Vector3(-3.5, 2, 44.8), view: { from: [-0.4, 2.6, 49.2], to: [-0.8, 2.3, 48.8], look: [-3.5, 0.1, 45.2] } });
  orb('ribar', [-5.4, 1.7, 19.6], 2.6, ['fisher'], 'close', 2.8, { also: ['river', 'shore'], near: { p: [-6.6, 1.2, 19.7], r: 2 }, view: { from: [1.9, 3.4, 15.6], to: [1.6, 3.3, 15.9], look: [-3.4, 2, 19.5] } });      // (from over the water, nearer: the man, his rod, the line down to its float)
  orb('riba', [2.8, 0.6, 14], 1.3, ['fish'], 'close', 0.8, { also: ['river'], near: { p: [2.8, 0.2, 15.8], r: 3 }, at: new Vector3(2.8, 1.9, 14) });
  orb('golub', [55.5, BANK + 0.3, -12.6], 2.6, ['pigeon'], 'close', BANK + 0.5, { near: { p: [55.5, BANK + 0.5, -12.6], r: 4 }, at: new Vector3(55.5, BANK + 1.9, -12.6),
    view: { from: [56.35, BANK + 1.25, -8.7], to: [56.35, BANK + 0.95, -9.35], look: [56.15, BANK + 0.2, -11.8] } });      // (low, the nearest one from the side, the others behind it)
  orb('konj', [46, BANK + 1.2, 43], 3, ['horse'], 'close', BANK + 2.2, { near: { p: [46, BANK + 0.5, 45.2], r: 3 }, view: { from: [50.2, BANK + 2, 39.2], to: [50.6, BANK + 1.95, 39.6], look: [46, BANK + 1.1, 43.1] } });      // (near, from its side: head, mane, tail)
  orb('ovca', [56.5, BANK + 0.6, 53.5], 2.2, ['sheep'], 'close', BANK + 1.1, { near: { p: [57.5, BANK + 0.5, 52.1], r: 2.6 }, view: { from: [60.3, BANK + 1.6, 54.3], to: [60.1, BANK + 1.5, 54.8], look: [56.6, BANK + 0.62, 53.6] } });      // (near, from its side: the black face, the fleece)
  orb('tri', [56.6, BANK + 0.6, 55.2], 4, ['sheep2'], 'close', BANK + 1.1, { requires: ['ovca'], also: ['sheep'], near: { p: [57.5, BANK + 0.5, 52.1], r: 5 }, at: new Vector3(56.6, BANK + 3.2, 55.6), view: { from: [57.6, BANK + 2.9, 61.8], to: [55.9, BANK + 2.3, 60.2], look: [56.1, BANK + 0.55, 54.7] } });      // (all three side by side, to be counted)
  orb('postar', [-24.46, BANK + 1.3, 63.22], 2.4, ['post'], 'close', BANK + 2.6, { also: ['door'], near: { p: [-23, BANK + 0.6, 62.6], r: 2.2 }, view: { from: [-21.0, BANK + 2.55, 60.4], to: [-21.4, BANK + 2.3, 60.7], look: [-24.4, BANK + 1.32, 63.2] } });
  orb('slikati', [-7.3, 1.7, 10.4], 3.6, ['photo'], 'close', 2.8, { near: { p: [-6, 1.2, 10.6], r: 2.6 }, view: { from: [-2.3, 3.4, 12.6], to: [-2.9, 3.2, 12.1], look: [-7.1, 1.85, 10.2] } });
  // ljudi: the spectators on the bridge first, then a close look at each other group of people it colours (each
  // coloured in its own shot): the bazaar, the mosque courtyard, a man on a west-bank street
  const ljudiGroups = [{ focus: [39.7, BANK + 1, 0], size: 3.8, view: { from: [46.4, BANK + 2.6, -0.3], to: [45.4, BANK + 2.25, -0.2], look: [39.4, BANK + 0.95, 0] } }, { focus: [31.7, BANK + 1, -31.9], size: 5.2, view: { from: [33, BANK + 3, -20.8], to: [33.2, BANK + 2.5, -22.2], look: [32.05, BANK + 0.8, -32.2] } }, { focus: [-39.5, BANK + 1, 7], size: 1.6 }];
  orb('ljudi', [-7.5, deckY(-7.5) + 1.2, 0.7], 3, ['people'], 'combo', deckY(-7.5) + 2.3, { near: { p: [-7.5, deckY(-7.5) + 0.6, -0.4], r: 3.2 }, groups: ljudiGroups,
    view: { from: [-3.2, deckY(-3.2) + 1.7, -1.45], to: [-3.7, deckY(-3.7) + 1.6, -1.45], look: [-7.6, deckY(-7.6) + 1.05, 0.8] } });      // (the first shot from the bridge deck at head height, so the people are seen, not only their heads)
  // each person of a later group starts colouring as that group's shot begins (the first shot lasts 4 s, the others 2.8 s)
  for (const p of people) if (p.tag === 'people') {
    const k = ljudiGroups.findIndex((gr) => Math.hypot(gr.focus[0] - p.x, gr.focus[2] - p.z) < gr.size + 1);
    if (k >= 0) p.paintAt = 4 + k * 2.8 - S.cutscene.paintDelay + 0.15;
  }
  orb('ljubav', [-28.25, BANK + 3, -5.2], 4.2, ['lovers'], 'close', BANK + 6.2, { near: { p: [-28.25, BANK + 0.6, -3], r: 3 }, at: new Vector3(-28.25, BANK + 6.4, -4.6), view: { from: [-20.3, BANK + 3.3, 1.6], to: [-20.9, BANK + 3.1, 0.9], look: [-28.1, BANK + 2.15, -5] } });      // (from the side: he holds up the flowers, she leans out of the window)


  // a sign in pixel letters (5 wide, 7 high, plus the mark over Š)
  const FONT = { S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'], K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'], A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'], I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'], C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'] };
  const sign = (text, y0, z, px, o) => {
    const chars = [...text], x0 = -(chars.length * 6 - 1) * px / 2;
    chars.forEach((ch, n) => {
      const rows = ch === 'Š' ? ['.#.#.', '..#..', ...FONT.S] : FONT[ch], top = rows.length;
      rows.forEach((row, r) => { for (let c = 0; c < 5; c++) if (row[c] === '#') { let e = c; while (row[e + 1] === '#') e++; box((e - c + 1) * px, px, 0.07, x0 + (n * 6 + (c + e + 1) / 2) * px, y0 + (top - 0.5 - r) * px, z, o); c = e; } });
    });
  };

  // ---------- the hospital on the clock tower square, with its garden in front ----------
  b.push(mat4(76.5, BANK, -15, -Math.PI / 2));
  b.object(() => {
    const H = { tag: 'hospital', orb: 'bolnica' }, T = { tag: 'hospital', solid: false }, W = 12, D = 7.5, Hh = 10.2, fz = D / 2 + 0.15;
    box(W, 1.2, D, 0, 0.6, 0, { ...H, col: '#c4beb4', bleed: '#a29c94', pat: PAT.blocks, ps: 0.55, pool: 1 });
    box(W + 0.3, Hh - 1.2, D + 0.3, 0, 1.2 + (Hh - 1.2) / 2, 0, { ...H, col: '#f6f3ec', bleed: '#d3dde0', pool: 1 });
    box(W + 0.9, 0.5, D + 0.9, 0, Hh + 0.25, 0, { ...H, col: '#7fb3b0', bleed: '#5d9794' });
    for (let fl = 0; fl < 3; fl++) for (let i = 0; i < 4; i++) {
      const mid = i === 1 || i === 2, px = -4.2 + i * 2.8, py = 2.5 + fl * 2.75;
      if (fl === 0 && mid) continue; if (fl === 2 && mid) continue;
      box(1.5, 1.5, 0.1, px, py, fz + 0.02, { ...T, col: '#7fb0c9', bleed: '#4f86a3', pool: 1 }); box(1.7, 0.14, 0.2, px, py - 0.82, fz + 0.08, { ...T, col: '#7fb3b0', bleed: '#5d9794' });
    }
    for (const sx of [-1, 1]) for (let fl = 0; fl < 3; fl++) box(1.3, 1.4, 0.1, sx * (W / 2 + 0.17), 2.5 + fl * 2.75, 0, { ...T, col: '#7fb0c9', bleed: '#4f86a3' }, sx * Math.PI / 2);
    box(2.4, 2.5, 0.14, 0, 1.25, fz + 0.03, { ...T, col: '#a9d0d6', bleed: '#6fa6b3', pool: 1 });
    box(3.6, 0.3, 1.7, 0, 0.15, fz + 0.85, { ...H, col: '#c4beb4', bleed: '#a29c94' });
    box(3.9, 0.14, 1.6, 0, 2.95, fz + 0.75, { ...H, col: '#7fb3b0', bleed: '#5d9794' });
    box(6.6, 1.25, 0.14, 0, 3.72, fz + 0.1, { ...T, col: '#2f6f73', bleed: '#235357' });      // (between the canopy and the window sills)
    { const pts = [[-2.9, 0], [-1.5, 0], [-1.15, 0.28], [-0.75, -0.38], [-0.3, 0.46], [0.1, -0.22], [0.4, 0], [1.2, 0], [1.5, 0.2], [1.8, 0], [2.9, 0]];   // a heartbeat line
      for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]; box(Math.hypot(x2 - x1, y2 - y1) + 0.07, 0.09, 0.07, (x1 + x2) / 2, 3.72 + (y1 + y2) / 2, fz + 0.2, { ...T, col: '#f8f4e6', bleed: '#e6efe9', ink: false, hatch: 0 }, 0, 0, Math.atan2(y2 - y1, x2 - x1)); } }
    // the red cross
    A(CYL12, 0, 8, fz + 0.06, { ...T, col: '#ffffff', bleed: '#e9eef0', edge: 40 }, 0, Math.PI / 2, 0, [1.25, 0.1, 1.25]);
    box(1.55, 0.5, 0.08, 0, 8, fz + 0.14, { ...T, col: '#d2302c', bleed: '#a82420', ink: false }); box(0.5, 1.55, 0.08, 0, 8, fz + 0.15, { ...T, col: '#d2302c', bleed: '#a82420', ink: false });
  });
  b.pop();
  orb('bolnica', [76.5, BANK + 5.5, -15], 9, ['hospital'], 'close', BANK + 10.8, { front: -Math.PI / 2 });
  b.object(() => {       // bašta: beds of flowers and vegetables behind a low hedge, a path to the door
    const Gd = { tag: 'garden', orb: 'basta' }, N = { tag: 'garden', solid: false };
    slab(67.34, 72.46, -20.96, -9.04, { ...Gd, col: '#9cc06c', bleed: '#7fa855', pat: PAT.grass }, BANK + 0.09, 0.06);
    slab(67.3, 72.5, -15.9, -14.1, { ...N, col: '#e6dfd0', bleed: '#cbc2ad', pat: PAT.cobble, ps: 1.5 }, BANK + 0.13, 0.03);
    for (const [x0, x1, z0, z1] of [[67.3, 72.5, -21, -20.6], [67.3, 72.5, -9.4, -9], [67.3, 67.7, -21, -16.4], [67.3, 67.7, -13.6, -9]]) slab(x0, x1, z0, z1, { ...N, solid: true, col: '#4f8a4a', bleed: '#3a6f3c', hatch: 1 }, BANK + 0.4, 0.6);
    for (const [bx, bz, kind] of [[69.1, -18.9, 0], [71.2, -18.9, 1], [69.1, -17.2, 2], [71.2, -17.2, 0], [69.1, -12.8, 1], [71.2, -12.8, 0], [69.1, -11.1, 0], [71.2, -11.1, 2]]) {
      box(1.6, 0.22, 1.2, bx, BANK + 0.2, bz, { ...N, col: '#8a5f3c', bleed: '#6a452a' }); b.block(BOX, mat4(bx, BANK + 0.45, bz, 0, 0, 0, [1.6, 0.7, 1.2]), { orb: 'basta' });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const px = bx - 0.6 + i * 0.4, pz = bz - 0.4 + j * 0.4;
        if (kind === 0) { const col = FLOWERS[Math.floor(R2() * FLOWERS.length)], turn = R2() * 6; A(ICO0, px, BANK + 0.38, pz, { ...N, col: '#6f9f45', bleed: '#4f8238', hull: true, hatch: 0.5 }, turn, 0, 0, [0.17, 0.13, 0.17]); bloom(px, BANK + 0.54, pz, col, turn, 0.32, 0.5, -Math.PI / 2, 'garden'); }
        else if (kind === 1) A(ICO, px, BANK + 0.42, pz, { ...N, col: '#7fbf5a', bleed: '#5a9a44', hull: true }, R2() * 6, 0, 0, [0.17, 0.13, 0.17]);     // cabbages
        else { A(CYL, px, BANK + 0.6, pz, { ...N, col: '#6f9f45', ink: false }, 0, 0, 0, [0.02, 0.6, 0.02]); A(ICO0, px, BANK + 0.82, pz, { ...N, col: '#d2302c', bleed: '#a82420', hull: true, hatch: 0 }, 0, 0, 0, 0.09); }   // tomatoes
      }
    }
  });
  tag('garden').hullWidth = 1.2;
  orb('basta', [70, BANK + 0.5, -17.6], 5, ['garden'], 'close', BANK + 1, { near: { p: [70.1, BANK + 0.6, -15], r: 2.4 }, view: { from: [62.8, BANK + 6, -4.8], to: [63.2, BANK + 5.7, -5.6], look: [70, BANK + 0.4, -15] } });      // (from the square, near enough to tell the flowers from the cabbages and the tomatoes)

  // ---------- the school, facing the pitch and the playground ----------
  b.push(mat4(42, BANK, 89.2, Math.PI));
  b.object(() => {
    const H = { tag: 'school', orb: 'skola' }, T = { tag: 'school', solid: false }, W = 15, D = 6.5, Hh = 7.4, fz = D / 2 + 0.15;
    box(W, 1, D, 0, 0.5, 0, { ...H, col: '#bcafa2', bleed: '#978a7c', pat: PAT.blocks, ps: 0.55, pool: 1 });
    box(W + 0.3, Hh - 1, D + 0.3, 0, 1 + (Hh - 1) / 2, 0, { ...H, col: '#f4dc9a', bleed: '#e6bf6c', pool: 1 });
    A(roofGeo(D + 1.5, W + 1.5, 2.4, W - D + 1), 0, Hh, 0, { ...H, tag: 'roof', col: TILES[1][0], bleed: TILES[1][1], pat: PAT.roof, ps: 1.5 }, Math.PI / 2);
    for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 6; i++) {
      const px = -6.25 + i * 2.5, py = 2.5 + fl * 3; if (i === 2 || i === 3) continue;
      box(1.7, 1.8, 0.1, px, py, fz + 0.02, { ...T, col: '#7fb0c9', bleed: '#4f86a3', pool: 1 });
      box(1.9, 0.12, 0.16, px, py, fz + 0.07, { ...T, col: '#fbf7ec', ink: false }); box(0.12, 1.8, 0.16, px, py, fz + 0.07, { ...T, col: '#fbf7ec', ink: false }); box(2, 0.14, 0.24, px, py - 0.97, fz + 0.1, { ...T, col: '#fbf7ec', bleed: '#d9d2c2' });
    }
    box(2.6, 2.7, 0.14, 0, 1.35, fz + 0.03, { ...T, col: '#3f6f5a', bleed: '#2c5040', pat: PAT.planks, ps: 2.2, pool: 1 });
    for (const st of [0, 1]) box(4.2 - st * 0.8, 0.25, 1.6 - st * 0.6, 0, 0.125 + st * 0.25, fz + 0.8 - st * 0.3, { ...H, col: '#c4beb4', bleed: '#a29c94' });
    A(roofGeo(4.2, 1.6, 0.9, 1.6, true), 0, 4.05, fz + 0.7, { ...H, tag: 'roof', col: TILES[1][0], bleed: TILES[1][1], pat: PAT.roof, ps: 1.5 }, 0);
    A(triGeo([-1.95, 0, 0], [1.95, 0, 0], [0, 0.84, 0]), 0, 4.05, fz + 1.45, { ...H, col: '#fbf7ec', bleed: '#d9d2c2' });      // the canopy's front gable, white like its columns
    for (const sx of [-1.9, 1.9]) A(CYL, sx, 2.05, fz + 1.35, { ...H, col: '#fbf7ec', bleed: '#d9d2c2', edge: 50 }, 0, 0, 0, [0.11, 4.1, 0.11]);
    box(5.4, 1.5, 0.14, 0, 5.75, fz + 0.1, { ...T, col: '#34495a', bleed: '#25333f' });
    sign('ABC', 5.3, fz + 0.2, 0.13, { ...T, col: '#f8ecc6', bleed: '#f2d98a', ink: false, hatch: 0 });
    // a bell under a little roof on the ridge
    box(1, 1.1, 1, 0, Hh + 2.6, 0, { ...T, solid: true, col: '#f4dc9a', bleed: '#e6bf6c' }); A(CONE4, 0, Hh + 3.6, 0, { ...T, tag: 'roof', col: TILES[1][0], bleed: TILES[1][1] }, Math.PI / 4, 0, 0, [1, 0.9, 1]);
    A(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, Hh + 2.45, 0.56, { ...T, col: '#c69a3a', bleed: '#a07a25', hull: true }, 0, 0, 0, 0.26);
  });
  b.pop();
  tag('school').hullWidth = 1.3;
  orb('skola', [42, BANK + 4.5, 89.2], 10, ['school'], 'close', BANK + 10, { front: Math.PI });
  const flag = { x: 35.6, y: BANK, z: 84.6, h: 7.2 };
  orb('zastava', [flag.x + 1.0, BANK + flag.h - 0.75, flag.z], 2.2, ['flag'], 'close', BANK + flag.h + 0.2, { near: { p: [flag.x + 0.8, BANK + 0.5, flag.z - 0.6], r: 2.2 }, at: new Vector3(flag.x + 1, BANK + flag.h + 1.6, flag.z), view: { from: [38.4, BANK + 7.3, 77.6], to: [37.4, BANK + 7.1, 79.4], look: [36.5, BANK + 6.0, 84.6] } });      // (from the street, so the cloth is seen, not its edge)

  // ---------- the ice cream cart on the west square ----------
  b.push(mat4(-47.3, BANK + 0.12, 15.7, 0.4));
  b.object(() => {
    const I = { tag: 'icecream' }, N = { tag: 'icecream' };
    box(1.7, 0.9, 0.95, 0, 0.85, 0, { ...I, col: '#f6efe2', bleed: '#f3b7c6', pool: 1 }); box(1.84, 0.1, 1.08, 0, 1.34, 0, { ...I, col: '#e58aa5', bleed: '#c96a88' });
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.52, 0.52]) A(CYL12, sx, 0.38, sz, { ...N, col: '#4a4a48', bleed: '#2f2f2e', edge: 40 }, 0, Math.PI / 2, 0, [0.38, 0.08, 0.38]);
    A(CYL, -0.62, 2.25, 0, { ...N, col: '#6a4a30', edge: 50 }, 0, 0, 0, [0.04, 1.75, 0.04]);
    A(CONE8, -0.62, 3.3, 0, { ...I, col: '#f08fb0', bleed: '#f6f0e6', edge: 20 }, 0, 0, 0, [1.55, 0.6, 1.55]);
    [['#f6e3b0', 0.15], ['#f08fb0', 0.5], ['#8a5a34', -0.2]].forEach(([c, x]) => { A(CONE8, x, 1.52, 0.15, { ...N, col: '#d9a25a', bleed: '#b97f3a', ink: false }, 0, Math.PI, 0, [0.075, 0.24, 0.075]); A(ICO, x, 1.69, 0.15, { ...N, col: c, hull: true, hatch: 0 }, 0, 0, 0, 0.1); });
  });
  b.pop();
  tag('icecream').hullWidth = 1.3;
  orb('sladoled', [-46.8, BANK + 1.3, 15], 2.8, ['icecream'], 'close', BANK + 1.6, { near: { p: [-45.5, BANK + 0.6, 13.2], r: 3 }, at: new Vector3(-47.3, BANK + 2.6, 16.9), view: { from: [-47.6, BANK + 2.35, 11.1], to: [-47.5, BANK + 2.25, 11.4], look: [-46.8, BANK + 1.5, 14.9] } });      // (the one in her hand and the three on the cart)
  orb('jesti', [-46.3, BANK + 1.3, 14.2], 2.4, ['eat'], 'close', BANK + 2.2, { requires: ['sladoled'], also: ['icecream'], near: { p: [-45.5, BANK + 0.6, 13.2], r: 3 }, view: { from: [-49.5, BANK + 2.4, 10.6], to: [-49.0, BANK + 2.2, 11.1], look: [-46.2, BANK + 1.12, 14.2] } });

  // ---------- the mosque courtyard: a paved path from the gate to the door ----------
  const YARD = { tag: 'yard', col: '#ece6d8', bleed: '#cdc8bc', pat: PAT.cobble, ps: 1.4, orb: 'dvoriste' };
  slab(26, 28, -36.9, -32.6, YARD, BANK + 0.09, 0.06); slab(26, 37.4, -32.6, -30.6, YARD, BANK + 0.09, 0.06);
  tag('yard').mode = 'one'; tag('yard').radius = 26;
  slab(17.6, 37, -52.4, -21.6, { tag: 'yard', col: '#93b867', bleed: '#7aa255', pat: PAT.grass, orb: 'dvoriste' }, BANK + 0.03, 0.06);
  orb('dvoriste', [27.5, BANK + 1, -37], 17, ['yard'], 'close', BANK + 1, { near: { p: [31, BANK + 0.6, -31.6], r: 3 }, at: new Vector3(31.5, BANK + 3, -31.6) });

  // ---------- a small football pitch and a playground on the southern green ----------
  b.object(() => {
    const Pt = { tag: 'pitch', orb: 'teren' }, Ln = { tag: 'pitch', col: '#f8f4ea', solid: false, ink: false, hatch: 0 };
    slab(22, 40, 70, 82, { ...Pt, col: '#7cb35c', bleed: '#5d9a4c', pat: PAT.grass }, BANK + 0.09, 0.06);
    for (const [x0, x1, z0, z1] of [[22.3, 39.7, 70.3, 70.44], [22.3, 39.7, 81.56, 81.7], [22.3, 22.44, 70.3, 81.7], [39.56, 39.7, 70.3, 81.7], [30.93, 31.07, 70.3, 81.7], [22.44, 24.6, 73.6, 73.74], [22.44, 24.6, 78.26, 78.4], [24.46, 24.6, 73.6, 78.4],
      [37.4, 39.56, 73.6, 73.74], [37.4, 39.56, 78.26, 78.4], [37.4, 37.54, 73.6, 78.4]]) slab(x0, x1, z0, z1, Ln, BANK + 0.128, 0.012);
    A(new THREE.RingGeometry(1.5, 1.64, 28).rotateX(-Math.PI / 2), 31, BANK + 0.135, 76, Ln);
    for (const gx of [22.37, 39.63]) {
      const Gl = { tag: 'pitch', col: '#f6f1e6', bleed: '#d9d2c2', edge: 50 };
      for (const gz of [74.6, 77.4]) A(CYL, gx, BANK + 0.85, gz, Gl, 0, 0, 0, [0.06, 1.5, 0.06]);
      A(CYL, gx, BANK + 1.6, 76, Gl, 0, Math.PI / 2, 0, [0.06, 2.92, 0.06]);
      const sg = Math.sign(gx - 31), Nt = { tag: 'pitch', col: '#fbf8ef', bleed: '#cfd6d8', pat: PAT.cobble, ps: 5, hatch: 0.6 };
      box(0.05, 1.62, 2.8, gx + sg * 0.33, BANK + 0.82, 76, { ...Nt, wall: true }, 0, 0, sg * 0.42);                    // from the bar back down to the ground
      for (const gz of [74.6, 77.4]) A(triGeo([0, 0, 0], [0, 1.5, 0], [sg * 0.66, 0, 0]), gx, BANK + 0.1, gz, { ...Nt, wall: true });   // the side nets
      box(0.06, 0.06, 2.8, gx + sg * 0.66, BANK + 0.13, 76, { ...Gl, edge: undefined });
      b.block(BOX, mat4(gx + sg * 0.3, BANK + 0.85, 76, 0, 0, 0, [0.8, 1.7, 3]), { wall: true });
    }
  });
  orb('lopta', [31.2, BANK + 0.3, 76.2], 1.6, ['ball'], 'close', BANK + 0.5, { near: { p: [31.2, BANK + 0.4, 77.2], r: 2.6 }, at: new Vector3(31.2, BANK + 1.5, 76.2) });
  orb('teren', [31, BANK + 0.4, 76], 10, ['pitch'], 'close', BANK + 1, { at: new Vector3(36.5, BANK + 3.2, 79.5) });
  b.object(() => {
    const Sd = { tag: 'slide', orb: 'tobogan' }, Pk = { tag: 'park', orb: 'igraliste' };
    slab(49.5, 61.5, 67, 78, { ...Pk, col: '#ecdcab', bleed: '#d9bf82' }, BANK + 0.09, 0.06);
    b.push(mat4(SL.x, SL.y, SL.z));
    box(1.3, 0.12, 1.2, 0, 1.9, 0, { ...Sd, col: '#e9b83a', bleed: '#c9942a' });
    for (const [lx, lz] of [[-0.58, -0.52], [-0.58, 0.52], [0.58, -0.52], [0.58, 0.52]]) A(CYL, lx, 1.4, lz, { ...Sd, col: '#3f6f9a', bleed: '#2f5578', edge: 50 }, 0, 0, 0, [0.06, 2.8, 0.06]);
    for (const lz of [-0.56, 0.56]) box(1.3, 0.07, 0.07, 0, 2.75, lz, { ...Sd, col: '#3f6f9a' });
    box(5.25, 0.08, 0.9, -3.1, 0.985, 0, { ...Sd, col: '#d9453a', bleed: '#b3352d' }, 0, 0, 0.357);
    for (const lz of [-0.47, 0.47]) box(5.25, 0.34, 0.07, -3.1, 1.145, lz, { ...Sd, col: '#b3352d' }, 0, 0, 0.357);
    for (const lz of [-0.4, 0.4]) box(0.08, 2.15, 0.08, 1.12, 0.95, lz, { ...Sd, col: '#3f6f9a' }, 0, 0, 0.44);
    for (let i = 0; i < 5; i++) box(0.07, 0.07, 0.8, 1.52 - i * 0.18, 0.3 + i * 0.37, 0, { ...Sd, col: '#e9b83a' });
    b.pop();
    // a sandpit beside it
    box(3.4, 0.25, 3.4, 52.2, BANK + 0.2, 69.6, { ...Pk, col: '#b9683e', bleed: '#96502e', pat: PAT.planks, ps: 1 }); box(3.0, 0.1, 3.0, 52.2, BANK + 0.31, 69.6, { tag: 'park', col: '#f3e3ae', bleed: '#e0c98a', solid: false, ink: false });
    // a swing, and a low fence along two sides
    const Sw = { tag: 'swing', solid: false, col: '#4f8068', bleed: '#3a6350', edge: 50 };
    for (const sx of [-1.5, 1.5]) for (const sz of [-0.7, 0.7]) A(CYL, 52.6 + sx, BANK + 1.3, 76.4 + sz * 0.5, Sw, 0, -sz * 0.5, 0, [0.06, 2.7, 0.06]);
    A(CYL, 52.6, BANK + 2.5, 76.4, Sw, 0, 0, Math.PI / 2, [0.06, 3.2, 0.06]);
    for (const dx of [-0.22, 0.22]) A(CYL, 52 + dx, BANK + 1.55, 76.4, { ...Sw, col: '#5a4a40', ink: false }, 0, 0, 0, [0.012, 1.9, 0.012]);
    box(0.55, 0.06, 0.24, 52, BANK + 0.6, 76.4, { ...Sw, col: '#d9453a', bleed: '#b3352d' });
    b.block(BOX, mat4(52.6, BANK + 1.35, 76.4, 0, 0, 0, [3.4, 2.7, 2.3]), { wall: true });
    for (let i = 0; i < 13; i++) box(0.1, 0.7, 0.1, 49.7 + i * 0.98, BANK + 0.45, 77.8, { tag: 'park', solid: false, col: '#f6f1e6', bleed: '#d9d2c2' });
    box(11.9, 0.08, 0.06, 55.55, BANK + 0.62, 77.8, { tag: 'park', solid: false, col: '#f6f1e6', bleed: '#d9d2c2' }); b.block(BOX, mat4(55.55, BANK + 0.45, 77.8, 0, 0, 0, [11.9, 0.8, 0.25]), { wall: true });
  });
  orb('tobogan', [55, BANK + 1.3, 72.5], 4.5, ['slide'], 'close', BANK + 3);
  orb('ljuljacka', [52.6, BANK + 1.4, 76.4], 3.2, ['swing'], 'close', BANK + 2.6, { near: { p: [52.6, BANK + 0.6, 74.6], r: 2.2 }, view: { from: [50.2, BANK + 2.4, 71.4], to: [50.5, BANK + 2.2, 71.9], look: [52.6, BANK + 1.2, 76.4] } });
  orb('igraliste', [55.5, BANK + 0.5, 72.5], 9, ['park'], 'close', BANK + 1, { also: ['slide', 'swing'], at: new Vector3(52.2, BANK + 2.7, 69.6), view: { from: [43.6, BANK + 7.9, 60.1], to: [44.2, BANK + 7.5, 61], look: [55, BANK, 72.2] } });
  orb('djeca', [56.4, BANK + 1.2, 74.0], 4.6, ['kids'], 'combo', BANK + 1.7, { also: ['slide', 'swing'], near: { p: [59.8, BANK + 0.6, 71.2], r: 3.2 }, at: new Vector3(59.2, BANK + 3.6, 71.8), view: { from: [50.6, BANK + 2.4, 69.6], to: [51, BANK + 2.3, 69.9], look: [57.6, BANK + 1.25, 71.6] }, second: { view: { from: [40, BANK + 2.9, 69], to: [38.4, BANK + 2.3, 70.2], look: [30.3, BANK + 0.75, 75.2] } } });      // first the slide and the swing, then a close look at the football

  // the kayak on the river: it floats low in the water and the bird can land on it (the paddler is built in people.js)
  b.object(() => {
    A(ICO2, -3, 0.07, -34, { tag: 'kayak', col: '#e8b62e', bleed: '#d0851e', hull: true, orb: 'kajak' }, 0, 0, 0, [0.42, 0.27, 2.3]);
    A(new THREE.TorusGeometry(0.31, 0.05, 6, 14).rotateX(Math.PI / 2), -3, 0.33, -34.05, { tag: 'kayak', orb: 'kajak', col: '#3a3632', bleed: '#22201e', edge: 60 });
    for (const dz of [-1.3, 1.3]) box(0.5, 0.03, 0.12, -3, 0.31, -34 + dz, { tag: 'kayak', col: '#b8452c', solid: false, ink: false });
  });
  tag('kayak').hullWidth = 1.4;
  orb('kajak', [-3, 0.4, -34], 3, ['kayak'], 'close', 0.5, { also: ['river'], near: { p: [-3, 0.4, -34], r: 3.4 }, at: new Vector3(-3, 1.7, -32.2), view: { from: [1.6, 2.4, -30.4], to: [1.9, 2.3, -30.9], look: [-3, 0.25, -34] } });      // (near, from its side: how long and slim it is, the round seat)
  orb('veslati', [-3, 0.9, -34], 2.6, ['row'], 'close', 1.7, { requires: ['kajak'], also: ['kayak', 'river'], near: { p: [-3, 0.4, -34], r: 3.4 } });


  // ---------- a café on the west square: two tables, chairs, Bosnian coffee ----------
  const G0 = BANK + 0.12;
  const chair = (cx, cz, ry, tg, id) => { b.push(mat4(cx, G0, cz, ry)); b.object(() => {
    const Ch = { tag: tg, col: '#8a5a34', bleed: '#5f4028', orb: id };
    box(0.44, 0.05, 0.44, 0, 0.46, 0, { ...Ch, pat: PAT.planks, ps: 6 }); box(0.44, 0.5, 0.04, 0, 0.76, -0.2, { ...Ch, pat: PAT.planks, ps: 6 });
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) box(0.04, 0.46, 0.04, lx, 0.23, lz, { ...Ch, solid: false, ink: false });
  }); b.pop(); };
  // first table: the coffee drinker's (piti colours it with his coffee things). Second table: the quarrel's. stolice colours all four chairs.
  for (const [tx, tz, tt, tc, tid, cid] of [[-57.6, 8.2, 'coffee', 'chair', 'piti', 'stolice'], [-57.6, 12.2, 'argue', 'chair', 'svadjanje', 'stolice']]) {
    b.object(() => {
      const Tb = { tag: tt, col: '#f3ecdc', bleed: '#d9cfb8', orb: tid, edge: 40 };
      A(CYL12, tx, G0 + 0.74, tz, Tb, 0, 0, 0, [0.5, 0.06, 0.5]); A(CYL, tx, G0 + 0.37, tz, { ...Tb, col: '#4a4a48', bleed: '#2f2f2e', edge: 50 }, 0, 0, 0, [0.05, 0.74, 0.05]); A(CYL12, tx, G0 + 0.03, tz, { ...Tb, col: '#4a4a48', solid: false }, 0, 0, 0, [0.26, 0.05, 0.26]);
    });
    chair(tx - 0.85, tz, Math.PI / 2, tc, cid); chair(tx + 0.85, tz, -Math.PI / 2, tc, cid);
  }
  b.object(() => {      // on the first table: a džezva and a small cup
    const K = { tag: 'coffee', edge: 50 }, y = G0 + 0.77;
    // (the pot is of dark copper, wide below, with a narrow neck and a lip, on a small tray of pale brass: both in one copper were a plate of food)
    A(new THREE.LatheGeometry([[0, 0], [0.92, 0], [1, 0.1], [0.94, 0.34], [0.62, 0.72], [0.6, 0.8], [0.76, 1], [0.66, 1], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 14), -57.46, y + 0.014, 8.1, { ...K, col: '#a5411f', bleed: '#6a2410', hull: true }, 0, 0, 0, [0.088, 0.2, 0.088]); A(CYL, -57.335, y + 0.225, 8.1, { ...K, col: '#4a2f1c', bleed: '#2c1a0e' }, 0, 0, -1.05, [0.012, 0.2, 0.012]);
    A(CYL12, -57.96, y + 0.008, 8.07, { ...K, col: '#f8f4ea', bleed: '#d9d2c2' }, 0, 0, 0, [0.1, 0.012, 0.1]);     // the saucer; the cup itself is in the guest's hand (people.js)
    A(CYL12, -57.46, y + 0.006, 8.13, { ...K, col: '#ead9a6', bleed: '#bfa566' }, 0, 0, 0, [0.21, 0.012, 0.21]);    // the brass tray
  });
  orb('piti', [-58.1, G0 + 0.9, 8.2], 2.2, ['drink', 'coffee'], 'close', G0 + 1.6, { near: { p: [-58.5, BANK + 0.6, 6.7], r: 1.9 }, view: { from: [-55.98, G0 + 1.5, 11.5], to: [-55.6, G0 + 1.52, 11.28], look: [-58.05, G0 + 1.0, 8.2] } });      // (from the side where his hand does not hide the cup)
  orb('stolice', [-56.75, G0 + 0.5, 8.2], 1.5, ['chair'], 'close', G0 + 1, { near: { p: [-56.3, BANK + 0.6, 8.9], r: 1.7 }, at: new Vector3(-56.75, G0 + 1.9, 8.2), view: { from: [-54, BANK + 2, 5], to: [-54.3, BANK + 1.9, 5.3], look: [-57.3, BANK + 0.65, 9.4] } });      // (near: the empty chair in front, the other three behind it)

  orb('svadjanje', [-57.6, G0 + 0.8, 12.2], 2.2, ['argue'], 'close', G0 + 1.7, { near: { p: [-57.6, BANK + 0.6, 13.8], r: 2.2 } });

  // ---------- the road along the eastern edge: a parked car, a bus at its stop ----------
  tag('road').mode = 'one'; tag('road').radius = 130;
  slab(83, 90, -66, 46, { tag: 'road', col: '#8d8e92', bleed: '#74767b', orb: 'cesta' }, BANK + 0.08, 0.06);
  for (let z = -64; z < 44; z += 6) slab(86.42, 86.58, z, z + 2.6, { tag: 'road', col: '#f2efe6', solid: false, ink: false, hatch: 0 }, BANK + 0.116, 0.012);
  slab(81.4, 83, 6, 19, { tag: 'stop', col: '#d3d1ca', bleed: '#b3b9bb', pat: PAT.blocks, ps: 0.5 }, BANK + 0.1, 0.1);
  const wheel = (o, x, y, z, r = 0.34) => A(CYL12, x, y, z, { ...o, col: '#3a3632', bleed: '#22201e', edge: 40 }, 0, 0, Math.PI / 2, [r, 0.2, r]);
  b.push(mat4(84.5, BANK + 0.14, -30, 0));
  b.object(() => {
    const Cr = { tag: 'car', orb: 'auto' }, N = { tag: 'car', solid: false }; later.car = { M: b.M, cur: b.cur };
    box(1.7, 0.6, 4, 0, 0.62, 0, { ...Cr, col: '#d2402f', bleed: '#a82f24', pool: 1 }); box(1.5, 0.55, 2.1, 0, 1.18, -0.2, { ...Cr, col: '#d2402f', bleed: '#a82f24' });
    for (const sx of [-1, 1]) box(0.04, 0.36, 1.7, sx * 0.76, 1.2, -0.2, { ...N, col: '#7fb0c9', bleed: '#4f86a3', ink: false });
    box(1.3, 0.36, 0.04, 0, 1.2, 0.86, { ...N, col: '#7fb0c9', bleed: '#4f86a3', ink: false }); box(1.3, 0.36, 0.04, 0, 1.2, -1.26, { ...N, col: '#7fb0c9', bleed: '#4f86a3', ink: false });
    for (const sx of [-0.55, 0.55]) { box(0.3, 0.14, 0.04, sx, 0.72, 2.01, { ...N, col: '#f8ecc6', ink: false, hatch: 0 }); box(0.3, 0.12, 0.04, sx, 0.72, -2.01, { ...N, col: '#8f2420', ink: false, hatch: 0 }); }
    for (const sx of [-0.86, 0.86]) for (const sz of [-1.25, 1.3]) wheel({ tag: 'car' }, sx, 0.34, sz);
  });
  b.pop();
  orb('auto', [84.5, BANK + 0.9, -30], 3.2, ['car'], 'close', BANK + 1.6, { front: 0.4 });
  b.push(mat4(87.7, BANK + 0.14, 12.5, 0));
  b.object(() => {
    const Bs = { tag: 'bus', orb: 'autobus' }, N = { tag: 'bus', solid: false }; later.bus = { M: b.M, cur: b.cur };
    box(2.4, 2.4, 8.4, 0, 1.6, 0, { ...Bs, col: '#f2c230', bleed: '#d9a625', pool: 1 }); box(2.44, 0.35, 8.44, 0, 0.95, 0, { ...N, col: '#3f6f9a', bleed: '#2f5578', ink: false });
    for (const sx of [-1, 1]) for (let i = 0; i < (sx < 0 ? 4 : 5); i++) box(0.04, 0.8, 1.2, sx * 1.21, 2.1, -3.1 + i * 1.5, { ...N, col: '#7fb0c9', bleed: '#4f86a3' });
    box(2, 0.9, 0.04, 0, 2.05, 4.21, { ...N, col: '#7fb0c9', bleed: '#4f86a3' }); box(0.04, 1.7, 0.9, -1.21, 1.35, 3.3, { ...N, col: '#34495a' });
    for (const sx of [-1.15, 1.15]) for (const sz of [-2.7, 2.8]) wheel({ tag: 'bus' }, sx, 0.45, sz, 0.45);
  });
  b.pop();
  orb('autobus', [87.7, BANK + 1.7, 12.5], 5.2, ['bus'], 'close', BANK + 2.9, { front: -Math.PI / 4, view: { from: [94.9, BANK + 4, 22.4], to: [94, BANK + 3.8, 23], look: [87.7, BANK + 1.5, 12.4] } });      // (from the road ahead of it: its windscreen, a row of windows, two wheels. From above and straight ahead it was a yellow box)
  b.object(() => {     // the shelter of the bus stop
    const St = { tag: 'stop', col: '#5d7b8a', bleed: '#456070', orb: 'stanica' };
    for (const dz of [-1.6, 1.6]) box(0.1, 2.3, 0.1, 81.9, BANK + 1.3, 12.5 + dz, St);
    box(1.5, 0.1, 3.8, 82.3, BANK + 2.45, 12.5, St); box(0.06, 1.5, 3.3, 81.85, BANK + 1.5, 12.5, { ...St, col: '#a9d0d6', bleed: '#7fb0c9', wall: true });
    box(0.4, 0.07, 2.2, 82.15, BANK + 0.65, 12.5, { ...St, col: '#8a5a34', bleed: '#5f4028' });
    box(0.07, 2.6, 0.07, 82.7, BANK + 1.4, 15.4, St); A(CYL12, 82.7, BANK + 2.8, 15.4, { ...St, col: '#3f6f9a', bleed: '#2f5578', edge: 40 }, 0, 0, Math.PI / 2, [0.35, 0.06, 0.35]);
  });
  orb('cekati', [82.7, BANK + 1.2, 10.4], 2.4, ['wait'], 'close', BANK + 2.1, { also: ['stop'], near: { p: [82.3, BANK + 0.6, 9.2], r: 2.4 }, view: { from: [86.9, BANK + 2.6, 6.4], to: [86.6, BANK + 2.4, 6.9], look: [82.6, BANK + 1.15, 11.2] } });      // (she looks out for the bus)
  orb('stanica', [82.3, BANK + 1.4, 12.5], 3, ['stop'], 'close', BANK + 2.5, { front: Math.PI / 2 });
  orb('cesta', [86.5, BANK + 0.1, -44], 9, ['road'], 'close', BANK + 0.4, { at: new Vector3(86.5, BANK + 2.6, -44), view: { from: [88.5, BANK + 12, -8], to: [87.2, BANK + 10.5, -13], look: [86.5, BANK, -48] } });      // (along the road, no roof or chimney in front)
  orb('semafor', [82.4, BANK + 3.4, -2], 1.8, ['light'], 'close', BANK + 4, { near: { p: [82.4, BANK + 0.3, -2], r: 2.2 }, at: new Vector3(81.2, BANK + 4.6, -2), view: { from: [79.2, BANK + 4, -8.2], to: [80.3, BANK + 3.6, -6.7], look: [82.3, BANK + 2.95, -2] } });      // (in front of the three lights) standing beside its post opens it (its head is hard to land on)

  // ---------- a well in the middle of the meadow where the horse and the sheep graze ----------
  b.object(() => {
    const wx = 51, wz = 48, W = { tag: 'well', orb: 'bunar' };
    A(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), wx, BANK + 0.45, wz, { ...W, col: '#bcafa2', bleed: '#978a7c', pat: PAT.blocks, ps: 0.6, edge: 40, twoSided: true }, 0, 0, 0, [0.95, 0.9, 0.95]);
    A(new THREE.TorusGeometry(0.95, 0.09, 6, 18).rotateX(Math.PI / 2), wx, BANK + 0.92, wz, { ...W, col: '#a89a8c', bleed: '#857868', edge: 60 });
    A(CYL12, wx, BANK + 0.6, wz, { ...W, col: '#2f5a66', bleed: '#22434d', wall: true, ink: false, hatch: 0 }, 0, 0, 0, [0.9, 0.02, 0.9]);   // dark water far down
    for (const sx of [-0.88, 0.88]) box(0.14, 2.1, 0.14, wx + sx, BANK + 1.05, wz, { ...W, col: '#7a5636', bleed: '#5f4028' });
    A(roofGeo(1.5, 2.3, 0.6, 2.3, true), wx, BANK + 2.1, wz, { ...W, col: TILES[3][0], bleed: TILES[3][1], pat: PAT.roof, ps: 1.5 }, Math.PI / 2);
    A(CYL, wx, BANK + 1.55, wz, { ...W, col: '#6a4a30', edge: 50 }, 0, 0, Math.PI / 2, [0.05, 1.76, 0.05]);
    box(0.05, 0.3, 0.05, wx + 1.0, BANK + 1.42, wz, { ...W, col: '#6a4a30' }); box(0.05, 0.05, 0.2, wx + 1.0, BANK + 1.28, wz + 0.08, { ...W, col: '#6a4a30' });
    A(CYL, wx, BANK + 1.36, wz, { tag: 'well', col: '#c9b48a', solid: false, ink: false }, 0, 0, 0, [0.012, 0.38, 0.012]);
    A(new THREE.CylinderGeometry(1, 0.8, 1, 10), wx, BANK + 1.07, wz, { ...W, col: '#8a6a4a', bleed: '#6a4a30', edge: 40 }, 0, 0, 0, [0.14, 0.2, 0.14]);
  });
  orb('bunar', [51, BANK + 1, 48], 2.6, ['well'], 'close', BANK + 2.7);

  // ---------- ograda: a low wooden fence around the meadow, with a gap for a gate on the town side ----------
  b.object(() => {
    const F = { tag: 'fence', col: '#9a7048', bleed: '#6f4c2c', orb: 'ograda', pat: PAT.planks, ps: 3 };
    const run = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.4)), ry = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i <= n; i++) { const u = i / n; box(0.13, 1.05, 0.13, x0 + (x1 - x0) * u, BANK + 0.53, z0 + (z1 - z0) * u, { ...F, pat: 0 }, ry); }
      for (const y of [0.45, 0.88]) box(0.06, 0.09, L, (x0 + x1) / 2, BANK + y, (z0 + z1) / 2, F, ry);
      b.block(BOX, mat4((x0 + x1) / 2, BANK + 0.885, (z0 + z1) / 2, ry, 0, 0, [0.26, 0.08, L]), { orb: 'ograda' });     // a perch along the top, flush with the top rail
    };
    const X0 = 40.3, X1 = 61.7, Z0 = 36.3, Z1 = 59.7;
    run(X0, Z0, X1, Z0); run(X1, Z0, X1, Z1); run(X1, Z1, X0, Z1); run(X0, Z1, X0, 49.6); run(X0, 46.4, X0, Z0);
  });
  orb('ograda', [40.3, BANK + 0.7, 41.4], 2.6, ['fence'], 'close', BANK + 1.4, { near: { p: [41.4, BANK + 0.5, 41.4], r: 2.2 } });

  // ---------- laundry on a line between two houses ----------
  b.object(() => {
    const lx = -49.4, Y = BANK + 3.1, z0 = -28.3, z1 = -34.45, zm = (z0 + z1) / 2, half = (z0 - z1) / 2, sag = 0.25;
    const yAt = (z) => Y - sag * (1 - ((z - zm) / half) ** 2);
    for (const [za, zb] of [[z0, zm], [zm, z1]]) {
      const ya = yAt(za), yb = yAt(zb), L = Math.hypot(zb - za, yb - ya);
      box(0.05, 0.05, L, lx, (ya + yb) / 2, (za + zb) / 2, { tag: 'laundry', col: '#e6dfd0', bleed: '#cbc2ad', orb: 'ves', ink: false }, 0, Math.atan2(ya - yb, za - zb));
    }
    for (const z of [z0, z1]) {      // a wooden T-post at each end
      box(0.12, Y - BANK + 0.15, 0.12, lx, (Y + BANK + 0.15) / 2, z, { tag: 'laundry', col: '#7a5636', bleed: '#5f4028', orb: 'ves' });
      box(0.6, 0.1, 0.1, lx, Y + 0.08, z, { tag: 'laundry', col: '#7a5636', bleed: '#5f4028', orb: 'ves' });
    }
    b.block(BOX, mat4(lx, Y + 0.02, zm, 0, 0, 0, [0.3, 0.06, Math.abs(z1 - z0) - 0.2]), { orb: 'ves' });     // easier to land on than the bare string
    const CL = ['#d2302c', '#f2c230', '#3f6f9a', '#f6f1e6', '#4f8068', '#e0567f', '#8a5a8a', '#f08fb0'];
    const items = [['shirt', 0.62], ['sock', 0.14], ['sock', 0.14], ['towel', 0.6], ['trousers', 0.5], ['shirt', 0.58], ['dress', 0.5], ['towel', 0.7]];      // (all of it fits between the two posts)
    let z = z0 - 0.3, n = 0;
    for (const [kind, wd] of items) {
      const zc = z - wd / 2, top = yAt(zc) - 0.02, col = CL[n++ % CL.length], C = { tag: 'laundry', col, bleed: col, solid: false, hatch: 0.6, sway: (v) => 0.08 * Math.max(0, Y - v.y) };
      if (kind === 'shirt') { box(0.03, 0.62, wd, lx, top - 0.31, zc, C); for (const s of [-1, 1]) box(0.03, 0.26, 0.2, lx, top - 0.13, zc + s * (wd / 2 + 0.08), C, 0, s * 0.5); }
      else if (kind === 'sock') box(0.03, 0.3, wd, lx, top - 0.15, zc, C);
      else if (kind === 'towel') box(0.03, 0.85, wd, lx, top - 0.42, zc, { ...C, pat: PAT.kilim, ps: 4 });
      else if (kind === 'trousers') for (const s of [-1, 1]) box(0.03, 0.8, wd * 0.42, lx, top - 0.4, zc + s * wd * 0.25, { ...C, col: '#3d5066', bleed: '#2d3d50' });
      else { box(0.03, 0.2, wd * 0.7, lx, top - 0.1, zc, C); A(triGeo([0, 0, -wd * 0.35], [0, 0, wd * 0.35], [0, -0.75, 0]).rotateY(0), lx, top - 0.2, zc, C); for (const s of [-1, 1]) A(triGeo([0, 0, -wd * 0.35], [0, -0.75, -wd * 0.55], [0, -0.75, 0]), lx, top - 0.2, zc, C, s > 0 ? 0 : Math.PI); }
      box(0.06, 0.08, 0.03, lx, top + 0.02, zc - wd * 0.3, { tag: 'laundry', col: '#b9834a', solid: false, ink: false }); box(0.06, 0.08, 0.03, lx, top + 0.02, zc + wd * 0.3, { tag: 'laundry', col: '#b9834a', solid: false, ink: false });
      z -= wd + 0.22;
    }
    b.block(BOX, mat4(lx, Y - 0.6, zm, 0, 0, 0, [0.12, 0.9, Math.abs(z1 - z0) - 0.3]), { wall: true });     // the clothes are an obstacle; the bird perches on the line above them
  });
  orb('ves', [-49.4, BANK + 2.6, -31.4], 4, ['laundry'], 'close', BANK + 3.4, { near: { p: [-49.4, BANK + 0.5, -31.4], r: 3.2 }, view: { from: [-54.3, BANK + 3.2, -33.6], to: [-54.0, BANK + 2.95, -32.9], look: [-49.4, BANK + 2.15, -31.4] } });      // (from the yard: the street lamp stands behind the line, not in front of it)

  // ---------- the rock the bird starts on ----------
  A(DODE, -19.5, BANK + 0.45, 47, { tag: 'rock', col: BOULDERS[1][0], bleed: BOULDERS[1][1] }, 0.4, 0, 0, [1.4, 0.8, 1.2]);

  // the boat's floor and its oars, laid on the benches (last, so that every piece before keeps its number: Builder.add)
  A(boatGeo, -3.75, 0.03, 15.2, { tag: 'boat', col: '#a87a4a', bleed: '#6b4526', pat: PAT.planks, ps: 2, orb: 'camac', edge: 40, hull: false }, Math.PI / 2, 0, 0, [0.94, 0.32, 0.86]);
  b.push(mat4(-3.75, 0, 15.2, Math.PI / 2)); for (const s of [-1, 1]) { box(2.3, 0.05, 0.05, 0.1, 0.58, s * 0.26, { tag: 'boat', col: '#d9b27a', bleed: '#a8844c', solid: false }); box(0.6, 0.04, 0.19, -1.2, 0.58, s * 0.26, { tag: 'boat', col: '#d9b27a', bleed: '#a8844c', solid: false }); } b.pop();

  // the coffee in the pot is hot (of blue-grey: white steam is not to be seen on white paper)
  A(STEAM, -57.46, G0 + 1.19, 8.1, { tag: 'coffee', col: '#c3d3df', bleed: '#7f97ab', hatch: 0, ink: false, solid: false, shadow: false, sway: 0.03 }, 0.7, 0, 0, [0.17, 0.36, 0.13]);

  // added to things built long before, as pieces of theirs (they colour with them and at the same moment), but last of all, so that every piece before keeps its number
  const add2 = (at, geo, m, o) => { const M = b.M, cur = b.cur; b.M = at.M; b.cur = at.cur; b.add(geo, m, o); b.M = M; b.cur = cur; };
  for (const dr of doors) add2(dr, DOOR_TRIM, mat4(dr.dx, 0, dr.z), { tag: 'door', wall: true, edge: 50, hull: false, jitter: 0.012 });      // every door: its frame, hinges and knob
  add2(later.bus, BUS_LAMPS, mat4(0, 0, 0), { tag: 'bus', solid: false, ink: false, hatch: 0 });
  for (const w of panes) add2(w, w.big ? PANES.big : PANES.small, mat4(0, 0, 0), { tag: 'window', solid: false, ink: false });      // every shut window: its frame and bars
  for (const f of flues) add2(f, BOX, mat4(f.cx, f.cy + 2.035, f.cz, 0, 0, 0, [f.cw - 0.22, 0.05, f.cw - 0.22]), { tag: 'chimney', orb: f.orb, col: '#3a322c', bleed: '#231d19', hatch: 0 });      // every chimney: the dark mouth of its flue (the bird stands on it as on the stone round it)
  for (const l of lamps) add2(l, LAMP_TRIM, mat4(l.x, BANK, l.z), { tag: 'lamp', wall: true, edge: 50, hull: false, jitter: 0.012 });      // every street lamp: the frame of its lantern, its cup, its crossbar
  add2(later.car, CAR_SLOPES, mat4(0, 0, 0), { tag: 'car', orb: 'auto', wall: true });
  add2(later.car, CAR_MORE, mat4(0, 0, 0), { tag: 'car', solid: false, edge: 50, hull: false, jitter: 0.012 });

  // where each tag's colour starts from: the orb that paints it
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone(); tag('sun').source = sunPos.clone();
  b.finish(scene);

  return { fountain: { x: 24, y: BANK, z: -28 }, flag, smoke: [hSmoke, hSmoke2, hSmoke3, hSmoke4].map((h) => h.chimTop.clone()), light: { x: 82.4, y: BANK + 0.12, z: -2 }, slide: SL, clouds, colliders: b.colliders, orbs, start: new Vector3(-19.5, 0, 47), diverPos, diverBlock, people, cat: { x: 33.5, y: BANK + 1.1, z: 12.45, x0: 31, x1: 36.6 }, catBlock,
    animals: [{ kind: 'horse', tag: 'horse', x: 46, y: BANK + 0.06, z: 43, ry: 0.8, roam: 2.5 }, { kind: 'sheep', tag: 'sheep', x: 56.5, y: BANK + 0.06, z: 53.5, ry: 0.6, roam: 2 }, { kind: 'sheep', tag: 'sheep2', x: 54.4, y: BANK + 0.06, z: 55.6, ry: 2.4, roam: 2 }, { kind: 'sheep', tag: 'sheep2', x: 57.6, y: BANK + 0.06, z: 55.2, ry: -1.4, roam: 2 }],
    pigeons: { x: 55.5, y: BANK + 0.12, z: -12.6, fx: 51.6, fz: -14, fh: 9.5 }, fish: { x: 2.8, y: 0, z: 14 }, sunPos, fleur: new Vector3(0, 66, 8) };
}
