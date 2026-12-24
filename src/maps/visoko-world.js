// Visoko (spring): the Bosna along the valley (flowing east, +x) and the Fojnica joining it from the south (flowing
// north); north of the Bosna, Visočica, the hill shaped like a pyramid, with steps up its face, a lookout, the summit
// and a dig at its foot; south-west, the Ravne park on a raised terrace with real tunnels running into it (corridors,
// timber supports, lamps, a megalith chamber); in town the leather tannery and shops, a ćevapi grill, the mosque, the
// Franciscan monastery and its tower; cherry blossom, flowers and a rainbow.
import { town, tag, THREE, PAT, V, G, PAL, mat4, hipRoofGeo, gableRoofGeo } from './townkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { beast, moving, winging } from '../fauna.js';

export const TOWN_Y = 2.0;
const B0 = 20, B1 = 44;                 // the Bosna between these z
const F0 = 22, F1 = 38;                 // the Fojnica between these x (south of the Bosna)
const PZ = -120, PH = 70, PTOP = 5, PY0 = -2, PHT = 76;      // the pyramid: centre z, half-side at the base and top, base y, height
export const pyrY = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z - PZ)); return d >= PH ? PY0 : PY0 + PHT * Math.min(1, (PH - d) / (PH - PTOP)); };
const TT = TOWN_Y + 5;                  // the Ravne terrace's top
const CEIL = TOWN_Y + 3, CEIL_K = TOWN_Y + 4;      // tunnel and chamber ceilings

// ---- shapes of this town ----
// on the water: a thin curved stroke, 1 long (x), and a curl (they lie flat and are seen from above)
const STROKE = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(0, 0.42, 0.5, 0); s.quadraticCurveTo(0, 0.2, -0.5, 0); return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2); })();
const CURL = new THREE.RingGeometry(0.86, 1, 18, 1, 0, 4.6).rotateX(-Math.PI / 2);
// clouds of blossom, each [x, y, z, r], round a crown that is there already (the first): one shape for each, without what lies hidden inside the others
const puffs = (...balls) => balls.slice(1).map(([x, y, z, r], i) => {
  const p = G.ICO.attributes.position, P = [], N = [], q = 0.86;
  for (let k = 0; k < p.count; k += 3) {
    const n = [0, 1, 2].map((j) => [p.getX(k + j), p.getY(k + j), p.getZ(k + j)]), t = n.map(([u, v, w]) => [x + u * r, y + v * r * q, z + w * r]);
    if (balls.some(([X, Y, Z, R], o) => o !== i + 1 && t.every(([u, v, w]) => Math.hypot(u - X, (v - Y) / q, w - Z) < R * 0.92))) continue;
    t.forEach((v, j) => { P.push(...v); N.push(n[j][0], n[j][1] / q, n[j][2]); });
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
});
// a flower from above: eleven petals in one flat piece, 1 wide
const FLOWER = (() => { const s = new THREE.Shape(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r = i % 2 ? 0.27 : 0.5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, 0.045, 0); })();
const NEST = new THREE.TorusGeometry(0.4, 0.14, 7, 16).rotateX(Math.PI / 2);
const TOE = new THREE.TorusGeometry(0.058, 0.026, 5, 7, 4.1);      // (the toe of an opanak, turned up and back)

// a hide, 1.44 wide, 1.7 high: the neck, the four legs, the tail
const HIDE = (() => { const s = new THREE.Shape(), H = [[0.15, 0.82], [0.2, 0.62], [0.44, 0.64], [0.66, 0.74], [0.72, 0.56], [0.53, 0.4], [0.46, 0.1], [0.49, -0.24], [0.72, -0.5], [0.68, -0.72], [0.46, -0.64], [0.22, -0.56], [0.07, -0.62], [0.045, -0.88]]; [...H, ...H.map(([x, y]) => [-x, y]).reverse()].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025); })();
// a rough stone in a box of 1 x 1 x 1, flat below
const ROUGH = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 2, 2).toNonIndexed(), p = g.attributes.position, h = (x, y, z, q) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + q * 11.1) * 43758.55; return s - Math.floor(s) - 0.5; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = [x, y, z].filter((v) => Math.abs(v) > 0.49).length, c = e === 3 ? 0.88 : e === 2 ? 0.95 : 1; p.setXYZ(i, x * c + h(x, y, z, 1) * 0.08, y < -0.49 ? y : y * c + h(x, y, z, 2) * 0.1, z * c + h(x, y, z, 3) * 0.1); }
  g.computeVertexNormals(); return g;
})();

// a block of stone, w x h x d metres, its foot on y = 0, broken out of the rock: each cut is a plane [nx, ny, nz, how far from the middle of the block] that takes
// off a corner or an edge, or lays a side a little askew
const hewn = (w, h, d, cuts) => {
  const c = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => V(x * w / 2, y * h / 2, z * d / 2)))), P = [];
  let sides = [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]].map((f) => f.map((i) => c[i]));
  for (const [nx, ny, nz, far] of cuts) {
    const n = V(nx, ny, nz).normalize(), rim = [];
    sides = sides.map((f) => f.flatMap((p, i) => { const q = f[(i + 1) % f.length], a = n.dot(p) - far, b = n.dot(q) - far, out = a <= 0 ? [p] : []; if (a * b < 0) { const x = p.clone().lerp(q, a / (a - b)); out.push(x); rim.push(x); } return out; })).filter((f) => f.length > 2);
    if (rim.length < 6) continue;      // (each corner of the cut lies on two sides)
    const m = rim.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(rim.length), u = rim[0].clone().sub(m).normalize(), v = n.clone().cross(u), turn = (p) => Math.atan2(p.clone().sub(m).dot(v), p.clone().sub(m).dot(u));
    sides.push(rim.sort((p, q) => turn(p) - turn(q)).filter((p, i) => !i || p.distanceTo(rim[i - 1]) > 1e-5));
  }
  for (const f of sides) for (let i = 1; i < f.length - 1; i++) P.push(f[0], f[i], f[i + 1]);
  const g = new THREE.BufferGeometry().setFromPoints(P).translate(0, h / 2, 0); g.computeVertexNormals(); return g;
};
// (the great one: every edge broken, a corner gone, its sides not quite even; and a lump that has come off it)
const MEGALITH = hewn(4.7, 2.42, 2.7, [[1, 0.1, 0.06, 2.24], [0.06, 0.05, -1, 1.3], [-0.05, 0.12, -1, 1.27], [0.04, 1, -0.03, 1.17], [-0.09, 1, 0.05, 1.15], [1, 0.05, -1, 2.36], [1, 0.75, -0.95, 2.38], [0.12, 1, -0.9, 1.63], [-0.2, 0.9, -1, 1.66], [1, 1.1, 0.15, 2.17], [0.9, 1, 0.9, 2.44], [1, 0, 0.8, 2.52], [-1, 0.8, -0.7, 2.6], [-1, 0.25, -0.1, 2.27], [0.3, -0.9, -1, 1.78], [1, -0.8, -0.35, 2.52], [0, 1, 0.9, 1.72]]);
const LUMP = hewn(1.5, 0.8, 1.05, [[1, 0.2, 0.1, 0.68], [0.8, 1, 0, 0.72], [0, 1, -0.7, 0.6], [1, 0.3, -1, 0.72], [-0.8, 1, 0.2, 0.68], [-1, 0.2, -0.6, 0.72], [-0.1, 1, 0.1, 0.36], [0.2, 0.1, -1, 0.47], [0.1, 0.9, 1, 0.62]]);
// a crack in such a stone (geo): it runs from place to place, [a, b] as one looks at that side, which is found by looking along the way `into`; wide in the middle, thin at its ends
const cracks = (geo, into, across, list) => {
  const ray = new THREE.Raycaster(), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), v = [], N = V(...into).normalize(), S = V(...across).normalize(), h = (q) => { const s = Math.sin(q * 127.1) * 43758.55; return s - Math.floor(s) - 0.5; };
  m.updateMatrixWorld();
  for (const [w, ...way] of list) {
    const pts = [], len = way.length - 1;
    for (let i = 0; i <= len * 5; i++) {
      const k = Math.min(len - 1, Math.floor(i / 5)), e = i / 5 - k, a = way[k][0] + (way[k + 1][0] - way[k][0]) * e, y = way[k][1] + (way[k + 1][1] - way[k][1]) * e, off = i % 5 ? 0.075 : 0;
      ray.set(S.clone().multiplyScalar(a + h(i * 1.7 + w * 91) * off).setY(y + h(i * 2.3 + w * 57) * off).addScaledVector(N, -9), N); const hit = ray.intersectObject(m)[0]; if (hit) pts.push([hit.point.addScaledVector(hit.face.normal, 0.022), hit.face.normal, w * Math.min(1, 0.12 + 2.2 * Math.min(i, len * 5 - i) / (len * 5)) * (0.75 + Math.abs(h(i * 3.1)))]);
    }
    const side = pts.map(([p, n, r], i) => { const d = pts[Math.min(pts.length - 1, i + 1)][0].clone().sub(pts[Math.max(0, i - 1)][0]).normalize().cross(n).normalize(); return [p.clone().addScaledVector(d, r), p.clone().addScaledVector(d, -r)]; });
    for (let i = 0; i < side.length - 1; i++) { const [p, q] = side[i], [r, t] = side[i + 1]; v.push(p, r, q, q, r, t); }
  }
  const g = new THREE.BufferGeometry().setFromPoints(v); g.computeVertexNormals(); return g;
};

// round the crown of a cherry tree (and the same the other way round, for the one with the nest)
const PUFFS = [1, -1].map((m) => puffs([0, 4.83, 0, 2.205], ...[[1.55, 4.0, 0.5, 1.35], [-1.45, 4.2, -0.5, 1.3], [0.5, 5.5, 0.4, 1.55], [-0.7, 5.3, -0.4, 1.45], [-0.4, 3.9, 1.35, 1.15], [0.6, 4.1, -1.4, 1.2]].map(([x, ...r]) => [x * m, ...r])));

