// Višegrad (autumn): 3D storybook world featuring the 11-arched UNESCO Mehmed Paša Sokolović Bridge,
// the emerald Drina River, Andrićgrad, Ćiro narrow-gauge steam railway, Višegradska Banja thermal spa,
// autumn Drina gorge cliffs & wildlife, and Bikavac hilltop medieval ruins.
import * as THREE from 'three';
import { Builder, PAT, tag, rng, shared, paintGeo, washMat, addHull } from '../paper.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import S from '../settings.js';
import { beast, moving } from '../fauna.js';

export const TOWN_Y = 4.0;
export const BRIDGE_Y = 6.2;
export const FOREST_Y = 12.0;
export const HILL_Y = 26.0;
export const SUN_VISEGRAD = new THREE.Vector3(0.66, 0.44, 0.61).normalize();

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
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const CRAG = new THREE.CylinderGeometry(0.82, 1.08, 1, 6);
const NOSE = new THREE.CylinderGeometry(1, 1, 1, 4);      // (a pointed pier: its edges towards x and z)
// a thin round stick from p to q (a chain, a leg, a whisker); several shapes joined into one piece (for what moves); an outline cut out of a board
const stick = (p, q, r) => { const a = V(...p), d = V(...q).sub(a), L = d.length(); return new THREE.Matrix4().compose(a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)), V(r, L, r)); };
const one = (...list) => mergeGeometries(list.map(([g, m]) => { const x = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m); for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal') x.deleteAttribute(n); return x; }));
const cut = (list, depth) => { const s = new THREE.Shape(); list.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); };
// an open rowing boat, 1 x 1 x 2 (its bow towards -z), and its floor
const [HULL, FLOOR] = (() => {
  const half = [[0, -1], [0.3, -0.72], [0.44, -0.36], [0.5, 0.06], [0.47, 0.5], [0.38, 0.88], [0.3, 1]], ring = [...half, ...half.slice(1).reverse().map(([x, z]) => [-x, z])], n = ring.length;
  const at = (k, y) => ring.map(([x, z]) => [x * k, y, z * (k + (1 - k) * 0.5)]), rows = [at(0.6, 0), at(1, 1), at(0.86, 1), at(0.71, 0.36)], pos = [], fl = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = rows[r][i], b = rows[r][(i + 1) % n], c = rows[r + 1][(i + 1) % n], d = rows[r + 1][i]; pos.push(...a, ...c, ...b, ...a, ...d, ...c); }
  for (let i = 1; i < n - 1; i++) { pos.push(...rows[0][0], ...rows[0][i], ...rows[0][i + 1]); fl.push(...rows[3][0], ...rows[3][i + 1], ...rows[3][i]); }
  return [pos, fl].map((p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; });
})();
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const BOWL = new THREE.LatheGeometry([[0, 0], [0.06, 0], [0.1, 0.045], [0.112, 0.12], [0.102, 0.2], [0.094, 0.236], [0.068, 0.236], [0.062, 0.2], [0, 0.2]].map(([u, v]) => new THREE.Vector2(u, v)), 10);      // (a pipe's)
// a rounder ball and stick with few faces; only the upper face of a flat shape (its underside is never seen); a stroke lying on the water, a saw's tooth
const BALL = new THREE.SphereGeometry(1, 8, 6), ROD = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), TOOTH = new THREE.CircleGeometry(1, 3);
const face = (g) => { const x = g.index ? g.toNonIndexed() : g, P = x.attributes.position, N = x.attributes.normal, p = []; for (let i = 0; i < P.count; i += 3) if (N.getY(i) > 0.9) for (let j = 0; j < 3; j++) p.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q; };
const MAPLE1 = face(small.MAPLE), LEAF1 = face(small.LEAF);
// a moving creature of many colours in one mesh: [shape, place, colour, bleed, 1 for a detail without an outline]
// a chamois standing at m, 1.8 high to the tips of its horns: strong neck, pale face with a dark stripe through the eye, thin horns hooked backwards
const HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);

function hipRoofGeo(w, d, h) {
  const g = new THREE.ConeGeometry(1, h, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.72, 1, d * 0.72);
  g.translate(0, h / 2, 0);
  return g;
}

// Pointed Ottoman bridge arch bay (Mehmed Paša Sokolović Bridge spandrel with graceful pointed arch opening)
function ottomanArchBayGeo(bayW, totalH, openW, springH, apexH, depth) {
  const hw = bayW / 2, ow = openW / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-ow, 0);
  s.lineTo(-ow, springH);
  s.quadraticCurveTo(-ow * 0.92, apexH * 0.80, 0, apexH);
  s.quadraticCurveTo(ow * 0.92, apexH * 0.80, ow, springH);
  s.lineTo(ow, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, totalH);
  s.lineTo(-hw, totalH);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Arched stone tunnel portal for the Ćiro narrow-gauge railway
function tunnelPortalGeo(w, h, openW, openH, depth) {
  const hw = w / 2, ow = openW / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(-ow, 0);
  s.lineTo(-ow, openH * 0.62);
  s.absarc(0, openH * 0.62, ow, Math.PI, 0, true);
  s.lineTo(ow, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, h);
  s.lineTo(-hw, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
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

export function buildVisegradWorld(scene) {
  const b = new Builder(), R = rng(913);
  const rr = (lo, hi) => lo + R() * (hi - lo);
  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = 1) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);

  // Warm golden Bosnian autumn afternoon light over the emerald Drina gorge
  shared.uSunDir.value.copy(SUN_VISEGRAD);
  shared.uWaterDir.value.set(0, -1); // Drina flows north (-z)
  shared.uSunShadow.value.set(0.56, 0.52, 0.62);
  shared.uSunGlow.value.set(1.0, 0.84, 0.56);
  shared.uSunTint.value.set(1.06, 0.98, 0.88);
  shared.uSkyGlow.value.set(0.95, 0.92, 0.86);

  const orbs = [], clouds = [], people = [], animals = [], smoke = [], fish = [], birds = [];

  const orb = (id, focus, size, tags, shot, top, extra = {}) => orbs.push({
    id, focus: V(...focus), size, tags, shot,
    at: V(focus[0], top + S.orb.hoverHeight, focus[2]), stage: 1, ...extra,
  });

  // Autumn Višegrad palette (warm cream travertine, terracotta, autumn gold/russet, emerald Drina)
  const TRAV = ['#e8dcc0', '#c7b897'];
  const TRAV_L = ['#f2e8d0', '#d4c6a7'];
  const LIME = ['#f4eee0', '#ded5c1'];
  const TILE = ['#b85432', '#8c3b20'];
  const WOOD_D = ['#573b26', '#3b2617'];
  const WOOD_W = ['#94693e', '#6e4c2a'];
  const STONE_G = ['#b8b2a6', '#8f8a7e'];
  const GRASS_A = ['#8ea346', '#697d2f'];
  const HILL_A = ['#7c943e', '#596e29'];

  // ==================== 1. SKY, GOLDEN AUTUMN SUN & CLOUDS ====================
  tag('sky').side = THREE.BackSide; tag('sky').mode = 'one'; tag('sky').radius = 1300; tag('sky').dur = 6;
  tag('sun').mode = 'one'; tag('sun').radius = 65; tag('sun').dur = 2.5;
  A(new THREE.SphereGeometry(720, 32, 20), 0, 0, 0, { tag: 'sky', col: '#b6d9e8', bleed: '#79b3d4', pat: PAT.sky, hatch: 0, ink: false, solid: false });
  const sunPos = SUN_VISEGRAD.clone().multiplyScalar(520);
  const sunM = new THREE.Matrix4().lookAt(sunPos, V(0, 20, 0), V(0, 1, 0)).setPosition(sunPos);
  b.add(new THREE.CircleGeometry(28, 36).rotateY(Math.PI), sunM, { tag: 'sun', col: '#ffe899', bleed: '#f5b84c', hatch: 0, ink: false, solid: false });
  {
    const g = new THREE.Group(); g.position.copy(sunPos); g.lookAt(0, 20, 0);
    const inkM = new THREE.MeshBasicMaterial({ color: S.ink.color, side: THREE.DoubleSide });
    for (const r0 of [28, 29]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.7, 48), inkM); m.position.z = -0.5; g.add(m); }
    scene.add(g);
  }
  for (const [x, y, z, s] of [[-150, 76, -125, 8], [140, 82, -135, 9], [160, 72, 70, 7], [-160, 70, 85, 8], [-10, 86, -195, 9], [50, 78, 190, 8]]) {
    clouds.push({ c: V(x, y, z), r: 4.0 * s });
    const dr = -rr(14, 34);
    b.object(() => {
      for (const [ox, oy, oz, r] of [[-2.0, 0, 0, 1.4], [-0.5, 0.5, 0.2, 1.9], [1.0, 0.45, -0.2, 2.0], [2.3, 0, 0, 1.4], [0.2, -0.2, 0.5, 1.7]])
        A(ICO, x + ox * s, y + oy * s, z + oz * s, { tag: 'hills', col: '#fffcf2', bleed: '#ebe4d1', hull: true, hatch: 0.3, solid: false, sway: dr }, 0, 0, 0, [r * s, 0.58 * r * s, r * s]);
    });
  }

  for (const t of ['lukovi', 'tirkiz', 'jedanaest', 'klisura', 'rusevina', 'kolosijek', 'odraz', 'puteljak']) {
    tag(t).mode = 'one'; tag(t).radius = 125; tag(t).holdRest = 2.4;
  }
  for (const t of ['prag', 'bukva', 'brsljan', 'klada', 'zir']) {
    tag(t).waveDelay = 2.2;
  }

  // ==================== 2. TERRAIN, DRINA CHANNEL, GORGE CLIFFS & BIKAVAC HILL ====================
  const BANK_M = { tag: 'riverbank', col: GRASS_A[0], bleed: GRASS_A[1], pat: PAT.grass };
  const TOWN_G = { tag: 'town', col: '#d4ccbc', bleed: '#b5ad9c', pat: PAT.cobble, ps: 0.65 };
  const HILL_M = { tag: 'hills', col: HILL_A[0], bleed: HILL_A[1], pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.65 };

  // Continuous grounded valley floor underneath everything so sky never peeks below terrain or cliffs
  box(1500, 4, 1500, 0, -4.0, 0, { tag: 'hills', col: HILL_A[0], bleed: HILL_A[1], pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)

  // Broad Drina riverbed (x = -27..27, z = -115..115)
  box(58, 2, 240, 0, -1.6, 0, { tag: 'riverbank', col: '#226658', bleed: '#15473d', ink: false });

  // West bank: Andrićgrad, Stonemason yard & Višegradska Banja (x = -98..-27, z = -38..78, y = TOWN_Y)
  box(72, 6, 116, -63, TOWN_Y - 3, 20, TOWN_G);
  // East bank: Old Smithy, Timber yard & Ćiro Railway terrace (x = 27..98, z = -38..78, y = TOWN_Y)
  box(72, 6, 116, 63, TOWN_Y - 3, 20, BANK_M);
  // Stone riverside embankments lining both Drina banks (x = -27.4 & x = +27.4)
  box(1.6, 4.5, 116, -27.4, 1.85, 20, EMB_M);
  box(1.6, 4.5, 116, 27.4, 1.85, 20, EMB_M);

  // North autumn forest terraces flanking the Drina gorge (y = FOREST_Y = 12.0, z = -76..-38)
  box(68, 14, 42, -61, FOREST_Y - 7.0, -59, HILL_M);
  box(68, 14, 42, 61, FOREST_Y - 7.0, -59, HILL_M);
  box(68, 8.2, 1.4, -61, 8.0, -38.2, EMB_M);
  box(68, 8.2, 1.4, 61, 8.0, -38.2, EMB_M);

  // Bikavac natural tapered autumn hillside at (0, -76, top plateau y = HILL_Y = 26.0)
  A(new THREE.CylinderGeometry(16.5, 36, 28, 16), 0, 12.0, -76, { tag: 'hills', col: HILL_A[0], bleed: HILL_A[1], pat: PAT.grass });
  A(CYL16, 0, 25.6, -76, { tag: 'hills', col: GRASS_A[0], bleed: GRASS_A[1], pat: PAT.grass }, 0, 0, 0, [17.0, 0.8, 15.0]);
  for (const [sx, sy, sz, rx, ry, rz] of [[-26, 6, -76, 24, 14, 22], [26, 6, -76, 24, 14, 22], [0, -2, -98, 38, 22, 24]]) {
    A(HEMI, sx, sy, sz, { tag: 'hills', col: HILL_A[0], bleed: HILL_A[1], pat: PAT.grass }, 0, 0, 0, [rx, ry, rz]);
  }

  // Dramatic steep wooded Drina Gorge walls ('klisura') grounded solidly at y = -2.5 on north/east/west canyon flanks
  for (const [kx, kz, rx, ry, rz, c1, c2] of [
    [-112, -135, 76, 48, 56, '#9c7834', '#705420'],
    [-112, -176, 84, 60, 60, '#8a7a36', '#5e5422'],      // (these two leave a gap: the river runs on between them)
    [118, -170, 86, 62, 66, '#967232', '#6b4e1e'],
    [114, -134, 76, 48, 56, '#8f7d38', '#635624'],
  ]) {
    A(HEMI, kx, -2.5, kz, { tag: 'klisura', col: c1, bleed: c2, pat: PAT.grass, hull: true, solid: false, orb: 'klisura' }, 0, 0, 0, [rx, ry, rz]);
  }
  // Enclosing golden-autumn hills around east, west & south ('hills', all grounded at y = -2.5)
  for (const [hx, hz, rx, ry, rz] of [
    [-142, -52, 64, 38, 72], [-138, 28, 60, 32, 74], [-128, 102, 66, 32, 62],
    [142, -52, 64, 38, 72], [138, 28, 60, 32, 74], [128, 102, 66, 32, 62],
    [-64, 134, 78, 32, 56], [64, 134, 78, 32, 56],
  ]) {
    A(HEMI, hx, -2.5, hz, { tag: 'hills', col: '#8f843a', bleed: '#665d24', pat: PAT.grass, hull: true, solid: false }, 0, 0, 0, [rx, ry, rz]);
  }

  // ==================== 3. ZONE 1: MEHMED PAŠA SOKOLOVIĆ BRIDGE (11 ARCHES!) & EMERALD DRINA (11 words) ====================
  // Emerald-turquoise Drina River ('tirkiz') flowing beneath all 11 arches
  box(54.5, 0.12, 224, 0, -0.06, 0, {
    tag: 'tirkiz', col: '#1f9982', bleed: '#116e5c', pat: PAT.water, hatch: 0, water: true, ink: false, orb: 'tirkiz',
  });

  b.nAdd += 182;      // (here lay the bridge's image, 'odraz', which is drawn at the end now: whatever comes after keeps the number it had)

  // STAGE 0 (FIRST WORD!): The 11 graceful pointed Ottoman travertine arches ('lukovi') of Mehmed Paša Sokolović Bridge!
  // 10 river arches spanning x = -24..+24 PLUS the 11th bank arch at x = -26.4 -> 11 EXACT pointed arches!
  const archGeo = ottomanArchBayGeo(4.8, BRIDGE_Y, 3.65, 1.5, 4.55, 4.6);
  const archCenters = [-26.4, -21.6, -16.8, -12.0, -7.2, -2.4, 2.4, 7.2, 12.0, 16.8, 21.6];
  b.object(() => {
    const LK = { tag: 'lukovi', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.65, pool: 0.85, orb: 'lukovi' };
    for (const cx of archCenters) {
      A(archGeo, cx, 0, 0, LK);
    }
    // East bank stone abutment & bridge deck + low stone parapets spanning all 11 arches
    box(6.0, BRIDGE_Y, 4.6, 27.0, BRIDGE_Y / 2, 0, { tag: 'lukovi', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.65 });
    box(59.0, 0.36, 4.8, -1.0, BRIDGE_Y + 0.18, 0, { tag: 'lukovi', col: '#d9ceb4', bleed: '#b8ab8e', pat: PAT.cobble, ps: 0.7 });
    // Continuous stone parapets along south (+2.3) & north (-2.3) with openings at the central kapija (x = -2.2..+2.2)
    for (const pz of [-2.28, 2.28]) {
      box(26.5, 0.92, 0.34, -15.5, BRIDGE_Y + 0.64, pz, { tag: 'lukovi', col: TRAV_L[0], bleed: TRAV_L[1], pat: PAT.blocks, ps: 0.8, wall: true });
      box(26.5, 0.92, 0.34, 15.5, BRIDGE_Y + 0.64, pz, { tag: 'lukovi', col: TRAV_L[0], bleed: TRAV_L[1], pat: PAT.blocks, ps: 0.8, wall: true });
    }
    // Gentle stone approach ramps from west & east banks (y = TOWN_Y = 4.0 up to BRIDGE_Y = 6.2)
    box(8.5, 2.4, 4.52, -32.2, TOWN_Y + 1.0, 0, { tag: 'town', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.7 }, 0, 0, 0.22);      // (4 cm narrower than the bridge: with the same width they flickered in one another)
    box(8.5, 2.4, 4.52, 32.2, TOWN_Y + 1.0, 0, { tag: 'town', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.7 }, 0, 0, -0.22);
  });

  // ELEVEN ('jedanaest') monumental conical pointed stone cutwater piers standing across the Drina!
  // Pier centers: x = -24.0, -19.2, -14.4, -9.6, -4.8, 0.0, +4.8, +9.6, +14.4, +19.2, +24.0 (11 exact piers!)
  b.object(() => {
    const P11 = { tag: 'jedanaest', col: TRAV_L[0], bleed: TRAV_L[1], pat: PAT.blocks, ps: 0.65, orb: 'jedanaest' };
    for (let i = 0; i < 11; i++) {
      const px = -24.0 + i * 4.8;
      // Square stone pier shaft + upstream (+z) pointed conical cutwater pyramid
      box(1.35, 4.2, 5.4, px, 2.0, 0, P11);
      A(NOSE, px, 1.4, 2.7, P11, 0, 0, 0, [0.675, 3.0, 1.35]);
      A(CONE4, px, 3.55, 2.7, { tag: 'jedanaest', col: '#f5ecd6', bleed: '#cfc1a3' }, 0, 0, 0, [0.72, 1.3, 1.44]);
    }
  });

  // Central Bridge Kapija Terrace at x = 0: curved stone sitting bench ('sofa'), tall Ottoman 'tarih' portal & carved 'ploca' plaque!
  b.object(() => {
    // South projecting terrace supporting the famous Višegrad stone 'sofa' bench (x = 0, z = +2.3..+5.4)
    // (it stands out from the bridge on stepped corbels, so the two arches in the middle stay open)
    for (const [w, h, d, y] of [[5.6, 0.72, 3.2, BRIDGE_Y - 0.04], [4.9, 0.5, 2.4, BRIDGE_Y - 0.62], [3.9, 0.5, 1.7, BRIDGE_Y - 1.1], [2.7, 0.5, 1.05, BRIDGE_Y - 1.58]]) box(w, h, d, 0, y, 2.3 + d / 2, { tag: 'town', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.65 });
    // Raised curved stone 'sofa' bench facing north onto the bridge deck
    const SF = { tag: 'sofa', col: '#f2e8d2', bleed: '#cbbd9f', pat: PAT.blocks, ps: 0.75, orb: 'sofa' };
    box(4.6, 0.55, 0.85, 0, BRIDGE_Y + 0.62, 4.75, SF);
    box(4.8, 1.15, 0.38, 0, BRIDGE_Y + 1.05, 5.32, SF);
    for (const sx of [-2.45, 2.45]) box(0.45, 1.15, 1.45, sx, BRIDGE_Y + 1.05, 4.78, SF);
    // North projecting monumental Ottoman 'tarih' inscription portal (x = 0, z = -2.6..-3.8)
    for (const [w, h, d, y] of [[5.4, 0.72, 2.2, BRIDGE_Y - 0.04], [4.6, 0.5, 1.6, BRIDGE_Y - 0.62], [3.4, 0.5, 1.0, BRIDGE_Y - 1.1]]) box(w, h, d, 0, y, -2.3 - d / 2, { tag: 'town', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.65 });
    const TR = { tag: 'tarih', col: '#efe4ca', bleed: '#c7b897', pat: PAT.blocks, ps: 0.65, orb: 'tarih' };
    box(3.8, 4.8, 0.75, 0, BRIDGE_Y + 2.75, -3.9, TR);
    box(4.2, 0.42, 0.95, 0, BRIDGE_Y + 5.25, -3.9, TR);
    // Recessed pointed Ottoman niche inside the tarih portal
    box(2.1, 2.6, 0.20, 0, BRIDGE_Y + 2.2, -3.48, { tag: 'tarih', col: '#d8c9a8', bleed: '#b5a584', solid: false });
    // Smooth carved marble inscription plaque ('ploca') mounted cleanly on the tarih facade
    box(2.0, 1.5, 0.2, 0, BRIDGE_Y + 3.35, -3.32, { tag: 'ploca', col: '#cfd6d8', bleed: '#7f929d', orb: 'ploca' });
    for (const s of [-1, 1]) { box(2.0, 0.09, 0.08, 0, BRIDGE_Y + 3.35 + s * 0.7, -3.2, { tag: 'ploca', col: '#a9b5ba', bleed: '#6a7c86', solid: false }); box(0.09, 1.31, 0.08, s * 0.955, BRIDGE_Y + 3.35, -3.2, { tag: 'ploca', col: '#a9b5ba', bleed: '#6a7c86', solid: false }); }
    for (let r = 0; r < 7; r++) {      // three verses on the plaque and four in the niche below it, each with its tall strokes, bows and dots
      const y = BRIDGE_Y + 3.76 - r * 0.41 - (r > 2 ? 0.17 : 0), PL = { tag: r < 3 ? 'ploca' : 'tarih', col: r < 3 ? '#4d4436' : '#6b4f2b', bleed: r < 3 ? '#2f291f' : '#4a3418', solid: false, ink: false };
      if (r === 3) b.push(mat4(0, 0, -0.16));
      box(1.5 - (r % 3) * 0.12, 0.045, 0.04, 0, y - 0.11, -3.21, PL);
      for (let i = 0; i < 9; i++) { const x = -0.7 + (r % 3) * 0.05 + i * (0.172 - (r % 3) * 0.012), k = (i * 5 + r * 3) % 7; if (k < 3) box(0.04, 0.26, 0.04, x, y + 0.01, -3.21, PL, 0, 0, 0.12 - k * 0.1); else if (k < 5) { box(0.12, 0.035, 0.04, x, y - 0.05, -3.21, PL); box(0.035, 0.12, 0.04, x - 0.05, y + 0.0, -3.21, PL, 0, 0, k - 3.5); box(0.035, 0.09, 0.04, x + 0.05, y - 0.02, -3.21, PL); } else { box(0.13, 0.04, 0.04, x, y, -3.21, PL, 0, 0, 0.35); box(0.04, 0.04, 0.04, x, y + 0.1, -3.21, PL, 0, 0, 0.78); } }
    }
    b.pop();
  });

  // Traditional Drina wooden log raft & raftsman ('splavar') at (-10, 0.14, 16)
  const raftG = new THREE.Group();
  raftG.position.set(-10.0, 0.14, 16.0);
  raftG.rotation.y = 0.18;
  scene.add(raftG);
  for (let i = -3; i <= 3; i++) {
    const lg = dynMesh(CYL12, 'splavar', '#8f653c', '#634424', raftG, i * 0.34, 0.14, 0, [0.16, 5.2, 0.16], 1.1);
    lg.rotation.x = Math.PI / 2;
  }
  for (const bz of [-1.7, 1.7]) dynMesh(BOX, 'splavar', '#6b4726', '#4a3018', raftG, 0, 0.30, bz, [2.4, 0.12, 0.24], 1.1);
  people.push({ kind: 'visRaftsman', x: -10.0, y: 0.42, z: 16.2, ry: 0.18, tag: 'splavar' });

  // Traditional wooden Drina river boat & oarsman ('veslar') at (11, 0.14, 18)
  const boatG = new THREE.Group();
  boatG.position.set(11.0, 0.14, 18.0);
  boatG.rotation.y = -0.22;
  scene.add(boatG);
  dynMesh(HULL, 'veslar', '#8a5932', '#5a361b', boatG, 0, -0.24, -0.2, [1.8, 0.72, 2.6], 1.2);
  dynMesh(FLOOR, 'veslar', '#6e4828', '#452b14', boatG, 0, -0.24, -0.2, [1.8, 0.72, 2.6], 0);
  dynMesh(one([BOX, mat4(0, 0.4, 0, 0, 0, 0, [1.5, 0.08, 0.36])], [BOX, mat4(0, 0.34, -1.3, 0, 0, 0, [1.1, 0.07, 0.3])], [BOX, mat4(0, 0.34, 1.6, 0, 0, 0, [1.2, 0.07, 0.3])]), 'veslar', '#b9854f', '#7f5528', boatG, 0, 0, 0, 1, 1.0);
  people.push({ kind: 'visRower', x: 11.0, y: 0.18, z: 18.0, ry: -0.22, tag: 'veslar' });

  // Bridgehead Stonemason yard at (-34, TOWN_Y, 7): 'klesar', chisel ('dlijeto') & mallet ('cekic')
  b.object(() => {
    box(1.5, 0.92, 1.2, -34.0, TOWN_Y + 0.46, 7.0, { tag: 'props', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.7 });
    // Iron carving chisel ('dlijeto') resting on top of the carved block
    box(0.58, 0.09, 0.12, -34.3, TOWN_Y + 0.98, 7.0, { tag: 'dlijeto', col: '#69727d', bleed: '#454c54', orb: 'dlijeto' }, 0.32);
    box(0.24, 0.13, 0.14, -34.62, TOWN_Y + 0.99, 7.1, { tag: 'dlijeto', col: '#94693e', bleed: '#694827' }, 0.32);
    // Heavy iron mason's hammer ('cekic') beside it
    box(0.54, 0.08, 0.08, -33.55, TOWN_Y + 0.97, 7.1, { tag: 'cekic', col: '#8f6438', bleed: '#664524', orb: 'cekic' }, -0.45);
    box(0.18, 0.18, 0.36, -33.36, TOWN_Y + 1.01, 6.96, { tag: 'cekic', col: '#4a5059', bleed: '#2e3338' }, -0.45);
  });
  people.push({ kind: 'visMason', x: -34.0, y: TOWN_Y + 0.04, z: 8.05, ry: Math.PI, tag: 'klesar' });

  // ==================== 4. ZONE 2: ANDRIĆGRAD & IVO ANDRIĆ LITERARY QUARTER (10 words) ====================
  // Stone-arched Andrićgrad cinema ('kino') at (-54, TOWN_Y, 22)
  b.object(() => {
    const KN = { tag: 'kino', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.65, orb: 'kino' };
    box(10.5, 6.8, 8.2, -54, TOWN_Y + 3.4, 22, KN);
    A(hipRoofGeo(11.4, 9.0, 2.8), -54, TOWN_Y + 6.8, 22, { tag: 'kino', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    // Warm glowing cinema marquee canopy & classic arched doors facing east (+x)
    box(1.4, 0.65, 5.2, -48.3, TOWN_Y + 3.5, 22, { tag: 'kino', col: '#b8322a', bleed: '#851e18' });
    box(1.44, 0.34, 4.6, -48.26, TOWN_Y + 3.5, 22, { tag: 'kino', col: '#fff1b8', bleed: '#e3c868', solid: false });
    for (const dz of [-1.4, 0, 1.4]) box(0.24, 2.5, 1.1, -48.72, TOWN_Y + 1.25, 22 + dz, { tag: 'kino', col: '#3d281a', solid: false });
    for (const [ox, oz, a, w] of [[0, 4.1, 0, 3.1], [0, -4.1, Math.PI, 3.1], [-5.25, 0, -Math.PI / 2, 2.5]]) for (const i of [-1, 0, 1]) {      // (tall windows in the other three walls, they were blank)
      b.push(mat4(-54 + ox, TOWN_Y + 4.1, 22 + oz, a)); box(1.0, 2.3, 0.16, i * w, 0, 0.02, { tag: 'kino', col: '#4a3525', bleed: '#2c1f15', solid: false, ink: false }); box(1.3, 0.18, 0.3, i * w, -1.24, 0.06, { tag: 'kino', col: TRAV_L[0], bleed: TRAV_L[1], solid: false, ink: false }); b.pop();
    }
  });

  // Sculpted bronze/stone portrait bust ('bista') on marble column in Andrićgrad square (-42, TOWN_Y, 20)
  b.object(() => {
    box(1.6, 0.35, 1.6, -42, TOWN_Y + 0.18, 20, { tag: 'props', col: TRAV_L[0], bleed: TRAV_L[1] });
    A(CYL12, -42, TOWN_Y + 1.25, 20, { tag: 'props', col: '#ede6d8', bleed: '#c7beac' }, 0, 0, 0, [0.46, 1.85, 0.46]);
    const BS = { tag: 'bista', col: '#7d6846', bleed: '#54442b', hull: true, orb: 'bista' };
    b.push(mat4(-42, TOWN_Y + 2.18, 20, Math.PI / 2));      // a man in a coat, with a collar and round glasses, looking at who comes
    A(new THREE.CylinderGeometry(0.36, 0.3, 0.46, 12), 0, 0.23, 0, BS, 0, 0, 0, [1.42, 1, 0.8]); A(SPHERE, 0, 0.47, 0, BS, 0, 0, 0, [0.5, 0.16, 0.29]);
    A(CYL12, 0, 0.66, 0.0, { ...BS, hull: false }, 0, 0.12, 0, [0.13, 0.26, 0.13]); A(SPHERE, 0, 0.94, 0.03, BS, 0, 0, 0, [0.205, 0.26, 0.225]);
    A(HEMI, 0, 1.0, -0.015, { ...BS, col: '#5d4c31', bleed: '#3b2f1c' }, 0, -0.35, 0, [0.225, 0.23, 0.25]);
    const DB = { tag: 'bista', col: '#4d3f29', bleed: '#2f2617', solid: false, ink: false };
    A(CONE4, 0, 0.92, 0.27, { ...DB, col: '#8f7a55' }, 0, 0.25, 0, [0.04, 0.13, 0.06]); box(0.13, 0.025, 0.03, 0, 0.815, 0.235, DB);
    for (const s of [-1, 1]) {
      A(new THREE.TorusGeometry(0.062, 0.013, 5, 14), s * 0.078, 0.985, 0.25, DB); b.add(CYL, stick([s * 0.14, 0.985, 0.24], [s * 0.21, 0.98, 0.04], 0.01), DB); A(SPHERE, s * 0.21, 0.94, 0.02, { ...BS, hull: false }, 0, 0, 0, [0.03, 0.06, 0.04]);
      box(0.1, 0.36, 0.04, s * 0.115, 0.42, 0.28, DB, 0, -0.35, s * 0.5);
    }
    box(0.026, 0.02, 0.02, 0, 0.99, 0.26, DB); A(CONE4, 0, 0.33, 0.27, { ...DB, col: '#8f7a55' }, 0, Math.PI - 0.1, 0, [0.06, 0.3, 0.03]);
    b.pop();
  });

  // Seated novelist ('knjizevnik') & courtyard writing desk at (-38, TOWN_Y, 31):
  // 'roman', 'hronika', 'stranica', 'korice', 'mastilo', 'pecat', 'svitak'
  b.object(() => {
    box(4.6, 0.88, 1.6, -38.5, TOWN_Y + 0.44, 31.0, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], pat: PAT.planks, ps: 3 });
    // Hardbound novel ('roman') with crimson-and-gold outer cover ('korice') & open cream page ('stranica') at x = -40.0
    box(0.86, 0.16, 0.64, -40.0, TOWN_Y + 0.96, 31.0, { tag: 'roman', col: '#f2e8d0', bleed: '#cfc2a6', orb: 'roman' }, 0.08);
    b.push(mat4(-40.0, TOWN_Y + 0.88, 31.0, 0.08));      // the red cover standing out all round, with its gold corners and back
    box(1.12, 0.06, 0.86, 0, 0.03, 0, { tag: 'korice', col: '#b32c2c', bleed: '#741818', orb: 'korice' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.15, 0.03, 0.15, sx * 0.495, 0.075, sz * 0.365, { tag: 'korice', col: '#e6b63a', bleed: '#a87c16', solid: false });
    box(0.05, 0.03, 0.5, -0.5, 0.075, 0, { tag: 'korice', col: '#e6b63a', bleed: '#a87c16', solid: false }); box(0.05, 0.03, 0.5, 0.5, 0.075, 0, { tag: 'korice', col: '#e6b63a', bleed: '#a87c16', solid: false });
    for (let i = 0; i < 9; i++) box(i === 8 ? 0.18 : 0.3, 0.014, 0.018, i === 8 ? -0.28 : -0.22, 0.166, -0.23 + i * 0.056, { tag: 'roman', col: '#6d5b47', bleed: '#4a3c2d', solid: false, ink: false });      // (written full, both pages)
    b.pop();
    b.push(mat4(-39.78, TOWN_Y + 1.06, 31.0, 0.08, 0, 0.06));
    box(0.42, 0.03, 0.6, 0, 0, 0, { tag: 'stranica', col: '#fbeccb', bleed: '#d8ac6c', orb: 'stranica' });
    for (let i = 0; i < 9; i++) box(i < 2 ? 0.2 : i === 8 ? 0.16 : 0.31, 0.014, 0.018, i < 2 ? 0.055 : i === 8 ? -0.075 : 0, 0.017, -0.225 + i * 0.056, { tag: 'stranica', col: '#5f4d3b', bleed: '#3f3226', solid: false, ink: false });
    box(0.085, 0.016, 0.09, -0.112, 0.018, -0.2, { tag: 'stranica', col: '#c8322a', bleed: '#8c1c16', solid: false, ink: false }); box(0.03, 0.018, 0.05, -0.112, 0.02, -0.2, { tag: 'stranica', col: '#f3c64a', bleed: '#b98c1c', solid: false, ink: false });
    b.pop();
    // Thick leather-bound historical chronicle ('hronika') at x = -38.7
    b.push(mat4(-38.7, TOWN_Y + 0.88, 30.85, -0.14));      // (two covers, a back and the leaves between them, gold on it, two clasps: it looked like a chest)
    const LEA = { tag: 'hronika', col: '#7d4526', bleed: '#47240f', orb: 'hronika' }, GO = { tag: 'hronika', col: '#e6b63a', bleed: '#a87c16', solid: false, ink: false };
    for (const y of [0.02, 0.26]) box(0.72, 0.04, 0.58, 0, y, 0, LEA); box(0.72, 0.2, 0.05, 0, 0.14, -0.265, LEA); box(0.64, 0.2, 0.5, 0, 0.14, 0.005, { tag: 'hronika', col: '#f8edd2', bleed: '#cdb98c' });
    for (const y of [0.09, 0.14, 0.19]) box(0.664, 0.01, 0.524, 0, y, 0.005, { tag: 'hronika', col: '#b39a68', bleed: '#87714a', solid: false, ink: false });
    for (const s of [-1, 1]) { box(0.54, 0.014, 0.03, 0, 0.286, s * 0.2, GO); box(0.03, 0.014, 0.43, s * 0.255, 0.286, 0, GO); box(0.08, 0.24, 0.03, s * 0.2, 0.14, 0.3, { ...GO, ink: true }); }
    box(0.15, 0.016, 0.15, 0, 0.287, 0, GO, Math.PI / 4);
    b.pop();
    // Glass inkwell ('mastilo') at x = -37.8
    A(CYL12, -37.8, TOWN_Y + 1.02, 31.1, { tag: 'mastilo', col: '#243c6b', bleed: '#132240', hull: true, orb: 'mastilo' }, 0, 0, 0, [0.14, 0.26, 0.14]);
    A(CYL, -37.8, TOWN_Y + 1.20, 31.1, { tag: 'mastilo', col: '#d9b244', bleed: '#a68222' }, 0, 0, 0, [0.08, 0.12, 0.08]);
    // Brass wax seal ('pecat') with crimson stamp at x = -37.2
    A(CYL12, -37.2, TOWN_Y + 0.94, 31.2, { tag: 'pecat', col: '#c92e2e', bleed: '#8f1b1b', orb: 'pecat' }, 0, 0, 0, [0.16, 0.06, 0.16]);
    A(CYL12, -37.2, TOWN_Y + 1.12, 31.2, { tag: 'pecat', col: '#d9b244', bleed: '#a68222' }, 0, 0, 0, [0.07, 0.30, 0.07]);
    // Rolled parchment scroll ('svitak') tied with crimson ribbon at x = -36.5
    A(CYL12, -36.5, TOWN_Y + 0.99, 30.9, { tag: 'svitak', col: '#f5e7c4', bleed: '#cfb98c', orb: 'svitak' }, 0.25, 0, Math.PI / 2, [0.11, 0.72, 0.11]);
    A(CYL12, -36.5, TOWN_Y + 0.99, 30.9, { tag: 'svitak', col: '#c9342c', bleed: '#8f1f19' }, 0.25, 0, Math.PI / 2, [0.125, 0.08, 0.125]);
  });
  people.push({ kind: 'visAuthor', x: -38.5, y: TOWN_Y + 0.04, z: 29.6, ry: 0, tag: 'knjizevnik' });

  // ==================== 5. ZONE 3: OLD VIŠEGRAD SMITHY, TIMBER YARD & BAZAAR (10 words) ====================
  // East bank stone blacksmith forge at (42, TOWN_Y, 18): 'kovac', 'nakovanj', 'potkovica', 'mijeh', 'klijesta', 'kalup'
  b.object(() => {
    box(6.4, 3.6, 5.2, 44.5, TOWN_Y + 1.8, 18, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 });
    A(hipRoofGeo(7.4, 6.2, 2.4), 44.5, TOWN_Y + 3.6, 18, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    box(1.1, 2.2, 1.1, 46.5, TOWN_Y + 5.6, 17, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1] });
    smoke.push(V(46.5, TOWN_Y + 6.9, 17));
    // Horned iron anvil ('nakovanj') on oak stump at (39.6, TOWN_Y, 18.0)
    A(CYL12, 39.6, TOWN_Y + 0.34, 18.0, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.38, 0.68, 0.38]);
    box(0.62, 0.12, 0.42, 39.6, TOWN_Y + 0.74, 18.0, { tag: 'nakovanj', col: '#3b4047', bleed: '#212429' });      // its foot, its waist, its flat face and its horn
    box(0.34, 0.16, 0.26, 39.6, TOWN_Y + 0.88, 18.0, { tag: 'nakovanj', col: '#4a5059', bleed: '#292d33' });
    box(0.84, 0.18, 0.36, 39.66, TOWN_Y + 1.04, 18.0, { tag: 'nakovanj', col: '#454b53', bleed: '#24282d', orb: 'nakovanj' });
    A(CONE8, 39.03, TOWN_Y + 1.05, 18.0, { tag: 'nakovanj', col: '#545b65', bleed: '#2f343a' }, 0, 0, Math.PI / 2, [0.085, 0.44, 0.16]);
    // Forged steel horseshoe ('potkovica') mounted on oak display post at (40.8, TOWN_Y, 15.6)
    box(0.24, 1.6, 0.24, 40.8, TOWN_Y + 0.8, 15.6, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    A(new THREE.TorusGeometry(0.28, 0.065, 6, 12, Math.PI * 1.45), 40.62, TOWN_Y + 1.25, 15.6, { tag: 'potkovica', col: '#9aa4b0', bleed: '#68717d', orb: 'potkovica' }, Math.PI / 2, 0, 2.4);      // (its open end up, for luck)
    // Hinged leather-and-wood forge bellows ('mijeh') on low bench at (39.5, TOWN_Y, 20.2)
    box(1.4, 0.56, 0.9, 39.5, TOWN_Y + 0.28, 20.2, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    const PEAR = [[0.57, -0.06], [0.57, 0.06], [0.23, 0.2], [-0.14, 0.31], [-0.39, 0.3], [-0.54, 0.17], [-0.57, 0], [-0.54, -0.17], [-0.39, -0.3], [-0.14, -0.31], [0.23, -0.2]], LEATHER = new THREE.BufferGeometry(), rows = [0.86, 0.97, 0.84, 0.97, 0.84, 0.97, 0.86].map((q, k) => PEAR.map(([u, v]) => [u * q * 0.95, k / 6 * (0.05 + (0.57 - u) * 0.42), v * q])), fold = [];      // (two boards like a pear, hinged at the thin end, and the folded leather between them)
    for (let k = 0; k < 6; k++) for (let i = 0; i < PEAR.length; i++) { const j = (i + 1) % PEAR.length, [p, q, r, t] = [rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]]; fold.push(...p, ...q, ...r, ...p, ...r, ...t); }
    LEATHER.setAttribute('position', new THREE.Float32BufferAttribute(fold, 3)); LEATHER.computeVertexNormals();
    A(cut(PEAR, 0.06).rotateX(Math.PI / 2), 39.5, TOWN_Y + 0.59, 20.2, { tag: 'mijeh', col: '#a06a3a', bleed: '#6b4220', orb: 'mijeh' });
    A(LEATHER, 39.5, TOWN_Y + 0.62, 20.2, { tag: 'mijeh', col: '#b84232', bleed: '#6e2016', edge: 24 });
    A(cut(PEAR, 0.06).rotateX(Math.PI / 2), 39.5, TOWN_Y + 0.94, 20.2, { tag: 'mijeh', col: '#a06a3a', bleed: '#6b4220' }, 0, 0, -0.398, [1.08, 1, 1.04]);
    // Iron blacksmith tongs ('klijesta') & bronze casting mould ('kalup') on workbench at (39.6, TOWN_Y, 22.4)
    box(2.0, 0.78, 1.0, 39.6, TOWN_Y + 0.39, 22.4, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    b.push(mat4(39.2, TOWN_Y + 0.78, 22.4, 0.12)); { const KL = { tag: 'klijesta', col: '#5c646f', bleed: '#30353d', hull: true, orb: 'klijesta' };      // (two long arms crossed on a rivet, round jaws that meet)
      for (const s of [-1, 1]) for (const [p, q, r] of [[[-0.5, 0.04, s * 0.17], [0.12, 0.045, s * 0.012], 0.028], [[0.12, 0.045, -s * 0.012], [0.25, 0.045, -s * 0.12], 0.036], [[0.25, 0.045, -s * 0.12], [0.38, 0.045, -s * 0.115], 0.036], [[0.38, 0.045, -s * 0.115], [0.5, 0.045, -s * 0.034], 0.034]]) b.add(CYL, stick(p, q, r), KL);
      A(CYL12, 0.12, 0.05, 0, { ...KL, col: '#8b949f', bleed: '#525a64' }, 0, 0, 0, [0.055, 0.1, 0.055]); } b.pop();
    box(0.56, 0.24, 0.48, 40.1, TOWN_Y + 0.90, 22.4, { tag: 'kalup', col: '#7d6c54', bleed: '#544734', orb: 'kalup' });
    A(CYL12, 40.1, TOWN_Y + 1.03, 22.4, { tag: 'kalup', col: '#e3b23c', bleed: '#b0841c' }, 0, 0, 0, [0.16, 0.06, 0.16]);
  });
  people.push({ kind: 'visSmith', x: 38.2, y: TOWN_Y + 0.04, z: 18.0, ry: Math.PI / 2, tag: 'kovac' });

  // Traditional trade stall with hanging iron beam scale ('kantar') at (35, TOWN_Y, 32)
  b.object(() => {
    box(3.2, 0.88, 1.2, 35, TOWN_Y + 0.44, 32, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    for (const sx of [-1.45, 1.45]) box(0.14, 2.5, 0.14, 35 + sx, TOWN_Y + 1.25, 32, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.4, 0.16, 1.5, 35, TOWN_Y + 2.52, 32, { tag: 'props', col: '#b85432', bleed: '#8c3b20' });
    // Hanging iron beam scale ('kantar')
    box(1.25, 0.07, 0.07, 35, TOWN_Y + 1.88, 32, { tag: 'kantar', col: '#3d424a', bleed: '#222529', orb: 'kantar' });
    const KA = { tag: 'kantar', col: '#5c646e', bleed: '#33383f', solid: false, hull: true };
    A(CYL12, 35.42, TOWN_Y + 1.6, 32, { ...KA, solid: true }, 0, 0, 0, [0.13, 0.26, 0.13]); A(new THREE.TorusGeometry(0.05, 0.014, 5, 10), 35.42, TOWN_Y + 1.8, 32, KA);
    A(HEMI, 34.55, TOWN_Y + 1.4, 32, { tag: 'kantar', col: '#d4a63b', bleed: '#9e761e' }, 0, Math.PI, 0, [0.27, 0.15, 0.27]); A(CYL12, 34.55, TOWN_Y + 1.4, 32, { tag: 'kantar', col: '#e8c05a', bleed: '#a87f20', solid: false }, 0, 0, 0, [0.25, 0.02, 0.25]);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.add(CYL, stick([34.55, TOWN_Y + 1.88, 32], [34.55 + Math.cos(a) * 0.25, TOWN_Y + 1.41, 32 + Math.sin(a) * 0.25], 0.011), KA); }      // (the pan on its three chains, all of it on a hook from the roof)
    b.add(CYL, stick([34.78, TOWN_Y + 2.46, 32], [34.78, TOWN_Y + 1.9, 32], 0.018), KA); A(new THREE.TorusGeometry(0.06, 0.016, 5, 10), 34.78, TOWN_Y + 1.96, 32, KA);
    for (let i = 0; i < 6; i++) box(0.016, 0.05, 0.08, 34.98 + i * 0.09, TOWN_Y + 1.92, 32, { ...KA, col: '#d4a63b', bleed: '#9e761e' });
  });

  // Drina timber yard at (46, TOWN_Y, 34): 'drvosjeca', stacked logs ('klada') & lumber saw ('pila')
  b.object(() => {
    const KL = { tag: 'klada', col: '#8f6239', bleed: '#634122', pat: PAT.planks, ps: 2, orb: 'klada' };
    for (const [ox, oy] of [[-0.65, 0.34], [0, 0.34], [0.65, 0.34], [-0.32, 0.88], [0.32, 0.88], [0, 1.40]]) {
      A(CYL12, 46 + ox, TOWN_Y + oy, 34, KL, 0, Math.PI / 2, 0, [0.32, 3.8, 0.32]);
    }
    // The big saw for two ('pila') half through a log that lies on two trestles, at (44, TOWN_Y, 34)
    const PR = { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] };
    for (const x of [43.45, 44.45]) for (const s of [-1, 1]) b.add(CYL, stick([x, TOWN_Y, 34 + s * 0.42], [x, TOWN_Y + 1.22, 34 - s * 0.42], 0.05), PR);
    A(CYL12, 43.95, TOWN_Y + 0.94, 34, { ...PR, col: '#a87646' }, 0, 0, Math.PI / 2, [0.21, 1.6, 0.21]);
    b.push(mat4(43.95, TOWN_Y + 1.22, 34, 0, 0.05));
    box(0.045, 0.26, 2.0, 0, 0, 0, { tag: 'pila', col: '#b4c0cb', bleed: '#74828f', orb: 'pila' });
    for (let i = 0; i < 13; i++) A(TOOTH, 0, -0.15, -0.9 + i * 0.15, { tag: 'pila', col: '#b4c0cb', bleed: '#74828f', solid: false }, Math.PI / 2, 0, -Math.PI / 2, [0.085, 0.085, 1]);
    for (const s of [-0.97, 0.97]) A(CYL, 0, 0.2, s, { tag: 'pila', col: '#a5622f', bleed: '#6c3b17' }, 0, 0, 0, [0.055, 0.46, 0.055]);
    b.pop();
  });
  people.push({ kind: 'visLumber', x: 43.2, y: TOWN_Y + 0.04, z: 36.2, ry: -0.3, tag: 'drvosjeca' });

  // ==================== 6. ZONE 4: "ĆIRO" DRINA CANYON STEAM RAILWAY (10 words) ====================
  // Narrow-gauge track along x = 52, z = -42..+2
  b.object(() => {
    // Arched stone railway tunnel ('tunel') protruding cleanly from the north cliff wall at (52, TOWN_Y, -36.8)
    const tunGeo = tunnelPortalGeo(7.6, 6.2, 4.4, 4.6, 2.6);
    A(tunGeo, 52, TOWN_Y, -36.8, { tag: 'tunel', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.65, orb: 'tunel' });
    box(4.8, 5.4, 0.3, 52, TOWN_Y + 2.7, -37.45, { tag: 'tunel', col: '#181a1f', solid: false });      // (wider and higher than the opening, so that no light shows under the arch)
    // Twin steel narrow-gauge rails ('kolosijek') running from z = -37.2 to z = +2
    const KS = { tag: 'kolosijek', col: '#69727d', bleed: '#454c54', orb: 'kolosijek' };
    for (const rx of [51.35, 52.65]) box(0.14, 0.14, 39.5, rx, TOWN_Y + 0.14, -17.6, KS);
    // Dark oak wooden railway sleepers ('prag') every 1.4 m
    const PR = { tag: 'prag', col: '#4a3524', bleed: '#2e1f14', orb: 'prag' };
    for (let z = -37; z <= 1; z += 1.45) box(2.3, 0.12, 0.32, 52, TOWN_Y + 0.06, z, PR);
    // Weighted red-and-white railway switch lever ('skretnica') at (49.6, TOWN_Y, -6.5)
    box(0.28, 0.34, 0.42, 49.6, TOWN_Y + 0.17, -6.5, { tag: 'skretnica', col: '#3a3f45', bleed: '#222529', orb: 'skretnica' });
    box(0.08, 1.35, 0.08, 49.6, TOWN_Y + 0.85, -6.5, { tag: 'skretnica', col: '#4a5059', bleed: '#2e3338' }, 0, 0, -0.35);
    A(SPHERE, 49.84, TOWN_Y + 1.48, -6.5, { tag: 'skretnica', col: '#d43b2c', bleed: '#962217', hull: true }, 0, 0, 0, 0.22);
    // Tall red-and-white semaphore railway signal mast ('signal') at (54.8, TOWN_Y, -10.5)
    A(CYL, 54.8, TOWN_Y + 2.6, -10.5, { tag: 'signal', col: '#eceae2', bleed: '#93a3b1', orb: 'signal' }, 0, 0, 0, [0.12, 5.2, 0.12]);
    b.push(mat4(54.72, TOWN_Y + 4.8, -10.5, 0, 0, 0.35));      // (its red arm with the white stripe, the lamp behind it, all on one pin)
    box(1.75, 0.34, 0.08, -0.8, 0, 0.14, { tag: 'signal', col: '#d93829', bleed: '#9e2116' }); box(0.2, 0.345, 0.1, -1.25, 0, 0.14, { tag: 'signal', col: '#fbfaf5', bleed: '#b9c2ca', solid: false }); A(CYL12, 0.08, 0, 0.12, { tag: 'signal', col: '#3a3f45', bleed: '#222529', solid: false }, 0, Math.PI / 2, 0, [0.12, 0.16, 0.12]);
    b.pop();
    A(CYL12, 55.05, TOWN_Y + 4.86, -10.4, { tag: 'signal', col: '#f2b632', bleed: '#b07a12' }, 0, Math.PI / 2, 0, [0.15, 0.26, 0.15]); A(CONE8, 54.8, TOWN_Y + 5.36, -10.5, { tag: 'signal', col: '#3a3f45', bleed: '#222529' }, 0, 0, 0, [0.17, 0.34, 0.17]);
    for (let i = 0; i < 9; i++) box(0.4, 0.04, 0.04, 54.8, TOWN_Y + 0.5 + i * 0.45, -10.66, { tag: 'signal', col: '#4a5059', bleed: '#2e3338', solid: false, ink: false });      // (the rungs up its mast)
    // Roofed timber station platform ('peron') beside the tracks at (46.2, TOWN_Y, -16)
    const PN = { tag: 'peron', col: TRAV[0], bleed: TRAV[1], pat: PAT.blocks, ps: 0.7, orb: 'peron' };
    box(5.2, 0.65, 11.5, 46.2, TOWN_Y + 0.32, -16, PN);
    for (const pz of [-20.5, -16.0, -11.5]) box(0.22, 3.0, 0.22, 45.2, TOWN_Y + 2.1, pz, { tag: 'peron', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(4.8, 0.20, 12.0, 45.8, TOWN_Y + 3.65, -16, { tag: 'peron', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, 0, 0, -0.14);
    // Vintage leather trunks & suitcases ('prtljag') stacked on platform at (46.6, TOWN_Y + 0.65, -12.6)
    box(0.95, 0.56, 0.62, 46.6, TOWN_Y + 0.93, -12.6, { tag: 'prtljag', col: '#8c5328', bleed: '#5e3517', orb: 'prtljag' }, 0.14);
    box(0.74, 0.42, 0.48, 46.6, TOWN_Y + 1.42, -12.6, { tag: 'prtljag', col: '#b87638', bleed: '#85501f' }, -0.22);
    for (const [y, ry, w, h, d, c] of [[0.93, 0.14, 0.95, 0.56, 0.62, '#4d2c16'], [1.42, -0.22, 0.74, 0.42, 0.48, '#6e3d18']]) {
      b.push(mat4(46.6, TOWN_Y + y, -12.6, ry)); const K = { tag: 'prtljag', col: c, bleed: '#2f1a0c', solid: false, ink: false };
      for (const s of [-1, 1]) { box(0.07, h + 0.03, d + 0.04, s * w * 0.27, 0, 0, K); for (const t of [-1, 1]) box(0.04, 0.07, 0.05, s * w * 0.27, h * 0.12, t * (d / 2 + 0.03), { ...K, col: '#e2b64a', bleed: '#a67c1c' }); }
      for (const t of [-1, 1]) { box(w * 0.26, 0.035, 0.05, 0, h * 0.08, t * (d / 2 + 0.075), K); for (const s of [-1, 1]) box(0.035, 0.035, 0.08, s * w * 0.13, h * 0.08, t * (d / 2 + 0.04), K); }
      b.pop();
    }
    // Heritage Ćiro narrow-gauge steam locomotive parked on track at (52, TOWN_Y, -25) with gleaming 'kotao' boiler!
    box(2.3, 0.65, 6.4, 52, TOWN_Y + 0.78, -25, { tag: 'props', col: '#2b3036', bleed: '#181b1f' });
    for (const wz of [-27.2, -25.4, -23.2]) for (const wx of [51.0, 53.0]) {
      A(CYL12, wx, TOWN_Y + 0.55, wz, { tag: 'props', col: '#b8322a', bleed: '#821f19' }, 0, 0, Math.PI / 2, [0.42, 0.14, 0.42]);
    }
    box(2.4, 2.3, 2.2, 52, TOWN_Y + 2.2, -27.0, { tag: 'props', col: '#2d5c45', bleed: '#1c3d2d' });
    box(2.6, 0.18, 2.5, 52, TOWN_Y + 3.4, -27.0, { tag: 'props', col: '#24272c', bleed: '#14161a' });
    // Gleaming black-and-brass steam boiler ('kotao') + brass steam dome + funnel
    A(CYL16, 52, TOWN_Y + 1.95, -24.1, { tag: 'kotao', col: '#2b3038', bleed: '#171a1f', orb: 'kotao' }, 0, Math.PI / 2, 0, [0.82, 3.8, 0.82]);
    A(SPHERE, 52, TOWN_Y + 2.82, -24.6, { tag: 'kotao', col: '#e3b83b', bleed: '#b0881c', hull: true }, 0, 0, 0, [0.34, 0.36, 0.34]);
    A(CYL12, 52, TOWN_Y + 3.05, -22.7, { tag: 'kotao', col: '#24272c', bleed: '#14161a' }, 0, 0, 0, [0.22, 1.15, 0.22]);
    smoke.push(V(52, TOWN_Y + 3.75, -22.7));
  });
  people.push({ kind: 'visConductor', x: 47.4, y: TOWN_Y + 0.69, z: -17.0, ry: Math.PI / 2, tag: 'kondukter' });

  // ==================== 7. ZONE 5: VIŠEGRADSKA BANJA THERMAL SPA & AUTUMN HARVEST (9 words) ====================
  // Thermal spa pavilion on west bank at (-42, TOWN_Y, -16): 'kupka', 'mermer', 'ogrtac', 'vrc'
  b.object(() => {
    // Veined white marble thermal basin ('mermer') & turquoise steaming water ('kupka')
    const MR = { tag: 'mermer', col: '#eef0ee', bleed: '#9fb0c0', orb: 'mermer' }, VN = { tag: 'mermer', col: '#a3b2c0', bleed: '#74889b', solid: false, ink: false };
    for (let i = 0; i < 9; i++) {      // the veins of the marble, over its edge and down its face, on the two sides one looks at
      const x = -44.9 + i * 0.72, d = [0.32, -0.22, 0.45, 0.1, -0.36][i % 5], e = [0.2, 0.36, -0.14, -0.3][i % 4];
      for (const [z, s] of [[-13.1, 1], [-18.9, -1]]) { b.add(BOX, stick([x, TOWN_Y + 0.735, z - s * 0.32], [x + d, TOWN_Y + 0.735, z + s * 0.33], 0.016), VN); b.add(BOX, stick([x + d, TOWN_Y + 0.735, z + s * 0.34], [x + d + e, TOWN_Y + 0.04, z + s * 0.34], 0.016), VN); b.add(BOX, stick([x + d + e * 0.5, TOWN_Y + 0.4, z + s * 0.34], [x + d + e * 0.5 + 0.3 * (i % 2 ? 1 : -1), TOWN_Y + 0.12, z + s * 0.34], 0.01), VN); }
      if (i < 7) for (const [px, s] of [[-39.1, 1], [-44.9, -1]]) { const z = -18.2 + i * 0.7; b.add(BOX, stick([px - s * 0.32, TOWN_Y + 0.735, z], [px + s * 0.33, TOWN_Y + 0.735, z + d], 0.016), VN); b.add(BOX, stick([px + s * 0.34, TOWN_Y + 0.735, z + d], [px + s * 0.34, TOWN_Y + 0.04, z + d + e], 0.016), VN); }
    }
    box(6.4, 0.72, 0.65, -42, TOWN_Y + 0.36, -13.1, MR);
    box(6.4, 0.72, 0.65, -42, TOWN_Y + 0.36, -18.9, MR);
    box(0.65, 0.72, 5.4, -44.9, TOWN_Y + 0.36, -16.0, MR);
    box(0.65, 0.72, 5.4, -39.1, TOWN_Y + 0.36, -16.0, MR);
    box(5.2, 0.22, 5.2, -42, TOWN_Y + 0.48, -16.0, { tag: 'kupka', col: '#48c9c2', bleed: '#289993', pat: PAT.water, hatch: 0, water: true, ink: false, orb: 'kupka' });
    smoke.push(V(-44, TOWN_Y - 0.5, -17.6));      // (steam from the far corner of the water, out of the way of the pictures; it is gone before it comes to the roof)
    // Open pavilion pillars + roof sheltering the spa pool
    for (const px of [-45.2, -38.8]) for (const pz of [-19.2, -12.8]) {
      A(CYL12, px, TOWN_Y + 2.0, pz, { tag: 'town', col: TRAV_L[0], bleed: TRAV_L[1] }, 0, 0, 0, [0.24, 4.0, 0.24]);
    }
    A(hipRoofGeo(7.6, 7.6, 2.3), -42, TOWN_Y + 4.0, -16, { tag: 'town', col: '#5c6662', bleed: '#3d4542', pat: PAT.roof });
    // Folded soft cream bathrobe ('ogrtac') hanging on wooden spa peg at (-38.8, TOWN_Y, -12.2)
    box(0.18, 1.45, 0.18, -37.2, TOWN_Y + 0.72, -14.2, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    A(CYL, -37.12, TOWN_Y + 1.5, -14.2, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], solid: false }, 0, 0, Math.PI / 2, [0.035, 0.34, 0.035]);
    b.push(mat4(-37.02, TOWN_Y + 1.0, -14.2, Math.PI / 2));      // hanging from its peg: the sleeves down, a wide collar, the belt knotted
    const OR = { tag: 'ogrtac', col: '#f6ecd8', bleed: '#b79a70', orb: 'ogrtac' }, TL = { tag: 'ogrtac', col: '#4fa398', bleed: '#2c6c63', solid: false };
    A(cut([[-0.09, 0.52], [0.09, 0.52], [0.3, 0.42], [0.47, -0.16], [0.33, -0.21], [0.25, 0.08], [0.24, -0.1], [0.36, -0.72], [-0.36, -0.72], [-0.24, -0.1], [-0.25, 0.08], [-0.33, -0.21], [-0.47, -0.16], [-0.3, 0.42]], 0.16), 0, 0, 0, OR);
    for (const s of [-1, 1]) { A(cut([[0.02, -0.1], [0.12, -0.08], [0.17, 0.5], [0.07, 0.54]], 0.04), 0, 0, 0.1, TL, s < 0 ? Math.PI : 0, 0, 0, 1); box(0.15, 0.06, 0.18, s * 0.4, -0.16, 0, TL, 0, 0, s * 0.27); }
    box(0.52, 0.09, 0.2, 0, -0.12, 0, TL); A(ICO, 0.04, -0.12, 0.13, TL, 0, 0, 0, [0.07, 0.06, 0.05]); for (const s of [-1, 1]) box(0.05, 0.34, 0.03, 0.04 + s * 0.06, -0.32, 0.12, TL, 0, 0, s * 0.12);
    box(0.02, 0.62, 0.02, 0, -0.43, 0.085, { tag: 'ogrtac', col: '#b79a70', bleed: '#8a7048', solid: false });
    b.pop();
    // Glazed ceramic mineral water pitcher ('vrc') resting on the marble ledge at (-39.1, TOWN_Y + 0.72, -16.8)
    A(SPHERE, -39.1, TOWN_Y + 0.98, -16.8, { tag: 'vrc', col: '#4888b5', bleed: '#2d5e82', hull: true, orb: 'vrc' }, 0, 0, 0, [0.22, 0.30, 0.22]);
    A(CYL12, -39.1, TOWN_Y + 1.32, -16.8, { tag: 'vrc', col: '#4888b5', bleed: '#2d5e82' }, 0, 0, 0, [0.10, 0.22, 0.10]); A(new THREE.TorusGeometry(0.15, 0.028, 6, 16, Math.PI * 1.36), -39.1, TOWN_Y + 1.2, -16.58, { tag: 'vrc', col: '#3f79a3', bleed: '#28557a', solid: false, hull: true }, -Math.PI / 2, 0, -Math.PI * 0.55); A(CONE8, -39.1, TOWN_Y + 1.4, -16.92, { tag: 'vrc', col: '#4888b5', bleed: '#2d5e82', solid: false }, 0, -0.9, 0, [0.06, 0.14, 0.06]); A(CYL12, -39.1, TOWN_Y + 1.02, -16.8, { tag: 'vrc', col: '#f1ead6', bleed: '#b9ad8c', solid: false }, 0, 0, 0, [0.224, 0.05, 0.224]);
  });

  // Autumn harvest & veranda table at (-38, TOWN_Y, -26): 'vaga', 'lula', 'sipak', 'drenjina', 'glog'
  b.object(() => {
    box(3.0, 0.82, 1.2, -38, TOWN_Y + 0.41, -26, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    // Twin-pan brass apothecary balance ('vaga') at (-39.0, TOWN_Y + 0.82, -26)
    A(CYL, -39.0, TOWN_Y + 1.14, -26, { tag: 'vaga', col: '#e3b83b', bleed: '#b0881c', orb: 'vaga' }, 0, 0, 0, [0.05, 0.62, 0.05]);
    box(0.76, 0.05, 0.05, -39.0, TOWN_Y + 1.42, -26, { tag: 'vaga', col: '#e3b83b', bleed: '#b0881c' });
    A(CYL12, -39.0, TOWN_Y + 0.85, -26, { tag: 'vaga', col: '#c99a2a', bleed: '#8f6a12' }, 0, 0, 0, [0.22, 0.06, 0.16]); A(SPHERE, -39.0, TOWN_Y + 1.47, -26, { tag: 'vaga', col: '#e3b83b', bleed: '#b0881c', solid: false }, 0, 0, 0, 0.05);
    for (const ox of [-0.36, 0.36]) {      // each pan on its three chains
      A(HEMI, -39.0 + ox, TOWN_Y + 1.08, -26, { tag: 'vaga', col: '#e8c456', bleed: '#a87f20' }, 0, Math.PI, 0, [0.17, 0.08, 0.17]); A(CYL12, -39.0 + ox, TOWN_Y + 1.08, -26, { tag: 'vaga', col: '#f2d678', bleed: '#b89428', solid: false }, 0, 0, 0, [0.16, 0.014, 0.16]);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.add(CYL, stick([-39.0 + ox, TOWN_Y + 1.42, -26], [-39.0 + ox + Math.cos(a) * 0.16, TOWN_Y + 1.09, -26 + Math.sin(a) * 0.16], 0.009), { tag: 'vaga', col: '#8f6a12', bleed: '#5f460a', solid: false, ink: false }); }
    }
    // Carved walnut smoking pipe ('lula') at (-37.4, TOWN_Y + 0.82, -26): a round bowl with tobacco in it, brass ring, black mouthpiece (it looked like a mallet)
    b.push(mat4(-37.42, TOWN_Y + 0.82, -26, 0.2)); { const LU = { tag: 'lula', col: '#94522b', bleed: '#592c12', hull: true, orb: 'lula' };
      A(BOWL, 0.18, 0, 0, LU, 0, 0, 0, 1.15); A(CYL12, 0.18, 0.256, 0, { tag: 'lula', col: '#33211a', bleed: '#1a0f0b', solid: false, ink: false }, 0, 0, 0, [0.074, 0.012, 0.074]);
      b.add(CYL, stick([0.12, 0.085, 0], [-0.1, 0.062, 0], 0.04), LU); b.add(CYL, stick([-0.1, 0.062, 0], [-0.13, 0.059, 0], 0.046), { tag: 'lula', col: '#e6b63a', bleed: '#a87c16', solid: false }); b.add(CYL, stick([-0.13, 0.059, 0], [-0.4, 0.028, 0], 0.028), { tag: 'lula', col: '#3a3533', bleed: '#1d1a19', hull: true }); } b.pop();
    // Baskets of scarlet rosehips ('sipak') & ruby cornelian cherries ('drenjina') beside table
    for (const [bx, tid, c1, c2] of [[-41.5, 'sipak', '#d93829', '#9c2015'], [-43.8, 'drenjina', '#a81e3b', '#6e1024']]) {
      A(new THREE.CylinderGeometry(0.54, 0.42, 0.44, 10), bx, TOWN_Y + 0.22, -26, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
      for (let i = 0; i < 13; i++) {      // a heap of them: the rosehips round with a dark tuft at the end, the cherries oblong on thin stalks
        const up = i > 7, a = up ? (i - 8) * 1.257 + 0.4 : i * 0.785, r = up ? 0.17 : 0.37, hip = tid === 'sipak';
        b.push(mat4(bx + Math.cos(a) * r, TOWN_Y + (up ? 0.62 : 0.48), -26 + Math.sin(a) * r, i * 1.9, 0.9 + (i % 3) * 0.35));
        A(BALL, 0, 0, 0, { tag: tid, col: i % 3 ? c1 : (hip ? '#e8562c' : '#c22a4c'), bleed: c2, hull: true, orb: tid }, 0, 0, 0, hip ? [0.115, 0.15, 0.115] : [0.088, 0.15, 0.088]);
        if (hip) A(CONE8, 0, 0.17, 0, { tag: tid, col: '#4b3323', bleed: '#2e1f14', solid: false, ink: false }, 0, Math.PI, 0, [0.05, 0.07, 0.05]); else b.add(ROD, stick([0, 0.14, 0], [0.03, 0.3, 0], 0.012), { tag: tid, col: '#7a6a35', bleed: '#4f431e', solid: false, ink: false });
        b.pop();
      }
    }
    // Autumn crimson hawthorn berry bush ('glog') at (-34.2, TOWN_Y, -28)
    const GB = [[0, 0, 0, 0.98], ...[0, 1, 2, 3, 4].map((i) => [Math.cos(i * 1.257 + 0.3) * 0.62, -0.28 + (i % 2) * 0.44, Math.sin(i * 1.257 + 0.3) * 0.62, 0.64])].map(([x, y, z, r]) => [V(x, y, z), r]);
    GB.forEach(([p, r], i) => A(ICO, -34.2 + p.x, TOWN_Y + 0.95 + p.y, -28 + p.z, { tag: 'glog', col: i % 2 ? '#769740' : '#638233', bleed: '#456120', hull: true, sway: 0.10, orb: 'glog' }, i, 0, 0, r));
    for (let i = 0; i < 28; i++) {      // berries by threes, all over it
      const h = 1 - (i + 0.5) / 28 * 1.45, k = Math.sqrt(1 - h * h), a = i * 2.4, d = V(Math.cos(a) * k, h, Math.sin(a) * k), t = Math.max(...GB.map(([p, r]) => { const q = d.dot(p), e = q * q - p.lengthSq() + r * r; return e > 0 ? q + Math.sqrt(e) : 0; })) * 0.98;
      for (let j = 0; j < 3; j++) A(ICO0, -34.2 + d.x * t + [0, 0.12, -0.05][j], TOWN_Y + 0.95 + d.y * t + [0, 0.05, 0.12][j], -28 + d.z * t + [0, -0.05, 0.1][j], { tag: 'glog', col: j ? '#c4242c' : '#dc3a30', bleed: '#8c1418', solid: false, ink: false, sway: 0.1 }, i, j, 0, 0.078);
    }
  });

  // ==================== 8. ZONE 6: DRINA GORGE AUTUMN WILDLIFE & GOLDEN CLIFFS (11 words) ====================
  // a crown of clumps in two tones, inside a ball of radius r (a little flatter)
  const crown = (x, y, z, r, t, c1, c2) => {
    const low = '#' + new THREE.Color(c1).lerp(new THREE.Color(c2), 0.35).getHexString(), q = x * 0.7 + z;
    for (const [ox, oy, oz, k, c] of [[-0.02, 0.1, 0, 0.84, c1], [0.44, -0.24, 0.2, 0.58, low], [-0.46, -0.2, 0.1, 0.56, low], [0.04, -0.2, -0.48, 0.56, low], [0.14, 0.44, 0.06, 0.54, c1]].slice(0, t === 'bukva' ? 5 : 3)) { const cx = Math.cos(q), sx = Math.sin(q); A(ICO, x + (ox * cx + oz * sx) * r, y + oy * r, z + (oz * cx - ox * sx) * r, { tag: t, col: c, bleed: c2, hull: true, sway: 0.14 }, q, 0, 0, [k * r, k * r * 0.88, k * r]); }
  };
  // Towering golden-copper autumn beech trees ('bukva') on NW & NE forest terraces (y = FOREST_Y)
  for (const [bx, bz, s] of [[-40, -48, 1.15], [-52, -56, 1.1], [40, -52, 1.1]]) {
    b.object(() => {
      A(CYL, bx, FOREST_Y + 2.6 * s, bz, { tag: 'bukva', col: '#8a8278', bleed: '#635d55', orb: 'bukva' }, 0, 0, 0, [0.36 * s, 5.2 * s, 0.36 * s]);
      crown(bx, FOREST_Y + 5.8 * s, bz, 2.75 * s, 'bukva', '#dd8a30', '#9c4d14');
      for (const [a, h, l] of [[0.6, 2.9, 1.5], [2.7, 3.3, 1.3], [4.6, 2.6, 1.4]]) b.add(CYL, stick([bx, FOREST_Y + h * s, bz], [bx + Math.cos(a) * l * s, FOREST_Y + (h + 1.5) * s, bz + Math.sin(a) * l * s], 0.13 * s), { tag: 'bukva', col: '#8a8278', bleed: '#635d55', solid: false, hull: true });      // (boughs)
      for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.8 + (i * 0.618 % 1) * 2.6; A(LEAF1, bx + Math.cos(a) * q, FOREST_Y + 0.045, bz + Math.sin(a) * q, { tag: 'bukva', col: ['#d9822b', '#b85f1e', '#e6a742'][i % 3], bleed: '#8c4312', solid: false, ink: false }, i * 1.3, 0, 0, [0.3, 0.03, 0.46]); }      // (its leaves on the ground)
    });
  }
  // Autumn acorns ('zir') & fallen rough-barked woodland trunk ('kora') on NW terrace
  b.object(() => {
    for (const [ax, az] of [[-35.0, -44.2], [-34.2, -44.6], [-34.6, -43.8], [-35.4, -44.8]]) {
      A(BALL, ax, FOREST_Y + 0.16, az, { tag: 'zir', col: '#9c6632', bleed: '#6e441d', hull: true, orb: 'zir' }, 0, 0, 0, [0.14, 0.18, 0.14]);
      A(HEMI, ax, FOREST_Y + 0.24, az, { tag: 'zir', col: '#5c3b20', bleed: '#3b2412' }, 0, 0, 0, [0.16, 0.11, 0.16]);
    }
    // Fallen rough-barked log ('kora') at (-46, FOREST_Y, -44)
    b.push(mat4(-46, FOREST_Y + 0.42, -44, 0.35));
    A(CYL12, 0, 0, 0, { tag: 'kora', col: '#6b4d32', bleed: '#47311d', orb: 'kora' }, 0, Math.PI / 2, 0, [0.44, 3.6, 0.44]);
    for (let i = 0; i < 26; i++) { const a = -0.5 + (i % 9) * 0.52, l = 0.7 + (i * 0.37 % 1) * 0.7, z = [-1.15, 0.02, 1.18][Math.floor(i / 9)] + (i % 2 ? 0.12 : -0.1); box(0.13, 0.07, l, Math.cos(a) * 0.45, Math.sin(a) * 0.45, z, { tag: 'kora', col: i % 3 ? '#7d5b3c' : '#563b26', bleed: '#3b2817', solid: false, ink: i % 4 === 0 }, 0, (i % 3 - 1) * 0.03, a - Math.PI / 2); }      // (rough ridges all along it)
    for (const s of [-1, 1]) { A(CYL12, 0, 0, s * 1.8, { tag: 'props', col: '#dcb886', bleed: '#a87e4a', solid: false }, 0, Math.PI / 2, 0, [0.39, 0.05, 0.39]); A(CYL12, 0, 0, s * 1.82, { tag: 'props', col: '#c99c64', bleed: '#94683a', solid: false }, 0, Math.PI / 2, 0, [0.2, 0.05, 0.2]); }
    b.pop();
  });

  // Sheer jagged pale limestone cliff crag ('litica') overhanging NE river bend at (31, FOREST_Y, -44) with chamois ('divokoza') & pine marten ('kuna')
  b.object(() => {
    const LT = { tag: 'litica', col: '#d9d4c7', bleed: '#aba596', hull: true, orb: 'litica' };
    for (const [x, z, r, h, ry, tilt, c] of [[30.6, -44.3, 2.5, 5.0, 0.2, 0.02, '#e0dbce'], [28.4, -44.6, 1.7, 3.9, 0.9, -0.08, '#cfc9ba'], [33.0, -44.0, 1.8, 4.3, 1.5, 0.07, '#d6d0c2'], [31.9, -42.2, 1.35, 3.3, 0.4, 0.05, '#dcd7ca'], [29.6, -42.3, 1.25, 2.6, 2.1, -0.05, '#cdc7b8'], [34.5, -42.8, 1.1, 2.3, 0.7, 0.1, '#d9d4c7'], [27.4, -43.2, 1.0, 1.7, 1.8, -0.1, '#d6d0c2'], [33.2, -41.4, 0.8, 1.3, 1.2, 0.08, '#cfc9ba']])
      A(CRAG, x, FOREST_Y - 0.3 + h / 2, z, { ...LT, hull: false, col: c, bleed: '#8d8f96' }, ry, 0, tilt, [r, h + 0.6, r]);      // (pillars of split limestone, the highest one flat on top)
    // Nimble chamois mountain goat ('divokoza') standing proudly atop the limestone crag
    A(beast('goat', { wild: true }), 30.8, FOREST_Y + 5.0, -43.6, { tag: 'divokoza', orb: 'divokoza', hull: true }, 1.15, 0, 0, 1.1);
    // Agile pine marten ('kuna') perched on mossy boulder at (-32, FOREST_Y, -42)
    A(ICO, -32, FOREST_Y + 0.4, -42, { tag: 'hills', col: STONE_G[0], bleed: STONE_G[1], hull: true }, 0, 0, 0, [0.9, 0.5, 0.8]);
    A(beast('marten'), -32.05, FOREST_Y + 0.86, -41.95, { tag: 'kuna', orb: 'kuna', hull: true }, 1.2, 0, 0, 1.2);
  });

  // Animated Drina fish: giant Danube salmon ('mladica') & whiskered catfish ('som') cruising beneath the turquoise surface
  {
    const mg = new THREE.Group(); mg.position.set(-9.5, 0.08, -16); scene.add(mg);
    moving('river', { kind: 'salmon' }, 'mladica', mg, 1.65);
    fish.push({ g: mg, home: V(-9.5, 0.08, -16), rx: 4.5, rz: 3.2, speed: 0.45, phase: 0 });

    const sg = new THREE.Group(); sg.position.set(10.5, 0.08, -14); scene.add(sg);
    moving('river', { kind: 'catfish' }, 'som', sg, 1.65);
    fish.push({ g: sg, home: V(10.5, 0.08, -14), rx: 3.8, rz: 2.8, speed: 0.35, phase: 2.4 });
  }

  // Perched canyon goshawk ('jastreb') on a cliff rock at (-29, FOREST_Y, -48)
  {
    A(ICO, -29, FOREST_Y + 0.75, -48, { tag: 'hills', col: STONE_G[0], bleed: STONE_G[1], hull: true }, 0, 0, 0, [1.2, 0.9, 1.1]);
    const jg = new THREE.Group(); jg.position.set(-29, FOREST_Y + 1.62, -48); scene.add(jg);
    moving('raptor', { kind: 'hawk' }, 'jastreb', jg, 1.3);
    birds.push({ g: jg, ry: 0.5, phase: 0.2 });
  }

  // ==================== 9. ZONE 7: BIKAVAC HILLTOP, MEDIEVAL RUINS & AUTUMN FOOTPATH (6 words, Stage 2!) ====================
  // Winding cobblestone footpath ('puteljak'): from the north-east terrace round the south flank of the hill to its top, in low steps, walled towards the slope
  b.object(() => {
    const PT = { tag: 'puteljak', col: '#d9ceb8', bleed: '#a8987a', pat: PAT.cobble, ps: 0.75, orb: 'puteljak' }, n = 30;
    const way = new THREE.CatmullRomCurve3([[29.5, -53.2], [26.3, -57.2], [23.2, -61.5], [19.4, -64.4], [15.6, -63.6], [11.5, -61.9], [7.4, -62.4]].map(([x, z]) => V(x, 0, z)));
    for (let i = 0; i < n; i++) { const t = i / (n - 1), p = way.getPointAt(t), d = way.getTangentAt(t); box(2.7, 6, 1.2, p.x, FOREST_Y + 0.14 + t * 13.92 - 3, p.z, { ...PT, col: i % 2 ? '#d9ceb8' : '#cabd9f' }, Math.atan2(d.x, d.z)); }
  });

  // Ancient medieval stone fortress ruins ('rusevina', Stage 2!) crowning Bikavac Hill at (0, HILL_Y, -76) + climbing ivy ('brsljan')
  b.object(() => {
    const RV = { tag: 'rusevina', col: '#d4cab4', bleed: '#aba088', pat: PAT.blocks, ps: 0.6, pool: 0.85, orb: 'rusevina' };
    // Weathered stepped ruined fortress walls & broken central keep tower
    box(22, 4.2, 2.0, 0, HILL_Y + 2.1, -66, RV);
    box(16, 3.4, 2.0, -3, HILL_Y + 1.7, -86, RV);
    box(2.0, 4.8, 22, -10.5, HILL_Y + 2.4, -76, RV);
    box(2.0, 3.6, 20, 10.5, HILL_Y + 1.8, -76, RV);
    // Ruined medieval keep rising on the northwest crest
    box(6.2, 11.5, 6.2, -3.5, HILL_Y + 5.75, -78, RV);
    box(3.2, 3.2, 6.2, -5.0, HILL_Y + 13.0, -78, RV);
    b.nAdd += 68;      // (the ivy on the south wall, 'brsljan', is planted at the end)
  });

  // Autumn traveller ('putnik') on Bikavac lookout + raven ('gavran') & magpie ('svraka')
  people.push({ kind: 'visTraveller', x: 5.2, y: HILL_Y + 0.04, z: -63.2, ry: 0, tag: 'putnik' });
  {
    const gv = new THREE.Group(); gv.position.set(-1.5, HILL_Y + 4.21, -66); scene.add(gv);
    moving('crow', { raven: true }, 'gavran', gv, 1.55);
    birds.push({ g: gv, ry: -0.7, phase: 1.4 });

    const sv = new THREE.Group(); sv.position.set(8.2, HILL_Y + 4.21, -66); scene.add(sv);
    moving('crow', { svraka: true }, 'svraka', sv, 1.4);
    birds.push({ g: sv, ry: -1.25, phase: 2.8 });      // (seen from its side: its white belly and blue wings)
  }

  // Scenic Old Višegrad Bosnian stone houses with timber windows & doors, lush golden autumn trees & strollers
  for (const [hx, hz, w, d, h] of [
    [-44, 6, 6.6, 5.4, 3.2], [-56, -4, 6.8, 5.6, 3.0], [-48, 38, 6.6, 5.4, 3.0],
    [35, 7, 6.6, 5.4, 3.1], [58, 12, 6.8, 5.6, 3.0], [56, 28, 6.4, 5.2, 2.9],
  ]) {
    box(w, 1.4, d, hx, TOWN_Y + 0.7, hz, { tag: 'town', col: STONE_G[0], bleed: STONE_G[1], pat: PAT.blocks, ps: 0.7 });
    box(w + 0.4, h, d + 0.4, hx, TOWN_Y + 1.4 + h / 2, hz, { tag: 'town', col: LIME[0], bleed: LIME[1] });
    A(hipRoofGeo(w + 1.1, d + 1.1, 2.8), hx, TOWN_Y + 1.4 + h, hz, { tag: 'town', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    const n = Math.abs(hx * 7 + hz * 3) % 3, SC = [['#4d7a59', '#2c4a35'], ['#8a5f3a', '#54371f'], ['#4b7192', '#2b465e']][n], T = { tag: 'town', solid: false, ink: false };      // (windows with shutters on all four sides, a door, a chimney)
    for (const [ox, oz, a] of [[-w * 0.24, d / 2 + 0.2, 0], [w * 0.24, d / 2 + 0.2, 0], [-w * 0.24, -d / 2 - 0.2, Math.PI], [w * 0.24, -d / 2 - 0.2, Math.PI], [w / 2 + 0.2, 0, Math.PI / 2], [-w / 2 - 0.2, 0, -Math.PI / 2]]) {
      b.push(mat4(hx + ox, TOWN_Y + 1.5 + h * 0.5, hz + oz, a)); box(0.9, 1.2, 0.14, 0, 0, 0.02, { ...T, col: '#4a3525', bleed: '#2c1f15', ink: !a }); for (const s of [-1, 1]) box(0.42, 1.26, 0.07, s * 0.67, 0, 0.06, { ...T, col: SC[0], bleed: SC[1] }); b.pop();
    }
    box(1.0, 1.42, 0.18, hx, TOWN_Y + 0.71, hz + d / 2 + 0.08, { tag: 'town', col: SC[0], bleed: SC[1], solid: false });
    box(0.6, 1.5, 0.6, hx + w * (n ? 0.22 : -0.22), TOWN_Y + h + 3.2, hz - 0.5, { tag: 'town', col: LIME[0], bleed: LIME[1] }); box(0.8, 0.16, 0.8, hx + w * (n ? 0.22 : -0.22), TOWN_Y + h + 4.0, hz - 0.5, { ...T, col: STONE_G[0], bleed: STONE_G[1] });
  }
  // Golden-amber, russet-orange & deep pine autumn trees lining both Drina banks, canyon slopes & Bikavac ('hills' / 'riverbank')
  const autumnTrees = [
    [-34, TOWN_Y, 44, 1.15, '#e8a832', '#b87616', 'riverbank'],
    [-58, TOWN_Y, 38, 1.2, '#d46828', '#9c4314', 'riverbank'],
    [-60, TOWN_Y, 12, 1.15, '#ebb838', '#bf881b', 'riverbank'],
    [-54, TOWN_Y, -24, 1.25, '#c95424', '#8f3412', 'riverbank'],
    [-32, TOWN_Y, -34, 1.05, '#e3a230', '#b07216', 'riverbank'],
    [34, TOWN_Y, 46, 1.15, '#e6a632', '#b37416', 'riverbank'],
    [60, TOWN_Y, 42, 1.2, '#d46626', '#994112', 'riverbank'],
    [64, TOWN_Y, 2, 1.15, '#ebba3a', '#bd8a1c', 'riverbank'],
    [64, TOWN_Y, -26, 1.2, '#4a7a40', '#2e5226', 'riverbank'],
    // North gorge autumn woodland terraces
    [-64, FOREST_Y, -46, 1.25, '#d96e26', '#9e4612', 'hills'],
    [-62, FOREST_Y, -64, 1.3, '#44703b', '#2a4a24', 'hills'],
    [-36, FOREST_Y + 2.9, -62, 1.15, '#e8ab32', '#b57a16', 'hills'],
    [48, FOREST_Y, -46, 1.2, '#d66924', '#9c4312', 'hills'],
    [62, FOREST_Y, -58, 1.3, '#426e38', '#294722', 'hills'],
    [44, FOREST_Y, -66, 1.15, '#ebb536', '#b88218', 'hills'],
    // Bikavac flanking hillside trees seated cleanly at hillside top
    [-25, 19.2, -72, 1.05, '#e39a2b', '#ad6a14', 'hills'],
    [25, 19.2, -72, 1.05, '#d66826', '#994112', 'hills'],
  ];
  for (const [tx, ty, tz, s, c1, c2, tg] of autumnTrees) {
    A(CYL, tx, ty + 2.0 * s, tz, { tag: tg, col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.28 * s, 4.0 * s, 0.28 * s]);
    crown(tx, ty + 4.5 * s, tz, 2.15 * s, tg, c1, c2);
  }
  // Background townsfolk strolling across the bridge & square ('passerby')
  people.push({ kind: 'walk', x: -12, y: BRIDGE_Y + 0.40, z: 0.2, to: [12, 0.2], tag: 'passerby', woman: true });
  people.push({ kind: 'chat', x: -34, y: TOWN_Y + 0.04, z: 18, ry: 0.8, tag: 'passerby' });
  people.push({ kind: 'chat', x: -32.8, y: TOWN_Y + 0.04, z: 18.4, ry: -2.3, tag: 'passerby', woman: true });

  // ==================== 10. ALL 67 ORBS, GATES & HAND-TUNED CAMERAS ====================
  // Zone 1: Mehmed Paša Sokolović Bridge & Emerald Drina (11)
  orbs.push({
    id: 'lukovi', focus: V(0, 3.8, 0), size: 22.0, tags: ['lukovi'], shot: 'combo',
    at: V(0, 8.6, 8.5), stage: 0,
    swim: { p: [0, 0, 8.5], r: 10.0 },
    view: { from: [-18, 9.5, 22], to: [18, 9.5, 22], look: [0, 3.8, 0] },
    wideView: { from: [-28, 16, 40], to: [28, 16, 40], look: [0, 4.0, 0], lookTo: [0, 4.0, 0] },
  });
  orb('jedanaest', [0, 3.0, 3.15], 24.0, ['jedanaest'], 'wide', 8.2, {
    requires: ['lukovi'], at: V(-10, 8.2, 6.5), swim: { p: [-10, 0, 6.5], r: 9.0 },
    view: { from: [-24, 8.5, 24], to: [24, 8.5, 24], look: [0, 3.0, 3.0] },
    wideView: { from: [-30, 14, 38], to: [30, 14, 38], look: [0, 3.2, 2.0], lookTo: [0, 3.2, 2.0] },
  });
  orb('sofa', [0, BRIDGE_Y + 0.9, 4.75], 3.2, ['sofa'], 'close', BRIDGE_Y + 2.2, {
    at: V(0, BRIDGE_Y + 2.2, 1.4), near: { p: [0, BRIDGE_Y + 0.4, 1.4], r: 4.5 },
    view: { from: [-4.5, BRIDGE_Y + 3.2, 0.2], to: [4.5, BRIDGE_Y + 3.2, 0.2], look: [0, BRIDGE_Y + 0.9, 4.75] },
  });
  orb('tarih', [0, BRIDGE_Y + 2.8, -3.8], 3.8, ['tarih'], 'wide', BRIDGE_Y + 5.6, {      // (the whole portal, from over the river)
    at: V(0, BRIDGE_Y + 2.2, -0.6), near: { p: [0, BRIDGE_Y + 0.4, -0.6], r: 4.5 }, also: ['ploca'],
    wideView: { from: [-5.8, BRIDGE_Y + 3.4, 12.0], to: [3.2, BRIDGE_Y + 3.5, 12.3], look: [0, BRIDGE_Y + 3.0, -3.9] },
  });
  orb('ploca', [0, BRIDGE_Y + 3.4, -3.45], 1.8, ['ploca'], 'close', BRIDGE_Y + 4.4, {
    requires: ['tarih'], at: V(0, BRIDGE_Y + 2.4, -0.8), near: { p: [0, BRIDGE_Y + 0.4, -0.8], r: 4.2 },
    view: { from: [-2.2, BRIDGE_Y + 3.6, 0.6], to: [2.2, BRIDGE_Y + 3.6, 0.6], look: [0, BRIDGE_Y + 3.4, -3.45] },
  });
  orb('tirkiz', [0, 0.3, 12], 18.0, ['tirkiz'], 'combo', 2.2, {
    at: V(0, 2.4, 20), swim: { p: [0, 0, 20], r: 10.0 },
    view: { from: [-16, 10, 36], to: [16, 10, 36], look: [0, 0.3, 8] },
    wideView: { from: [-24, 18, 48], to: [24, 18, 48], look: [0, 0.4, 0], lookTo: [0, 0.4, -14] },
  });
  orb('splavar', [-10.0, 1.0, 16.0], 3.4, ['splavar'], 'close', 2.4, {
    at: V(-10.0, 2.8, 16.0), swim: { p: [-10.0, 0, 16.0], r: 7.0 },
    view: { from: [-5.0, 3.4, 21.5], to: [-15.0, 3.4, 21.5], look: [-10.0, 1.0, 16.0] },
  });
  orb('veslar', [11.0, 0.9, 18.0], 3.2, ['veslar'], 'close', 2.2, {
    at: V(11.0, 2.6, 18.0), swim: { p: [11.0, 0, 18.0], r: 7.0 },
    view: { from: [6.0, 3.2, 23.0], to: [16.0, 3.2, 23.0], look: [11.0, 0.9, 18.0] },
  });
  orb('klesar', [-34.0, TOWN_Y + 1.1, 8.3], 1.8, ['klesar'], 'close', TOWN_Y + 2.2, {
    near: { p: [-31.5, TOWN_Y + 0.2, 8.3], r: 3.8 },
    view: { from: [-30.6, TOWN_Y + 2.2, 10.8], to: [-30.6, TOWN_Y + 2.2, 5.8], look: [-34.0, TOWN_Y + 1.1, 8.3] },
  });
  orb('dlijeto', [-34.4, TOWN_Y + 1.0, 7.0], 1.2, ['dlijeto'], 'close', TOWN_Y + 1.6, {
    requires: ['klesar'], near: { p: [-34.4, TOWN_Y + 0.2, 5.2], r: 3.6 },
    view: { from: [-33.0, TOWN_Y + 1.9, 4.8], to: [-35.8, TOWN_Y + 1.9, 4.8], look: [-34.4, TOWN_Y + 1.0, 7.0] },
  });
  orb('cekic', [-33.4, TOWN_Y + 1.0, 7.0], 1.2, ['cekic'], 'close', TOWN_Y + 1.6, {
    requires: ['klesar'], near: { p: [-33.4, TOWN_Y + 0.2, 5.2], r: 3.6 },
    view: { from: [-32.0, TOWN_Y + 1.9, 4.8], to: [-34.8, TOWN_Y + 1.9, 4.8], look: [-33.4, TOWN_Y + 1.0, 7.0] },
  });

  // Zone 2: Andrićgrad & Ivo Andrić Literary Quarter (10)
  orb('kino', [-54, TOWN_Y + 3.8, 22], 9.0, ['kino'], 'wide', TOWN_Y + 9.2, {
    at: V(-46.5, TOWN_Y + 2.6, 22), near: { p: [-46.5, TOWN_Y + 0.2, 22], r: 5.5 },
    wideView: { from: [-31.4, TOWN_Y + 5.9, 29.4], to: [-31.4, TOWN_Y + 5.9, 25.4], look: [-52, TOWN_Y + 5.2, 22] },
  });
  orb('bista', [-42, TOWN_Y + 2.8, 20], 1.8, ['bista'], 'close', TOWN_Y + 3.7, {
    near: { p: [-39.5, TOWN_Y + 0.2, 20], r: 4.0 },
    view: { from: [-38.5, TOWN_Y + 3.2, 22.8], to: [-38.5, TOWN_Y + 3.2, 17.2], look: [-42, TOWN_Y + 2.7, 20] },
  });
  orb('knjizevnik', [-38.5, TOWN_Y + 1.1, 29.6], 1.8, ['knjizevnik'], 'wide', TOWN_Y + 2.2, {      // (a writer is a man with his book and his ink in front of him)
    near: { p: [-38.5, TOWN_Y + 0.2, 27.6], r: 3.8 }, also: ['hronika', 'mastilo'],
    wideView: { from: [-40.0, TOWN_Y + 2.7, 35.6], to: [-38.3, TOWN_Y + 2.7, 35.9], look: [-38.6, TOWN_Y + 1.2, 30.0] },
  });
  orb('roman', [-40.0, TOWN_Y + 1.0, 31.0], 1.3, ['roman'], 'wide', TOWN_Y + 1.6, {      // (the whole open book, seen from above)
    near: { p: [-40.0, TOWN_Y + 0.2, 33.2], r: 3.6 }, also: ['stranica', 'korice'],
    wideView: { from: [-39.6, TOWN_Y + 3.1, 32.7], to: [-39.9, TOWN_Y + 3.0, 32.6], look: [-39.85, TOWN_Y + 0.95, 31.0] },
  });
  orb('korice', [-40.0, TOWN_Y + 0.92, 31.0], 1.3, ['korice'], 'close', TOWN_Y + 1.5, {
    requires: ['roman'], near: { p: [-40.0, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-38.8, TOWN_Y + 1.8, 33.2], to: [-41.2, TOWN_Y + 1.8, 33.2], look: [-40.0, TOWN_Y + 0.92, 31.0] },
  });
  orb('stranica', [-39.78, TOWN_Y + 1.06, 31.0], 1.2, ['stranica'], 'close', TOWN_Y + 1.6, {
    requires: ['roman'], near: { p: [-39.78, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-38.6, TOWN_Y + 1.9, 33.0], to: [-41.0, TOWN_Y + 1.9, 33.0], look: [-39.78, TOWN_Y + 1.06, 31.0] },
  });
  orb('hronika', [-38.7, TOWN_Y + 1.04, 30.85], 1.3, ['hronika'], 'close', TOWN_Y + 1.6, {
    near: { p: [-38.7, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-37.3, TOWN_Y + 2.0, 33.4], to: [-40.1, TOWN_Y + 2.0, 33.4], look: [-38.7, TOWN_Y + 1.04, 30.85] },
  });
  orb('mastilo', [-37.8, TOWN_Y + 1.08, 31.1], 1.1, ['mastilo'], 'close', TOWN_Y + 1.6, {
    near: { p: [-37.8, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-36.6, TOWN_Y + 1.9, 33.2], to: [-39.0, TOWN_Y + 1.9, 33.2], look: [-37.8, TOWN_Y + 1.08, 31.1] },
  });
  orb('pecat', [-37.2, TOWN_Y + 1.06, 31.2], 1.1, ['pecat'], 'close', TOWN_Y + 1.6, {
    near: { p: [-37.2, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-36.0, TOWN_Y + 1.9, 33.2], to: [-38.4, TOWN_Y + 1.9, 33.2], look: [-37.2, TOWN_Y + 1.06, 31.2] },
  });
  orb('svitak', [-36.5, TOWN_Y + 1.0, 30.9], 1.2, ['svitak'], 'close', TOWN_Y + 1.6, {
    near: { p: [-36.5, TOWN_Y + 0.2, 33.2], r: 3.6 },
    view: { from: [-35.2, TOWN_Y + 1.9, 33.2], to: [-37.8, TOWN_Y + 1.9, 33.2], look: [-36.5, TOWN_Y + 1.0, 30.9] },
  });

  // Zone 3: Old Višegrad Smithy, Timber Yard & Bazaar (10)
  orb('kovac', [38.2, TOWN_Y + 1.1, 18.0], 1.8, ['kovac'], 'close', TOWN_Y + 2.2, {
    near: { p: [36.0, TOWN_Y + 0.2, 18.0], r: 3.8 },
    view: { from: [41.13, TOWN_Y + 2.5, 15.62], to: [39.98, TOWN_Y + 2.5, 14.7], look: [38.3, TOWN_Y + 1.27, 18] },
  });
  orb('nakovanj', [39.6, TOWN_Y + 0.86, 18.0], 1.5, ['nakovanj'], 'close', TOWN_Y + 1.5, {
    near: { p: [36.8, TOWN_Y + 0.2, 18.0], r: 4.0 },
    view: { from: [41.0, TOWN_Y + 2.2, 15.5], to: [39.9, TOWN_Y + 2.2, 14.9], look: [39.4, TOWN_Y + 0.95, 18.0] },
  });
  orb('potkovica', [40.6, TOWN_Y + 1.25, 15.6], 1.2, ['potkovica'], 'close', TOWN_Y + 1.9, {
    requires: ['kovac'], near: { p: [38.4, TOWN_Y + 0.2, 15.6], r: 3.6 },
    view: { from: [38.0, TOWN_Y + 1.7, 17.2], to: [38.0, TOWN_Y + 1.7, 14.0], look: [40.6, TOWN_Y + 1.25, 15.6] },
  });
  orb('mijeh', [39.5, TOWN_Y + 0.82, 20.2], 1.5, ['mijeh'], 'wide', TOWN_Y + 1.5, {      // (from the side: its boards open like a mouth)
    near: { p: [37.2, TOWN_Y + 0.2, 20.2], r: 3.8 },
    wideView: { from: [38.5, TOWN_Y + 1.75, 22.7], to: [39.3, TOWN_Y + 1.7, 22.9], look: [39.55, TOWN_Y + 0.85, 20.2] },
  });
  orb('klijesta', [39.2, TOWN_Y + 0.86, 22.4], 1.2, ['klijesta'], 'close', TOWN_Y + 1.5, {
    requires: ['kovac'], near: { p: [39.2, TOWN_Y + 0.2, 24.4], r: 3.6 },
    view: { from: [37.8, TOWN_Y + 1.9, 24.6], to: [40.6, TOWN_Y + 1.9, 24.6], look: [39.2, TOWN_Y + 0.86, 22.4] },
  });
  orb('kalup', [40.1, TOWN_Y + 0.94, 22.4], 1.2, ['kalup'], 'close', TOWN_Y + 1.5, {
    requires: ['kovac'], near: { p: [40.1, TOWN_Y + 0.2, 24.4], r: 3.6 },
    view: { from: [38.7, TOWN_Y + 1.9, 24.6], to: [41.5, TOWN_Y + 1.9, 24.6], look: [40.1, TOWN_Y + 0.94, 22.4] },
  });
  orb('kantar', [35.0, TOWN_Y + 1.72, 32.0], 1.8, ['kantar'], 'close', TOWN_Y + 2.8, {
    near: { p: [35.0, TOWN_Y + 0.2, 34.8], r: 3.8 },
    view: { from: [32.8, TOWN_Y + 2.1, 35.2], to: [37.2, TOWN_Y + 2.1, 35.2], look: [35.0, TOWN_Y + 1.72, 32.0] },
  });
  orb('drvosjeca', [43.2, TOWN_Y + 1.1, 36.2], 1.8, ['drvosjeca'], 'close', TOWN_Y + 2.2, {
    near: { p: [41.0, TOWN_Y + 0.2, 37.5], r: 3.8 },
    view: { from: [39.9, TOWN_Y + 2.3, 40.0], to: [46.3, TOWN_Y + 2.3, 40.2], look: [43.2, TOWN_Y + 1.12, 36.2] },
  });
  orb('klada', [46.0, TOWN_Y + 0.9, 34.0], 3.8, ['klada'], 'close', TOWN_Y + 2.0, {
    near: { p: [46.0, TOWN_Y + 0.2, 38.0], r: 4.5 },
    view: { from: [42.0, TOWN_Y + 2.8, 39.5], to: [50.0, TOWN_Y + 2.8, 39.5], look: [46.0, TOWN_Y + 0.9, 34.0] },
  });
  orb('pila', [43.95, TOWN_Y + 1.2, 34.0], 1.8, ['pila'], 'close', TOWN_Y + 1.9, {
    requires: ['klada'], near: { p: [42.2, TOWN_Y + 0.2, 34.0], r: 3.8 },
    view: { from: [41.4, TOWN_Y + 2.2, 35.3], to: [41.4, TOWN_Y + 2.2, 32.4], look: [43.95, TOWN_Y + 1.1, 34.0] },
  });

  // Zone 4: "Ćiro" Drina Canyon Narrow-Gauge Steam Railway (10)
  orb('tunel', [52, TOWN_Y + 3.0, -36.8], 6.5, ['tunel'], 'close', TOWN_Y + 6.8, {
    at: V(52, TOWN_Y + 2.6, -32.0), near: { p: [52, TOWN_Y + 0.2, -32.0], r: 5.0 },
    view: { from: [46, TOWN_Y + 4.4, -29.0], to: [58, TOWN_Y + 4.4, -29.0], look: [52, TOWN_Y + 2.8, -36.8] },
  });
  orb('kolosijek', [52, TOWN_Y + 0.2, -16], 12.0, ['kolosijek'], 'combo', TOWN_Y + 1.6, {
    at: V(52, TOWN_Y + 2.4, -4), near: { p: [52, TOWN_Y + 0.2, -4], r: 5.0 },
    view: { from: [48, TOWN_Y + 3.2, 4], to: [56, TOWN_Y + 3.2, 4], look: [52, TOWN_Y + 0.2, -14] },
    wideView: { from: [42, TOWN_Y + 10, 8], to: [60, TOWN_Y + 10, 8], look: [52, TOWN_Y + 0.5, -18], lookTo: [52, TOWN_Y + 0.5, -26] },
  });
  orb('prag', [52, TOWN_Y + 0.12, -2], 3.2, ['prag'], 'close', TOWN_Y + 1.1, {
    requires: ['kolosijek'], near: { p: [52, TOWN_Y + 0.2, 2.2], r: 4.0 },
    view: { from: [49.2, TOWN_Y + 2.0, 2.6], to: [54.8, TOWN_Y + 2.0, 2.6], look: [52, TOWN_Y + 0.12, -2.5] },
  });
  orb('skretnica', [49.6, TOWN_Y + 0.9, -6.5], 1.8, ['skretnica'], 'close', TOWN_Y + 1.9, {
    near: { p: [47.4, TOWN_Y + 0.2, -6.5], r: 3.8 },
    view: { from: [46.6, TOWN_Y + 2.0, -4.4], to: [46.6, TOWN_Y + 2.0, -8.6], look: [49.6, TOWN_Y + 0.9, -6.5] },
  });
  orb('signal', [54.8, TOWN_Y + 3.0, -10.5], 4.5, ['signal'], 'close', TOWN_Y + 5.8, {
    at: V(54.8, TOWN_Y + 2.6, -7.2), near: { p: [54.8, TOWN_Y + 0.2, -7.2], r: 4.5 },
    view: { from: [49.4, TOWN_Y + 4.6, -2.6], to: [59.0, TOWN_Y + 4.6, -2.6], look: [54.6, TOWN_Y + 3.0, -10.5] },
  });
  orb('peron', [46.2, TOWN_Y + 2.0, -16], 8.5, ['peron'], 'close', TOWN_Y + 4.4, {
    at: V(41.5, TOWN_Y + 2.4, -16), near: { p: [41.5, TOWN_Y + 0.2, -16], r: 5.0 },
    view: { from: [37, TOWN_Y + 4.2, -8], to: [37, TOWN_Y + 4.2, -24], look: [46.2, TOWN_Y + 2.0, -16] },
  });
  orb('kotao', [52, TOWN_Y + 2.1, -24.1], 4.2, ['kotao'], 'close', TOWN_Y + 3.8, {
    at: V(56.2, TOWN_Y + 2.4, -24.1), near: { p: [56.2, TOWN_Y + 0.2, -24.1], r: 4.5 },
    view: { from: [57.8, TOWN_Y + 3.2, -20.0], to: [57.8, TOWN_Y + 3.2, -28.0], look: [52, TOWN_Y + 2.0, -24.1] },
  });
  orb('kondukter', [47.4, TOWN_Y + 1.7, -17.0], 1.8, ['kondukter'], 'wide', TOWN_Y + 2.9, {      // (all of him, from his cap to his shoes, with his whistle)
    near: { p: [49.4, TOWN_Y + 0.6, -17.0], r: 4.0 }, also: ['zvizdaljka', 'kotao', 'props'],
    wideView: { from: [49.0, TOWN_Y + 2.3, -11.4], to: [48.3, TOWN_Y + 2.2, -11.1], look: [48.6, TOWN_Y + 1.7, -18.0] },      // (along the platform: the ticket in his hand, the engine of his train behind it)
  });
  orb('zvizdaljka', [47.6, TOWN_Y + 1.8, -17.0], 1.2, ['zvizdaljka'], 'close', TOWN_Y + 2.6, {
    requires: ['kondukter'], near: { p: [49.4, TOWN_Y + 0.6, -17.0], r: 4.0 },
    view: { from: [49.8, TOWN_Y + 2.2, -15.6], to: [49.8, TOWN_Y + 2.2, -18.4], look: [47.6, TOWN_Y + 1.8, -17.0] },
  });
  orb('prtljag', [46.6, TOWN_Y + 1.2, -12.6], 1.6, ['prtljag'], 'wide', TOWN_Y + 2.1, {      // (from the side with the handles, the straps and the locks)
    near: { p: [49.0, TOWN_Y + 0.6, -12.6], r: 3.8 },
    wideView: { from: [48.6, TOWN_Y + 2.6, -9.6], to: [47.6, TOWN_Y + 2.5, -9.1], look: [46.6, TOWN_Y + 1.2, -12.6] },
  });

  // Zone 5: Višegradska Banja Thermal Spa & Autumn Harvest (9)
  orb('kupka', [-42, TOWN_Y + 0.6, -16], 5.4, ['kupka'], 'wide', TOWN_Y + 2.2, {      // (from the south, where no jug stands before it; with its marble rim, or it would be a pond)
    at: V(-36.5, TOWN_Y + 2.2, -16), near: { p: [-36.5, TOWN_Y + 0.2, -16], r: 4.5 }, also: ['mermer'],
    wideView: { from: [-39.6, TOWN_Y + 4.0, -7.2], to: [-42.5, TOWN_Y + 4.0, -6.8], look: [-42, TOWN_Y + 0.7, -16] },
  });
  orb('mermer', [-42, TOWN_Y + 0.5, -13.1], 5.8, ['mermer'], 'close', TOWN_Y + 1.8, {
    requires: ['kupka'], at: V(-42, TOWN_Y + 2.2, -10.2), near: { p: [-42, TOWN_Y + 0.2, -10.2], r: 4.5 },
    view: { from: [-38.2, TOWN_Y + 2.6, -9.0], to: [-45.8, TOWN_Y + 2.6, -9.0], look: [-42, TOWN_Y + 0.5, -13.1] },
  });
  orb('ogrtac', [-37.2, TOWN_Y + 1.15, -14.2], 1.5, ['ogrtac'], 'close', TOWN_Y + 1.9, {
    near: { p: [-35.2, TOWN_Y + 0.2, -14.2], r: 3.6 },
    view: { from: [-33.7, TOWN_Y + 1.5, -12.5], to: [-33.7, TOWN_Y + 1.5, -15.9], look: [-37.2, TOWN_Y + 0.92, -14.2] },
  });
  orb('vrc', [-39.1, TOWN_Y + 1.08, -16.8], 1.2, ['vrc'], 'close', TOWN_Y + 1.7, {
    near: { p: [-36.8, TOWN_Y + 0.2, -16.8], r: 3.6 },
    view: { from: [-36.2, TOWN_Y + 1.8, -17.3], to: [-36.6, TOWN_Y + 1.8, -19.0], look: [-39.1, TOWN_Y + 1.08, -16.8] },
  });
  orb('vaga', [-39.0, TOWN_Y + 1.18, -26], 1.3, ['vaga'], 'close', TOWN_Y + 1.8, {
    near: { p: [-39.0, TOWN_Y + 0.2, -23.8], r: 3.6 },
    view: { from: [-37.6, TOWN_Y + 2.0, -23.6], to: [-40.4, TOWN_Y + 2.0, -23.6], look: [-39.0, TOWN_Y + 1.18, -26] },
  });
  orb('lula', [-37.4, TOWN_Y + 0.94, -26], 1.1, ['lula'], 'close', TOWN_Y + 1.5, {
    near: { p: [-37.4, TOWN_Y + 0.2, -23.8], r: 3.6 },
    view: { from: [-36.0, TOWN_Y + 1.8, -23.8], to: [-38.8, TOWN_Y + 1.8, -23.8], look: [-37.4, TOWN_Y + 0.94, -26] },
  });
  orb('sipak', [-41.5, TOWN_Y + 0.55, -26], 1.4, ['sipak'], 'close', TOWN_Y + 1.2, {
    near: { p: [-41.5, TOWN_Y + 0.2, -23.8], r: 3.6 },
    view: { from: [-39.8, TOWN_Y + 1.9, -23.4], to: [-43.2, TOWN_Y + 1.9, -23.4], look: [-41.5, TOWN_Y + 0.55, -26] },
  });
  orb('drenjina', [-43.8, TOWN_Y + 0.55, -26], 1.4, ['drenjina'], 'close', TOWN_Y + 1.2, {
    near: { p: [-43.8, TOWN_Y + 0.2, -23.8], r: 3.6 },
    view: { from: [-42.1, TOWN_Y + 1.9, -23.4], to: [-45.5, TOWN_Y + 1.9, -23.4], look: [-43.8, TOWN_Y + 0.55, -26] },
  });
  orb('glog', [-34.2, TOWN_Y + 1.1, -28], 2.2, ['glog'], 'close', TOWN_Y + 2.2, {
    near: { p: [-34.2, TOWN_Y + 0.2, -25.2], r: 4.0 },
    view: { from: [-31.4, TOWN_Y + 2.2, -24.5], to: [-37.0, TOWN_Y + 2.2, -24.5], look: [-34.2, TOWN_Y + 1.1, -28] },
  });

  // Zone 6: Drina Gorge Autumn Wildlife & Golden Cliffs (11)
  orb('klisura', [0, 28, -145], 48.0, ['klisura'], 'wide', 30, {
    sky: false, at: V(0, HILL_Y + 2.6, -61), near: { p: [0, HILL_Y + 0.2, -61], r: 5.5 }, also: ['tirkiz'],
    wideView: { from: [4, 45, -103], to: [-2, 46, -102], look: [-3, 8, -184] },      // (from behind the fortress down between the two walls, the Drina at the bottom)
  });
  orb('litica', [31, FOREST_Y + 1.0, -44], 6.5, ['litica'], 'close', FOREST_Y + 4.8, {
    at: V(37.8, FOREST_Y + 2.2, -41.6), near: { p: [37.8, FOREST_Y + 0.2, -41.6], r: 5.0 },
    also: ['tirkiz', 'hills'], view: { from: [-1.5, 2.8, -33.5], to: [-0.5, 3.0, -30], look: [27, 7.6, -44.8] },      // (from low over the river: the whole height of it, the water at its foot; the hills say that it is no island)
  });
  orb('bukva', [-40, FOREST_Y + 4.6, -48], 6.0, ['bukva'], 'combo', FOREST_Y + 8.8, {
    at: V(-40, FOREST_Y + 2.4, -43.5), near: { p: [-40, FOREST_Y + 0.2, -43.5], r: 4.8 },
    view: { from: [-28, FOREST_Y + 5.8, -30.4], to: [-44, FOREST_Y + 5.8, -29.4], look: [-40, FOREST_Y + 4.7, -48] },
    wideView: { from: [-28, FOREST_Y + 12, -36], to: [-58, FOREST_Y + 12, -40], look: [-44, FOREST_Y + 4.6, -50], lookTo: [-48, FOREST_Y + 4.6, -54] },
  });
  orb('zir', [-34.8, FOREST_Y + 0.22, -44.3], 1.4, ['zir'], 'close', FOREST_Y + 0.9, {
    near: { p: [-34.8, FOREST_Y + 0.2, -42.2], r: 3.6 },
    view: { from: [-33.2, FOREST_Y + 1.6, -42.0], to: [-36.4, FOREST_Y + 1.6, -42.0], look: [-34.8, FOREST_Y + 0.22, -44.3] },
  });
  orb('kora', [-46, FOREST_Y + 0.5, -44], 2.8, ['kora'], 'close', FOREST_Y + 1.3, {
    near: { p: [-46, FOREST_Y + 0.2, -41.2], r: 4.0 },
    view: { from: [-43.0, FOREST_Y + 2.0, -40.5], to: [-49.0, FOREST_Y + 2.0, -40.5], look: [-46, FOREST_Y + 0.5, -44] },
  });
  orb('brsljan', [-5.2, HILL_Y + 2.6, -64.75], 2.8, ['brsljan'], 'wide', HILL_Y + 4.2, {      // (all of it, from the ground up the wall)
    at: V(-5.2, HILL_Y + 2.4, -62.2), near: { p: [-5.2, HILL_Y + 0.2, -62.2], r: 4.2 },
    wideView: { from: [-9.4, HILL_Y + 3.6, -57.4], to: [-5.4, HILL_Y + 3.6, -56.8], look: [-5.0, HILL_Y + 2.4, -64.9] },
  });
  orb('mladica', [-9.5, 0.25, -16], 2.6, ['mladica'], 'close', 1.4, {
    at: V(-11.6, 2.2, -18.4), swim: { p: [-11.6, 0, -18.4], r: 6.0 },      // (beside the fish)
    view: { from: [-5.0, 3.0, -11.5], to: [-14.0, 3.0, -11.5], look: [-9.5, 0.2, -16] },
  });
  orb('som', [10.5, 0.25, -14], 2.6, ['som'], 'close', 1.4, {
    at: V(12.6, 2.2, -16.4), swim: { p: [12.6, 0, -16.4], r: 6.0 },
    view: { from: [6.0, 3.0, -9.5], to: [15.0, 3.0, -9.5], look: [10.5, 0.2, -14] },
  });
  orb('divokoza', [31, FOREST_Y + 5.5, -44], 1.8, ['divokoza'], 'close', FOREST_Y + 6.8, {
    at: V(28.3, FOREST_Y + 6.1, -44.7), near: { p: [28.3, FOREST_Y + 4.0, -44.7], r: 3.6 },
    view: { from: [26.9, FOREST_Y + 6.9, -40.6], to: [33.6, FOREST_Y + 6.9, -39.8], look: [30.8, FOREST_Y + 6.0, -43.5] },
  });
  orb('kuna', [-32, FOREST_Y + 1.1, -42], 1.4, ['kuna'], 'close', FOREST_Y + 1.8, {
    near: { p: [-32, FOREST_Y + 0.2, -39.6], r: 3.6 },
    view: { from: [-30.2, FOREST_Y + 2.0, -39.2], to: [-33.8, FOREST_Y + 2.0, -39.2], look: [-32, FOREST_Y + 1.1, -42] },
  });
  orb('jastreb', [-29, FOREST_Y + 2.0, -48], 1.8, ['jastreb'], 'close', FOREST_Y + 2.9, {
    near: { p: [-29, FOREST_Y + 0.2, -45.2], r: 4.0 },
    view: { from: [-26.9, FOREST_Y + 2.9, -45.5], to: [-29.6, FOREST_Y + 2.9, -45.1], look: [-29, FOREST_Y + 2.15, -48] },
  });

  // Zone 7: Bikavac Hilltop, Medieval Ruins & Golden Reflections (6 words, Stage 2!)
  orb('puteljak', [18.5, 19.0, -61.5], 9.5, ['puteljak'], 'close', 21.0, {
    at: V(31.6, FOREST_Y + 2.2, -52.0), near: { p: [31.6, FOREST_Y + 0.2, -52.0], r: 4.6 },
    view: { from: [27, 26, -38], to: [14, 28, -37], look: [18, 19.0, -60.5] },
  });
  orb('putnik', [5.2, HILL_Y + 1.1, -63.2], 1.8, ['putnik'], 'close', HILL_Y + 2.2, {
    near: { p: [5.2, HILL_Y + 0.2, -60.8], r: 3.8 },
    view: { from: [2.4, HILL_Y + 2.2, -60.0], to: [8.0, HILL_Y + 2.2, -60.0], look: [5.2, HILL_Y + 1.1, -63.2] },
  });
  orb('gavran', [-1.5, HILL_Y + 4.7, -66], 1.6, ['gavran'], 'close', HILL_Y + 5.6, {
    at: V(-4.0, HILL_Y + 6.0, -66), near: { p: [-4.0, HILL_Y + 4.25, -66], r: 4.2 },
    view: { from: [-3.6, HILL_Y + 5.3, -64.2], to: [0.4, HILL_Y + 5.3, -63.4], look: [-1.5, HILL_Y + 4.65, -66] },
  });
  orb('svraka', [8.2, HILL_Y + 4.6, -66], 1.5, ['svraka'], 'close', HILL_Y + 5.5, {
    at: V(5.7, HILL_Y + 5.8, -66), near: { p: [5.7, HILL_Y + 4.25, -66], r: 4.2 },
    view: { from: [6.1, HILL_Y + 5.2, -64.2], to: [9.4, HILL_Y + 5.2, -63.5], look: [8.2, HILL_Y + 4.55, -66] },
  });
  orb('odraz', [0, 0.2, 8.2], 14.0, ['odraz'], 'wide', 1.6, {      // (the bridge and its image in the coloured water, one under the other)
    at: V(0, 2.4, 11.5), swim: { p: [0, 0, 11.5], r: 8.5 }, also: ['tirkiz', 'jedanaest'],
    wideView: { from: [-5, 7.0, 24], to: [0, 7.0, 24], look: [-1, 1.6, 3] },
  });
  // Stage 2 (LAST WORD): 'rusevina' atop Bikavac Hill
  orb('rusevina', [0, HILL_Y + 5.5, -76], 16.0, ['rusevina'], 'combo', HILL_Y + 1.0, {
    stage: 2, at: V(0, HILL_Y + 2.6, -71), near: { p: [0, HILL_Y + 0.2, -71], r: 6.5 },
    view: { from: [24, HILL_Y + 12, -46], to: [-24, HILL_Y + 12, -46], look: [0, HILL_Y + 5.5, -76] },
    wideView: { from: [32, HILL_Y + 20, -36], to: [-32, HILL_Y + 20, -36], look: [0, HILL_Y + 5.5, -76], lookTo: [0, HILL_Y + 5.5, -76] },
  });

  // ==================== 11. MORE FOR THE WORDS' PICTURES ====================
  // (built last: a piece more in the middle of the town moves everything after it by a hair)
  // The Drina runs on behind Bikavac, narrow between two walls of split rock, and bends out of sight ('klisura')
  {
    const way = new THREE.CatmullRomCurve3([[0, -112], [1, -148], [-2, -184], [-16, -220], [-46, -250], [-98, -270]].map(([x, z]) => V(x, 0, z))), wide = (t) => 12.5 + 11.5 * Math.max(0, 1 - t * 5) ** 2;
    const at = (t, off) => { const p = way.getPointAt(t), d = way.getTangentAt(t); return p.add(V(d.z * off, 0, -d.x * off)); }, flow = [], RIVER = new THREE.BufferGeometry();
    for (let i = 0; i < 26; i++) { const [a, c] = [i / 26, (i + 1) / 26].map((t) => [at(t, wide(t)), at(t, -wide(t))]); for (const q of [a[0], a[1], c[1], a[0], c[1], c[0]]) flow.push(q.x, 0, q.z); }
    RIVER.setAttribute('position', new THREE.Float32BufferAttribute(flow, 3)); RIVER.computeVertexNormals();
    A(RIVER, 0, 0, 0, { tag: 'tirkiz', col: '#1f9982', bleed: '#116e5c', pat: PAT.water, hatch: 0, water: true, ink: false });
    const KL = { tag: 'klisura', bleed: '#8a7350', orb: 'klisura' }, ROCK = ['#dccfb2', '#cdbd98', '#c0ab80', '#d5c5a2'], LEAVES = [['#d98a2b', '#a35f14'], ['#c65f2a', '#8c3c14'], ['#a89a3a', '#716522'], ['#e0a93a', '#a97a1c']];
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const k = i * 5 + (s > 0 ? 3 : 0), t = 0.07 + i * 0.066 + (s > 0 ? 0.025 : 0), r = 7.2 + (k % 4) * 1.1, h = (24 + (k * 3 % 7) * 3.2) * Math.min(1, 0.62 + i * 0.1), p = at(t, s * (wide(t) + r * 0.86)), q = at(t + 0.03, s * (wide(t) + r * 0.9 + 12.5));
      A(CRAG, p.x, h / 2 - 2, p.z, { ...KL, col: ROCK[k % 4] }, k, 0, 0, [r, h + 4, r]); A(CRAG, q.x, h / 2 + 5, q.z, { ...KL, col: ROCK[(k + 2) % 4] }, k * 2, 0, 0, [r + 2.5, h + 18, r + 2.5]);
      A(CRAG, at(t + 0.02, s * (wide(t) + 1)).x, 1.6, at(t + 0.02, s * (wide(t) + 1)).z, { ...KL, col: ROCK[(k + 1) % 4] }, k * 3, 0, 0, [2.6 + k % 3, 6 + k % 4 * 2, 2.6 + k % 3]);      // (fallen rock at its foot)
      for (const [o, y, n] of [[-0.42, h, 0], [0.4, h, 1], [0.05, h, 2], [-0.3, h + 14, 3], [0.4, h + 14, 4]]) { const f = n > 2 ? q : p, [col, bleed] = LEAVES[(k + n) % 4], c = 2.5 + (k + n) % 3 * 0.55; A(ICO, f.x + o * r, y + c * 0.45, f.z + [-0.4, 0.05, 0.5][n % 3] * r, { ...KL, col, bleed, hull: true }, k + n, 0, 0, [c, c * 0.82, c]); }      // (autumn woods on top)
    }
  }
  // The cinema: a film reel over the doors, its film running along the front, bulbs round the canopy, a poster on either side
  b.object(() => {
    const K = { tag: 'kino', solid: false, ink: false }, D = { col: '#30343c', bleed: '#17191e' }; b.push(mat4(-48.75, TOWN_Y, 22, Math.PI / 2));
    box(6.6, 1.0, 0.1, 1.45, 4.92, 0.06, { ...K, ...D, ink: true });
    for (let i = 0; i < 6; i++) box(0.78, 0.56, 0.04, -0.72 + i * 0.94, 4.92, 0.13, { ...K, col: ['#ffe39a', '#9fd3e6', '#f2b09a'][i % 3], bleed: ['#e0b04a', '#5a9fbd', '#cf6f52'][i % 3] });
    for (let i = 0; i < 17; i++) for (const y of [4.5, 5.34]) box(0.17, 0.1, 0.04, -0.95 + i * 0.345, y, 0.13, { ...K, col: '#f7f1df', bleed: '#d9cfb4' });
    A(CYL16, -2.5, 5.56, 0.16, { tag: 'kino', ...D, hull: true }, 0, Math.PI / 2, 0, [1.16, 0.24, 1.16]); A(CYL16, -2.5, 5.56, 0.2, { ...K, col: '#c3cad2', bleed: '#858e99', ink: true }, 0, Math.PI / 2, 0, [1.02, 0.24, 1.02]);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 + 0.3; A(CYL12, -2.5 + Math.sin(a) * 0.62, 5.56 + Math.cos(a) * 0.62, 0.24, { ...K, ...D, ink: true }, 0, Math.PI / 2, 0, [0.26, 0.2, 0.26]); } A(CYL12, -2.5, 5.56, 0.24, { ...K, ...D }, 0, Math.PI / 2, 0, [0.13, 0.22, 0.13]);
    for (let i = 0; i < 12; i++) for (const y of [3.22, 3.78]) A(ICO0, -2.42 + i * 0.44, y, 1.18, { ...K, col: '#ffd84f', bleed: '#e89a1c' }, i, 0, 0, 0.085);
    for (const s of [-1, 1]) { box(1.25, 1.85, 0.1, s * 3.15, 1.75, 0.05, { ...K, col: '#d9b244', bleed: '#a07c1e', ink: true }); box(1.05, 1.65, 0.06, s * 3.15, 1.75, 0.1, { ...K, col: s < 0 ? '#27477a' : '#c23b2e', bleed: s < 0 ? '#15294b' : '#86201a' });
      if (s < 0) { A(CYL12, -2.95, 2.2, 0.12, { ...K, col: '#ffe9a0', bleed: '#e8c050' }, 0, Math.PI / 2, 0, [0.2, 0.06, 0.2]); box(1.05, 0.5, 0.05, -3.15, 1.18, 0.12, { ...K, col: '#101c33', bleed: '#0a1222' }); } else for (const a of [0, Math.PI / 5 * 2, Math.PI / 5 * 4]) box(0.86, 0.14, 0.05, 3.15, 1.85, 0.12, { ...K, col: '#fff3cf', bleed: '#e8cf86' }, 0, 0, a); }      // (a night scene; a star)
    b.pop();
  });
  // The bellows' iron nozzle, a handle on either board, the nails along its edge
  b.object(() => {
    const MJ = { tag: 'mijeh', col: '#a06a3a', bleed: '#6b4220' };
    A(new THREE.CylinderGeometry(0.03, 0.062, 0.42, 10), 40.26, TOWN_Y + 0.655, 20.2, { tag: 'mijeh', col: '#5a626c', bleed: '#30353d', hull: true }, 0, 0, -Math.PI / 2);
    box(0.34, 0.055, 0.09, 38.79, TOWN_Y + 0.59, 20.2, MJ);
    b.push(mat4(39.5, TOWN_Y + 0.94, 20.2, 0, 0, -0.398)); box(0.38, 0.055, 0.09, -0.78, 0, 0, MJ);
    for (const [u, v] of [[0.3, 0.13], [0.06, 0.21], [-0.16, 0.27], [-0.38, 0.25], [-0.53, 0.1]]) for (const s of [-1, 1]) box(0.035, 0.02, 0.035, u, 0.035, v * s, { tag: 'mijeh', col: '#f0c64a', bleed: '#b98a1c', solid: false, ink: false });
    b.pop();
  });

  // ('litica') the rock goes down to the river: one high broken face of pale limestone over the bend, the Drina at its foot
  b.object(() => {
    const n = 20, m = 7, p = [], H = 16.2, wob = (i, j) => Math.sin(i * 2.71) * 0.62 + Math.sin(i * 5.3 + 1) * 0.5 + Math.sin(i * 1.3 + j * 2.4) * 0.22;
    const at = (i, j) => { i %= n; const a = i / n * Math.PI * 2, v = j / m, k = 1.05 + 0.13 * wob(i, j) - 0.08 * v - 0.06 * (j % 3 === 2), top = j === m ? Math.sin(i * 1.9) * 0.55 + Math.sin(i * 4.1) * 0.45 : Math.sin(i * 3.1 + j * 2.3) * 0.34; return [Math.cos(a) * 3.9 * k - 1.0 * v * v, v * H + (j ? top : 0), Math.sin(a) * 5.7 * k]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; p.push(...((i + j) % 2 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[1], q[3], q[1], q[2], q[3]]).flat()); }
    for (let i = 0; i < n; i++) p.push(...at(i, m), -1.0, H + 1.0, 0, ...at(i + 1, m));
    const FACE = new THREE.BufferGeometry(); FACE.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); FACE.computeVertexNormals();
    const LT = { tag: 'litica', col: '#e4decf', bleed: '#aaa08e', orb: 'litica', edge: 26 };
    A(FACE, 28.8, -1.6, -44.5, LT);
    for (const [x, y, z, w, h, d, ry, rz, c] of [[23.5, 0.25, -41.3, 1.9, 1.25, 1.5, 0.4, 0.3, '#cfc9ba'], [22.3, -0.05, -44.9, 1.3, 0.75, 1.1, 1.3, -0.2, '#d9d4c7'], [23.4, 0.35, -48.2, 2.1, 1.6, 1.7, 2.2, -0.35, '#d3cdbe']]) A(ICO0, x, y, z, { ...LT, col: c, edge: undefined, hull: true }, ry, 0.15, rz, [w, h, d]);      // (what fell down lies in the water)
  });
  // ('odraz') the bridge upside down in the calm Drina: every point of it where one who stands a little above the water south of it sees its image (and who looks from elsewhere, there:
  // tag().mirror), in the colour of the stone but darker, cut into strips by the ripples, which push them to and fro, more and more the farther out
  b.object(() => {
    const EYE = tag('odraz').mirror = [-3, 7, 24], lit = [], dim = [], deep = [], far = new Map([lit, dim, deep].map((l) => [l, []])), on = (list, zb, x0, x1, X0, X1, h0, h1, d) => { const at = (x, h) => { const t = EYE[1] / (EYE[1] + h); return [EYE[0] + (x - EYE[0]) * t + d, 0, EYE[2] + (zb - EYE[2]) * t]; }, a = at(x0, h0), e = at(x1, h0), c = at(X1, h1), f = at(X0, h1); if (Math.max(Math.abs(a[0]), Math.abs(e[0]), Math.abs(c[0]), Math.abs(f[0])) < 26.9) { list.push(...a, ...c, ...f, ...a, ...e, ...c); for (let i = 0; i < 6; i++) far.get(list).push(zb, 0); } };
    const half = (h) => { if (h <= 1.5) return 1.825; for (let t = 0; t <= 1; t += 0.01) if (1.5 * (1 - t) ** 2 + 7.28 * t * (1 - t) + 4.55 * t * t >= h) return 1.825 * ((1 - t) ** 2 + 1.84 * t * (1 - t)); return 0; };      // (half the width of an arch at this height)
    const N = 34, top = 7.3, tooth = (j, i) => (0.05 + j * 0.006) * (j % 2 ? 1 : -1) + Math.sin(j * 1.7 + i) * (0.03 + j * 0.005);
    for (let j = 0; j < N; j++) {
      const h0 = j * top / N, gap = [0, 0.14, 0, 0, 0.45, 0, 0.2][j % 7], h1 = h0 + top / N * (1 - gap), d = Math.sin(j * 0.9) * (0.05 + j * 0.006), w0 = half(h0), w1 = half(h1);
      if (h0 >= 4.5) { const u = (h0 - 4.5) / 2.8; for (let x = -31 - (j * 7 % 5) * 0.9, i = 0; x < 26; i++) { const l = (8.5 - 4.5 * u) * (0.45 + (i * 7 + j * 5) % 9 / 7), free = -0.5 + (0.5 + 3.2 * u) * ((i * 5 + j * 3) % 7) / 6; const c = h0 > 6.2 ? lit : dim, e = Math.min(0.9, l * 0.3), hm = (h0 + h1) / 2; on(c, 2.3, x + e, x + l - e, x, x + l, h0, hm, d); on(c, 2.3, x, x + l, x + e, x + l - e, hm, h1, d); x += l + free; } }      // (the wall over the arches comes apart towards the one who looks)
      else for (let i = 0; i < 12; i++) { const c = -28.8 + i * 4.8, e = tooth(j, i); on(dim, 2.3, c - 2.4 + w0 - e, c + 2.4 - w0 + e, c - 2.4 + w1 - e, c + 2.4 - w1 + e, h0, h1, d); }
      if (h0 < 4.2) for (let i = 0; i < 11; i++) { const c = -24 + i * 4.8, w = (h) => (h < 2.9 ? 0.675 : 0.72 * Math.max(0, (4.2 - h) / 1.3)), e = tooth(j, i) * 0.7; on(lit, 4.06, c, c + w(h0) + e, c, c + w(h1) + e, h0, h1, d); on(deep, 4.06, c - w(h0) - e, c, c - w(h1) - e, c, h0, h1, d); }      // (the piers' pointed noses, one side in the light)
    }
    for (const [list, col, bleed, y] of [[dim, '#c6b88f', '#94855c', 0.03], [lit, '#ded1ab', '#ab9c70', 0.05], [deep, '#a79a84', '#786a5c', 0.05]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(far.get(list), 2)); g.computeVertexNormals(); A(g, 0, y, 0, { tag: 'odraz', col, bleed, hatch: 0, ink: false, solid: false, orb: 'odraz' }); }
  });
  // ('brsljan') ivy over the top of the ruin's south wall: a mat of leaves along its edge, long strands hanging down the stones, every leaf flat on the wall
  b.object(() => {
    const Q = rng(77), q = (lo, hi) => lo + Q() * (hi - lo), LV = [['#3f8a3a', '#245f22'], ['#55a046', '#2f6f28'], ['#2f6f33', '#1a4a1e'], ['#6aae4e', '#3d7a2c']], Z = -64.975, X = -5.2, TOP = HILL_Y + 4.2;
    const leaf = (x, y, z, s, turn, lift) => { const [col, bleed] = LV[Math.floor(Q() * 4)]; b.add(MAPLE1, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - lift)).multiply(new THREE.Matrix4().makeScale(s, s, s * 1.06)), { tag: 'brsljan', col, bleed, solid: false, sway: 0.05 }); };
    for (const [x, l] of [[-3.05, 1.5], [-2.5, 2.7], [-2.05, 1.2], [-1.5, 3.5], [-1.0, 2.2], [-0.45, 3.0], [0.05, 1.6], [0.55, 3.75], [1.05, 2.4], [1.55, 1.3], [2.05, 2.9], [2.6, 1.7], [3.1, 0.9]]) {
      const n = Math.round(l / 0.23), way = (t) => [X + x + Math.sin(t * 4.2 + x * 3) * 0.12, TOP - t * l], pts = Array.from({ length: 7 }, (_, i) => { const [u, v] = way(i / 6); return V(u, v, Z); });
      A(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.022, 4), 0, 0, 0, { tag: 'brsljan', col: '#5f6b38', bleed: '#3c4522', solid: false, ink: false });      // (its stem, flat on the stones)
      for (let i = 1; i <= n; i++) { const t = i / n, [u, v] = way(t), s = i % 2 ? 1 : -1, k = 0.43 - 0.19 * t; leaf(u + (i === n ? 0 : s * k * 0.42), v - k * 0.15, Z + 0.03 + (i % 3) * 0.018, k, i === n ? 0 : s * q(0.5, 0.95), q(0.06, 0.2)); }
    }
    for (let i = 0; i < 66; i++) { const u = i / 65 * 2 - 1, e = Math.abs(u), y = q(-0.62, 0.12) * (1 - e * 0.55); leaf(X + u * 3.4, TOP + y, Z + 0.06 + (i % 4) * 0.022, q(0.36, 0.5), q(-0.7, 0.7), y > 0 ? q(0.5, 0.9) : q(0.1, 0.35)); }      // (thick along the top)
  });

  // Paint sources for all 67 orb tags + sky/sun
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
    // Perched flush on the west stone embankment coping overlooking all 11 arches and the emerald Drina!
    start: V(-27.2, 4.12, 22.0),
    fleur: V(0, HILL_Y + 17.5, -76),
    sunPos,
    movers: [],
    // Višegrad-specific animated handles
    boat: { g: boatG, home: V(11.0, 0.14, 18.0) },
    raft: { g: raftG, home: V(-10.0, 0.14, 16.0) },
    drinaFish: fish,
    birds,
  };
}