export function buildVisokoWorld(scene) {
  const k = town(scene, {
    seed: 1355, sun: [-0.4, 0.6, 0.7], water: [1, 0],
    light: { glow: [1.0, 0.92, 0.74], tint: [1.04, 1.0, 0.94] }, sky: ['#b4dcef', '#78b6dc'],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { WHITE, STONE, WOOD_D, WOOD_W, TILE, SLAB } = PAL;
  const BANK_M = { tag: 'riverbank', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 };
  const BLOSSOM = ['#f5c9d8', '#d5809e'];
  k.bigTags('piramida', 'suma', 'usce', 'tunel', 'samostan', 'duga');
  k.lateTags('podgrada', 'lampa', 'tresnja', 'maslacak', 'tratincica', 'jaglac');
  const petalEmitters = [];

  // ==================== TERRAIN, THE BOSNA AND THE FOJNICA ====================
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: '#98b45e', bleed: '#6e8a3a', pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  box(440, 6, 244, 0, TOWN_Y - 3, B0 - 122, BANK_M);
  box(F0 + 220, 6, 180, (F0 - 220) / 2, TOWN_Y - 3, B1 + 90, BANK_M);
  box(220 - F1, 6, 180, (F1 + 220) / 2, TOWN_Y - 3, B1 + 90, BANK_M);
  box(440, 2, 30, 0, -2.2, (B0 + B1) / 2, { tag: 'riverbank', col: '#3f6a5c', bleed: '#2a4a3e', ink: false });
  box(F1 - F0 + 4, 2, 182, (F0 + F1) / 2, -2.2, B1 + 90, { tag: 'riverbank', col: '#3f6a5c', bleed: '#2a4a3e', ink: false });
  b.object(() => {
    const top = 0.06;      // (over the grass beside them, and the ones along the Fojnica a little more: no two faces in one plane)
    box(440, TOWN_Y + 1.6 + top, 0.9, 0, TOWN_Y / 2 - 0.8 + top / 2, B0 - 0.45, EMB_M);
    box(F0 + 220, TOWN_Y + 1.6 + top, 0.9, (F0 - 220) / 2, TOWN_Y / 2 - 0.8 + top / 2, B1 + 0.45, EMB_M);
    box(220 - F1, TOWN_Y + 1.6 + top, 0.9, (F1 + 220) / 2, TOWN_Y / 2 - 0.8 + top / 2, B1 + 0.45, EMB_M);
    for (const x of [F0 - 0.48, F1 + 0.48]) box(0.9, TOWN_Y + 1.7 + top, 179.6, x, TOWN_Y / 2 - 0.75 + top / 2, B1 + 90, EMB_M);
  });
  // (the water has a tag of its own: with 'usce' one sees two rivers that meet, not only the patch where they do)
  box(440, 0.12, B1 - B0 + 0.4, 0, -0.06, (B0 + B1) / 2, { tag: 'rijeke', col: '#3f9c8a', bleed: '#25705f', pat: PAT.water, hatch: 0, water: true, ink: false });
  box(F1 - F0 + 0.4, 0.12, 180, (F0 + F1) / 2, -0.06, B1 + 90, { tag: 'rijeke', col: '#8fd3ba', bleed: '#58b096', pat: PAT.water, hatch: 0, water: true, ink: false });
  // the meeting of the waters ('usce'): the lighter Fojnica runs out into the Bosna, bends with it and gets thin along the south bank; strokes and curls where the two meet
  for (let i = 0; i < 21; i++) R();      // (the random row of the town goes on from the same place)
  b.object(() => {
    const US = { tag: 'usce', hatch: 0, solid: false, ink: false }, LINE = { ...US, col: '#f2fbf4', bleed: '#cfeadf' };
    const edge = new THREE.CurvePath(), P = (x, z) => new THREE.Vector2(x, -z);
    edge.add(new THREE.CubicBezierCurve(P(F0 + 0.1, B1 + 9), P(F0 + 0.2, B1 - 8), P(F0 + 8, B1 - 12.5), P(F0 + 21, B1 - 10)));
    edge.add(new THREE.CubicBezierCurve(P(F0 + 21, B1 - 10), P(F0 + 33, B1 - 7.7), P(F0 + 42, B1 - 3), P(F0 + 56, B1 - 0.3)));
    const s = new THREE.Shape([...edge.getSpacedPoints(30), P(F1 - 0.1, B1 - 0.2), ...new THREE.QuadraticBezierCurve(P(F1 - 0.1, B1 + 6), P(F1 - 1, B1 + 16), P(F0 + 7, B1 + 27)).getPoints(6), ...new THREE.QuadraticBezierCurve(P(F0 + 7, B1 + 27), P(F0 + 0.4, B1 + 19), P(F0 + 0.1, B1 + 9)).getPoints(5).slice(1, -1)]);
    A(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), 0, 0.045, 0, { ...US, col: '#a5e0c6', bleed: '#63bfa2', pat: PAT.water, water: true });
    for (let i = 2; i < 30; i++) {      // along the seam: strokes that follow it, one line and a second, broken one
      const u = i / 30, p = edge.getPointAt(u), t = edge.getTangentAt(u), L = 1.7 + (i * 7 % 4) * 0.5, a = Math.atan2(t.y, t.x);
      A(STROKE, p.x, 0.085, -p.y, LINE, a, 0, 0, [L, 1, 0.8]);
      if (i % 3 === 0) A(STROKE, p.x + t.y * 1.5, 0.085, -p.y + t.x * 1.5, LINE, a + 0.12, 0, 0, [L * 0.75, 1, 0.6]);
    }
    for (const [u, off, r, a] of [[0.2, 1.7, 1.15, 0.4], [0.33, -1.5, 1.4, 2.6], [0.47, 1.6, 1.25, 1.2], [0.6, -1.3, 1.0, 3.4], [0.73, 1.2, 0.85, 0.2]]) {      // the curls, one inside the other
      const p = edge.getPointAt(u), t = edge.getTangentAt(u);
      for (const [k2, a2] of [[1, 0], [0.62, 1.5], [0.3, 3]]) A(CURL, p.x + t.y * off, 0.085, -p.y + t.x * off, LINE, a + a2, 0, 0, [r * k2, 1, r * k2]);
    }
  });

  // ==================== VISOČICA, THE "PYRAMID" ====================
  const pyrGeo = new THREE.CylinderGeometry(PTOP * Math.SQRT2, PH * Math.SQRT2, PHT, 4, 1); pyrGeo.rotateY(Math.PI / 4);
  A(pyrGeo, 0, PY0 + PHT / 2, PZ, { tag: 'piramida', col: '#8fae58', bleed: '#668636', pat: PAT.grass, orb: 'piramida' });
  // the forest ('suma') on its faces
  b.object(() => {
    for (let i = 0; i < 260; i++) {
      const x = rr(-64, 64), z = PZ + rr(-64, 64), d = Math.max(Math.abs(x), Math.abs(z - PZ));
      if (d < 12 || d > 64) continue;
      if (x > -36 && x < 30 && z > -118 && z < -48 && Math.abs(z - PZ) > Math.abs(x)) continue;      // (the south face's path, lookout and dig stay clear)
      const y = pyrY(x, z), s = rr(0.7, 1.0);
      A(G.CYL, x, y + 1.0 * s, z, { tag: 'suma', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.4 * s, 0.2 * s]);
      A(G.ICO, x, y + 2.8 * s, z, { tag: 'suma', col: i % 3 ? '#5f9a46' : '#7aae50', bleed: '#3f6e2c', hull: true, sway: 0.1, solid: false }, 0, 0, 0, [1.8 * s, 1.6 * s, 1.8 * s]);
    }
  });
  // the path ('staza'): steps up the south face
  b.object(() => {
    const SZ = { tag: 'staza', col: '#dcc79c', bleed: '#a98c58', pat: PAT.cobble, ps: 0.8, orb: 'staza' };
    const pts = [[-25, -52], [20, -64], [-15, -78], [12, -92], [-6, -104], [0, -114]];
    for (let s = 0; s < pts.length - 1; s++) {
      const [x0, z0] = pts[s], [x1, z1] = pts[s + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2.0);
      for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; box(2.6, 1.8, 2.2, x, pyrY(x, z) - 0.75, z, SZ, Math.atan2(x1 - x0, z1 - z0)); }
    }
  });
  // the lookout ('vidikovac') halfway up
  const VK = [-30, pyrY(-30, -78) + 0.6, -78];
  b.object(() => {
    const W = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826', orb: 'vidikovac' };
    box(5, 0.3, 4, VK[0], VK[1], VK[2], { ...W, pat: PAT.planks, ps: 3 });
    for (const [ox, oz] of [[-2.3, 1.8], [2.3, 1.8]]) box(0.2, 4, 0.2, VK[0] + ox, VK[1] - 2, VK[2] + oz, W);
    box(5, 0.1, 0.1, VK[0], VK[1] + 1.0, VK[2] + 1.95, { ...W, wall: true });
    for (const ox of [-2.4, 0, 2.4]) box(0.1, 1.0, 0.1, VK[0] + ox, VK[1] + 0.5, VK[2] + 1.95, { ...W, wall: true });
  });
  // the summit ('vrh'): a little stone pillar
  b.object(() => {
    const VR = { tag: 'vrh', col: '#e3dac6', bleed: '#bcb09a', pat: PAT.blocks, ps: 1.4 };
    box(1.2, 1.6, 1.2, 1.6, PY0 + PHT + 0.8, PZ - 1.6, VR);
    A(G.CONE4, 1.6, PY0 + PHT + 1.9, PZ - 1.6, VR, Math.PI / 4, 0, 0, [0.9, 0.6, 0.9]);
  });
  // the dig at its foot: stepped stone blocks ('blok'), the archaeologist ('arheolog'), shovel ('lopata'), wheelbarrow ('kolica'), brush ('cetka')
  b.object(() => {
    const BL = { tag: 'blok', col: '#c9bfa4', bleed: '#9d9278', pat: PAT.blocks, ps: 0.35 };
    for (const [z, top] of [[-52, 1.6], [-54.2, 3.9], [-56.4, 6.2]]) box(18, top + 2, 2.2, 24, (top - 2) / 2, z, BL);
    box(20, 0.1, 7, 24, TOWN_Y + 0.05, -47, { tag: 'town', col: '#b89a72', bleed: '#8c7048' });
  });
  people.push({ kind: 'watch', x: 9.4, y: TOWN_Y + 0.04, z: -43.6, ry: Math.PI, tag: 'posjetioci', top: '#c8a060' });      // (one who looks up at the hill; the archaeologist comes at the end, with a hat)
  b.object(() => {
    // a spade stuck in the earth: the blade, its socket, the handle that goes into it and the grip across the top
    const W = { tag: 'lopata', col: '#9a6c3e', bleed: '#6b4826' }, IRON = { tag: 'lopata', col: '#6d747c', bleed: '#3f454c' };
    b.push(mat4(28.4, TOWN_Y, -50.8, 0.25, -0.14, 0.1));
    A(small.SPADE, 0, 0.16, 0, IRON, 0, 0, 0, [0.36, 0.54, 0.035]);
    A(G.CYL, 0, 0.45, 0, IRON, 0, 0, 0, [0.036, 0.24, 0.036]);
    A(G.CYL, 0, 0.92, 0, W, 0, 0, 0, [0.028, 0.9, 0.028]);
    for (const s of [-1, 1]) A(G.CYL, s * 0.05, 1.42, 0, { ...W, solid: false }, 0, 0, s * -0.62, [0.018, 0.17, 0.018]);
    A(G.CYL, 0, 1.49, 0, W, 0, 0, Math.PI / 2, [0.026, 0.27, 0.026]);
    b.pop();
  });
  b.object(() => {
    const KO = { tag: 'kolica', col: '#3f7a9a', bleed: '#28526a' };
    box(1.0, 0.45, 1.4, 16.6, TOWN_Y + 0.62, -46, KO, 0, -0.08, 0);
    A(new THREE.TorusGeometry(0.28, 0.07, 6, 12), 16.6, TOWN_Y + 0.45, -44.9, { tag: 'kolica', col: '#2b2e32', bleed: '#16181a' }, Math.PI / 2);      // (it stands on the earth of the dig; its spokes come at the end)
    for (const s of [-1, 1]) box(0.06, 0.06, 1.6, 16.6 + s * 0.42, TOWN_Y + 0.7, -46.9, { tag: 'kolica', col: '#9a6c3e', bleed: '#6b4826' }, 0, 0.25, 0);
    for (const s of [-1, 1]) box(0.06, 0.4, 0.06, 16.6 + s * 0.4, TOWN_Y + 0.2, -46.4, KO);
  });
  b.object(() => {
    // a flat brush: a handle with a round end, the metal band, the bristles
    b.push(mat4(20.3, TOWN_Y, -51.75, 1.15));
    A(G.CYL, 0, 0.055, -0.21, { tag: 'cetka', col: '#b5492f', bleed: '#7e2a18' }, 0, Math.PI / 2, 0, [0.036, 0.36, 0.024]);
    A(G.SPHERE, 0, 0.055, -0.4, { tag: 'cetka', col: '#b5492f', bleed: '#7e2a18', solid: false }, 0, 0, 0, [0.05, 0.03, 0.06]);
    box(0.17, 0.066, 0.11, 0, 0.05, 0.0, { tag: 'cetka', col: '#8f979e', bleed: '#565e66' });
    A(small.BRISTLES, 0, 0.047, 0.16, { tag: 'cetka', col: '#e9cf86', bleed: '#b08a3a' }, 0, 0, 0, [0.24, 0.058, 0.24]);
    b.pop();
  });

  // ==================== THE RAVNE TERRACE AND ITS TUNNELS ====================
  // open spaces under the terrace: corridors (to CEIL) and chambers (to CEIL_K)
  const OPEN = [
    { x: [-158, -82], z: [88.5, 91.5], c: CEIL },          // the main tunnel, in from the entrance at x -82
    { x: [-158, -150], z: [85, 95], c: CEIL_K },           // its end chamber
    { x: [-111.5, -108.5], z: [91.5, 106], c: CEIL },      // the side tunnel south
    { x: [-116, -104], z: [106, 114], c: CEIL_K },         // the megalith chamber
    { x: [-133.5, -130.5], z: [74, 88.5], c: CEIL },       // the side tunnel north
    { x: [-138, -126], z: [66, 74], c: CEIL_K },           // the guide's chamber
  ];
  // the solid terrace around them, band by band in z
  const TER = { tag: 'hills', col: '#a8956e', bleed: '#7c6c4c', pat: PAT.blocks, ps: 0.45 };
  b.object(() => {
    const zs = [56, 66, 74, 85, 88.5, 91.5, 95, 106, 114, 124];
    for (let i = 0; i < zs.length - 1; i++) {
      const z0 = zs[i], z1 = zs[i + 1], zm = (z0 + z1) / 2;
      const holes = OPEN.filter((o) => zm > o.z[0] && zm < o.z[1]).map((o) => o.x).sort((a, c) => a[0] - c[0]);
      let x = -180;
      for (const [hx0, hx1] of [...holes, [-82, -82]]) { if (hx0 > x + 0.01) box(hx0 - x, TT + 2, z1 - z0, (x + hx0) / 2, (TT - 2) / 2, zm, TER); x = Math.max(x, hx1); }
    }
    for (const o of OPEN) box(o.x[1] - o.x[0], TT - o.c, o.z[1] - o.z[0], (o.x[0] + o.x[1]) / 2, (o.c + TT) / 2, (o.z[0] + o.z[1]) / 2, TER);
    box(98, 0.2, 68, -131, TT + 0.1, 90, { tag: 'hills', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass });
  });
  A(G.HEMI, -135, TT, 90, { tag: 'hills', col: '#8fb056', bleed: '#668a34', pat: PAT.grass, hull: true }, 0, 0, 0, [38, 20, 28]);
  // the tunnel's own walls of dry stone ('tunel'), its timber supports ('podgrada') and lamps ('lampa')
  b.object(() => {
    const TU = { tag: 'tunel', col: '#b8a684', bleed: '#8a785a', pat: PAT.blocks, ps: 1.2, solid: false };
    for (const o of OPEN) {
      const cx = (o.x[0] + o.x[1]) / 2, cz = (o.z[0] + o.z[1]) / 2, w = o.x[1] - o.x[0], d = o.z[1] - o.z[0], h = o.c - TOWN_Y;
      box(w, 0.06, d, cx, TOWN_Y + 0.03, cz, { ...TU, col: '#9c8a6a', bleed: '#74644a', pat: PAT.cobble, solid: true });
      box(w, 0.06, d, cx, o.c - 0.03, cz, TU);
      if (w > d) for (const z of [o.z[0] + 0.03, o.z[1] - 0.03]) box(w, h, 0.06, cx, TOWN_Y + h / 2, z, TU);
      else for (const x of [o.x[0] + 0.03, o.x[1] - 0.03]) box(0.06, h, d, x, TOWN_Y + h / 2, cz, TU);
    }
  });
  const frames = [];
  for (let x = -88; x >= -146; x -= 6) if (Math.abs(x + 110) > 3 && Math.abs(x + 132) > 3) frames.push(['x', x, 90]);
  for (const z of [96, 102]) frames.push(['z', -110, z]);
  for (const z of [84, 79]) frames.push(['z', -132, z]);
  b.object(() => {
    const PG = { tag: 'podgrada', col: '#8a6238', bleed: '#5e4020', solid: false };
    for (const [axis, x, z] of frames) {
      if (axis === 'x') { for (const oz of [-1.32, 1.32]) box(0.2, 2.9, 0.2, x, TOWN_Y + 1.45, z + oz, PG); box(0.22, 0.22, 2.9, x, CEIL - 0.14, z, PG); }
      else { for (const ox of [-1.32, 1.32]) box(0.2, 2.9, 0.2, x + ox, TOWN_Y + 1.45, z, PG); box(2.9, 0.22, 0.22, x, CEIL - 0.14, z, PG); }
    }
  });
  b.object(() => {
    for (const [axis, x, z] of frames.filter((f, i) => i % 2 === 0)) {      // a lantern on a cord: a dark cap, the lit glass, the ring under it
      const lx = x + (axis === 'z' ? 0 : 0.34), lz = z + (axis === 'z' ? 0.34 : 0), IR = { tag: 'lampa', col: '#4a4540', bleed: '#2a2622', solid: false };
      A(G.CYL, lx, CEIL - 0.14, lz, { ...IR, ink: false }, 0, 0, 0, [0.016, 0.28, 0.016]);
      A(G.CONE8, lx, CEIL - 0.32, lz, IR, 0, 0, 0, [0.2, 0.14, 0.2]);
      A(G.CYL, lx, CEIL - 0.52, lz, { tag: 'lampa', col: '#ffe48a', bleed: '#eda52c', solid: false, hull: true }, 0, 0, 0, [0.125, 0.27, 0.125]);
      A(G.CYL, lx, CEIL - 0.68, lz, IR, 0, 0, 0, [0.16, 0.055, 0.16]);
      for (const a of [0.4, 2.0, 3.55, 5.1]) box(0.022, 0.3, 0.022, lx + Math.cos(a) * 0.14, CEIL - 0.53, lz + Math.sin(a) * 0.14, { ...IR, ink: false });
    }
  });
  // the megalith ('megalit') in its chamber, the guide ('vodic') in his
  b.object(() => {
    // (one rough grey stone, higher than a man: as a smooth brown box it looked like a crate. Its cracks and what has broken off it come at the end)
    A(MEGALITH, -110.4, TOWN_Y, 111.3, { tag: 'megalit', col: '#b3b2ab', bleed: '#6f6f6b', edge: 12 }, 0.05);
    A(LUMP, -113.2, TOWN_Y, 108.0, { tag: 'megalit', col: '#a6a59e', bleed: '#676763', edge: 12 }, 0.4);
  });
  people.push({ kind: 'watch', x: -134.4, y: TOWN_Y + 0.07, z: 68.2, ry: 1.95, tag: 'posjetioci', top: '#5f86a8' });      // (one of those who listen; the guide himself comes at the end)
  // the entrance ('ulaz'): a little roofed wooden porch at the tunnel mouth
  b.object(() => {
    const UL = { tag: 'ulaz', col: '#9a6c3e', bleed: '#6b4826' };
    for (const oz of [-1.6, 1.6]) box(0.3, 3.4, 0.3, -79, TOWN_Y + 1.7, 90 + oz, UL);
    for (const oz of [-1.6, 1.6]) box(0.3, 3.2, 0.3, -81.85, TOWN_Y + 1.6, 90 + oz, UL);
    box(3.6, 0.3, 0.3, -80.4, TOWN_Y + 3.3, 88.4, UL); box(3.6, 0.3, 0.3, -80.4, TOWN_Y + 3.3, 91.6, UL);
    A(gableRoofGeo(4.4, 4.6, 1.4), -80.4, TOWN_Y + 3.45, 90, { tag: 'ulaz', col: SLAB[0], bleed: SLAB[1], pat: PAT.roof }, Math.PI / 2);
    box(0.1, 0.6, 2.2, -78.8, TOWN_Y + 4.2, 90, { tag: 'ulaz', col: '#f2e6c4', bleed: '#cbbd98', solid: false });
  });
  // the labyrinth ('labirint') of stones on the grass, the wooden sculpture ('skulptura')
  b.object(() => {
    for (const [r, gap] of [[2, 0.6], [4, 2.2], [6, 4.4], [8, 0.6]]) {
      const n = Math.round(r * 5);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; if (Math.abs(((a + gap) % (Math.PI * 2)) - Math.PI) < 0.35) continue; A(G.ICO0, -64 + Math.cos(a) * r, TOWN_Y + 0.12, 74 + Math.sin(a) * r, { tag: 'labirint', col: '#d6cfbf', bleed: '#aea795', solid: i % 2 === 0 }, a, 0, 0, [0.4, 0.22, 0.3]); }
    }
  });
  b.object(() => {
    const SK = { tag: 'skulptura', col: '#9a6c3e', bleed: '#6b4826', pat: PAT.planks, ps: 4 };
    A(G.CYL12, -64, TOWN_Y + 2.2, 100, SK, 0, 0, 0, [0.6, 4.4, 0.6]);
    A(G.SPHERE, -64, TOWN_Y + 4.9, 100, { ...SK, hull: true }, 0, 0, 0, [0.7, 0.9, 0.7]);
    for (const s of [-1, 1]) box(1.2, 0.3, 0.3, -64 + s * 0.8, TOWN_Y + 3.4, 100, SK, 0, 0, s * 0.5);
  });

  // ==================== THE TOWN (SOUTH OF THE BOSNA) ====================
  // the tannery ('kozara') by the river, hides ('koza') drying on racks, the tanner ('kozar')
  house({ x: -40, y: TOWN_Y, z: 62, w: 16, d: 7, h: 3.4, ry: Math.PI, tag: 'kozara', roof: 'tile', walls: ['#e8dcc4', '#c4b496'] });
  b.object(() => {
    for (const x of [-48, -42, -36]) {
      for (const s of [-1, 1]) box(0.16, 2.4, 0.16, x + s * 2, TOWN_Y + 1.2, 52, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
      box(4.2, 0.14, 0.14, x, TOWN_Y + 2.35, 52, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
      for (const ox of [-1.0, 0.9]) A(HIDE, x + ox, TOWN_Y + 1.46, 52, { tag: 'koza', col: ox < 0 ? '#9a6238' : '#b07a48', bleed: '#6e4220' }, 0, 0, rr(-0.1, 0.1), [1.2, 0.98, 1]);
    }
  });
  people.push({ kind: 'visMason', x: -31.4, y: TOWN_Y + 0.04, z: 55.4, ry: Math.PI, tag: 'kozar', top: '#6a5a4a' });      // (punch and mallet, over the hide on his bench)
  // the leather shops along the street: bags ('torba'), jackets ('jakna'), opanci, belts ('kais')
  const stall = (x, z) => {
    for (const ox of [-1.4, 1.4]) for (const oz of [-0.6, 0.6]) box(0.12, 2.6, 0.12, x + ox, TOWN_Y + 1.3, z + oz, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.4, 0.14, 1.8, x, TOWN_Y + 2.65, z, { tag: 'props', col: '#b8452c', bleed: '#86301c', pat: PAT.roof });
    box(3.0, 0.1, 0.1, x, TOWN_Y + 2.2, z - 0.55, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.0, 0.8, 1.0, x, TOWN_Y + 0.4, z + 0.2, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
  };
  b.object(() => { stall(-30, 76); for (const ox of [-0.9, 0, 0.9]) { 
    // a satchel on its strap: the bag, round at the bottom, the flap over its front with a buckle
    const LT = { tag: 'torba', col: ox ? '#8a5228' : '#a8642e', bleed: '#5e3416' }, DK = { tag: 'torba', col: '#6b3a1a', bleed: '#43220d', solid: false };
    box(0.62, 0.34, 0.2, -30 + ox, TOWN_Y + 1.62, 75.45, LT);
    A(G.CYL12, -30 + ox, TOWN_Y + 1.47, 75.45, LT, 0, 0, Math.PI / 2, [0.12, 0.6, 0.1]);
    box(0.64, 0.24, 0.05, -30 + ox, TOWN_Y + 1.7, 75.34, DK);
    A(G.CYL12, -30 + ox, TOWN_Y + 1.59, 75.34, DK, 0, Math.PI / 2, 0, [0.2, 0.048, 0.13]);
    box(0.09, 0.08, 0.03, -30 + ox, TOWN_Y + 1.52, 75.31, { ...DK, col: '#dcb14a', bleed: '#9c7420' });
    for (const s of [-1, 1]) box(0.045, 0.52, 0.045, -30 + ox + s * 0.15, TOWN_Y + 2.0, 75.45, DK, 0, 0, s * 0.55);
  } });
  b.object(() => { stall(-22, 76); for (const ox of [-0.8, 0.8]) {
    // a leather jacket on its hanger: shoulders, sleeves with cuffs, a turned-down collar, the zip and two slanting pockets
    const x = -22 + ox, JK = { tag: 'jakna', col: ox < 0 ? '#7a4a2c' : '#4e4a52', bleed: ox < 0 ? '#4c2a16' : '#2b2830' }, D = { ...JK, col: ox < 0 ? '#5a331c' : '#37343c', solid: false }, Z = { ...JK, col: '#d9c79a', bleed: '#a08a54', solid: false, ink: false };
    box(0.72, 0.92, 0.16, x, TOWN_Y + 1.5, 75.45, JK);
    for (const s of [-1, 1]) {
      box(0.42, 0.13, 0.15, x + s * 0.21, TOWN_Y + 1.98, 75.45, JK, 0, 0, s * -0.22);
      box(0.19, 0.84, 0.15, x + s * 0.47, TOWN_Y + 1.52, 75.45, JK, 0, 0, s * 0.13);
      box(0.2, 0.09, 0.165, x + s * 0.525, TOWN_Y + 1.12, 75.45, D, 0, 0, s * 0.13);
      box(0.2, 0.2, 0.03, x + s * 0.1, TOWN_Y + 1.92, 75.355, D, 0, 0, s * 0.55);
      box(0.17, 0.028, 0.012, x + s * 0.2, TOWN_Y + 1.36, 75.364, Z, 0, 0, s * 0.45);
    }
    box(0.026, 0.8, 0.012, x, TOWN_Y + 1.45, 75.364, Z);
    box(0.74, 0.08, 0.175, x, TOWN_Y + 1.06, 75.45, D);
    box(0.03, 0.17, 0.03, x, TOWN_Y + 2.12, 75.45, D);
  } });
  b.object(() => { stall(-14, 76); for (const ox of [-0.95, 0, 0.95]) { 
    // a pair: the sole, the shoe with the dark opening for the foot, the toe that turns up and back
    for (const s of [-1, 1]) {
      const OP = { tag: 'opanci', col: ox ? '#b0703e' : '#8a4e28', bleed: '#70441e' };
      b.push(mat4(-14 + ox * 0.98 + s * 0.07, TOWN_Y + 0.8, 75.84 + s * 0.15, 1.05 + s * 0.08));
      A(G.ICO, 0, 0.075, 0, { ...OP, hull: true, edge: 60 }, 0, 0, 0, [0.108, 0.088, 0.255]);
      A(G.ICO, 0, 0.125, 0.085, { ...OP, col: '#3f2413', bleed: '#2a160a', solid: false, ink: false }, 0, 0.08, 0, [0.08, 0.045, 0.135]);
      A(TOE, 0, 0.105, -0.225, { ...OP, solid: false, edge: 80, hull: true }, Math.PI / 2, 0, -Math.PI / 2, 1);
      box(0.19, 0.016, 0.045, 0, 0.152, -0.075, { ...OP, col: '#f0d9a8', bleed: '#c9a566', solid: false, ink: false }, 0, 0.3, 0);
      b.pop();
    }
  } });
  b.object(() => { stall(-6, 76); for (let i = 0; i < 6; i++) { box(0.1, 1.2, 0.03, -7.2 + i * 0.48, TOWN_Y + 1.6, 75.45, { tag: 'kais', col: i % 2 ? '#7a4520' : '#33231a', bleed: i % 2 ? '#4a2810' : '#1a100a' }); box(0.19, 0.16, 0.04, -7.2 + i * 0.48, TOWN_Y + 1.06, 75.43, { tag: 'kais', col: '#c8a040', bleed: '#94761e', solid: false }); } });
  // the ćevapi grill: a table with a plate of ćevapi ('cevapi') in somun ('somun')
  house({ x: 4, y: TOWN_Y, z: 62, w: 7, d: 5.6, h: 3.1, ry: Math.PI, tag: 'town', roof: 'tile' });
  b.object(() => {
    A(G.CYL12, 4, TOWN_Y + 0.4, 53.4, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.12, 0.8, 0.12]);
    A(G.CYL16, 4, TOWN_Y + 0.82, 53.4, { tag: 'props', col: '#f2eee4', bleed: '#d2ccbd' }, 0, 0, 0, [0.75, 0.05, 0.75]);
    A(G.CYL16, 3.7, TOWN_Y + 0.87, 53.4, { tag: 'props', col: '#fbfaf5', bleed: '#dad6cc' }, 0, 0, 0, [0.4, 0.03, 0.4]);
    A(G.CYL16, 3.62, TOWN_Y + 0.92, 53.4, { tag: 'somun', col: '#e0b878', bleed: '#b08848' }, 0, 0, 0, [0.32, 0.07, 0.32]);
    for (let i = 0; i < 5; i++) A(G.SPHERE, 3.4 + i * 0.12, TOWN_Y + 1.0, 53.4 + (i % 2) * 0.05, { tag: 'cevapi', col: '#7a4a2a', bleed: '#523018' }, 0.1, 0, 0, [0.05, 0.05, 0.16]);
    for (const oz of [-1.1, 1.1]) box(0.5, 0.5, 0.5, 4, TOWN_Y + 0.25, 53.4 + oz, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
  });
  smoke.push(V(6.4, TOWN_Y + 6.2, 63));
  // the footbridge ('most') over the Fojnica
  b.object(() => {
    const MO = { tag: 'most', col: '#9a6c3e', bleed: '#6b4826' };
    box(F1 - F0 + 3, 0.3, 3, (F0 + F1) / 2, TOWN_Y + 0.6, 80, { ...MO, pat: PAT.planks, ps: 3 });
    for (const oz of [-1.4, 1.4]) { box(F1 - F0 + 3, 0.1, 0.1, (F0 + F1) / 2, TOWN_Y + 1.7, 80 + oz, { ...MO, wall: true }); for (let x = F0 - 1; x <= F1 + 1.01; x += 2.25) box(0.1, 1.1, 0.1, x, TOWN_Y + 1.2, 80 + oz, { ...MO, wall: true }); }
    for (const x of [F0 + 4, F1 - 4]) box(0.5, TOWN_Y + 1.2, 0.5, x, (TOWN_Y + 0.45) / 2 - 0.4, 80, { tag: 'most', col: STONE[0], bleed: STONE[1] });
    for (const s of [-1, 1]) {      // a stone under each end on the bank, and the boards up to it
      box(1.2, 0.6, 2.9, (F0 + F1) / 2 + s * 8.8, TOWN_Y + 0.2, 80, { tag: 'most', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.8 });
      box(2.5, 0.16, 2.8, (F0 + F1) / 2 + s * 10.6, TOWN_Y + 0.29, 80, { ...MO, pat: PAT.planks, ps: 3 }, 0, 0, s * -0.32);
    }
  });
  // the mosque ('dzamija') with its minaret
  b.object(() => {
    const DZ = { tag: 'dzamija', col: WHITE[0], bleed: WHITE[1] };
    box(9, 6, 9, -12, TOWN_Y + 3, 98, DZ);
    A(hipRoofGeo(10.4, 10.4, 3.4), -12, TOWN_Y + 6, 98, { tag: 'dzamija', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    A(G.CYL12, -6.2, TOWN_Y + 8, 103.4, DZ, 0, 0, 0, [0.9, 16, 0.9]);
    A(G.CYL12, -6.2, TOWN_Y + 12.6, 103.4, DZ, 0, 0, 0, [1.35, 0.3, 1.35]);
    A(G.CONE8, -6.2, TOWN_Y + 17.8, 103.4, { tag: 'dzamija', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [0.95, 3.6, 0.95]);
    box(0.2, 2.8, 1.6, -7.45, TOWN_Y + 1.4, 98, { tag: 'dzamija', col: '#4a3120', solid: false });
  });
  // the Franciscan monastery ('samostan') and its church tower ('toranj')
  b.object(() => {
    const SA = { tag: 'samostan', col: '#f0e2c4', bleed: '#c8b896' };
    box(26, 10, 12, 74, TOWN_Y + 5, 104, SA);
    A(hipRoofGeo(27.4, 13.4, 3.4), 74, TOWN_Y + 10, 104, { tag: 'samostan', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) box(1.0, 1.4, 0.2, 63 + i * 2.75, TOWN_Y + 1.6 + f * 3.2, 97.9, { tag: 'samostan', col: '#4a3525', solid: false });
    box(9, 8, 14, 56, TOWN_Y + 4, 106, SA);
    A(gableRoofGeo(15, 10, 3.4), 56, TOWN_Y + 8, 106, { tag: 'samostan', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, Math.PI / 2);
  });
  b.object(() => {
    const TO = { tag: 'toranj', col: '#f0e2c4', bleed: '#c8b896' };
    box(4.4, 20, 4.4, 56, TOWN_Y + 10, 97, TO);
    for (const [ox, oz, w, d] of [[0, -2.22, 1.4, 0.08], [0, 2.22, 1.4, 0.08], [-2.22, 0, 0.08, 1.4], [2.22, 0, 0.08, 1.4]]) box(w, 2.2, d, 56 + ox, TOWN_Y + 17.4, 97 + oz, { tag: 'toranj', col: '#2a2420', bleed: '#16120f', solid: false });
    A(G.CONE4, 56, TOWN_Y + 23.2, 97, { tag: 'toranj', col: '#7a8a84', bleed: '#55645e' }, Math.PI / 4, 0, 0, [3.4, 6.4, 3.4]);
    A(G.CYL, 56, TOWN_Y + 27.0, 97, { tag: 'toranj', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.06, 1.4, 0.06]);
    box(5.2, 0.3, 5.2, 56, TOWN_Y + 15.9, 97, { tag: 'toranj', col: '#d8ccaa', bleed: '#ae9f7c' });
  });

  // ==================== VISITORS AT THE FOOT OF THE HILL (NORTH OF THE BOSNA) ====================
  box(44, 0.1, 18, -40, TOWN_Y + 0.05, -31, { tag: 'town', col: '#8a8a88', bleed: '#646462' });
  b.object(() => {      // the tour bus ('autobus')
    const AU = { tag: 'autobus', col: '#f2f0ea', bleed: '#c8c4b8' };
    box(11, 3.0, 2.6, -40, TOWN_Y + 1.9, -30, AU);
    box(11.04, 0.5, 2.64, -40, TOWN_Y + 1.2, -30, { tag: 'autobus', col: '#2f6fa8', bleed: '#1c4a74', solid: false });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(1.3, 1.0, 0.06, -44.6 + i * 1.7, TOWN_Y + 2.6, -30 + s * 1.32, { tag: 'autobus', col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
    box(0.06, 1.2, 2.2, -45.52, TOWN_Y + 2.5, -30, { tag: 'autobus', col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
    for (const x of [-43.5, -36.5]) for (const s of [-1, 1]) A(G.CYL16, x, TOWN_Y + 0.5, -30 + s * 1.25, { tag: 'autobus', col: '#2b2e32', bleed: '#16181a', solid: false }, 0, Math.PI / 2, 0, [0.5, 0.3, 0.5]);
  });
  b.object(() => {      // the souvenir stall ('suvenir') and its postcards ('razglednica')
    box(3.2, 0.9, 1.2, -14, TOWN_Y + 0.45, -30, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const [ox, s] of [[-1.0, 0.36], [-0.3, 0.28], [0.4, 0.32], [1.0, 0.24]]) {
      // little pyramids, each in its own colour on a dark foot with a brass plate
      const [c, d] = { '-1': ['#8fae58', '#5f8232'], '-0.3': ['#d98a4a', '#9c5520'], 0.4: ['#5f9fc4', '#2f6a94'], 1: ['#c9574a', '#8a2c22'] }[ox];
      box(s * 1.7, 0.07, s * 1.7, -14 + ox, TOWN_Y + 0.935, -30, { tag: 'suvenir', col: '#5a4030', bleed: '#38261a' });
      A(G.CONE4, -14 + ox, TOWN_Y + 0.97 + s / 2, -30, { tag: 'suvenir', col: c, bleed: d }, Math.PI / 4, 0, 0, [s, s, s]);
      box(s * 0.7, 0.036, 0.02, -14 + ox, TOWN_Y + 0.937, -30 + s * 0.86, { tag: 'suvenir', col: '#e0b84a', bleed: '#a07820', solid: false, ink: false });
    }
    box(0.1, 1.6, 0.1, -11.6, TOWN_Y + 0.8, -30, { tag: 'props', col: '#5a5e64', bleed: '#383b40' });
    for (let i = 0; i < 6; i++) {      // each one a white card with its picture: the sky, the hill that looks like a pyramid, the sun
      const x = -11.6 + (i % 2 ? 0.28 : -0.28), y = TOWN_Y + 0.7 + Math.floor(i / 2) * 0.42, C = { tag: 'razglednica', solid: false, ink: false };
      box(0.5, 0.36, 0.04, x, y, -29.9, { tag: 'razglednica', col: '#f6efdc', bleed: '#b9ab8c' });
      box(0.43, 0.29, 0.03, x, y, -29.875, { ...C, col: ['#7ab8e0', '#f2b45c', '#9ad0e6'][i % 3], bleed: ['#4a86b8', '#cf7d2c', '#5f9fc4'][i % 3] });
      A(G.CONE4, x + 0.03, y - 0.045, -29.858, { ...C, col: ['#6f9a3c', '#8a6a3a', '#5f9a46'][i % 3], bleed: '#3f6426' }, 0, 0, 0, [0.17, 0.19, 0.022]);
      A(G.CYL, x - 0.13, y + 0.08, -29.855, { ...C, col: '#fff0a8', bleed: '#e8b83a' }, 0, Math.PI / 2, 0, [0.036, 0.008, 0.036]);
    }
  });
  b.object(() => {      // the trail map ('karta') on its board
    for (const ox of [-1.2, 1.2]) box(0.16, 2.4, 0.16, -30 + ox, TOWN_Y + 1.2, -46, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(2.6, 1.6, 0.12, -30, TOWN_Y + 1.9, -46, { tag: 'karta', col: '#e8dfc4', bleed: '#c4b896' });
    // on it: the hill in the middle, the red path that climbs it in zigzags, the two rivers in blue, the town's roofs
    const KA = { tag: 'karta', solid: false, ink: false };
    A(G.CONE4, -29.85, TOWN_Y + 2.06, -45.92, { ...KA, col: '#8fae58', bleed: '#5f8232', ink: true }, 0, 0, 0, [0.72, 0.9, 0.07]);
    for (const [x, y, L, a] of [[-29.95, 1.75, 0.62, 0.28], [-29.86, 1.95, 0.5, -0.3], [-29.86, 2.12, 0.34, 0.34], [-29.85, 2.27, 0.2, -0.4]]) box(L, 0.045, 0.03, x, TOWN_Y + y, -45.85, { ...KA, col: '#d2382c', bleed: '#94201a' }, 0, 0, a);
    box(2.4, 0.09, 0.03, -30, TOWN_Y + 1.42, -45.93, { ...KA, col: '#3f8fc4', bleed: '#22608e' }, 0, 0, -0.03);
    box(0.09, 0.28, 0.03, -29.4, TOWN_Y + 1.27, -45.93, { ...KA, col: '#3f8fc4', bleed: '#22608e' });
    for (const ox of [-0.95, -0.72, -0.5, 0.85]) box(0.13, 0.11, 0.03, -30 + ox, TOWN_Y + 1.24, -45.93, { ...KA, col: '#c9583a', bleed: '#8f3520' });
  });
  people.push({ kind: 'photo', x: -22, y: TOWN_Y + 0.11, z: -39.7, ry: Math.PI, tag: 'turista', woman: true, scarfChoice: 'no' });
  b.object(() => {      // a bench, a backpack ('ruksak') left on it
    box(2.2, 0.1, 0.6, -26, TOWN_Y + 0.5, -22, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const ox of [-0.9, 0.9]) box(0.1, 0.5, 0.55, -26 + ox, TOWN_Y + 0.25, -22, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    // round at the top, a flap held by two straps with buckles, a pocket in front, the shoulder straps behind, a rolled mat on top
    b.push(mat4(-25.4, TOWN_Y + 0.55, -22, 0.3));
    const RU = { tag: 'ruksak', col: '#d24a2e', bleed: '#93291a' }, DR = { tag: 'ruksak', col: '#a5301c', bleed: '#6f1a0d' }, BR = { tag: 'ruksak', col: '#5a3a22', bleed: '#38220f', solid: false };
    A(G.CYL12, 0, 0.24, 0, RU, 0, 0, 0, [0.27, 0.48, 0.17]);
    A(G.HEMI, 0, 0.48, 0, { ...RU, edge: 60 }, 0, 0, 0, [0.27, 0.13, 0.17]);
    A(G.HEMI, 0, 0.42, 0.012, { ...DR, edge: 60 }, 0, 0, 0, [0.285, 0.22, 0.19]);
    A(G.CYL12, 0, 0.17, 0.13, DR, 0, 0, 0, [0.17, 0.24, 0.1]);
    for (const s of [-1, 1]) {
      box(0.045, 0.32, 0.02, s * 0.12, 0.31, 0.205, BR);
      box(0.075, 0.06, 0.03, s * 0.12, 0.27, 0.216, { ...BR, col: '#e0b84a', bleed: '#a07820' });
      box(0.06, 0.44, 0.025, s * 0.12, 0.3, -0.195, BR, 0, 0.06, s * 0.08);
    }
    A(G.CYL12, 0, 0.7, 0, { tag: 'ruksak', col: '#3f7a9a', bleed: '#28526a', hull: true }, 0, 0, Math.PI / 2, [0.085, 0.56, 0.085]);
    b.pop();
  });
  people.push({ kind: 'walk', x: -36, y: TOWN_Y + 0.04, z: -42, to: [-8, -42], speed: 0.8, tag: 'passerby' });
  // a road bridge over the Bosna to the hill
  b.object(() => {
    const RB = { tag: 'town', col: '#c8c4b8', bleed: '#9c988c' };
    box(6, 0.6, B1 - B0 + 6, -100, TOWN_Y + 1.0, (B0 + B1) / 2, { ...RB, pat: PAT.cobble, ps: 0.6 });
    for (const sx of [-2.9, 2.9]) box(0.2, 0.7, B1 - B0 + 6, -100 + sx, TOWN_Y + 1.6, (B0 + B1) / 2, { ...RB, wall: true });
    for (const z of [26, 38]) box(2, TOWN_Y + 1.5, 2, -100, (TOWN_Y + 0.1) / 2, z, RB);
    for (const s of [-1, 1]) {      // its ends rest on the banks, the road runs up to them
      box(6, 1.3, 2.9, -100, TOWN_Y + 0.15, (B0 + B1) / 2 + s * 13.5, RB);
      box(6, 0.5, 4.6, -100, TOWN_Y + 0.4, (B0 + B1) / 2 + s * 17.05, { ...RB, pat: PAT.cobble, ps: 0.6 }, 0, s * 0.31, 0);
    }
  });

  // ==================== SPRING ====================
  // cherry trees in blossom ('tresnja'); a nest with eggs ('jaje') in one; bees ('pcela')
  for (const [x, z] of [[-60, 102], [-28, 112], [20, 112], [48, 70], [92, 74], [-70, 50]]) {
    tree(x, TOWN_Y, z, 1.05, 'round', 'tresnja', BLOSSOM[0], BLOSSOM[1]);
    b.object(() => {      // fuller: smaller clouds of blossom round the big one (away from the nest)
      PUFFS[x === 20 ? 1 : 0].forEach((g, i) => A(g, x, TOWN_Y, z, { tag: 'tresnja', col: [1, 1, 0, 1, 0, 0][i] ? '#efb3c8' : BLOSSOM[0], bleed: BLOSSOM[1], hull: true, solid: false, sway: 0.12 }));
    });
    petalEmitters.push({ x, y: TOWN_Y + 4.8, z, r: 2.2 });
  }
  b.object(() => {
    // the branch grows out of the trunk of the tree at (20, 112), out over the Fojnica; the nest sits on it, its end is free (the bird lands there)
    const BR = { tag: 'tresnja', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1] };
    for (const [p, q, r] of [[[20, 1.75, 112], [21.7, 2.36, 112.9], 0.13], [[21.6, 2.34, 112.85], [24.1, 2.44, 114.1], 0.1], [[23.0, 2.4, 113.55], [23.5, 2.85, 113.1], 0.035]]) {
      const d = V(...q).sub(V(...p)), L = d.length();
      A(G.CYL, (p[0] + q[0]) / 2, TOWN_Y + (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { ...BR, solid: r > 0.05 }, Math.atan2(d.x, d.z), Math.acos(d.y / L), 0, [r, L, r]);
    }
    const NS = { tag: 'jaje', col: '#8a6a44', bleed: '#5e4628' };
    A(G.CYL12, 22.4, TOWN_Y + 2.5, 113.25, NS, 0, 0, 0, [0.4, 0.09, 0.4]);
    A(NEST, 22.4, TOWN_Y + 2.58, 113.25, { ...NS, hull: true, edge: 60 });
    for (let i = 0; i < 9; i++) A(G.CYL, 22.4 + Math.cos(i * 0.7) * 0.42, TOWN_Y + 2.58 + (i % 3) * 0.05, 113.25 + Math.sin(i * 0.7) * 0.42, { ...NS, col: '#6b4d2c', solid: false }, -i * 0.7 + 0.5, Math.PI / 2 - 0.2, 0, [0.016, 0.42, 0.016]);      // twigs that stick out
    for (const [ox, oz, a] of [[-0.12, 0.07, 0.4], [0.13, 0.05, 2.0], [0.0, -0.13, 1.2]]) A(G.SPHERE, 22.4 + ox, TOWN_Y + 2.66, 113.25 + oz, { tag: 'jaje', col: '#8fd0e4', bleed: '#4f97b0', hull: true }, a, 0.2, 0, [0.095, 0.095, 0.13]);
  });
  // a low branch in blossom on the open side of the tree at (48, 70): the bees fly in front of it
  b.object(() => {
    const d = V(0.9, 0.55, -2.7), L = d.length();
    A(G.CYL, 48.45, TOWN_Y + 2.38, 68.65, { tag: 'tresnja', col: PAL.WOOD_D[0], bleed: PAL.WOOD_D[1] }, Math.atan2(d.x, d.z), Math.acos(d.y / L), 0, [0.08, L, 0.08]);
    for (const [ox, oy, oz, r] of [[0.1, 0, 0, 0.42], [-0.45, 0.1, 0.25, 0.34], [0.5, 0.12, 0.3, 0.36], [0.05, 0.3, 0.45, 0.4]]) A(G.ICO, 48.9 + ox, TOWN_Y + 2.7 + oy, 67.4 + oz, { tag: 'tresnja', col: '#f5c9d8', bleed: '#d5809e', hull: true, solid: false, sway: 0.06 }, 0, 0, 0, [r, r * 0.85, r]);
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); scene.add(g);
    const wings = winging('bee', {}, 'pcela', g, 1.6);
    // (in the open before the low branch, none of them in the tree: they circle over the place where the bird lands)
    k.flyers.push({ g, wings, c: V(47.6 + i * 0.68, TOWN_Y + 1.75 + (i % 2) * 0.5, 66.4 - (i % 2) * 0.3), rx: 0.8, rz: 0.5, ry: 0.14, speed: 1.4 + i * 0.2, phase: i * 1.6, flap: 40 });
  }
  // flowers: primroses ('jaglac'), dandelions ('maslacak'), daisies ('tratincica'); round the place where one lands they are big, each with its stalk, petals and heart
  let nFlower = 0;
  const DANDELION = mergeGeometries([[1, 0, 0], [0.8, 0.05, 0.3], [0.58, 0.1, 0.75], [0.36, 0.14, 1.2]].map(([s, y, a]) => FLOWER.clone().scale(s, 1, s).rotateY(a).translate(0, y, 0)));      // (petals over petals up to the middle, no dark heart: that was a sunflower)
  const flower = (t, x, z, h, s, petal, heart, geo = FLOWER) => {
    box(0.024, h, 0.024, x, TOWN_Y + 0.08 + h / 2, z, { tag: t, col: '#6a9a40', bleed: '#4a7028', solid: false, ink: false });
    A(geo, x, TOWN_Y + 0.08 + h, z, { tag: t, col: petal[0], bleed: petal[1], solid: false, ink: (nFlower++) % 3 === 0 && geo === FLOWER }, 0, -0.75, h * 9 % 0.5 - 0.25, [s, 1, s]);
    A(G.ICO0, x, TOWN_Y + 0.125 + h, z - 0.035, { tag: t, col: heart[0], bleed: heart[1], solid: false, ink: false }, 0, -0.75, 0, [s * 0.2, 0.05, s * 0.2]);
    for (const a of [h * 20, h * 20 + 2.6]) A(small.LEAF, x + Math.sin(a) * 0.13, TOWN_Y + 0.13, z + Math.cos(a) * 0.13, { tag: t, col: '#7fae48', bleed: '#4f7a28', solid: false, ink: false }, a, -0.25, 0, [0.09, 0.012, 0.26]);
  };
  b.object(() => { for (let i = 0; i < 24; i++) { const x = -54 + rr(-3, 3), z = 122 + rr(-3, 3); A(FLOWER, x, TOWN_Y + 0.07 + 0.12 * Math.sqrt(Math.max(0, 1 - ((x + 54) ** 2 + (z - 122) ** 2) / 10.2)), z, { tag: 'jaglac', col: '#f7e98e', bleed: '#d3b63a', solid: false, ink: i % 4 === 0 }, i, 0, 0, [0.3, 1, 0.3]); }
    for (let i = 0; i < 11; i++) flower('jaglac', -54 + Math.cos(i * 2.4) * (0.75 + (i * 7 % 5) * 0.36), 122 + Math.sin(i * 2.4) * (0.75 + (i * 7 % 5) * 0.36), 0.12 + (i % 3) * 0.05, 0.3, ['#f9ec96', '#d8b83c'], ['#ee9a2a', '#b8641a']); A(G.ICO, -54, TOWN_Y + 0.08, 122, { tag: 'jaglac', col: '#6a9a40', bleed: '#4a7028' }, 0, 0, 0, [3.2, 0.12, 3.2]); });
  b.object(() => { for (let i = 0; i < 50; i++) A(FLOWER, rr(80, 110), TOWN_Y + 0.11, rr(130, 150), { tag: 'maslacak', col: '#f4c42a', bleed: '#c8960e', solid: false, ink: i % 4 === 0 }, i, 0, 0, [0.42, 1, 0.42]); box(32, 0.1, 22, 95, TOWN_Y + 0.05, 140, { tag: 'maslacak', col: '#94b85a', bleed: '#6a9036', pat: PAT.grass });
    for (let i = 0; i < 17; i++) flower('maslacak', 95 + Math.cos(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 140 + Math.sin(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 0.2 + (i % 4) * 0.06, 0.34, ['#ffd62e', '#e0a014'], ['#ffd62e', '#e0a014'], DANDELION);
  });
  b.object(() => { for (let i = 0; i < 40; i++) A(FLOWER, rr(58, 76), TOWN_Y + 0.11, rr(128, 146), { tag: 'tratincica', col: '#fbfbf4', bleed: '#c5d6e4', solid: false, ink: i % 4 === 0 }, i, 0, 0, [0.4, 1, 0.4]); box(20, 0.1, 20, 67, TOWN_Y + 0.05, 137, { tag: 'tratincica', col: '#9cbe5e', bleed: '#70943a', pat: PAT.grass });
    for (let i = 0; i < 17; i++) flower('tratincica', 67 + Math.cos(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 137 + Math.sin(i * 2.4) * (0.75 + (i * 7 % 6) * 0.4), 0.2 + (i % 4) * 0.06, 0.34, ['#fdfdf6', '#b9cfe0'], ['#f4c42a', '#cf8a10']);
  });
  // the frog ('zaba') on a lily pad by the bank, ducks ('patka') on the Bosna, a blackbird ('kos'), a snail ('puz')
  b.object(() => {
    A(G.CYL16, -60, 0.04, 41.6, { tag: 'riverbank', col: '#6a9a40', bleed: '#4a7028' }, 0, 0, 0, [0.9, 0.04, 0.9]);
    for (const [px, pz, r] of [[-61.5, 42.3, 0.55], [-58.8, 42.6, 0.62], [-61.0, 40.6, 0.4]]) A(G.CYL16, px, 0.035, pz, { tag: 'riverbank', col: '#7aa848', bleed: '#527a2c', solid: false }, 0, 0, 0, [r, 0.03, r]);
    // it looks out over the river, towards the one who comes
    b.push(mat4(-60, 0.06, 41.6, Math.PI + 0.35));
    A(beast('frog'), 0, 0, 0, { tag: 'zaba', orb: 'zaba', hull: true }, 0, 0, 0, 1.5);
    b.pop();
  });
  for (const [hx, hz, ph] of [[-12, 32, 0], [-8, 34, 1.3], [-14, 35, 2.6]]) {
    const g = new THREE.Group(); g.position.set(hx, 0.05, hz); g.rotation.y = 2.0 + ph * 0.75; scene.add(g);
    moving('duck', ph ? {} : { drake: true }, 'patka', g, 1.5);
    k.fish.push({ g, home: V(hx, 0.05, hz), rx: 2.2, rz: 1.2, speed: 0.25, phase: ph });
  }
  b.object(() => { A(G.CYL, -20, TOWN_Y + 0.7, 124, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.14, 1.4, 0.14]); });
  {
    const g = new THREE.Group(); g.position.set(-20, TOWN_Y + 1.4, 124); g.rotation.y = 2.5; scene.add(g);
    moving('crow', { kos: true }, 'kos', g, 0.85);
    k.birds.push({ g, ry: 2.5, phase: 0.8 });
  }
  b.object(() => {
    A(G.CYL, -56, TOWN_Y + 0.24, 48, { tag: 'props', col: STONE[0], bleed: STONE[1] }, 0.3, 0, 0, [0.72, 0.48, 0.58]);      // (a stone with a flat top)
    b.push(mat4(-56, TOWN_Y + 0.48, 48, 2.0));
    A(beast('snail'), 0, 0, 0, { tag: 'puz', orb: 'puz', hull: true }, 0, 0, 0, 1.05);
    b.pop();
  });
  // the rainbow ('duga') over the valley after a shower
  b.object(() => {
    for (const [i, c] of ['#e84a3a', '#f29a2a', '#f2dc3a', '#6ab84a', '#3a8ad8', '#7a5ac8'].entries()) A(new THREE.TorusGeometry(90 - i * 1.6, 0.8, 6, 64, Math.PI), 90, -8, -70, { tag: 'duga', col: c, bleed: c, hatch: 0, solid: false, air: true, ink: false });
  });

  // ==================== HOUSES, TREES, PEOPLE ====================
  {
    const keep = [[-50, -30, 48, 70], [-34, 0, 72, 80], [-2, 10, 50, 68], [-18, -4, 92, 108], [44, 90, 88, 112], [-182, -56, 54, 126], [-76, -52, 62, 106], [50, 112, 126, 152], [-60, -48, 116, 128], [-24, -16, 120, 128], [F0 - 6, F1 + 6, 40, 230]];
    const placed = [[-60, 102], [-28, 112], [20, 112], [48, 70], [92, 74], [-70, 50], [-56, 48]];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (let x = -120; x <= 130; x += 12) for (let z = 54; z <= 190; z += 11.5) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.25) continue;
      placed.push([hx, hz]);
      house({ x: hx, y: TOWN_Y, z: hz, w: rr(6.4, 8), d: rr(5.2, 6.4), h: rr(2.9, 3.2), ry: Math.PI + rr(-0.1, 0.1), floors: R() < 0.5 ? 2 : 1, roof: 'tile' });
    }
  }
  k.hills([[-200, -40, 70, 40, 90], [200, -60, 70, 44, 90], [0, 240, 160, 30, 50], [-220, 160, 60, 30, 80], [220, 160, 60, 30, 80]], ['#8fae58', '#668636']);
  for (const [x, z, kind] of [[-90, 10, 'willow'], [-50, 12, 'willow'], [40, 12, 'willow'], [-110, 52, 'poplar'], [110, 10, 'poplar'], [-60, -10, 'round'], [10, -16, 'round'], [60, -30, 'round']]) tree(x, TOWN_Y, z, 1.1, kind, 'riverbank', '#86b04e', '#5d8634');
  people.push({ kind: 'walk', x: -36, y: TOWN_Y + 0.04, z: 72.6, to: [0, 72.6], speed: 0.85, tag: 'passerby', woman: true, scarfChoice: 'yes' });
  people.push({ kind: 'walk', x: 21.0, y: TOWN_Y + 0.77, z: 80.4, to: [39.0, 80.4], speed: 0.8, tag: 'passerby' });
  people.push({ kind: 'chat', x: -24.6, y: TOWN_Y + 0.04, z: 72.0, ry: 0.6, tag: 'passerby' });
  people.push({ kind: 'chat', x: -23.6, y: TOWN_Y + 0.04, z: 72.8, ry: -2.4, tag: 'passerby', woman: true, scarfChoice: 'no' });

  // ==================== THE ORBS ====================
  orb('most', [(F0 + F1) / 2, TOWN_Y + 1, 80], 18, 'combo', TOWN_Y + 1.4, {
    stage: 0, at: V((F0 + F1) / 2, TOWN_Y + 3.0, 80), near: { p: [(F0 + F1) / 2, TOWN_Y + 0.75, 80], r: 2.2 },
    view: { from: [18, 6, 96], to: [42, 6, 96], look: [30, TOWN_Y + 1, 80] },
    wideView: { from: [10, 16, 104], to: [50, 16, 104], look: [30, 2, 70], lookTo: [30, 2, 70] },
  });
  orb('usce', [30, 0, 36], 14, 'wide', 0.5, { at: V(30, 2.4, 34), swim: { p: [30, 0, 34], r: 4.5 }, view: { from: [17, 8, 58], to: [30, 8.5, 60], look: [33, 0, 37] }, wideView: { from: [2, 44, 104], to: [6, 43, 101], look: [36, 0, 34], lookTo: [36, 0, 34] }, also: ['rijeke'] });
  orb('suma', [-40, 20, -96], 40, 'wide', 30, { at: V(-25, pyrY(-25, -52) + 2.4, -52), near: { p: [-25, pyrY(-25, -52) + 0.25, -52], r: 1.4 }, view: { from: [-70, 26, -20], to: [-40, 30, -10], look: [-40, 22, -100] }, wideView: { from: [-96, 15, -92], to: [-94, 16, -97], look: [-50, 21, -122], lookTo: [-50, 21, -122] } });
  orb('staza', [0, 30, -84], 30, 'wide', 30, { at: V(20, pyrY(20, -64) + 2.4, -64), near: { p: [20, pyrY(20, -64) + 0.25, -64], r: 1.4 }, view: { from: [-10, 34, -20], to: [20, 38, -20], look: [0, 30, -86] }, wideView: { from: [-14, 12, -24], to: [-8, 13, -22], look: [4, 20, -72], lookTo: [4, 20, -72] } });      // (from the foot of the hill: from above the steps were a railway)
  orb('vidikovac', [VK[0], VK[1], VK[2]], 5, 'close', VK[1] + 1.4, { at: V(VK[0] - 1.4, VK[1] + 2.2, VK[2] - 0.8), near: { p: [VK[0] - 1.4, VK[1] + 0.15, VK[2] - 0.8], r: 1.2 }, view: { from: [-39, 35.2, -69.7], to: [-37.8, 34.9, -68.7], look: [-30, 31.8, -77.4] }, also: ['posjetioci', 'dvogled'] });
  orb('vrh', [1.6, PY0 + PHT + 1.2, PZ - 1.6], 2.4, 'close', PY0 + PHT + 2.4, { view: { from: [-45.9, 80.2, -71.4], to: [-43.2, 79.5, -73.4], look: [0, 68, PZ] } });
  orb('blok', [24, 3, -54], 18, 'close', 7.2, { at: V(24, 9.0, -56.4), view: { from: [12, 8, -36], to: [36, 8, -36], look: [24, 3, -54] } });
  orb('arheolog', [22.6, TOWN_Y + 1, -48.7], 2.6, 'close', TOWN_Y + 2.2, { at: V(20.0, TOWN_Y + 2.2, -47.6), near: { p: [20.0, TOWN_Y, -47.6], r: 0.9 }, view: { from: [21.4, TOWN_Y + 2.9, -42.7], to: [22.3, TOWN_Y + 2.8, -43.0], look: [23.2, TOWN_Y + 0.9, -48.8] }, also: ['iskop', 'cetka', 'blok'] });
  orb('lopata', [28.4, TOWN_Y + 0.8, -50.8], 2, 'close', TOWN_Y + 1.8, { at: V(28.6, TOWN_Y + 2.0, -48.6), near: { p: [28.6, TOWN_Y, -48.6], r: 0.9 } });
  orb('kolica', [16.6, TOWN_Y + 0.6, -46], 2.4, 'close', TOWN_Y + 1.4, { at: V(14.4, TOWN_Y + 2.0, -46), near: { p: [14.4, TOWN_Y, -46], r: 0.9 }, view: { from: [20.7, TOWN_Y + 2.4, -42.4], to: [20.2, TOWN_Y + 2.25, -41.9], look: [16.6, TOWN_Y + 0.6, -46.0] } });      // (from the side: one wheel, two handles)
  orb('cetka', [20.3, TOWN_Y + 0.06, -52], 1.2, 'close', TOWN_Y + 0.6, { at: V(20.3, TOWN_Y + 2.0, -52.4), near: { p: [20.3, TOWN_Y, -52.4], r: 0.6 } });

  orb('ulaz', [-80.4, TOWN_Y + 2.4, 90], 5, 'close', TOWN_Y + 5.4, { view: { from: [-66.6, TOWN_Y + 2.3, 92.9], to: [-68.6, TOWN_Y + 2.1, 92.0], look: [-82, TOWN_Y + 2.1, 90] }, also: ['tunel'] });
  orb('tunel', [-100, TOWN_Y + 1.5, 90], 20, 'combo', TOWN_Y + 1.6, { at: V(-92, TOWN_Y + 1.6, 90), near: { p: [-92, TOWN_Y, 90], r: 1.2 }, view: { from: [-84.4, TOWN_Y + 1.8, 90], to: [-88, TOWN_Y + 1.8, 90], look: [-104, TOWN_Y + 1.4, 90] }, wideView: { from: [-86, TOWN_Y + 2.0, 89.4], to: [-90, TOWN_Y + 2.0, 90.6], look: [-120, TOWN_Y + 1.2, 90], lookTo: [-120, TOWN_Y + 1.2, 90] } });
  orb('podgrada', [-118, TOWN_Y + 1.5, 90], 4, 'close', TOWN_Y + 1.8, { at: V(-121, TOWN_Y + 1.6, 90), near: { p: [-121, TOWN_Y, 90], r: 1.0 }, view: { from: [-113.4, TOWN_Y + 1.8, 90], to: [-115.0, TOWN_Y + 1.8, 89.6], look: [-122, TOWN_Y + 1.6, 90] } });
  orb('lampa', [-135.7, CEIL - 0.45, 90], 1.6, 'close', CEIL - 0.6, { at: V(-138, TOWN_Y + 1.6, 90), near: { p: [-138, TOWN_Y, 90], r: 1.0 }, view: { from: [-131.4, TOWN_Y + 2.0, 90], to: [-132.4, TOWN_Y + 2.0, 89.4], look: [-135.8, CEIL - 0.45, 90] } });
  orb('megalit', [-110.4, TOWN_Y + 1.1, 111.3], 5, 'close', TOWN_Y + 2.4, { at: V(-110.4, TOWN_Y + 3.3, 111.2), view: { from: [-104.4, TOWN_Y + 3.3, 106.6], to: [-104.9, TOWN_Y + 3.1, 106.4], look: [-109.6, TOWN_Y + 0.8, 111.4] }, also: ['posjetioci'] });
  orb('vodic', [-132.4, TOWN_Y + 1.2, 67.4], 2.4, 'close', TOWN_Y + 2.2, { at: V(-129.4, TOWN_Y + 1.8, 70.6), near: { p: [-129.4, TOWN_Y, 70.6], r: 0.9 }, view: { from: [-128.0, TOWN_Y + 2.7, 73.3], to: [-128.5, TOWN_Y + 2.6, 73.1], look: [-132.6, TOWN_Y + 1.15, 68] }, also: ['posjetioci'] });
  orb('labirint', [-64, TOWN_Y + 0.2, 74], 10, 'close', TOWN_Y + 0.6, { at: V(-64, TOWN_Y + 2.2, 74), near: { p: [-64, TOWN_Y, 74], r: 1.2 }, view: { from: [-52, 9, 64], to: [-52, 9, 84], look: [-64, TOWN_Y, 74] } });
  orb('skulptura', [-64, TOWN_Y + 2.6, 100], 4, 'close', TOWN_Y + 5.8);

  orb('kozara', [-40, TOWN_Y + 3, 62], 14, 'close', TOWN_Y + 7.4, { view: { from: [-49, 6.6, 41], to: [-47, 6.3, 41.5], look: [-41, 4, 58] }, also: ['koza'] });
  orb('koza', [-42, TOWN_Y + 1.5, 52], 10, 'close', TOWN_Y + 2.6, { at: V(-42, TOWN_Y + 2.2, 49.6), near: { p: [-42, TOWN_Y, 49.6], r: 0.9 }, view: { from: [-50, 4, 46], to: [-34, 4, 46], look: [-42, TOWN_Y + 1.4, 52] } });
  orb('kozar', [-31.4, TOWN_Y + 1, 55.2], 2.4, 'close', TOWN_Y + 2.2, { at: V(-32.0, TOWN_Y + 2.2, 52.0), near: { p: [-32.0, TOWN_Y, 52.0], r: 0.9 }, view: { from: [-28.9, TOWN_Y + 2.8, 49.3], to: [-30, TOWN_Y + 2.7, 49.5], look: [-31.5, TOWN_Y + 0.95, 55] }, also: ['koza'] });
  orb('torba', [-30, TOWN_Y + 1.7, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-30, TOWN_Y + 2.2, 73.6), near: { p: [-30, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-31.6, TOWN_Y + 2.1, 72.2], to: [-28.8, TOWN_Y + 2.1, 72.0], look: [-30, TOWN_Y + 1.6, 75.45] } });
  orb('jakna', [-22, TOWN_Y + 1.55, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-21.2, TOWN_Y + 2.2, 73.6), near: { p: [-21.2, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-21.4, TOWN_Y + 2.0, 71.9], to: [-19.6, TOWN_Y + 2.0, 72.3], look: [-22, TOWN_Y + 1.5, 75.45] } });
  orb('opanci', [-14, TOWN_Y + 0.9, 75.9], 2.4, 'close', TOWN_Y + 3.2, { at: V(-14, TOWN_Y + 2.2, 73.6), near: { p: [-14, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-13.0, TOWN_Y + 1.85, 73.7], to: [-12.7, TOWN_Y + 1.8, 73.9], look: [-14.0, TOWN_Y + 0.88, 75.8] } });      // (from the side, for the toes)
  orb('kais', [-6, TOWN_Y + 1.6, 75.45], 2.6, 'close', TOWN_Y + 3.2, { at: V(-6, TOWN_Y + 2.2, 73.6), near: { p: [-6, TOWN_Y, 73.6], r: 0.9 }, view: { from: [-7.2, TOWN_Y + 2.1, 72.4], to: [-6.6, TOWN_Y + 2.0, 72.2], look: [-6.0, TOWN_Y + 1.62, 75.45] } });
  orb('cevapi', [3.65, TOWN_Y + 1.0, 53.4], 1.2, 'close', TOWN_Y + 1.6, { at: V(5.6, TOWN_Y + 2.0, 53.4), near: { p: [5.6, TOWN_Y, 53.4], r: 0.6 }, view: { from: [2.9, TOWN_Y + 1.8, 52.2], to: [3.1, TOWN_Y + 1.72, 52.3], look: [3.68, TOWN_Y + 0.93, 53.4] } });
  orb('somun', [4.0, TOWN_Y + 0.94, 53.4], 1.2, 'close', TOWN_Y + 1.6, { at: V(2.4, TOWN_Y + 2.0, 53.4), near: { p: [2.4, TOWN_Y, 53.4], r: 0.6 }, view: { from: [4.8, TOWN_Y + 1.9, 51.7], to: [4.5, TOWN_Y + 1.8, 51.7], look: [4.05, TOWN_Y + 0.9, 53.4] } });
  orb('dzamija', [-12, TOWN_Y + 4, 98], 12, 'close', TOWN_Y + 9.8, { view: { from: [-20, 12, 64], to: [-18, 11.5, 64.5], look: [-9.5, 10.5, 99] } });
  orb('samostan', [70, TOWN_Y + 5, 104], 28, 'combo', TOWN_Y + 13.6, { view: { from: [72, 38, 33], to: [77, 37, 33], look: [67, 13, 101] }, also: ['toranj'], wideView: { from: [44, 24, 70], to: [100, 24, 70], look: [70, 8, 104], lookTo: [70, 8, 104] } });
  orb('toranj', [56, TOWN_Y + 14, 97], 8, 'close', TOWN_Y + 16, { at: V(53.2, TOWN_Y + 17.8, 97), near: { p: [53.4, TOWN_Y + 16.05, 97], r: 0.6 }, view: { from: [43.5, 17.4, 38.3], to: [47.3, 16.8, 37.6], look: [56, 15.5, 97] } });

  orb('turista', [-22, TOWN_Y + 1, -40], 2.4, 'close', TOWN_Y + 2.2, { at: V(-20.0, TOWN_Y + 2.2, -38.6), near: { p: [-20.0, TOWN_Y, -38.6], r: 0.9 } });
  orb('autobus', [-40, TOWN_Y + 2, -30], 12, 'close', TOWN_Y + 3.4, { view: { from: [-47, TOWN_Y + 4.4, -18.5], to: [-37, TOWN_Y + 4.4, -17.5], look: [-40, TOWN_Y + 1.7, -30] } });
  orb('suvenir', [-14.2, TOWN_Y + 1.1, -30], 2.6, 'close', TOWN_Y + 1.8, { at: V(-16.4, TOWN_Y + 2.0, -29.2), near: { p: [-16.4, TOWN_Y, -29.2], r: 0.9 }, view: { from: [-14.8, TOWN_Y + 1.9, -27.2], to: [-12.9, TOWN_Y + 1.9, -27.2], look: [-14, TOWN_Y + 1.02, -30] } });
  orb('razglednica', [-11.6, TOWN_Y + 1.1, -29.9], 1.6, 'close', TOWN_Y + 2.0, { at: V(-10.1, TOWN_Y + 2.0, -29.0), near: { p: [-10.1, TOWN_Y, -29.0], r: 0.8 }, view: { from: [-12.4, TOWN_Y + 1.6, -27.5], to: [-10.9, TOWN_Y + 1.6, -27.4], look: [-11.5, TOWN_Y + 1.12, -29.9] } });
  orb('karta', [-30, TOWN_Y + 1.9, -46], 3, 'close', TOWN_Y + 3.2, { at: V(-28.1, TOWN_Y + 2.2, -44.4), near: { p: [-28.1, TOWN_Y, -44.4], r: 0.9 }, view: { from: [-31.5, TOWN_Y + 2.3, -42.4], to: [-29.2, TOWN_Y + 2.3, -42.0], look: [-30, TOWN_Y + 1.8, -46] } });
  orb('ruksak', [-25.4, TOWN_Y + 0.9, -22], 1.4, 'close', TOWN_Y + 1.6, { at: V(-27.0, TOWN_Y + 1.9, -22), near: { p: [-27.0, TOWN_Y + 0.55, -22], r: 0.5 }, view: { from: [-26.3, TOWN_Y + 1.7, -19.7], to: [-24.4, TOWN_Y + 1.7, -19.7], look: [-25.55, TOWN_Y + 0.95, -22] } });

  orb('tresnja', [48, TOWN_Y + 4.6, 70], 7, 'close', TOWN_Y + 7.0);
  orb('jaje', [22.4, TOWN_Y + 2.65, 113.25], 1.2, 'close', TOWN_Y + 3.0, { at: V(23.75, TOWN_Y + 4.0, 113.92), near: { p: [23.75, TOWN_Y + 2.5, 113.92], r: 0.8 }, view: { from: [20.9, TOWN_Y + 3.9, 115.6], to: [22.4, TOWN_Y + 3.9, 116.0], look: [22.4, TOWN_Y + 2.62, 113.25] } });
  orb('pcela', [48.6, TOWN_Y + 2.0, 66.3], 2.4, 'close', TOWN_Y + 4.2, { at: V(48.6, TOWN_Y + 2.2, 66.2), near: { p: [48.6, TOWN_Y, 66.2], r: 0.9 }, view: { from: [47.2, TOWN_Y + 1.9, 63.4], to: [50.2, TOWN_Y + 1.9, 63.3], look: [48.6, TOWN_Y + 2.0, 66.4] } });
  orb('jaglac', [-54, TOWN_Y + 0.12, 122], 6, 'close', TOWN_Y + 0.6, { at: V(-54, TOWN_Y + 2.0, 122), near: { p: [-54, TOWN_Y + 0.12, 122], r: 1.4 }, view: { from: [-55.6, TOWN_Y + 2.4, 118.6], to: [-52.4, TOWN_Y + 2.4, 118.6], look: [-54, TOWN_Y + 0.2, 121.5] } });
  orb('maslacak', [95, TOWN_Y + 0.12, 140], 22, 'combo', TOWN_Y + 0.6, { at: V(95, TOWN_Y + 2.2, 140), near: { p: [95, TOWN_Y + 0.1, 140], r: 1.6 }, view: { from: [93.4, TOWN_Y + 2.4, 136.2], to: [96.8, TOWN_Y + 2.4, 136.2], look: [95, TOWN_Y + 0.3, 139.5] }, wideView: { from: [89.5, 5.8, 134], to: [100.5, 5.8, 134], look: [95, 2.1, 140.6], lookTo: [95, 2.1, 140.6] } });      // (near enough for the flowers: from above one saw only the lawn)
  orb('tratincica', [67, TOWN_Y + 0.12, 137], 14, 'combo', TOWN_Y + 0.6, { at: V(67, TOWN_Y + 2.2, 137), near: { p: [67, TOWN_Y + 0.1, 137], r: 1.4 }, view: { from: [65.4, TOWN_Y + 2.4, 133.2], to: [68.8, TOWN_Y + 2.4, 133.2], look: [67, TOWN_Y + 0.3, 136.5] }, wideView: { from: [61.5, 5.8, 131], to: [72.5, 5.8, 131], look: [67, 2.1, 137.6], lookTo: [67, 2.1, 137.6] } });
  orb('zaba', [-60, 0.3, 41.6], 1.4, 'close', 0.8, { at: V(-60, 2.2, 38.8), swim: { p: [-60, 0, 38.8], r: 1.4 } });
  orb('patka', [-11, 0.2, 33.6], 4, 'close', 0.8, { at: V(-11, 2.2, 28.8), swim: { p: [-11, 0, 28.8], r: 2.0 } });
  orb('kos', [-20, TOWN_Y + 1.7, 124], 1.4, 'close', TOWN_Y + 2.2, { at: V(-21.4, TOWN_Y + 2.0, 124), near: { p: [-21.4, TOWN_Y, 124], r: 0.8 } });
  orb('puz', [-55.9, TOWN_Y + 0.72, 48], 1.0, 'close', TOWN_Y + 1.2, { at: V(-57.4, TOWN_Y + 1.8, 48), near: { p: [-57.4, TOWN_Y, 48], r: 0.7 } });
  orb('duga', [90, 40, -70], 120, 'wide', 30, { at: V(60, TOWN_Y + 2.4, -6), near: { p: [60, TOWN_Y, -6], r: 1.6 }, wideView: { from: [20, 14, 70], to: [60, 18, 80], look: [90, 40, -70], lookTo: [90, 40, -70] } });
  // the last: the pyramid itself, from its summit
  orb('piramida', [0, 36, PZ], 80, 'wide', PY0 + PHT + 0.4, {
    stage: 2, at: V(-2.6, PY0 + PHT + 2.2, PZ + 2.4), near: { p: [-2.6, PY0 + PHT, PZ + 2.4], r: 1.4 },
    view: { from: [-60, 50, -10], to: [60, 50, -10], look: [0, 36, PZ] },
    wideView: { from: [-172, 71, 50], to: [-158, 73.5, 59], look: [-4, 30, PZ + 2], lookTo: [-4, 30, PZ + 2] },
  });

  // ==================== DRAWN LAST OF ALL ====================
  // (so that every piece before keeps its number and every person his looks)
  for (const t of ['usce', 'suma', 'samostan']) tag(t).holdRest = 0;      // their question is asked in front of the whole
  // the west side of the hill is a real wood (one tree here and there was none): the trees stand close, round ones and firs
  b.object(() => {
    for (let i = 0; i < 104; i++) {
      const z = -152 + 66 * ((i * 0.6180339887) % 1), d = 29 + 36 * ((i * 0.7548776662) % 1), s = 0.95 + (i * 7 % 5) * 0.11, y = pyrY(-d, z), fir = i % 4 === 1;
      if (Math.abs(z - PZ) > d - 3) continue;
      A(G.CYL, -d, y + 1.0 * s, z, { tag: 'suma', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, 0, 0, 0, [0.2 * s, 2.6 * s, 0.2 * s]);
      if (fir) for (const [ty, r, h] of [[2.5, 1.7, 2.6], [4.3, 1.2, 2.3]]) A(G.CONE8, -d, y + ty * s, z, { tag: 'suma', col: '#3f7d46', bleed: '#28552c', hull: true, sway: 0.06, solid: false }, i, 0, 0, [r * s, h * s, r * s]);
      else A(G.ICO, -d, y + 3.1 * s, z, { tag: 'suma', col: ['#5f9a46', '#6fa64a', '#55903f'][i % 3], bleed: '#3f6e2c', hull: true, sway: 0.1, solid: false }, i, 0, 0, [1.9 * s, 1.8 * s, 1.9 * s]);
    }
  });
  // the hill's uppermost part in the colour of the summit: a thin cover over it (the little pillar alone was no "top")
  b.object(() => {
    const half = (y) => PH - (y - PY0) / PHT * (PH - PTOP) + 0.1, y1 = PY0 + PHT, y0 = y1 - 12, VR = { tag: 'vrh', col: '#8fae58', bleed: '#668636', pat: PAT.grass, ink: false, solid: false };
    A(new THREE.CylinderGeometry(half(y1) * Math.SQRT2, half(y0) * Math.SQRT2, y1 - y0, 4, 1, true).rotateY(Math.PI / 4), 0, (y0 + y1) / 2, PZ, VR);
    box(2 * PTOP + 0.2, 0.05, 2 * PTOP + 0.2, 0, y1, PZ, VR);
  });
  // the lookout: rails also at the sides, a bench, a telescope on its post, and one who looks out over the valley
  b.object(() => {
    const T = { tag: 'vidikovac', col: '#9a6c3e', bleed: '#6b4826', orb: 'vidikovac' }, IR = { tag: 'vidikovac', col: '#3d6f8c', bleed: '#27495e' }, y = VK[1] + 0.15;
    for (const s of [-1, 1]) for (const h of [0.55, 1.0]) box(0.1, 0.1, 3.4, VK[0] + s * 2.4, VK[1] + h, VK[2] + 0.28, { ...T, wall: true });
    box(4.9, 0.08, 0.08, VK[0], VK[1] + 0.55, VK[2] + 1.95, { ...T, wall: true });
    box(1.5, 0.08, 0.42, VK[0] + 1.3, y + 0.46, VK[2] + 0.0, { ...T, pat: PAT.planks, ps: 3 });
    for (const s of [-1, 1]) box(0.09, 0.44, 0.36, VK[0] + 1.3 + s * 0.6, y + 0.21, VK[2] + 0.0, T);
    A(G.CYL12, VK[0] - 0.9, y + 0.55, VK[2] + 1.35, IR, 0, 0, 0, [0.07, 1.1, 0.07]);
    A(G.CYL12, VK[0] - 0.9, y + 0.03, VK[2] + 1.35, IR, 0, 0, 0, [0.2, 0.06, 0.2]);
    b.push(mat4(VK[0] - 0.9, y + 1.26, VK[2] + 1.35, 0, 0.1));
    box(0.2, 0.2, 0.34, 0, 0, 0, IR);
    A(G.CYL12, 0, 0.01, 0.34, IR, 0, Math.PI / 2, 0, [0.12, 0.42, 0.12]);
    A(G.CYL12, 0, 0.01, 0.56, { ...IR, col: '#22303a', bleed: '#141c22', solid: false }, 0, Math.PI / 2, 0, [0.095, 0.02, 0.095]);
    for (const s of [-1, 1]) A(G.CYL, s * 0.05, 0.03, -0.24, { ...IR, col: '#22303a', bleed: '#141c22', solid: false }, 0, Math.PI / 2, 0, [0.035, 0.14, 0.035]);
    b.pop();
  });
  // the dig ('iskop'): earth laid open, strings on pegs, an old jar half out of the ground, a bowl, shards
  b.object(() => {
    const E = { tag: 'iskop', col: '#9a7048', bleed: '#6b4a2c' }, P = { tag: 'iskop', col: '#cf7040', bleed: '#94431f' }, S1 = { tag: 'iskop', col: '#fbf7ea', bleed: '#d8d0b8', solid: false, ink: false }, y = TOWN_Y + 0.16;
    box(4.4, 0.1, 2.8, 25.1, y - 0.05, -48.6, E);
    for (const x of [23.0, 24.4, 25.8, 27.2]) { for (const z of [-49.9, -47.3]) box(0.06, 0.42, 0.06, x, y + 0.2, z, { tag: 'iskop', col: WOOD_W[0], bleed: WOOD_W[1] }); box(0.018, 0.018, 2.6, x, y + 0.36, -48.6, S1); }
    for (const z of [-49.9, -48.6, -47.3]) box(4.2, 0.018, 0.018, 25.1, y + 0.36, z, S1);
    b.push(mat4(24.9, y + 0.14, -48.1, 1.0, -0.32));      // the jar lies on its side, its mouth up
    A(G.SPHERE, 0, 0, 0, { ...P, hull: true }, 0, 0, 0, [0.36, 0.36, 0.5]);
    A(G.CYL12, 0, 0, 0.56, P, 0, Math.PI / 2, 0, [0.13, 0.3, 0.13]);
    A(G.CYL12, 0, 0, 0.72, { ...P, col: '#b85a30' }, 0, Math.PI / 2, 0, [0.18, 0.06, 0.18]);
    for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.16, 0.035, 6, 12), s * 0.24, 0, 0.5, { ...P, solid: false }, 0, Math.PI / 2, 0, 1);
    b.pop();
    A(G.HEMI, 26.2, y + 0.16, -49.1, { ...P, col: '#b85a30' }, 0, Math.PI, 0, [0.24, 0.16, 0.24]);
    A(G.CYL12, 26.2, y + 0.155, -49.1, { ...P, col: '#7a3a1c', bleed: '#4f2410', solid: false }, 0, 0, 0, [0.21, 0.02, 0.21]);
    for (const [x, z, a, s] of [[23.7, -49.2, 0.4, 0.2], [24.1, -49.4, 1.7, 0.15], [25.7, -47.7, 2.6, 0.18], [26.6, -47.9, 0.9, 0.14], [25.3, -49.4, 3.4, 0.16]]) A(G.CONE4, x, y + 0.03, z, { ...P, solid: false }, a, 0.12, 0, [s, 0.05, s * 0.8]);
  });
  // the wooden figure gets its carved face, a belt and the folds of its coat
  b.object(() => {
    const D = { tag: 'skulptura', col: '#5a3a1e', bleed: '#38220f', solid: false }, L = { tag: 'skulptura', col: '#b58450', bleed: '#7e5630' };
    box(0.17, 0.44, 0.2, -64, TOWN_Y + 4.86, 99.3, L);
    box(0.86, 0.13, 0.2, -64, TOWN_Y + 5.16, 99.42, L);
    for (const s of [-1, 1]) A(G.SPHERE, -64 + s * 0.26, TOWN_Y + 5.0, 99.36, D, 0, 0, 0, [0.1, 0.07, 0.06]);
    box(0.38, 0.1, 0.14, -64, TOWN_Y + 4.52, 99.42, D);
    for (const y of [2.5, 1.0]) A(G.CYL12, -64, TOWN_Y + y, 100, L, 0, 0, 0, [0.66, 0.2, 0.66]);
    for (const a of [-0.62, -0.31, 0, 0.31, 0.62]) box(0.06, 1.2, 0.08, -64 + Math.sin(a) * 0.6, TOWN_Y + 1.75, 100 - Math.cos(a) * 0.6, D, a);
  });
  // the tanner's bench, a hide lies on it
  b.object(() => {
    const BE = { tag: 'kozar', col: WOOD_W[0], bleed: WOOD_W[1] };
    box(2.2, 0.12, 0.9, -31.4, TOWN_Y + 0.83, 54.7, { ...BE, pat: PAT.planks, ps: 3 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.12, 0.78, 0.12, -31.4 + sx * 0.95, TOWN_Y + 0.39, 54.7 + sz * 0.33, BE);
    A(HIDE, -31.4, TOWN_Y + 0.91, 54.7, { tag: 'koza', col: '#b07a48', bleed: '#6e4220', solid: false }, Math.PI / 2, Math.PI / 2, 0, [1.1, 0.95, 0.8]);
  });
  // whole somuns beside the plate, with the cross lines of the baker on them
  b.object(() => {
    const SO = { tag: 'somun', col: '#e0b070', bleed: '#b08040' };
    for (const [i, dx, dz] of [[0, 0, 0], [1, 0.03, 0.02], [2, -0.02, -0.02]]) A(G.SPHERE, 4.42 + dx, TOWN_Y + 0.9 + i * 0.085, 53.4 + dz, { ...SO, hull: true }, i, 0, 0, [0.28, 0.056, 0.28]);
    // (the lines are one piece, bent over the loaf: every piece is shifted by up to a centimetre, and single lines would sink into it here and there)
    const line = (o, a) => { const l = 1.7 * Math.sqrt(0.22 * 0.22 - o * o), g = new THREE.BoxGeometry(l, 0.03, 0.026, 8, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.056 * Math.sqrt(Math.max(0, 1 - (o * o + p.getX(i) ** 2) / 0.0784))); return g.translate(0, 0, o).rotateY(a); };
    A(mergeGeometries([0.5, 0.5 + Math.PI / 2].flatMap((a) => [-0.14, 0, 0.14].map((o) => line(o, a)))), 4.4, TOWN_Y + 1.074, 53.38, { ...SO, col: '#a86e30', bleed: '#7a4a1c', solid: false, ink: false });
  });
  // the dandelions ('maslacak'): a drawn outline under some of them (over all their petals it was a scribble), and some have gone to seed: a white ball of down on each stalk
  b.object(() => {
    for (const i of [1, 4, 7, 10, 13, 16]) { const r = 0.75 + (i * 7 % 6) * 0.4, h = 0.2 + (i % 4) * 0.06; A(FLOWER, 95 + Math.cos(i * 2.4) * r, TOWN_Y + 0.065 + h, 140 + Math.sin(i * 2.4) * r, { tag: 'maslacak', col: '#ffd62e', bleed: '#e0a014', solid: false }, 0, -0.75, h * 9 % 0.5 - 0.25, [0.35, 1, 0.35]); }
    const DOWN = mergeGeometries(Array.from({ length: 90 }, (_, i) => { const y = 1 - (i + 0.5) / 45, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.ConeGeometry(0.019, 0.07, 4, 1, true).rotateX(Math.PI).translate(0, 0.13, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * r, y, Math.sin(a) * r))); }));
    for (const [x, z, h] of [[94.1, 138.3, 0.5], [95.9, 138.0, 0.42], [96.7, 139.6, 0.52], [93.0, 139.7, 0.44], [94.9, 141.4, 0.5], [97.3, 141.3, 0.46], [92.6, 141.6, 0.5], [95.2, 137.2, 0.36]]) {
      box(0.024, h, 0.024, x, TOWN_Y + 0.08 + h / 2, z, { tag: 'maslacak', col: '#8aa86a', bleed: '#5c7a40', solid: false, ink: false });
      A(G.ICO, x, TOWN_Y + 0.16 + h, z, { tag: 'maslacak', col: '#dfe6e0', bleed: '#aab8ae', solid: false, ink: false }, h * 9, 0, 0, 0.115);
      A(DOWN, x, TOWN_Y + 0.16 + h, z, { tag: 'maslacak', col: '#ffffff', bleed: '#d5dce2', solid: false, ink: false }, h * 9);
    }
  });
  // the belts ('kais'): their buckles are frames with a prong, and there are holes at the other end
  b.object(() => {
    for (let i = 0; i < 6; i++) { const x = -7.2 + i * 0.48; box(0.12, 0.085, 0.03, x, TOWN_Y + 1.06, 75.395, { tag: 'kais', col: i % 2 ? '#7a4520' : '#33231a', bleed: i % 2 ? '#4a2810' : '#1a100a', solid: false }); }
    const at = (w, h, list) => mergeGeometries(list.map(([x, y]) => new THREE.BoxGeometry(w, h, 0.012).translate(x, y, 0))), belts = [0, 1, 2, 3, 4, 5].map((i) => -7.2 + i * 0.48);
    A(at(0.022, 0.12, belts.map((x) => [x, 0])), 0, TOWN_Y + 1.07, 75.365, { tag: 'kais', col: '#e0bc5c', bleed: '#94761e', solid: false, ink: false });
    A(at(0.026, 0.026, belts.flatMap((x) => [0, 1, 2, 3, 4].map((k) => [x, k * 0.085]))), 0, TOWN_Y + 1.72, 75.415, { tag: 'kais', col: '#f2e2bc', bleed: '#c9b07c', solid: false, ink: false });
  });
  // the barrow's wheel ('kolica') has a hub and spokes, and two bars from under the box hold it
  b.object(() => {
    const ST = { tag: 'kolica', col: '#a9b0b6', bleed: '#6f777e', solid: false }, x = 16.6, y = TOWN_Y + 0.45, z = -44.9;
    for (let i = 0; i < 3; i++) box(0.035, 0.46, 0.04, x, y, z, ST, 0, i * Math.PI / 3 + 0.3);
    A(G.CYL, x, y, z, ST, 0, 0, Math.PI / 2, [0.065, 0.3, 0.065]);
    for (const s of [-1, 1]) box(0.05, 0.06, 0.95, x + s * 0.14, y - 0.005, z - 0.42, { tag: 'kolica', col: '#9a6c3e', bleed: '#6b4826', solid: false });
  });
  // the barrow ('kolica') is full of earth
  b.object(() => {
    const E = { tag: 'kolica', col: '#8f6a45', bleed: '#5f452c', hull: true, solid: false };
    A(G.ICO, 16.56, TOWN_Y + 0.82, -46.1, E, 0.4, -0.08, 0, [0.43, 0.36, 0.5]); A(G.ICO, 16.66, TOWN_Y + 0.82, -45.72, { ...E, col: '#9a744c' }, 1.3, -0.08, 0, [0.36, 0.23, 0.36]);
    for (let i = 0; i < 12; i++) { const a = i * 2.39996, d = 0.12 + 0.3 * (i / 12); A(G.ICO0, 16.58 + Math.cos(a) * d * 0.9, TOWN_Y + 1.13 - d * d * 1.35, -46 + Math.sin(a) * d * 1.25, { ...E, col: i % 2 ? '#a67f56' : '#7a5838', hull: false }, a, 0, 0, 0.05 + (i % 3) * 0.012); }
  });
  // the archaeologist at his dig, the guide and those who listen to him, one beside the megalith, one at the lookout
  people.push({ kind: 'shovel', x: 22.1, y: TOWN_Y + 0.11, z: -48.7, ry: Math.PI / 2, tag: 'arheolog', top: '#c8a060', sunHat: true });
  // (the guide stands like the muezzin: an arm raised, turning now to these, now to those)
  const HELM = { helmetTag: 'posjetioci', helmetCol: '#f0c030', helmetBleed: '#c08a18' };
  people.push({ kind: 'muezzin', x: -132.4, y: TOWN_Y + 0.07, z: 67.4, ry: 0.35, tag: 'vodic', top: '#e0702e', helmetTag: 'vodic', helmetCol: '#d8402c', helmetBleed: '#94261a' });
  people.push({ kind: 'watch', x: -134.3, y: TOWN_Y + 0.07, z: 70.0, ry: 2.51, tag: 'posjetioci', top: '#6f9a58', ...HELM });
  people.push({ kind: 'watch', x: -131.7, y: TOWN_Y + 0.07, z: 71.1, ry: -2.95, tag: 'posjetioci', woman: true, scarfChoice: 'no', ...HELM });
  people.push({ kind: 'watch', x: -131.7, y: TOWN_Y + 0.07, z: 69.6, ry: -2.84, tag: 'posjetioci', sc: 0.62, ...HELM });
  people.push({ kind: 'watch', x: -111.4, y: TOWN_Y + 0.07, z: 109.3, ry: 0.2, tag: 'posjetioci', top: '#5f86a8', ...HELM });
  people.push({ kind: 'jajBinoc', x: VK[0] + 0.9, y: VK[1] + 0.15, z: VK[2] + 1.35, ry: 0, tag: 'posjetioci', top: '#c9574a', woman: true, scarfChoice: 'no' });

  // the megalith ('megalit') is old and broken: cracks over its front, its end and its top, splinters at its foot
  b.object(() => {
    const CR = { tag: 'megalit', col: '#3d3c39', bleed: '#252422', solid: false, ink: false, shadow: false };
    b.push(mat4(-110.4, TOWN_Y, 111.3, 0.05));
    A(cracks(MEGALITH, [0, 0, 1], [1, 0, 0], [[0.03, [0.9, 2.4], [0.72, 1.9], [0.95, 1.5], [0.6, 1.05], [0.7, 0.6], [0.45, 0.15]], [0.018, [0.62, 1.08], [0.2, 0.95], [-0.15, 1.12], [-0.6, 0.98]], [0.022, [-1.5, 2.3], [-1.3, 1.8], [-1.55, 1.35], [-1.35, 0.9]], [0.016, [1.9, 0.9], [1.6, 0.7], [1.45, 0.3]]]), 0, 0, 0, CR);
    A(cracks(MEGALITH, [-1, 0, 0], [0, 0, 1], [[0.028, [0.35, 2.35], [0.15, 1.85], [0.4, 1.4], [0.1, 0.95], [0.25, 0.5], [0.05, 0.1]], [0.017, [0.38, 1.42], [0.7, 1.2], [1.0, 1.3]], [0.015, [-0.5, 1.5], [-0.75, 1.05], [-0.6, 0.7]]]), 0, 0, 0, CR);
    for (const [x, z, r, a] of [[1.2, -1.62, 0.2, 0.3], [2.35, -1.25, 0.26, 1.2], [2.75, 0.1, 0.17, 2.1], [0.55, -1.5, 0.12, 0.8], [2.6, -0.7, 0.12, 2.9], [2.62, 0.75, 0.22, 0.5]]) A(LUMP, x, 0.05, z, { tag: 'megalit', col: '#b0afa8', bleed: '#6f6f6b', solid: r > 0.15, edge: 25 }, a, 0, 0, [r, r * 1.15, r]);
    b.pop();
  });

  return k.finish({ start: V(18, TOWN_Y + 0.02, 90), fleur: V(0, PY0 + PHT + 16, PZ), leap: V(14, 0, 33), petalEmitters });
}