// The conductor ('kondukter') of the shared code raises an empty hand: he gets the ticket into it that he has just punched (called once, src/maps/visegrad.js)
export function dress(people) {
  const p = people.find((x) => x.o.kind === 'visConductor'); if (!p) return;
  const mat = washMat('kondukter'), g = new THREE.Group(), put = (w, h, d, x, y, z, col, bleed, out) => { const m = new THREE.Mesh(paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), { col, bleed, seed: [p.o.x, p.o.y + 1.2, p.o.z], radius: 2.6, dur: 3.2, hatch: 0 }), mat); if (out) addHull(m, 1.1); g.add(m); };
  g.position.set(0, -0.39, 0.03); g.rotation.x = 0.35; p.arms[1].el.add(g);
  put(0.012, 0.21, 0.32, 0, -0.06, 0.05, '#fffdf6', '#d9cfb8', true);
  for (const s of [-1, 1]) { const x = s * 0.008; put(0.004, 0.055, 0.32, x, 0.0175, 0.05, '#d23a2c', '#96231a'); put(0.004, 0.022, 0.32, x, -0.147, 0.05, '#d23a2c', '#96231a'); for (const [y, l] of [[-0.045, 0.2], [-0.08, 0.15], [-0.112, 0.18]]) put(0.004, 0.013, l, x, y, 0.0, '#5a5f68', '#383c44'); put(0.005, 0.05, 0.05, x, -0.08, 0.155, '#2d3036', '#191b1f'); }      // (red bands, print, the hole of his punch)
}
