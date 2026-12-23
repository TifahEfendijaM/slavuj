// Konjic (summer): the emerald Neretva through the middle of the town (flowing south, +z) under the six-arched
// Stara ćuprija; on the west bank the čaršija (mosque and minaret, česma, linden, bakery, kafana) and the woodcarvers'
// workshop; on the east bank the railway station and its train, and the rafting base on a pebble beach; downstream a
// river beach and a rapid; Prenj with snow on its peaks to the south-west; and Tito's bunker in the hill to the
// north-west, its way in beside an ordinary house.
import { town, THREE, PAT, V, G, PAL, dynMesh, mat4, archBayGeo, hipRoofGeo, portalGeo } from './townkit.js';
import * as small from './small.js';
import { butterfly, moving, winging } from '../fauna.js';

export const TOWN_Y = 2.0;       // the banks
export const BRIDGE_Y = 6.4;     // the bridge deck
export const BEACH_Y = 0.35;     // the pebble beaches
const RW = 16;                   // half the river's width

// the band of stones round an arch (outer edge, then back along the inner edge)
function archRingGeo(ow, springH, apexH, t, depth) {
  const s = new THREE.Shape();
  s.moveTo(-ow - t, 0); s.lineTo(-ow - t, springH);
  s.quadraticCurveTo(-(ow + t) * 0.96, (apexH + t) * 0.9, 0, apexH + t);
  s.quadraticCurveTo((ow + t) * 0.96, (apexH + t) * 0.9, ow + t, springH);
  s.lineTo(ow + t, 0); s.lineTo(ow, 0); s.lineTo(ow, springH);
  s.quadraticCurveTo(ow * 0.96, apexH * 0.9, 0, apexH);
  s.quadraticCurveTo(-ow * 0.96, apexH * 0.9, -ow, springH);
  s.lineTo(-ow, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

// the blade of a paddle, seen along x: a shoulder on each side of the shaft and a round end, which is at y = 0
function bladeGeo() {
  const s = new THREE.Shape(); s.moveTo(-0.03, 0.78); s.quadraticCurveTo(-0.15, 0.72, -0.15, 0.5); s.lineTo(-0.14, 0.16); s.quadraticCurveTo(-0.13, 0, 0, 0); s.quadraticCurveTo(0.13, 0, 0.14, 0.16); s.lineTo(0.15, 0.5); s.quadraticCurveTo(0.15, 0.72, 0.03, 0.78); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.015).rotateY(Math.PI / 2);
}
// a curl of planed wood: a ribbon rolled up, 1 across and 1 wide, its axis along z
function curlGeo(turns = 1.6, n = 20) {
  const s = new THREE.Shape(), p = (i, t) => { const a = i / n * turns * Math.PI * 2, r = 0.5 - 0.3 * i / n - t; return [Math.cos(a) * r, Math.sin(a) * r]; };
  s.moveTo(...p(0, 0)); for (let i = 1; i <= n; i++) s.lineTo(...p(i, 0)); for (let i = n; i >= 0; i--) s.lineTo(...p(i, 0.07)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
}

// ---- the river beach ('plaza') and the rapid ('brzak') ----
// where the sand goes under the water: soft bays, and at both ends (z 40 and 80) back to the embankment
export const beachLine = (z) => -16 + Math.max(0, Math.min(1, (z - 40) / 5, (80 - z) / 5)) * (0.66 + 0.42 * Math.sin(z * 0.36 + 0.4) + 0.2 * Math.sin(z * 0.85 + 2));
// the two ledges the river falls over, and how high its water stands above, between and below them
const LEDGE = [(x) => 96.4 + 1.5 * Math.sin(x * 0.42 + 0.6) + 0.6 * Math.sin(x * 1.15 + 2), (x) => 105 + 1.6 * Math.sin(x * 0.36 + 2.2) + 0.6 * Math.sin(x * 0.97)];
const LEVEL = [0, -0.5, -1.0], levelAt = (x, z) => LEVEL[z < LEDGE[0](x) ? 0 : z < LEDGE[1](x) ? 1 : 2];
const rough = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };      // (always the same: it takes nothing from the town's own dice)
const faces = (pos, ix, tint, low = 0.8) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  if (tint) { g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(tint.map((c) => c * low), 3)); }
  g.computeVertexNormals(); return g;
};
// sand that is flat at the top and runs out softly under the water, darker where it is wet
function beachGeo() {
  const DRY = new THREE.Color('#ecdcb0'), DAMP = new THREE.Color('#d8c08c'), WET = new THREE.Color('#ab9264'), q = new THREE.Color(), pos = [], tint = [], ix = [], NZ = 40;
  const D = [-2.1, -1.75, -1.4, -1.05, -0.7, -0.35, 0, 0.5, 1.4, 2.4], N = D.length + 5;      // (metres from the waterline; before them five rows of flat sand)
  for (let j = 0; j <= NZ; j++) {
    const z = 40 + j, line = beachLine(z), wide = 1 + 0.18 * Math.sin(z * 0.5 + 1);
    for (let i = 0; i < N; i++) {
      const d = i < 5 ? null : D[i - 5] * (D[i - 5] < 0 ? wide : 1), x = d === null ? -30 + (line - 2.1 * wide + 30) * i / 5 : line + d, u = d === null ? 1 : Math.min(1, -d / (2.1 * wide));
      pos.push(x, d === null ? BEACH_Y : d > 0 ? -0.2 * d : BEACH_Y * u * u * (3 - 2 * u), z);
      if (d !== null && d > -0.8) q.copy(WET); else q.copy(DRY).lerp(DAMP, d !== null ? 0.75 : 0.35 * rough(i, j));
      tint.push(q.r, q.g, q.b);
    }
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, c = a + N; ix.push(a, c, a + 1, a + 1, c, c + 1); }
  return faces(pos, ix, tint, 0.86);
}
// small flat stones strewn over it, most of them along the water; big: the few that are drawn with an outline
function pebblesGeo(n, big) {
  const pos = [], tint = [], ix = [], q = new THREE.Color(), P = G.ICO0.attributes.position, C = ['#c9c2b2', '#a8a196', '#8d8a82', '#e6dfd0', '#b79f88', '#8f9a9a'];
  for (let i = 0; i < n; i++) {
    const z = 40.6 + 38.8 * rough(i, big ? 1 : 2), near = rough(i, 3) < (big ? 0.6 : 0.72), line = beachLine(z), x = near ? line - 0.15 - 2.3 * rough(i, 4) ** 1.5 : -29.4 + (line + 27) * rough(i, 5);
    const r = big ? 0.13 + 0.15 * rough(i, 6) : 0.05 + 0.08 * rough(i, 6), u = Math.min(1, (line - x) / 2.1), y = BEACH_Y * u * u * (3 - 2 * u), a = rough(i, 7) * 3, w = 0.65 + 0.35 * rough(i, 8);
    if (Math.abs(x + 24) < 0.9 && Math.abs(z - 50) < 1.4) continue;      // (none under the towel)
    q.set(C[i % C.length]);
    for (let k = 0; k < P.count; k++) { const X = P.getX(k) * r, Z = P.getZ(k) * r * w; ix.push(pos.length / 3); pos.push(x + X * Math.cos(a) + Z * Math.sin(a), y + r * 0.1 + P.getY(k) * r * 0.42, z - X * Math.sin(a) + Z * Math.cos(a)); tint.push(q.r, q.g, q.b); }
  }
  return faces(pos, ix, tint, 0.72);
}
// a broad rock with a flat top, 1 across from its middle and 1 high: rough sides that spread towards the foot
function tableGeo() {
  const N = 11, pos = [], ix = [], put = (r, y, i, k) => { const a = i / N * Math.PI * 2, q = r * (0.93 + 0.16 * rough(i, k)); pos.push(Math.sin(a) * q, y, Math.cos(a) * q); };
  for (const [r, y, k] of [[1.42, -0.5, 1], [1.22, 0.05, 2], [1.02, 0.42, 3], [0.98, 0.5, 3]]) for (let i = 0; i < N; i++) put(r, y, i, k);
  pos.push(0, 0.5, 0);
  for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const u = j * N + i, v = j * N + (i + 1) % N; ix.push(u, v, u + N, v, v + N, u + N); }
  for (let i = 0; i < N; i++) ix.push(3 * N + i, 3 * N + (i + 1) % N, 4 * N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
// a piece of the river from one line across it to another (a z, or a z for every x), its surface at y = 0
function reachGeo(from, to, thick) {
  const s = new THREE.Shape(), N = 40, W = RW + 0.2, at = (f, i) => { const x = -W + 2 * W * i / N; return [x, -(typeof f === 'function' ? f(x) : f)]; };
  for (let i = 0; i <= N; i++) s[i ? 'lineTo' : 'moveTo'](...at(from, i));
  for (let i = N; i >= 0; i--) s.lineTo(...at(to, i));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -thick, 0);
}
// the water falling over a ledge: a thin sheet, glassy where it bends over and white below, here reaching farther out and there less; its foam
// spreads on the water under it in small lobes
function spillGeo(line, y0, y1) {
  const N = 220, W = RW + 0.1, pos = [], tint = [], ix = [], h = y0 - y1, q = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const x = -W + 2 * W * i / N, z = line(x), k = 0.75 + 0.35 * Math.sin(x * 2.3) + 0.2 * Math.sin(x * 5.1 + 1), lobe = 0.5 * Math.abs(Math.sin(x * 1.45 + y0)) + 0.32 * Math.abs(Math.sin(x * 3.7 + 1)) + 0.12 * Math.abs(Math.sin(x * 9.1));
    for (const [out, y, c] of [[-0.55 - 0.3 * lobe, 0.022, '#4fb5a2'], [0, 0.03, '#a9ded6'], [0.22 * k, -h * 0.16, '#cdeeea'], [0.42 * k, -h * 0.5, '#e2f5f3'], [0.55 * k, 0.03 - h, '#f7fcfc'], [0.75 + lobe, 0.022 - h, '#f7fcfc']]) { pos.push(x, y0 + y, z + out); q.set(c); tint.push(q.r, q.g, q.b); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = i * 6 + j, c = a + 6; ix.push(a, a + 1, c, c, a + 1, c + 1); }
  return faces(pos, ix, tint, 0.9);
}
// long streaks of foam on the water: [x, z, how long, how wide, how far it bends]; each lies at the height of the water under it
function streaksGeo(list) {
  const pos = [], ix = [], N = 9;
  list.forEach(([x, z, l, w, c], n) => {
    const y = levelAt(x, z + l * 0.5) + 0.028 + (n % 5) * 0.004, v = pos.length / 3;
    for (let i = 0; i <= N; i++) { const u = i / N, half = w * 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)) * (0.85 + 0.25 * Math.sin(u * 8 + n)), m = x + c * u * u + 0.07 * Math.sin(u * 4 + n * 2) + 0.05 * Math.sin((z + l * u) * 1.1); pos.push(m - half, y, z + l * u, m + half, y, z + l * u); }
    for (let i = 0; i < N; i++) { const a = v + i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  return faces(pos, ix);
}
// foam heaped up at the places [x, y, z, size]
function heapsGeo(list) {
  const D = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.24, 0).toNonIndexed().attributes.position, pos = [], ix = [];
  list.forEach(([x, y, z, r], n) => { const a = n * 1.7, w = 0.75 + 0.5 * rough(n, 9); for (let k = 0; k < D.count; k++) { const X = D.getX(k) * r * 1.3, Z = D.getZ(k) * r * w; ix.push(pos.length / 3); pos.push(x + X * Math.cos(a) + Z * Math.sin(a), y + D.getY(k) * r * 0.62, z - X * Math.sin(a) + Z * Math.cos(a)); } });
  return faces(pos, ix);
}

// Prenj, 136 x 120 m: a craggy mountain of flat faces. Several tops, each a cone, the highest of them wins at every place; one flat field in the middle
// where a bird can land. Gives [the green foot, the bare rock, the snow above a ragged line], which share their edges
function prenjGeo() {
  const D = 8, NX = 17, NZ = 15, X0 = -68, Z0 = -60, P = [], out = [[], [], []], rnd = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) - 0.5; };
  const TOPS = [[-11, 5, 90, 62], [-34, 16, 62, 44], [21, -7, 60, 35], [6, 27, 52, 42], [-14, -28, 47, 36], [-46, -9, 34, 30], [38, 20, 28, 30]];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
    const x = X0 + i * D + rnd(i, j, 1) * 4.6, z = Z0 + j * D + rnd(i, j, 2) * 4.6, h = Math.max(...TOPS.map(([a, c, H, r]) => H * Math.max(0, 1 - Math.hypot(x - a, z - c) / r) ** 1.2));
    P.push((i === 8 || i === 9) && (j === 7 || j === 8) ? [X0 + i * D, 74.5, Z0 + j * D] : [x, h > 0 ? h + rnd(i, j, 3) * Math.min(9, h * 0.4) : 0, z]);
  }
  for (const [a, c, H] of TOPS) { let k = 0; P.forEach((p, i) => { if (p[1] !== 74.5 && Math.hypot(p[0] - a, p[2] - c) < Math.hypot(P[k][0] - a, P[k][2] - c)) k = i; }); P[k] = [a, H, c]; }
  const tri = (a, b, c, q) => { const h = (a[1] + b[1] + c[1]) / 3; if (h > 0.5) out[h > 45 + q * 16 ? 2 : h > 13 + q * 12 ? 1 : 0].push(...a, ...b, ...c); };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const k = i * (NZ + 1) + j, a = P[k], b = P[k + 1], c = P[k + NZ + 2], d = P[k + NZ + 1], q = rnd(i, j, 4), u = rnd(i, j, 5);
    if (a[1] + c[1] > b[1] + d[1]) { tri(a, b, c, q); tri(a, c, d, u); } else { tri(a, b, d, q); tri(b, c, d, u); }      // (the edge that lies higher becomes the ridge)
  }
  return out.map((p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; });
}

export function buildKonjicWorld(scene) {
  const k = town(scene, {
    seed: 1682, sun: [-0.3, 0.7, 0.62], water: [0, 1],
    light: { glow: [1.0, 0.92, 0.7] }, sky: ['#a9d6ee', '#6aaed6'],
  });
  const { A, box, rr, R, orb, people, smoke, house, tree, b } = k;
  const { WHITE, STONE, WOOD_D, WOOD_W, GRASS_S, SLAB, TILE } = PAL;
  const keep = (n, fn) => { const q = b.nAdd; fn(); b.nAdd = q + n; };      // (each piece is shifted a hair by its number: whatever comes after these keeps the number, and the place, it had)
  const BANK_M = { tag: 'riverbank', col: GRASS_S[0], bleed: GRASS_S[1], pat: PAT.grass };
  const EMB_M = { tag: 'riverbank', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.65 };
  k.bigTags('cuprija', 'rijeka', 'plaza', 'pruga', 'livada', 'planina', 'snijeg', 'radionica', 'stanica');
  k.lateTags('svod', 'stub', 'strugotina', 'kasika', 'leptir');

  // ==================== TERRAIN ====================
  box(1500, 4, 1500, 0, -4.2, 0, { tag: 'hills', col: '#9aae62', bleed: '#73883f', pat: PAT.grass, ink: false });      // (as far as the eye reaches: the land must not end while one looks)
  box(2 * RW + 4, 2, 360, 0, -2.2, 0, { tag: 'riverbank', col: '#1d6a5c', bleed: '#124840', ink: false });
  // banks (the town reaches the water behind stone embankments; between z 40 and 80 a pebble beach on each side)
  for (const s of [-1, 1]) {
    box(144, 6, 200, s * (RW + 72), TOWN_Y - 3, -60, BANK_M);
    box(144, 6, 100, s * (RW + 72), TOWN_Y - 3, 130, BANK_M);
    const inner = s < 0 ? 30 : 28;
    box(160 - inner, 6, 40, s * (inner + (160 - inner) / 2), TOWN_Y - 3, 60, BANK_M);
    b.object(() => {
      box(0.9, TOWN_Y + 1.6, 200, s * (RW + 0.45), TOWN_Y / 2 - 0.8, -60, EMB_M);
      box(0.9, TOWN_Y + 1.6, 100, s * (RW + 0.45), TOWN_Y / 2 - 0.8, 130, EMB_M);
      box(0.9, TOWN_Y + 1.6, 40, s * (inner + 0.45), TOWN_Y / 2 - 0.8, 60, EMB_M);
    });
  }
  // the beaches ('plaza' is the west one: sand and small stones running out into the water; the east one is the rafters')
  b.object(() => {
    const PL = { tag: 'plaza', hatch: 0.35, shadow: false };
    A(beachGeo(), 0, 0, 0, { ...PL, ink: false });
    keep(0, () => { A(pebblesGeo(230), 0, 0, 0, { ...PL, ink: false, solid: false }); A(pebblesGeo(80, true), 0, 0, 0, { ...PL, hull: true, solid: false }); });
    for (let z = 40.2; z < 79.6; z += 0.4) if (Math.sin(z * 1.7) + Math.sin(z * 0.73 + 1) > -1.25) { const Z = z + 0.41, h = 74 + 16 * Math.sin(z * 0.9); b.ink.push(beachLine(z) + 0.02, 0.03, z, beachLine(Z) + 0.02, 0.03, Z); b.press.push(h, h, 0, 0); }      // (its waterline, drawn)
  });
  box(12, 1.6, 40, RW + 6, BEACH_Y - 0.8, 60, { tag: 'riverbank', col: '#d9d2c3', bleed: '#b0a794', pat: PAT.cobble, ps: 1.6 });

  // the Neretva ('rijeka'): clear emerald
  b.object(() => {      // (level down to the rapid, where it falls half a metre over a ledge, twice)
    const RI = { tag: 'rijeka', col: '#1f9c88', bleed: '#11705f', pat: PAT.water, hatch: 0, water: true, ink: false };
    A(reachGeo(-180, LEDGE[0], 0.7), 0, LEVEL[0], 0, RI);
    keep(0, () => { A(reachGeo(LEDGE[0], LEDGE[1], 0.6), 0, LEVEL[1], 0, RI); A(reachGeo(LEDGE[1], 180, 0.12), 0, LEVEL[2], 0, RI); });
  });

  // ==================== THE OLD BRIDGE ====================
  const bays = [-14, -8.4, -2.8, 2.8, 8.4, 14];
  b.object(() => {
    const CU = { tag: 'cuprija', col: '#ddd3bd', bleed: '#b4a88e', pat: PAT.blocks, ps: 0.6, pool: 0.85 };
    const bay = archBayGeo(5.6, BRIDGE_Y, 4.3, 1.2, 4.6, 4.2, 0.9);
    for (const cx of bays) A(bay, cx, 0, 0, CU);
    box(34.6, 0.3, 4.4, 0, BRIDGE_Y + 0.15, 0, { tag: 'cuprija', col: '#d6ccb6', bleed: '#ada28a', pat: PAT.cobble, ps: 0.7 });
    for (const pz of [-2.05, 2.05]) box(34.6, 0.85, 0.3, 0, BRIDGE_Y + 0.72, pz, { ...CU, wall: true });
    for (const s of [-1, 1]) {
      const L = 11, rise = BRIDGE_Y + 0.3 - TOWN_Y, ang = Math.atan2(rise, L);
      box(Math.hypot(L, rise), 1.6, 4.4, s * (17.3 + L / 2), TOWN_Y + rise / 2 - 0.62, 0, { ...CU, pat: PAT.cobble, ps: 0.7 }, 0, 0, s * -ang);
      for (const pz of [-2.05, 2.05]) box(Math.hypot(L, rise), 0.85, 0.3, s * (17.3 + L / 2), TOWN_Y + rise / 2 + 0.6, pz, { ...CU, wall: true }, 0, 0, s * -ang);
    }
  });
  b.object(() => {      // the arch rings ('svod')
    const SV = { tag: 'svod', col: '#c9bda2', bleed: '#9d9078', pat: PAT.blocks, ps: 1.4 };
    const ring = archRingGeo(4.3 / 2 - 0.02, 1.2, 4.6, 0.42, 4.32);
    for (const cx of bays) A(ring, cx, 0, 0, SV);
  });
  b.object(() => {      // the piers' pointed cutwaters ('stub'), upstream and down
    const ST = { tag: 'stub', col: '#e3dac6', bleed: '#bcb09a', pat: PAT.blocks, ps: 0.7 };
    for (const px of [-11.2, -5.6, 0, 5.6, 11.2]) for (const s of [-1, 1]) {
      box(1.0, 3.4, 1.0, px, 0.7, s * 2.45, ST, Math.PI / 4);
      A(G.CONE4, px, 3.1, s * 2.45, { tag: 'stub', col: '#ece4d2', bleed: '#c3b8a2' }, 0, 0, 0, [0.72, 1.0, 0.72]);
    }
  });

  // ==================== THE ČARŠIJA (WEST BANK) ====================
  // the mosque ('dzamija') and its minaret ('munara')
  b.object(() => {
    const DZ = { tag: 'dzamija', col: WHITE[0], bleed: WHITE[1] };
    box(10, 1.0, 10, -46, TOWN_Y + 0.5, 18, { tag: 'dzamija', col: STONE[0], bleed: STONE[1], pat: PAT.blocks, ps: 0.7 });
    box(10, 6, 10, -46, TOWN_Y + 4, 18, DZ);
    A(hipRoofGeo(11.6, 11.6, 3.8), -46, TOWN_Y + 7, 18, { tag: 'dzamija', col: TILE[0], bleed: TILE[1], pat: PAT.roof });
    box(0.2, 3.0, 1.6, -40.95, TOWN_Y + 2.5, 18, { tag: 'dzamija', col: '#4a3120', solid: false });
    for (const oz of [-3, 3]) box(0.2, 2.0, 1.1, -40.95, TOWN_Y + 4.2, 18 + oz, { tag: 'dzamija', col: '#3a4a52', solid: false });
    // a wooden porch in front of the door
    for (const oz of [-3.5, 3.5]) box(0.24, 3.2, 0.24, -38.6, TOWN_Y + 1.6, 18 + oz, { tag: 'dzamija', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(3.0, 0.2, 8.4, -39.6, TOWN_Y + 3.3, 18, { tag: 'dzamija', col: TILE[0], bleed: TILE[1], pat: PAT.roof }, 0, 0, 0.16);
  });
  b.object(() => {
    const MU = { tag: 'munara', col: '#f6f2e8', bleed: '#d8d0bf' };
    A(G.CYL12, -38.6, TOWN_Y + 9, 25.4, MU, 0, 0, 0, [1.0, 18, 1.0]);
    A(G.CYL12, -38.6, TOWN_Y + 14.2, 25.4, MU, 0, 0, 0, [1.55, 0.35, 1.55]);
    A(G.CYL12, -38.6, TOWN_Y + 15, 25.4, { tag: 'munara', col: '#e8e0cc', bleed: '#c4baa4', solid: false }, 0, 0, 0, [1.45, 0.9, 1.45]);
    A(G.CONE8, -38.6, TOWN_Y + 20.2, 25.4, { tag: 'munara', col: '#7d8790', bleed: '#58616a' }, 0, 0, 0, [1.05, 4.4, 1.05]);
    A(G.CYL, -38.6, TOWN_Y + 23.1, 25.4, { tag: 'munara', col: '#d5b043', bleed: '#9e7f22', solid: false }, 0, 0, 0, [0.05, 1.2, 0.05]);
  });
  // cobbles: from the bridge to the bakery, the square before the mosque, the terrace of the kafana
  for (const [w, d, x, z] of [[21, 15.2, -43.5, 5.1], [6.6, 9, -25.8, -12]]) box(w, 0.1, d, x, TOWN_Y - 0.01, z, { tag: 'town', col: '#d6cfbf', bleed: '#aea795', pat: PAT.cobble, ps: 0.9 });
  // the fountain ('cesma')
  b.object(() => {
    const CE = { tag: 'cesma', col: '#e5dcc8', bleed: '#bdb29b', pat: PAT.blocks, ps: 1.1 };
    box(0.6, 2.0, 2.4, -38.4, TOWN_Y + 1.0, 11.5, CE);
    A(G.HEMI, -38.4, TOWN_Y + 2.0, 11.5, CE, 0, 0, 0, [0.3, 0.5, 1.2]);
    box(1.0, 0.5, 2.2, -37.7, TOWN_Y + 0.25, 11.5, CE);
    box(0.8, 0.06, 2.0, -37.7, TOWN_Y + 0.5, 11.5, { tag: 'cesma', col: '#5ab3b0', bleed: '#2f8784', solid: false, ink: false });
    keep(1, () => {      // a brass pipe out of the wall, and the water that runs from it into the trough
      A(G.CYL, -37.88, TOWN_Y + 1.3, 11.5, { tag: 'cesma', col: '#c9a54a', bleed: '#94761f' }, 0, 0, Math.PI / 2, [0.06, 0.44, 0.06]);
      const WA = { tag: 'cesma', col: '#8fd6e0', bleed: '#4aa3b8', solid: false, ink: false, shadow: false };
      A(G.CYL, -37.63, TOWN_Y + 0.88, 11.5, { ...WA, hull: true }, 0, 0, 0, [0.045, 0.78, 0.045]);
      for (const [r, x] of [[0.14, 0], [0.09, 0.05]]) A(G.CYL12, -37.63 + x, TOWN_Y + 0.54, 11.5, { ...WA, col: '#e4f6f8' }, 0, 0, 0, [r, 0.03, r]);
    });
  });
  // the linden ('lipa') in bloom and the bench ('klupa') under it
  k.tree(-28, TOWN_Y, 30, 1.45, 'round', 'lipa', '#a9b84e', '#7a8a2e');
  b.object(() => {
    const BL = [[0, 0, 0, 3.05, 2.61], [1.9, -0.9, 1.1, 1.9, 1.6], [-1.7, -0.8, 1.5, 1.8, 1.5], [-1.9, -0.7, -1.3, 1.9, 1.6], [1.6, -1.0, -1.7, 1.8, 1.5]];      // its crown: the ball of k.tree and four more round it
    for (const [ox, oy, oz, r, h] of BL.slice(1)) A(G.ICO, -28 + ox, TOWN_Y + 6.67 + oy, 30 + oz, { tag: 'lipa', col: '#a9b84e', bleed: '#7a8a2e', hull: true, sway: 0.12 }, ox, 0, 0, [r, h, r]);
    for (let i = 0; i < 26; i++) {      // the blossoms lie on the crown
      const p = i < 14 ? [rr(-2.6, 2.6), rr(-1.4, 1.6), rr(-2.6, 2.6)] : [Math.sin(i * 2.4) * 2.4, ((i * 0.618) % 1) * 3.4 - 1.5, Math.cos(i * 2.4) * 2.4], at = [0, 0, 0]; let far = 0;
      for (const [ox, oy, oz, r, h] of BL) { const l = Math.hypot(p[0] / r, p[1] / h, p[2] / r) || 1, q = [ox + p[0] / l, oy + p[1] / l, oz + p[2] / l], f = Math.hypot(...q); if (f > far) { far = f; at.splice(0, 3, ...q); } }
      A(G.ICO0, -28 + at[0], TOWN_Y + 6.67 + at[1], 30 + at[2], { tag: 'lipa', col: '#f1e39a', bleed: '#cdbb5c', solid: false, ink: false, shadow: false, sway: 0.12 }, i, 0, 0, [0.34, 0.26, 0.34]);
    }
  });
  b.object(() => {
    const KL = { tag: 'klupa', col: '#8a5a32', bleed: '#5e3b1d', pat: PAT.planks, ps: 3 };
    box(2.6, 0.12, 0.6, -28, TOWN_Y + 0.5, 25.6, KL);
    box(2.6, 0.5, 0.1, -28, TOWN_Y + 0.85, 25.95, KL);
    for (const ox of [-1.1, 1.1]) box(0.12, 0.5, 0.55, -28 + ox, TOWN_Y + 0.25, 25.6, KL);
  });
  // the bakery ('pekara') and its burek ('burek') on a counter outside
  house({ x: -58, y: TOWN_Y, z: 4, w: 8, d: 6, h: 3.4, ry: Math.PI / 2, tag: 'pekara', roof: 'tile' });
  b.object(() => {
    box(0.2, 0.7, 4.0, -54.85, TOWN_Y + 4.0, 4, { tag: 'pekara', col: '#d8b04a', bleed: '#a48022' });      // the sign
    box(1.0, 0.9, 2.8, -53.4, TOWN_Y + 0.45, 4, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 });
    keep(4, () => {      // one long roll of pastry, laid in a coil from the rim of the tray to its middle
      const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 34 }, (_, i) => { const a = i * 0.68, r = 0.47 - i * 0.0132; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); })), 110, 0.068, 6);
      for (const oz of [-0.7, 0.7]) {
        A(G.CYL16, -53.4, TOWN_Y + 0.93, 4 + oz, { tag: 'burek', col: '#8f9396', bleed: '#64686b' }, 0, 0, 0, [0.6, 0.06, 0.6]);
        A(coil, -53.4, TOWN_Y + 1.0, 4 + oz, { tag: 'burek', col: '#dca048', bleed: '#9c6220', hull: true }, oz * 2);
      }
    });
  });
  keep(0, () => { for (const z of [1.05, 6.95]) b.object(() => {      // on both sides of the door a rack with the day's bread
    const RK = { tag: 'pekara', col: WOOD_W[0], bleed: WOOD_W[1], pat: PAT.planks, ps: 3 };
    for (const oz of [-0.92, 0.92]) box(0.5, 1.75, 0.08, -54.5, TOWN_Y + 0.875, z + oz, RK);
    for (let i = 0; i < 3; i++) {
      box(0.5, 0.06, 1.8, -54.5, TOWN_Y + 0.45 + i * 0.5, z, RK);
      for (let j = 0; j < 4; j++) A(G.ICO, -54.46, TOWN_Y + 0.6 + i * 0.5, z - 0.66 + j * 0.44, { tag: 'pekara', col: i % 2 ? '#c47f34' : '#d99a48', bleed: '#8a4e1c', hull: true, solid: false }, j, 0, 0, [0.2, 0.14, i % 2 ? 0.2 : 0.19]);
    }
  }); });
  people.push({ kind: 'sell', x: -54.4, y: TOWN_Y + 0.04, z: 4, ry: Math.PI / 2, tag: 'passerby' });      // (between the door and the counter)
  // the kafana by the bridge, its terrace table with coffee ('kahva')
  house({ x: -32, y: TOWN_Y, z: -12, w: 7, d: 5.6, h: 3.2, ry: Math.PI / 2, tag: 'kafana', roof: 'tile' });
  b.object(() => {
    A(G.CYL12, -25.5, TOWN_Y + 0.4, -12, { tag: 'terasa', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0, [0.12, 0.8, 0.12]);
    A(G.CYL16, -25.5, TOWN_Y + 0.82, -12, { tag: 'terasa', col: '#f2eee4', bleed: '#d2ccbd' }, 0, 0, 0, [0.7, 0.05, 0.7]);
    A(G.CYL16, -25.5, TOWN_Y + 0.87, -12, { tag: 'kahva', col: '#c97b3c', bleed: '#924f1f' }, 0, 0, 0, [0.42, 0.03, 0.42]);
    A(G.CYL12, -25.65, TOWN_Y + 1.02, -12.1, { tag: 'kahva', col: '#c97b3c', bleed: '#924f1f' }, 0, 0, 0, [0.09, 0.26, 0.09]);
    A(G.CYL, -25.92, TOWN_Y + 1.1, -12.1, { tag: 'kahva', col: '#c97b3c', bleed: '#924f1f', solid: false }, 0, 0, Math.PI / 2 - 0.3, [0.02, 0.36, 0.02]);
    for (const [ox, oz] of [[0.2, 0.15], [-0.05, 0.25]]) A(G.CYL12, -25.5 + ox, TOWN_Y + 0.95, -12 + oz, { tag: 'kahva', col: '#f7f4ec', bleed: '#d4cec0' }, 0, 0, 0, [0.06, 0.1, 0.06]);
    for (const oz of [-1.2, 1.2]) box(0.5, 0.5, 0.5, -25.5, TOWN_Y + 0.25, -12 + oz, { tag: 'terasa', col: WOOD_W[0], bleed: WOOD_W[1] });
    keep(0, () => {
      for (const [ox, oz] of [[0.22, -0.2], [0.27, -0.12]]) box(0.05, 0.05, 0.05, -25.5 + ox, TOWN_Y + 0.915, -12 + oz, { tag: 'kahva', col: '#fffdf6', bleed: '#d8d2c4', solid: false, jitter: 0.004 }, ox * 9);      // (two lumps of sugar)
      box(0.5, 0.5, 0.5, -26.75, TOWN_Y + 0.25, -12, { tag: 'terasa', col: WOOD_W[0], bleed: WOOD_W[1] });
    });
  });
  keep(0, () => b.object(() => {      // a striped awning over the door, and a sign with a cup: a house like the others would not say what it is
    for (let i = 0; i < 6; i++) {
      const S = { tag: 'kafana', col: i % 2 ? '#f4ead6' : '#c8402f', bleed: i % 2 ? '#d0c4aa' : '#8e2a1e' };
      box(2.0, 0.05, 1.0, -28.13, TOWN_Y + 3.72, -14.5 + i, S, 0, 0, -0.42); box(0.05, 0.26, 1.0, -27.22, TOWN_Y + 3.2, -14.5 + i, { ...S, solid: false });
    }
    const SI = { tag: 'kafana', col: '#5d3820', bleed: '#3c2212' }, CUP = { tag: 'kafana', col: '#fbf8ee', bleed: '#d6cfc0', solid: false };
    A(G.CYL, -23.2, TOWN_Y + 1.2, -15.4, SI, 0, 0, 0, [0.06, 2.4, 0.06]);
    A(G.CYL16, -23.2, TOWN_Y + 2.75, -15.4, SI, 0.5, Math.PI / 2, 0, [0.6, 0.1, 0.6]);
    b.push(mat4(-23.2, TOWN_Y + 2.72, -15.4, 0.5));
    A(new THREE.CylinderGeometry(0.25, 0.15, 0.3, 12), 0, 0.02, 0.075, CUP, 0, 0, 0, [1, 1, 0.3]); box(0.72, 0.05, 0.05, 0, -0.17, 0.075, CUP);
    A(new THREE.TorusGeometry(0.09, 0.028, 5, 12), 0.27, 0.05, 0.075, CUP); for (const x of [-0.08, 0.08]) A(G.CYL, x, 0.3, 0.07, CUP, 0, 0, x * 3, [0.018, 0.16, 0.018]);
    b.pop();
  }));
  people.push({ kind: 'chat', x: -27.4, y: TOWN_Y + 0.04, z: -9.2, ry: 2.4, tag: 'passerby' });
  people.push({ kind: 'chat', x: -26.4, y: TOWN_Y + 0.04, z: -8.4, ry: -2.0, tag: 'passerby', woman: true });

  // ==================== THE WOODCARVERS' WORKSHOP ====================
  b.object(() => {
    const RW_ = { tag: 'radionica', col: '#9a6c3e', bleed: '#6b4826', pat: PAT.planks, ps: 2.2 };
    box(0.3, 5.26, 12, -62, TOWN_Y + 2.63, -28, RW_);
    for (const z of [-34, -22]) { box(12, 4.2, 0.3, -56, TOWN_Y + 2.1, z, RW_); box(11.9, 1.1, 0.22, -56.07, TOWN_Y + 4.06, z, { ...RW_, solid: false }, 0, 0, -0.1); }      // (the boards under the slope of the roof)
    for (const z of [-33.8, -22.2]) box(0.3, 4.2, 0.3, -50.15, TOWN_Y + 2.1, z, RW_);
    box(13.4, 0.3, 13.2, -56, TOWN_Y + 4.75, -28, { tag: 'radionica', col: SLAB[0], bleed: SLAB[1], pat: PAT.roof, ps: 1.4 }, 0, 0, -0.1);
  });
  b.object(() => {
    box(1.0, 0.9, 4.0, -60.5, TOWN_Y + 0.45, -28, { tag: 'tezga', col: '#7d5530', bleed: '#55371a', pat: PAT.planks, ps: 3 });
    for (const [oz, ry] of [[-29.6, 0.2], [-29.2, -0.1], [-28.8, 0.35]]) {
      box(0.5, 0.04, 0.06, -60.28, TOWN_Y + 0.93, oz, { tag: 'dlijeto', col: '#9aa3ad', bleed: '#68717b' }, ry);
      box(0.22, 0.07, 0.08, -60.28 - 0.35 * Math.cos(ry), TOWN_Y + 0.94, oz + 0.35 * Math.sin(ry), { tag: 'dlijeto', col: '#8c5a32', bleed: '#613c1f' }, ry);      // (in one line with its blade)
    }
    A(G.CYL12, -60.5, TOWN_Y + 1.05, -26.6, { tag: 'props', col: '#c8b48a', bleed: '#9c875e' }, 0, 0, 0, [0.16, 0.3, 0.16]);
    keep(6, () => { for (const a of [-0.36, -0.02, 0.33]) {      // three spoons, spread along the bench so that one sees each of them, their hollows to the room
      const KA = { tag: 'kasika', col: '#c08a50', bleed: '#8d5f2c', jitter: 0.008 }, on = (l) => [TOWN_Y + 0.97 + Math.cos(a) * l, -26.6 + Math.sin(a) * l];
      A(G.CYL, -60.5, ...on(0.28), KA, 0, a, 0, [0.022, 0.56, 0.022]);
      A(G.SPHERE, -60.5, ...on(0.65), KA, 0, a, 0, [0.04, 0.125, 0.09]); A(G.SPHERE, -60.472, ...on(0.655), { ...KA, col: '#8a5a2c', bleed: '#5f3a16', solid: false, ink: false }, 0, a, 0, [0.018, 0.09, 0.062]);
    } });
    keep(9, () => {      // curls from the plane, some still long, some rolled up tight
      const CURLS = [curlGeo(1.6), curlGeo(1.1, 14), curlGeo(2.1, 26)], SG = { tag: 'strugotina', col: '#efd295', bleed: '#b98f4a', solid: false, jitter: 0.005 };
      for (let i = 0; i < 20; i++) {
        const x = i < 9 ? rr(-0.6, 0.6) : Math.sin(i * 2.4) * 0.09 * (i - 7), z = i < 9 ? rr(-0.7, 0.7) : Math.cos(i * 2.4) * 0.09 * (i - 7), turn = i < 9 ? rr(0, 6) : i * 1.7, r = 0.17 + (i * 7 % 5) * 0.022;
        A(CURLS[i % 3], -58.6 + x, TOWN_Y + 0.02 + r * 0.42, -31.3 + z, SG, turn, 0, i * 1.3, [r, r, 0.1 + (i % 4) * 0.03]);
      }
    });
  });
  people.push({ kind: 'visMason', x: -59.56, y: TOWN_Y + 0.04, z: -28, ry: -Math.PI / 2, tag: 'rezbar' });
  keep(0, () => b.object(() => {      // the board he is carving: a flower, half of it still flat
    const BO = { tag: 'rezbar', col: '#b07c46', bleed: '#7a5126' }, CUT = { tag: 'rezbar', col: '#5d3a20', bleed: '#3f2511', solid: false, ink: false };
    box(0.56, 0.06, 1.0, -60.3, TOWN_Y + 0.93, -28, BO);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; A(G.SPHERE, -60.3 + Math.sin(a) * 0.13, TOWN_Y + 0.96, -27.9 + Math.cos(a) * 0.13, CUT, a, 0, 0, [0.04, 0.012, 0.085]); }
    for (const x of [-0.23, 0.23]) box(0.025, 0.012, 0.9, -60.3 + x, TOWN_Y + 0.962, -28, CUT);
  }));
  b.object(() => {      // the dowry chest ('sanduk'), carved all over
    box(1.8, 0.85, 1.0, -55, TOWN_Y + 0.43, -32.4, { tag: 'sanduk', col: '#6e4527', bleed: '#4b2c15', pat: PAT.kilim, ps: 3 });
    box(1.9, 0.14, 1.08, -55, TOWN_Y + 0.92, -32.4, { tag: 'sanduk', col: '#5d3a20', bleed: '#3f2511' });
    keep(0, () => {      // iron bands over the lid and a lock, or it would be any box
      const FE = { tag: 'sanduk', col: '#4a4f57', bleed: '#2c3036', solid: false, jitter: 0.012 };
      for (const s of [-1, 1]) { box(0.1, 0.03, 1.12, -55 + s * 0.62, TOWN_Y + 1.0, -32.4, FE); box(0.1, 0.97, 0.03, -55 + s * 0.62, TOWN_Y + 0.52, -31.86, FE); }
      box(0.28, 0.3, 0.05, -55, TOWN_Y + 0.8, -31.85, { ...FE, col: '#e0b83a', bleed: '#a07d1c' }); box(0.05, 0.11, 0.03, -55, TOWN_Y + 0.76, -31.82, FE);
    });
  });
  b.object(() => {      // the low round table ('sofra') and a carved chair ('stolica')
    A(G.CYL16, -53.2, TOWN_Y + 0.38, -24.6, { tag: 'sofra', col: '#7b4d2a', bleed: '#523218', pat: PAT.kilim, ps: 3 }, 0, 0, 0, [0.85, 0.08, 0.85]);
    A(G.CYL12, -53.2, TOWN_Y + 0.17, -24.6, { tag: 'sofra', col: '#6b4325', bleed: '#472b14' }, 0, 0, 0, [0.55, 0.34, 0.55]);
    const ST = { tag: 'stolica', col: '#7b4d2a', bleed: '#523218' };
    box(0.7, 0.08, 0.7, -55.8, TOWN_Y + 0.5, -24.2, ST);
    box(0.7, 1.1, 0.08, -55.8, TOWN_Y + 1.05, -24.55, { ...ST, pat: PAT.kilim, ps: 2 });
    for (const [ox, oz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box(0.07, 0.5, 0.07, -55.8 + ox, TOWN_Y + 0.25, -24.2 + oz, ST);
  });
  b.object(() => keep(2, () => {      // the carved rosette ('sara') on the back wall: a raised rim, two rings of petals and a knob
    const SA = { tag: 'sara', col: '#c28d50', bleed: '#7a5126', solid: false, jitter: 0.012 }, petal = (a, r, l, w, m) => A(G.SPHERE, -61.71, TOWN_Y + 2.6 + Math.cos(a) * r, -24.6 + Math.sin(a) * r, m, 0, a, 0, [0.05, l, w]);
    A(G.CYL16, -61.78, TOWN_Y + 2.6, -24.6, { tag: 'sara', col: '#6e4527', bleed: '#46290f' }, 0, 0, Math.PI / 2, [0.78, 0.1, 0.78]);
    A(new THREE.TorusGeometry(0.73, 0.055, 5, 24), -61.73, TOWN_Y + 2.6, -24.6, { ...SA, edge: 60 }, Math.PI / 2);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; petal(a, 0.42, 0.21, 0.115, { ...SA, edge: 40 }); petal(a + Math.PI / 8, 0.56, 0.09, 0.05, { ...SA, col: '#dcae72' }); }
    A(G.SPHERE, -61.71, TOWN_Y + 2.6, -24.6, { ...SA, col: '#dcae72', edge: 40 }, 0, 0, 0, [0.08, 0.15, 0.15]);
  }));
  b.object(() => {      // walnut planks ('orah') stacked outside
    for (let i = 0; i < 5; i++) box(3.2, 0.18, 0.7, -56, TOWN_Y + 0.12 + i * 0.2, -36.6 + (i % 2) * 0.1, { tag: 'orah', col: '#5a3a24', bleed: '#3b2414', pat: PAT.planks, ps: 2 });
  });

  // ==================== THE RAILWAY (EAST BANK) ====================
  const TX = 36;
  b.object(() => {
    const PR = { tag: 'pruga', col: '#6c737c', bleed: '#464c54' };
    for (const rx of [TX - 0.72, TX + 0.72]) box(0.14, 0.16, 300, rx, TOWN_Y + 0.2, 0, PR);
    for (let z = -148; z <= 148; z += 1.5) box(2.4, 0.1, 0.3, TX, TOWN_Y + 0.06, z, { tag: 'pruga', col: '#5a4230', bleed: '#3a2a1e' });
  });
  b.object(() => {      // the platform ('peron')
    box(4.6, 0.6, 30, TX + 4.2, TOWN_Y + 0.3, -18, { tag: 'peron', col: '#d6cfbf', bleed: '#aea795', pat: PAT.cobble, ps: 0.9 });
    box(0.3, 0.62, 30, TX + 2.05, TOWN_Y + 0.31, -18, { tag: 'peron', col: '#eadfb2', bleed: '#c4b77f' });
  });
  house({ x: 48, y: TOWN_Y, z: -18, w: 14, d: 7, h: 3.2, floors: 2, ry: -Math.PI / 2, tag: 'stanica', walls: ['#e8cf86', '#c4a85c'], roof: 'tile' });
  b.object(() => {      // the station clock ('sat') over the door
    const IRON = { tag: 'sat', col: '#3a4148', bleed: '#23282d', solid: false };
    A(G.CYL16, 44.3, TOWN_Y + 1.2 + 3.2 + 1.8, -18, { tag: 'sat', col: '#fbf8ee', bleed: '#c3ced2' }, 0, 0, Math.PI / 2, [0.55, 0.12, 0.55]);
    A(new THREE.TorusGeometry(0.58, 0.075, 5, 20), 44.27, TOWN_Y + 6.2, -18, { ...IRON, edge: 60 }, Math.PI / 2);      // (an iron rim, hour marks and two hands: ten to three)
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, l = i % 3 ? 0.09 : 0.15; box(0.03, l, i % 3 ? 0.035 : 0.055, 44.232, TOWN_Y + 6.2 + Math.cos(a) * 0.43, -18 + Math.sin(a) * 0.43, { ...IRON, ink: false }, 0, a); }
    for (const [a, l, w] of [[Math.PI / 2 - 0.09, 0.27, 0.06], [-Math.PI / 3, 0.36, 0.045]]) box(0.03, l, w, 44.215, TOWN_Y + 6.2 + Math.cos(a) * l * 0.42, -18 + Math.sin(a) * l * 0.42, IRON, 0, a);
    A(G.CYL16, 44.21, TOWN_Y + 6.2, -18, IRON, 0, 0, Math.PI / 2, [0.05, 0.05, 0.05]);
  });
  b.object(() => {      // the signal ('semafor')
    A(G.CYL, TX + 2.8, TOWN_Y + 2.4, -46, { tag: 'semafor', col: '#e9e6de', bleed: '#c2bdb2' }, 0, 0, 0, [0.1, 4.8, 0.1]);
    box(0.5, 1.3, 0.4, TX + 2.8, TOWN_Y + 4.6, -46, { tag: 'semafor', col: '#25282c', bleed: '#141618' });
    A(G.SPHERE, TX + 2.8, TOWN_Y + 4.95, -45.78, { tag: 'semafor', col: '#d63b2c', bleed: '#9a2116', solid: false }, 0, 0, 0, 0.14);
    A(G.SPHERE, TX + 2.8, TOWN_Y + 4.5, -45.78, { tag: 'semafor', col: '#3cb35c', bleed: '#217a38', solid: false }, 0, 0, 0, 0.14);
  });
  // the train: a blue locomotive ('lokomotiva') and two carriages ('vagon')
  b.object(() => {
    const LO = { tag: 'lokomotiva', col: '#2f5f9e', bleed: '#1d3f6e' };
    box(2.6, 3.0, 8, TX, TOWN_Y + 1.9, -30, LO);
    box(2.64, 0.34, 8.04, TX, TOWN_Y + 1.5, -30, { tag: 'lokomotiva', col: '#d83a2c', bleed: '#9a2116', solid: false });
    for (const s of [-1, 1]) box(2.2, 0.9, 0.1, TX, TOWN_Y + 2.7, -30 + s * 4.02, { tag: 'lokomotiva', col: '#bfe0f0', bleed: '#8ab8d0', solid: false });
    const IR = { tag: 'lokomotiva', col: '#3a3d42', bleed: '#1f2124', solid: false };
    box(1.0, 1.15, 1.6, TX, TOWN_Y + 3.425, -30, { ...IR, solid: true });
    for (const s of [-1, 1]) for (const [y, z, t] of [[3.6, -29.72, -1.05], [3.6, -30.28, 1.05], [4.05, -29.72, 1.05], [4.05, -30.28, -1.05]]) box(0.06, 0.06, 1.05, TX + s * 0.36, TOWN_Y + y + 0.62, z, IR, 0, t * 0.42);      // the pantograph: two folded arms and the bow on top
    box(1.7, 0.07, 0.16, TX, TOWN_Y + 4.92, -30, IR); box(0.8, 0.06, 0.06, TX, TOWN_Y + 4.86, -30, IR);
  });
  b.object(() => {
    for (const cz of [-18.6, -4.2]) {
      const VA = { tag: 'vagon', col: '#4e7d52', bleed: '#335a36' };
      box(2.6, 2.8, 13.6, TX, TOWN_Y + 1.8, cz, VA);
      box(2.7, 0.24, 13.7, TX, TOWN_Y + 3.3, cz, { tag: 'vagon', col: '#8a8f94', bleed: '#5f6469' });
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(0.06, 0.8, 1.4, TX + s * 1.32, TOWN_Y + 2.4, cz - 5.6 + i * 2.24, { tag: 'vagon', col: '#d8ecf4', bleed: '#9fc4d4', solid: false });
    }
    for (const z of [-33, -27, -24, -13, -9.6, 1.2]) for (const s of [-1, 1]) A(G.CYL12, TX + s * 0.9, TOWN_Y + 0.45, z, { tag: 'vagon', col: '#2b2e32', bleed: '#16181a', solid: false }, 0, 0, Math.PI / 2, [0.42, 0.2, 0.42]);
  });
  people.push({ kind: 'visConductor', x: TX + 3.6, y: TOWN_Y + 0.64, z: -6.2, ry: -Math.PI / 2, tag: 'otpravnik' });
  keep(2, () => { for (const [x, z, ry, w, h, d, c, c2] of [[TX + 4.6, -14, 0.2, 0.92, 0.62, 0.28, '#9a5c2c', '#5e3517'], [TX + 5.3, -14.55, -0.35, 0.66, 0.48, 0.24, '#3d6a8c', '#254761']]) b.object(() => {      // two suitcases ('kofer') waiting on the platform: a handle, two straps, a pair of locks
    const M = { tag: 'kofer', col: c, bleed: c2 }, DK = { tag: 'kofer', col: '#4a2c18', bleed: '#2c1a0e', solid: false };
    b.push(mat4(x, TOWN_Y + 0.62, z, ry));
    box(w, h, d, 0, h / 2, 0, M); box(w + 0.03, 0.03, d + 0.03, 0, h * 0.72, 0, DK);
    for (const s of [-1, 1]) { box(0.07, h + 0.03, d + 0.035, s * w * 0.31, h / 2, 0, DK); box(0.06, 0.1, 0.03, s * w * 0.16, h * 0.72, d / 2 + 0.02, { ...DK, col: '#e0b83a', bleed: '#a07d1c' }); box(0.035, 0.09, 0.05, s * 0.11, h + 0.045, 0, DK); }
    box(0.28, 0.045, 0.06, 0, h + 0.1, 0, DK);
    b.pop();
  }); });
  people.push({ kind: 'chat', x: TX + 5.4, y: TOWN_Y + 0.64, z: -11.6, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'yes' });

  // ==================== THE RAFTING BASE (EAST BEACH) ====================
  const raft = (x, z, ry) => b.object(() => {
    A(new THREE.TorusGeometry(1.6, 0.45, 8, 20), x, BEACH_Y + 0.45, z, { tag: 'gumenjak', col: '#e0662a', bleed: '#a8441a', hull: true }, ry, Math.PI / 2, 0, [0.8, 1.45, 1]);
    A(G.CYL16, x, BEACH_Y + 0.12, z, { tag: 'gumenjak', col: '#4a4e55', bleed: '#2c2f33' }, ry, 0, 0, [1.25, 0.12, 2.2]);
    for (const oz of [-0.9, 0.9]) box(2.2, 0.3, 0.4, x, BEACH_Y + 0.55, z + oz, { tag: 'gumenjak', col: '#e0662a', bleed: '#a8441a' }, ry);
  });
  raft(21, 49.5, 0.1); raft(21.5, 57, -0.08);
  b.object(() => {      // the rack: paddles ('veslo') leaning on it, helmets ('kaciga') on top, vests ('prsluk') hanging
    for (const z of [59.6, 69.2]) box(0.16, 2.2, 0.16, 26.8, BEACH_Y + 1.1, z, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(0.16, 0.16, 9.8, 26.8, BEACH_Y + 2.2, 64.4, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1] });
    box(0.7, 0.1, 3.6, 26.95, BEACH_Y + 1.55, 64.4, { tag: 'props', col: WOOD_W[0], bleed: WOOD_W[1] });
    keep(6, () => { const blade = bladeGeo(), VE = { tag: 'veslo', col: '#2b2f35', bleed: '#16181b' }, on = (l) => [26.235 + Math.sin(0.2) * l, BEACH_Y + 0.02 + Math.cos(0.2) * l]; for (const z of [60.4, 61.0, 61.6]) {      // each leans on the rail: the blade on the pebbles, a T-grip above
      A(G.CYL, ...on(1.52), z, VE, 0, 0, -0.2, [0.032, 1.86, 0.032]); box(0.06, 0.07, 0.26, ...on(2.47), z, VE, 0, 0, -0.2);
      A(blade, ...on(0), z, { tag: 'veslo', col: '#e8c13a', bleed: '#b08d1a', jitter: 0.01, edge: 50 }, 0, 0, -0.2);
    } });
    for (const z of [62.75, 66.05]) box(0.08, 0.6, 0.08, 26.8, BEACH_Y + 1.86, z, { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], solid: false });      // (the shelf hangs from the rail)
    for (const [z, c] of [[63.2, '#d63b2c'], [64.0, '#f2c230'], [64.8, '#2f7fc8'], [65.6, '#d63b2c']]) {
      A(G.HEMI, 26.95, BEACH_Y + 1.6, z, { tag: 'kaciga', col: c, bleed: '#5a2a1a', hull: true }, 0, 0, 0, [0.28, 0.3, 0.33]);
      A(G.CYL16, 26.95, BEACH_Y + 1.63, z, { tag: 'kaciga', col: '#2b2f35', bleed: '#16181b', solid: false, ink: false }, 0, 0, 0, [0.305, 0.05, 0.355]);      // its rim, and the holes that let the water out
      for (const s of [-1, 0, 1]) A(G.ICO0, 26.95 - 0.235, BEACH_Y + 1.76, z + s * 0.13, { tag: 'kaciga', col: '#2b2f35', solid: false, ink: false, shadow: false }, 0, 0, 0.5, [0.03, 0.055, 0.035]);
      keep(0, () => {      // the strap for the chin hangs over the edge of the shelf, with its buckle
        A(small.hose([[0.11, 0.035, -0.2, 0.013], [0, 0.02, -0.19, 0.013], [-0.02, -0.08, -0.16, 0.013], [-0.02, -0.2, 0, 0.013], [-0.02, -0.08, 0.16, 0.013], [0, 0.02, 0.19, 0.013], [0.11, 0.035, 0.2, 0.013]], { n: 5 }), 26.585, BEACH_Y + 1.6, z, { tag: 'kaciga', col: '#2b2f35', solid: false, ink: false });
        box(0.03, 0.045, 0.06, 26.562, BEACH_Y + 1.4, z, { tag: 'kaciga', col: '#d8d4c8', bleed: '#8f9396', solid: false, jitter: 0.004 });
      });
    }
    for (const [z, c] of [[66.8, '#f07b22'], [67.6, '#f2c230'], [68.4, '#f07b22']]) {
      const PR = { tag: 'prsluk', col: c, bleed: '#a85212' }, STRAP = { tag: 'prsluk', col: '#2b2f35', bleed: '#16181b', solid: false, ink: false };
      box(0.24, 0.62, 0.6, 26.75, BEACH_Y + 1.46, z, PR); for (const s of [-1, 1]) box(0.2, 0.22, 0.16, 26.75, BEACH_Y + 1.87, z + s * 0.19, PR);
      for (const y of [1.3, 1.52]) { box(0.31, 0.06, 0.66, 26.75, BEACH_Y + y, z, STRAP); box(0.03, 0.09, 0.1, 26.58, BEACH_Y + y, z, { ...STRAP, col: '#d8d4c8' }); }
      box(0.05, 0.05, 0.5, 26.78, BEACH_Y + 1.97, z, { tag: 'props', col: '#8f9396', bleed: '#64686b', solid: false }); box(0.04, 0.2, 0.04, 26.78, BEACH_Y + 2.08, z, { tag: 'props', col: '#8f9396', bleed: '#64686b', solid: false });      // on a hanger
    }
  });
  b.object(() => {      // the pump ('pumpa') and a coil of rope ('konopac')
    keep(3, () => {      // the barrel on its foot plate, the rod drawn up by its handle, and a hose to blow through
      const DK = { tag: 'pumpa', col: '#2b2f35', bleed: '#16181b' };
      box(0.66, 0.06, 0.3, 19.4, BEACH_Y + 0.03, 64, DK); A(G.CYL12, 19.4, BEACH_Y + 0.42, 64, { tag: 'pumpa', col: '#c9302c', bleed: '#8e1d1a' }, 0, 0, 0, [0.16, 0.74, 0.16]);
      A(G.CYL12, 19.4, BEACH_Y + 0.82, 64, DK, 0, 0, 0, [0.18, 0.07, 0.18]); A(G.CYL, 19.4, BEACH_Y + 1.06, 64, { tag: 'pumpa', col: '#c3cad1', bleed: '#87909a' }, 0, 0, 0, [0.03, 0.46, 0.03]);
      A(G.CYL12, 19.4, BEACH_Y + 1.3, 64, DK, 0, Math.PI / 2, 0, [0.05, 0.66, 0.05]);
      A(small.hose([[0, 0.14, 0.12, 0.04], [0.04, 0.12, 0.34, 0.04], [0.3, 0.05, 0.62, 0.04], [0.72, 0.045, 0.5, 0.04], [0.92, 0.045, 0.12, 0.04], [0.74, 0.045, -0.26, 0.04], [0.4, 0.06, -0.4, 0.04]], { n: 7 }), 19.4, BEACH_Y, 64, { ...DK, col: '#4a4e55', hull: true, solid: false });
      A(G.CYL12, 19.73, BEACH_Y + 0.07, 63.57, { tag: 'pumpa', col: '#e8c13a', bleed: '#b08d1a', solid: false }, 1.1, Math.PI / 2, 0, [0.055, 0.16, 0.055]);
    });
    for (let i = 0; i < 3; i++) A(new THREE.TorusGeometry(0.45 - i * 0.06, 0.06, 5, 16), 19.4, BEACH_Y + 0.07 + i * 0.1, 68, { tag: 'konopac', col: '#d8c39a', bleed: '#a8925f' }, 0, Math.PI / 2, 0);
  });
  b.object(() => {      // a kayak ('kajak')
    A(G.SPHERE, 22.5, BEACH_Y + 0.25, 74, { tag: 'kajak', col: '#f2c230', bleed: '#c49412', hull: true }, 0.08, 0, 0, [0.42, 0.25, 1.9]);
    A(G.CYL16, 22.5, BEACH_Y + 0.48, 73.9, { tag: 'kajak', col: '#d8542c', bleed: '#9a3417', solid: false }, 0.08, 0, 0, [0.3, 0.1, 0.52]); A(G.CYL16, 22.5, BEACH_Y + 0.5, 73.9, { tag: 'kajak', col: '#2b2f35', bleed: '#16181b', solid: false, ink: false }, 0.08, 0, 0, [0.24, 0.12, 0.45]);      // the seat, with a red rim
    for (const s of [-1, 1]) A(G.CYL16, 22.5 + s * 1.05 * Math.sin(0.08), BEACH_Y + 0.25, 74 + s * 1.05 * Math.cos(0.08), { tag: 'kajak', col: '#d8542c', bleed: '#9a3417', solid: false, ink: false }, 0.08, Math.PI / 2, 0, [0.37, 0.16, 0.222]);
  });
  people.push({ kind: 'chat', x: 24.6, y: BEACH_Y + 0.04, z: 53.4, ry: -2.4, tag: 'passerby', top: '#2f7fc8' });      // (a guest, listening to the raft guide)
  // a raft going down the river with its crew
  {
    const g = new THREE.Group(); g.position.set(-3.5, 0.12, 64); scene.add(g);
    dynMesh(new THREE.TorusGeometry(1.6, 0.45, 8, 20), 'passerby', '#e0662a', '#a8441a', g, 0, 0.3, 0, [0.8, 1.45, 1], 1.1).rotation.x = Math.PI / 2;
    dynMesh(G.CYL16, 'passerby', '#4a4e55', '#2c2f33', g, 0, 0.0, 0, [1.25, 0.1, 2.2], 0);
    k.rock.push({ g, home: g.position.clone(), amp: 0.06, ph: 0.4 });
    people.push({ kind: 'visRower', x: -3.5, y: 0.2, z: 63.0, ry: 0, tag: 'passerby', paddle: 1 });
    people.push({ kind: 'visRower', x: -3.5, y: 0.2, z: 65.2, ry: 0, tag: 'passerby', paddle: -1 });
  }

  // ==================== THE RIVER BEACH (WEST) ====================
  b.object(() => {      // a striped towel ('peskir') on the pebbles
    box(0.9, 0.04, 1.9, -24, BEACH_Y + 0.02, 50, { tag: 'peskir', col: '#e4573a', bleed: '#f4ead6', pat: PAT.kilim, ps: 6 });
  });
  b.object(() => {      // the sunshade ('suncobran')
    A(G.CYL, -26.5, BEACH_Y + 1.2, 57, { tag: 'suncobran', col: '#e8e4da', bleed: '#bdb7aa' }, 0, 0, 0, [0.05, 2.4, 0.05]);
    A(G.CONE8, -26.5, BEACH_Y + 2.55, 57, { tag: 'suncobran', col: '#2f7fc8', bleed: '#f4f0e4', pat: PAT.kilim, ps: 4 }, 0, 0, 0, [1.5, 0.6, 1.5]);
  });
  A(G.SPHERE, -19.6, BEACH_Y + 0.26, 62, { tag: 'lopta', col: '#e9473b', bleed: '#f4f0e4', hull: true, pat: PAT.kilim, ps: 3 }, 0, 0, 0, 0.26);
  b.object(() => {      // a little tower of pebbles ('kamencic') a child has built
    for (const [y, r] of [[0.07, 0.24], [0.2, 0.2], [0.31, 0.16], [0.4, 0.12]]) A(G.SPHERE, -22.4, BEACH_Y + y, 67.4, { tag: 'kamencic', col: '#bdb5a6', bleed: '#8f887a', hull: true }, 0, 0, 0, [r, 0.07, r * 0.85]);
  });
  people.push({ kind: 'swimmer', x: -11, y: -0.08, z: 52, to: [-11, 62], speed: 0.8, trunks: true, tag: 'kupac' });
  b.object(() => {      // the ice-cream cart ('sladoled') at the top of the beach
    box(1.8, 0.9, 1.0, -35, TOWN_Y + 0.75, 48, { tag: 'props', col: '#f4f0e4', bleed: '#d0c9b8' });
    for (const s of [-1, 1]) A(G.CYL12, -35 + s * 0.7, TOWN_Y + 0.3, 48.55, { tag: 'props', col: '#2b2e32', bleed: '#16181a' }, 0, 0, Math.PI / 2, [0.3, 0.1, 0.3]);
    A(G.CYL, -35, TOWN_Y + 2.2, 48, { tag: 'props', col: '#e8e4da', bleed: '#bdb7aa' }, 0, 0, 0, [0.04, 2.0, 0.04]);
    A(G.CONE8, -35, TOWN_Y + 3.3, 48, { tag: 'props', col: '#f2a6b8', bleed: '#f4f0e4', pat: PAT.kilim, ps: 4 }, 0, 0, 0, [1.3, 0.5, 1.3]);
    for (const [ox, c] of [[-0.5, '#f4d8e0'], [0, '#7a4a2a'], [0.5, '#f2e6a0']]) {
      A(G.CONE8, -35 + ox, TOWN_Y + 1.35, 48.2, { tag: 'sladoled', col: '#d8a35a', bleed: '#a8742c' }, 0, Math.PI, 0, [0.1, 0.3, 0.1]);
      A(G.SPHERE, -35 + ox, TOWN_Y + 1.55, 48.2, { tag: 'sladoled', col: c, bleed: '#c8b4a0', hull: true }, 0, 0, 0, 0.13);
    }
  });

  // ==================== NATURE ====================
  for (const [hx, hz, rx, rz, sp, ph] of [[5, 14, 3, 2, 0.5, 0], [-4, 18, 2.4, 1.8, 0.65, 2], [9, 22, 2.2, 2.6, 0.45, 4]]) {
    const g = new THREE.Group(); g.position.set(hx, 0.1, hz); scene.add(g);
    moving('fish', {}, 'pastrmka', g, 2.2);
    k.fish.push({ g, home: V(hx, 0.1, hz), rx, rz, speed: sp, phase: ph });
  }
  // the willow ('vrba') leaning over the water, a kingfisher ('vodomar') on its branch
  k.tree(-21, TOWN_Y, 30, 1.15, 'willow', 'vrba', '#8fb050', '#64822f');
  box(6.2, 0.3, 0.3, -17.4, TOWN_Y + 2.2, 30, { tag: 'vrba', col: WOOD_D[0], bleed: WOOD_D[1] }, 0, 0, 0.08);
  {
    const g = new THREE.Group(); g.position.set(-15.2, TOWN_Y + 2.56, 30); scene.add(g);
    moving('kingfisher', {}, 'vodomar', g, 1.3);
    k.birds.push({ g, ry: Math.PI / 2, phase: 0.6 });
  }
  // the heron ('caplja') in the shallows by the rafters' beach
  people.push({ kind: 'heron', tag: 'caplja', x: 14.0, y: 0.06, z: 46.5, ry: -1.2 });
  // the rapid ('brzak'): two ledges, rocks and white water downstream; an otter ('vidra') on the flat rock
  b.object(() => {
    const ROCKS = [[-9, 94, 1.4], [-4, 98, 1.1], [2, 95, 1.3], [6, 103, 1.2], [-6, 106, 1.5], [12.4, 98, 1.0], [-12.6, 101, 1.2]], RO = { tag: 'brzak', col: '#a9a397', bleed: '#7d776c', hull: true };
    for (const [rx, rz, r] of ROCKS) A(G.ICO0, rx, levelAt(rx, rz) + 0.1, rz, RO, rr(0, 6), 0, 0, [r, r * 0.55, r * 0.9]);
    const DOME = new THREE.SphereGeometry(1, 11, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.25, 0), DROP = new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.25, 0);      // (half a ball, a little under water)
    const FOAM = { tag: 'brzak', col: '#eef7f7', bleed: '#7fb8c6', hatch: 0.3, ink: false, solid: false, shadow: false };      // (no black outline: with one the bubbles look like pebbles)
    for (let i = 0; i < 14; i++) { const x = rr(-13, 13), z = rr(92, 110), turn = rr(0, 3), w = rr(1.0, 2.2), d = rr(0.7, 1.4); if (i % 2) A(DOME, x, levelAt(x, z) + 0.02, z, { ...FOAM, sway: 10.12 }, turn, 0, 0, [w * 0.34, 0.27, d * 0.34]); }      // white caps here and there
    for (const [rx, rz, r] of [...ROCKS, [9, 100, 1.9]]) {      // the water heaps up before every rock and trails away on both sides behind it
      const y = levelAt(rx, rz) + 0.02;
      for (const [a, q] of [[-0.95, 0.4], [0, 0.52], [0.9, 0.42]]) A(DOME, rx + Math.sin(a) * r, y, rz - Math.cos(a) * r * 0.95, { ...FOAM, sway: 10.1 }, -a, 0, 0, [q * r * 1.1, q * 0.66, q * r * 0.66]);
      for (const s of [-1, 1]) for (const [u, q] of [[0.1, 0.3], [0.75, 0.22]]) A(DROP, rx + s * r * (1.05 + u * 0.22), y, rz + r * u * 1.3, { ...FOAM, sway: 10.1 }, s * 0.3, 0, 0, [q * 0.85, q * 0.6, q * 1.7]);
    }
    A(tableGeo(), 9, 0.15, 100, RO, 0.3, 0, 0, [1.8, 1.7, 1.5]);
    keep(0, () => {
      const more = [[-11.4, 95.2, 0.8], [-1.2, 97.0, 0.75], [5.2, 97.4, 0.9], [14.2, 95.4, 0.8], [-9.6, 104.6, 0.85], [-1.6, 104.4, 0.95], [3.4, 106.6, 0.8], [11.6, 105.8, 1.05], [-14.2, 106.4, 0.8]], WHITE_W = { tag: 'brzak', col: '#f4fbfb', bleed: '#9fd3d6', hatch: 0, ink: false, solid: false, shadow: false };
      more.forEach(([x, z, r], i) => A(G.ICO0, x, levelAt(x, z) + 0.06, z, RO, i * 1.3, 0, 0, [r, r * 0.6, r * 0.85]));      // smaller ones at the ledges
      LEDGE.forEach((line, i) => A(spillGeo(line, LEVEL[i], LEVEL[i + 1]), 0, 0, 0, { ...WHITE_W, pat: PAT.fall, ps: 1 }));
      // at the foot of each fall the water boils, and far below every rock and ledge it still runs white
      A(heapsGeo(LEDGE.flatMap((line, i) => Array.from({ length: 120 }, (_, n) => { const x = -15.7 + 31.4 * (n + rough(n, i)) / 120; return [x, LEVEL[i + 1] + 0.02, line(x) + 0.55 + 1.0 * rough(n, 5 + i) ** 1.6, 0.09 + 0.17 * rough(n, 7 + i) ** 1.5]; }))), 0, 0, 0, { ...FOAM, sway: 10.09 });
      A(streaksGeo([
        ...[...ROCKS, ...more, [9, 100, 2.4]].flatMap(([x, z, r], i) => [-1, 1].flatMap((s) => [[x + s * r * 0.95, z - r * 0.1, 3 + 2.6 * rough(i, s + 3), 0.1 + 0.05 * r, -s * r * 0.1], [x + s * r * 0.55, z + r * 0.8, 2.2 + 2.8 * rough(i, s + 6), 0.1, -s * r * 0.05], [x + s * r * 0.2, z + r * 1.1, 1.4 + 1.6 * rough(i, s + 9), 0.1, 0]])),
        ...LEDGE.flatMap((line, i) => Array.from({ length: 74 }, (_, n) => { const x = -15.4 + 30.8 * (n + rough(n, 11 + i)) / 74; return [x, line(x) + 0.9 + 4.6 * rough(n, 13 + i) ** 1.7, 1.2 + 3.4 * rough(n, 15 + i), 0.06 + 0.12 * rough(n, 17 + i), 0.12 * (rough(n, 19 + i) - 0.5)]; })),
        ...Array.from({ length: 34 }, (_, n) => { const x = -15.2 + 30.4 * (n + rough(n, 21)) / 34, l = 1.4 + 2.6 * rough(n, 22); return [x, LEDGE[0](x) - 0.7 - l - 2.5 * rough(n, 24), l, 0.06 + 0.07 * rough(n, 23), 0]; }),      // (it runs faster already above the first)
      ].filter(([x, z, l]) => levelAt(x, z) === levelAt(x, z + l))), 0, 0, 0, { ...WHITE_W, air: true });      // (air: so wide a piece would count as land, and the bird would stand on it)
    });
  });
  people.push({ kind: 'otter', tag: 'vidra', x: 9.5, y: 1.0, z: 100.2, ry: -0.8 });
  // the meadow ('livada') above the east bank, its beehives ('kosnica') and butterflies ('leptir')
  b.object(() => {
    const rim = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 20 * Math.PI, c = Math.cos(a), n = Math.sin(a), r = (1 + 0.03 * Math.sin(a * 5 + 1) + 0.015 * Math.sin(a * 9)) / (c ** 4 + n ** 4) ** 0.25; rim[i ? 'lineTo' : 'moveTo'](c * r * 26.6, n * r * 17.8); }      // (a soft edge, as mown)
    A(new THREE.ExtrudeGeometry(rim, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2), 76, TOWN_Y - 0.1, -76, { tag: 'livada', col: '#9cbf58', bleed: '#6e9332', pat: PAT.grass });
    for (let i = 0; i < 60; i++) A(G.SPHERE, rr(54, 98), TOWN_Y + 0.28, rr(-90, -62), { tag: 'livada', col: ['#f2e04a', '#f4f0e4', '#c868c8', '#e85a4a'][i % 4], bleed: '#a8a058', solid: false, ink: false }, 0, 0, 0, [0.16, 0.08, 0.16]);
  });
  b.object(() => {
    keep(9, () => { for (const [ox, c] of [[0, '#3f88c8'], [1.4, '#f2c230'], [2.8, '#d8573a']]) {      // boxes on top of each other under a flat tin lid (with a pointed roof they were little houses), and a board where the bees land
      const KO = { tag: 'kosnica', col: c, bleed: '#5a4a3a' };
      box(0.9, 0.46, 0.8, 56 + ox, TOWN_Y + 0.43, -65, KO); box(0.86, 0.03, 0.76, 56 + ox, TOWN_Y + 0.675, -65, { ...KO, col: '#4a3a28', solid: false }); box(0.9, 0.36, 0.8, 56 + ox, TOWN_Y + 0.87, -65, KO);
      box(1.02, 0.09, 0.92, 56 + ox, TOWN_Y + 1.095, -65, { tag: 'kosnica', col: '#c3cad1', bleed: '#87909a' });
      box(0.4, 0.08, 0.06, 56 + ox, TOWN_Y + 0.35, -64.58, { tag: 'kosnica', col: '#2b2622', solid: false }); box(0.56, 0.04, 0.24, 56 + ox, TOWN_Y + 0.27, -64.5, { tag: 'kosnica', col: WOOD_W[0], bleed: WOOD_W[1] }, 0, 0.25);
      box(0.24, 0.05, 0.05, 56 + ox, TOWN_Y + 0.9, -64.59, { tag: 'kosnica', col: '#4a3a28', solid: false });
    } });
  });
  for (let i = 0; i < 5; i++) {      // the bees that say what the boxes are ('pcele': no word's own)
    const g = new THREE.Group(); g.position.set(56 + i * 0.7, TOWN_Y + 1.5, -64.2); scene.add(g);
    k.flyers.push({ g, wings: winging('bee', {}, 'pcele', g, 1.5), c: V(56.2 + i * 0.6, TOWN_Y + 1.2 + (i % 3) * 0.22, -64.1), rx: 0.5 + (i % 3) * 0.25, rz: 0.35 + (i % 2) * 0.2, ry: 0.16, speed: 0.9 + i * 0.13, phase: i * 1.7, flap: 40 });
  }
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); scene.add(g);
    const col = ['#f2a63a', '#f4f0e4', '#6aa6e8', '#f2e04a'][i];
    const wings = butterfly({ col, bleed: ['#c8741e', '#b9c6d2', '#3c6fae', '#c8a022'][i] }, 'leptir', g, 0.42);
    k.flyers.push({ g, wings, c: V(72 + i * 3, TOWN_Y + 1.6, -76 + (i % 2) * 4), rx: 2.5 + i * 0.5, rz: 2.0 + i * 0.4, ry: 0.5, speed: 0.6 + i * 0.1, phase: i * 1.9, flap: 22 });
  }

  // ==================== PRENJ ('planina', 'snijeg') AND THE BUNKER HILL ====================
  const PC = [-120, -2.5, 120];
  prenjGeo().forEach((g, i) => A(g, ...PC, [{ tag: 'planina', col: '#9aa872', bleed: '#6f7f4a', pat: PAT.grass, edge: 40 }, { tag: 'planina', col: '#b0aca0', bleed: '#7f7c76', edge: 40 }, { tag: 'snijeg', col: '#f7f9fc', bleed: '#b9cbe0', edge: 40 }][i]));
  for (let i = 0; i < 4; i++) rr(0, 3);      // (the houses below keep their places)
  k.hills([[-200, 40, 60, 60, 60], [-60, 200, 70, 50, 60], [-190, -60, 60, 50, 70]], ['#a8a68c', '#7c7a62']);
  k.hills([[180, -40, 70, 40, 80], [150, 120, 70, 36, 60], [40, -200, 90, 40, 60], [190, 60, 50, 30, 60]], ['#8fa45a', '#68783a']);
  // the bunker hill, the ordinary house at its foot ('bunker'), and beside it the concrete front of the way in
  A(G.HEMI, -60, -2.5, -100, { tag: 'hills', col: '#8fa45a', bleed: '#68783a', pat: PAT.grass, hull: true }, 0, 0, 0, [46, 26, 34]);
  house({ x: -60, y: TOWN_Y, z: -62, w: 8, d: 6, h: 3.2, tag: 'bunker', roof: 'tile', walls: ['#ece6d8', '#cbc3b1'] });
  keep(2, () => b.object(() => {      // (beside the back of the house, where one can see it: a concrete front in a heap of earth, a steel door with a wheel, the sign of the atom above)
    const BX = -50.6, BZ = -67.5, CO = { tag: 'bunker', col: '#b8b6ae', bleed: '#8e8c84', orb: 'bunker' }, ST = { tag: 'bunker', col: '#5f6a63', bleed: '#3f4842' }, IR = { tag: 'bunker', col: '#c3cad1', bleed: '#6c737c', solid: false }, BL = { tag: 'bunker', col: '#23262b', solid: false };
    A(G.HEMI, BX, 0.5, -72.9, { tag: 'bunker', col: '#8fa45a', bleed: '#68783a', pat: PAT.grass, hull: true }, 0, 0, 0, [9, 10.5, 5.6]);
    A(portalGeo(7, 6, 3.6, 2.2, 1.6, 3.2), BX, TOWN_Y - 0.4, BZ, CO); box(7.5, 0.4, 3.5, BX, TOWN_Y + 5.75, BZ, CO);
    box(3.5, 3.9, 0.3, BX, TOWN_Y + 1.5, BZ + 0.6, ST);
    box(0.08, 3.4, 0.06, BX, TOWN_Y + 1.7, BZ + 0.77, BL); for (const y of [0.5, 2.6]) box(3.3, 0.16, 0.06, BX, TOWN_Y + y, BZ + 0.78, IR);
    A(new THREE.TorusGeometry(0.46, 0.06, 6, 18), BX, TOWN_Y + 1.55, BZ + 0.95, IR); A(G.CYL, BX, TOWN_Y + 1.55, BZ + 0.86, IR, 0, Math.PI / 2, 0, [0.09, 0.24, 0.09]);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) box(0.92, 0.05, 0.04, BX, TOWN_Y + 1.55, BZ + 0.95, IR, 0, 0, a);
    A(G.CYL16, BX, TOWN_Y + 4.5, BZ + 1.63, { tag: 'bunker', col: '#f2c230', bleed: '#b08d1a', solid: false }, 0, Math.PI / 2, 0, [0.72, 0.08, 0.72]);
    for (let i = 0; i < 3; i++) A(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 6, 1, false, i * Math.PI * 2 / 3 - Math.PI / 6, Math.PI / 3), BX, TOWN_Y + 4.5, BZ + 1.67, { ...BL, ink: false }, 0, Math.PI / 2);
    A(G.CYL12, BX, TOWN_Y + 4.5, BZ + 1.68, { ...BL, col: '#f2c230', ink: false }, 0, Math.PI / 2, 0, [0.19, 0.06, 0.19]); A(G.CYL12, BX, TOWN_Y + 4.5, BZ + 1.7, { ...BL, ink: false }, 0, Math.PI / 2, 0, [0.12, 0.06, 0.12]);
  }));
  box(10, 0.1, 6, -60, TOWN_Y + 0.05, -66, { tag: 'town', col: '#d6cfbf', bleed: '#aea795', pat: PAT.cobble, ps: 0.9 });
  keep(0, () => box(8, 0.1, 8, -51, TOWN_Y + 0.05, -62, { tag: 'town', col: '#d6cfbf', bleed: '#aea795', pat: PAT.cobble, ps: 0.9 }));

  // ==================== HOUSES, TREES, PEOPLE ====================
  // no two neighbours alike: the plaster, the tiles, a hipped or a gabled roof, and a chimney
  const PLASTER = [PAL.WHITE, ['#efdcae', '#cbb27c'], ['#f1ebdd', '#d2c8b4'], ['#efd3c0', '#cba68e'], PAL.WHITE, ['#dfe3cf', '#b7bd9f'], ['#f3e3ba', '#d1bb85']], TILES = [PAL.TILE, ['#a5472e', '#79331f'], ['#c56a40', '#97472b'], ['#9a5440', '#6d382a']];
  let nth = 0;
  const home = (x, z, w, d, h, ry, floors) => {
    const i = nth++, c = Math.cos(ry), s = Math.sin(ry), ox = i % 2 ? 1.4 : -1.4;
    house({ x, y: TOWN_Y, z, w, d, h, ry, floors, walls: PLASTER[i % 7], roof: 'tile', roofCol: TILES[(i * 3 + (i >> 2)) % 4], gable: i % 5 === 3 });
    box(0.7, 2, 0.7, x + ox * c - 0.5 * s, TOWN_Y + 1.2 + h * floors + 2.1, z - ox * s - 0.5 * c, { tag: 'town', col: PAL.STONE[0], bleed: PAL.STONE[1], hull: true }, ry);
  };
  for (const [x, z, w, d, h, ry, fl] of [
    [-72, -8, 7, 5.6, 3.1, Math.PI / 2, 1], [-76, 20, 7.4, 5.8, 3.0, Math.PI / 2, 2], [-60, 40, 7, 5.6, 3.1, 0, 1], [-48, 58, 6.6, 5.4, 3.0, 0.2, 1],
    [-70, 70, 7, 5.6, 3.0, -0.1, 2], [-44, -44, 7, 5.6, 3.1, 0, 1], [-82, -34, 7.2, 5.8, 3.0, 0.1, 1],
    [62, -42, 7, 5.6, 3.1, -Math.PI / 2, 2], [64, 6, 7.4, 5.8, 3.0, -Math.PI / 2, 1], [58, 28, 7, 5.6, 3.1, -Math.PI / 2, 2], [72, 54, 6.8, 5.6, 3.0, 0, 1], [54, 92, 7, 5.6, 3.0, 0, 1],
  ]) home(x, z, w, d, h, ry, fl);
  // more of the town on both banks, clear of the landmarks
  {
    const keep = [[-64, -40, -48, -19], [-53, -39, 11, 24], [-62, -53, -1, 9], [-36, -28, -17, -7], [-72, -46, -100, -55], [-38, -20, 44, 52], [42, 53, -27, -9], [52, 100, -92, -60], [-32, -16, -4, 4], [-180, -60, 62, 180], [78, 230, 58, 182]];
    const placed = [[-72, -8], [-76, 20], [-60, 40], [-48, 58], [-70, 70], [-44, -44], [-82, -34], [62, -42], [64, 6], [58, 28], [72, 54], [54, 92], [-86, 4], [84, -20], [-84, 50], [90, -60]];
    const free = (x, z) => !keep.some(([x0, x1, z0, z1]) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5) && placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 10);
    for (const [x0, x1, s] of [[-98, -64, -1], [60, 100, 1]]) for (let x = x0; x <= x1; x += 12) for (let z = -54; z <= 104; z += 11) {
      const hx = x + rr(-2, 2), hz = z + rr(-2, 2);
      if (!free(hx, hz) || R() < 0.2) continue;
      placed.push([hx, hz]);
      home(hx, hz, rr(6.2, 7.6), rr(5.0, 6.0), rr(2.8, 3.2), (s < 0 ? Math.PI / 2 : -Math.PI / 2) + rr(-0.15, 0.15), R() < 0.4 ? 2 : 1);
    }
  }
  for (const [x, z, s, kind, c1, c2] of [
    [-33, 74, 1.1, 'willow', '#8fb050', '#64822f'], [20.5, 88, 1.1, 'willow', '#8fb050', '#64822f'], [-21, -40, 1.2, 'poplar', '#7aa045', '#52702a'],
    [22, -40, 1.2, 'poplar', '#7aa045', '#52702a'], [-40, 66, 1.0, 'round', '#7aa045', '#52702a'], [44, 70, 1.1, 'round', '#86a84a', '#5c7830'],
    [-86, 4, 1.2, 'pine', '#3f6438', '#273f22'], [84, -20, 1.2, 'pine', '#3f6438', '#273f22'],
    [-36, -60, 1.0, 'round', '#7aa045', '#52702a'], [90, -60, 1.0, 'round', '#7aa045', '#52702a'], [-84, 50, 1.1, 'poplar', '#7aa045', '#52702a'],
  ]) tree(x, TOWN_Y, z, s, kind, 'riverbank', c1, c2);
  people.push({ kind: 'walk', x: -12, y: BRIDGE_Y + 0.34, z: -0.6, to: [12, -0.6], speed: 0.9, tag: 'passerby', woman: true, scarfChoice: 'no' });
  people.push({ kind: 'walk', x: 12, y: BRIDGE_Y + 0.34, z: 0.8, to: [-12, 0.8], speed: 0.8, tag: 'passerby' });
  people.push({ kind: 'chat', x: -36.4, y: TOWN_Y + 0.04, z: 16.2, ry: 1.2, tag: 'passerby' });
  people.push({ kind: 'chat', x: -35.4, y: TOWN_Y + 0.04, z: 17.2, ry: -2.2, tag: 'passerby', woman: true, scarfChoice: 'yes' });

  // (the last ones in the list: everybody before them keeps the clothes he had)
  people.push({ kind: 'visRower', x: 20.92, y: BEACH_Y + 0.26, z: 48.6, ry: 0.1, tag: 'skiper', paddle: -1, helmetTag: 'skiper', helmetCol: '#d63b2c', helmetBleed: '#8e1d1a', topTag: 'skiper', topCol: '#f2c230', topBleed: '#b08d1a', padded: true });      // the raft guide ('skiper') at the back of his raft
  for (const [x, z, ry] of [[-25.5, -13.2, 0], [-26.75, -12, Math.PI / 2]]) people.push({ kind: 'drink', x, y: TOWN_Y, z, ry, tag: 'terasa', woman: ry > 0, scarfChoice: 'no' });
  const cap = new THREE.Group(), signal = new THREE.Group();      // the station master's red cap and the disc he lifts (konjic.js puts them on: his own cap is dark blue)
  for (const g of [cap, signal]) g.position.set(TX + 3.6, TOWN_Y + 2.4, -6.2);
  dynMesh(G.CYL12, 'otpravnik', '#d0302a', '#8e1d1a', cap, 0, 0.142, 0, [0.157, 0.09, 0.162], 0.5); dynMesh(G.CYL16, 'otpravnik', '#d0302a', '#8e1d1a', cap, 0, 0.2, 0.01, [0.2, 0.036, 0.2], 0.5);
  dynMesh(G.BOX, 'otpravnik', '#1d2126', '#0e1013', cap, 0, 0.108, 0.17, [0.25, 0.022, 0.14], 0.4).rotation.x = 0.2; dynMesh(G.SPHERE, 'otpravnik', '#e8c13a', '#a07d1c', cap, 0, 0.15, 0.16, 0.026, 0);
  dynMesh(G.CYL, 'otpravnik', '#8f6438', '#5f4122', signal, 0, 0, 0.1, [0.016, 0.42, 0.016], 0.4).rotation.x = Math.PI / 2;
  dynMesh(G.CYL16, 'otpravnik', '#f6f2e8', '#cfc8b6', signal, 0, 0, 0.44, [0.17, 0.02, 0.17], 0.5); dynMesh(G.CYL16, 'otpravnik', '#2f9a52', '#1c6a34', signal, 0, 0, 0.44, [0.12, 0.03, 0.12], 0);
  for (const g of [cap, signal]) g.position.set(0, 0, 0); signal.rotation.set(0.8, 0, 0.9);      // (upright, its face to one who comes along the platform)

  // ==================== THE ORBS ====================
  orb('cuprija', [0, 4, 0], 36, 'combo', BRIDGE_Y + 0.4, {
    stage: 0, at: V(-6, BRIDGE_Y + 2.4, 0), near: { p: [-6, BRIDGE_Y + 0.3, 0], r: 3.0 }, also: ['svod', 'stub'],
    view: { from: [-22, 9, 24], to: [22, 9, 24], look: [0, 3.5, 0] },
    wideView: { from: [-36, 18, 44], to: [36, 18, 44], look: [0, 4, 0], lookTo: [0, 4, 0] },
  });
  orb('svod', [-8.4, 3.4, 2.2], 6, 'close', 0.6, { at: V(-8.4, 2.2, 6.2), swim: { p: [-8.4, 0, 6.2], r: 2.4 }, view: { from: [-14, 2.6, 12], to: [-3, 2.6, 12], look: [-8.4, 3.4, 2] } });
  orb('stub', [5.6, 2.0, -2.6], 4, 'close', 0.6, { at: V(5.6, 2.2, -6.4), swim: { p: [5.6, 0, -6.4], r: 2.4 }, view: { from: [12, 3, -14], to: [-1, 3, -14], look: [5.6, 2.2, -2.4] } });
  orb('rijeka', [0, 0, -40], 40, 'wide', 0.5, { at: V(0, 2.4, -30), swim: { p: [0, 0, -30], r: 6 }, view: { from: [-12, 8, -10], to: [12, 8, -10], look: [0, 0, -50] }, wideView: { from: [-30, 30, 20], to: [30, 30, 20], look: [0, 0, -40], lookTo: [0, 0, -40] } });
  orb('brzak', [0, 0.3, 100], 18, 'close', 0.5, { also: ['rijeka'], at: V(-4, 2.4, 87), swim: { p: [-4, 0, 87], r: 3.5 }, view: { from: [-9, 4.2, 117], to: [-6, 4.0, 117], look: [0, -0.4, 99] } });      // (from below the ledges: one sees the water fall)
  orb('pastrmka', [5, 0.1, 14], 3.5, 'close', 0.8, { at: V(5, 2.2, 18), swim: { p: [5, 0, 18], r: 3.5 }, view: { from: [8.4, 1.5, 15.2], to: [8.2, 1.3, 13.2], look: [5, 0.2, 14] } });      // (one of them from its side, whole from the first second)

  orb('gumenjak', [21, BEACH_Y + 0.5, 49.5], 7, 'close', BEACH_Y + 1.6, { view: { from: [12.2, BEACH_Y + 4.8, 63], to: [13.6, BEACH_Y + 3.9, 60.8], look: [21.7, BEACH_Y + 0.5, 54.5] } });      // (both rafts whole)
  orb('veslo', [26.4, BEACH_Y + 1.2, 61], 2.6, 'close', BEACH_Y + 2.6, { at: V(25.6, BEACH_Y + 2.4, 60.4), near: { p: [25.6, BEACH_Y, 60.4], r: 0.9 }, view: { from: [21.9, BEACH_Y + 2.25, 64.2], to: [22.6, BEACH_Y + 1.95, 63.4], look: [26.4, BEACH_Y + 1.25, 61] } });
  orb('kaciga', [26.95, BEACH_Y + 1.7, 64.4], 2.4, 'close', BEACH_Y + 2.8, { at: V(25.4, BEACH_Y + 2.6, 64.2), near: { p: [25.4, BEACH_Y, 64.2], r: 0.9 }, view: { from: [22.9, BEACH_Y + 2.7, 62.3], to: [23.9, BEACH_Y + 2.3, 63.2], look: [26.95, BEACH_Y + 1.62, 64.4] } });      // (close: the shelf with the four helmets)
  orb('prsluk', [26.75, BEACH_Y + 1.5, 67.6], 2.0, 'close', BEACH_Y + 2.6, { at: V(25.4, BEACH_Y + 2.4, 67.8), near: { p: [25.4, BEACH_Y, 67.8], r: 0.9 }, view: { from: [22.9, BEACH_Y + 2.4, 69.6], to: [23.9, BEACH_Y + 2.0, 68.8], look: [26.75, BEACH_Y + 1.5, 67.6] } });
  orb('pumpa', [19.5, BEACH_Y + 0.65, 64], 1.8, 'close', BEACH_Y + 1.6, { at: V(18.2, BEACH_Y + 1.8, 64), near: { p: [18.2, BEACH_Y, 64], r: 0.8 }, view: { from: [16.4, BEACH_Y + 2.25, 66.9], to: [16.8, BEACH_Y + 2.0, 66.3], look: [19.6, BEACH_Y + 0.65, 64] } });
  orb('konopac', [19.4, BEACH_Y + 0.15, 68], 1.4, 'close', BEACH_Y + 0.8, { at: V(18.2, BEACH_Y + 1.6, 68.8), near: { p: [18.2, BEACH_Y, 68.8], r: 0.8 }, view: { from: [21.3, BEACH_Y + 1.7, 70.2], to: [20.7, BEACH_Y + 1.3, 69.8], look: [19.3, BEACH_Y + 0.16, 68.1] } });
  orb('kajak', [22.5, BEACH_Y + 0.3, 74], 4, 'close', BEACH_Y + 0.8, { view: { from: [18.9, BEACH_Y + 3.0, 78.4], to: [19.7, BEACH_Y + 2.2, 77.2], look: [22.4, BEACH_Y + 0.25, 73.9] } });
  orb('skiper', [20.9, BEACH_Y + 1.1, 48.7], 2.8, 'close', BEACH_Y + 2.2, { at: V(24.0, BEACH_Y + 2.2, 48.0), near: { p: [24.0, BEACH_Y, 48.0], r: 0.9 }, also: ['gumenjak'], view: { from: [15.2, BEACH_Y + 2.0, 54.8], to: [15.8, BEACH_Y + 1.8, 54.0], look: [20.9, BEACH_Y + 1.15, 49.0] } });      // (in the raft that he steers)

  orb('radionica', [-56, TOWN_Y + 2.4, -28], 13, 'combo', TOWN_Y + 5.2, { also: ['tezga', 'rezbar', 'dlijeto', 'sanduk', 'sofra', 'stolica', 'sara'], view: { from: [-36.5, 6.6, -24], to: [-37.5, 5.8, -26.5], look: [-56, 3.9, -28] } });      // (straight in at the open side, with what is made there)
  orb('rezbar', [-59.6, TOWN_Y + 1.35, -28], 2.4, 'close', TOWN_Y + 2.2, { at: V(-57.6, TOWN_Y + 2.2, -27.0), near: { p: [-57.6, TOWN_Y, -27.0], r: 1.5 }, view: { from: [-61.4, TOWN_Y + 2.65, -31.8], to: [-61.55, TOWN_Y + 2.45, -31.2], look: [-59.9, TOWN_Y + 1.25, -28] } });      // (from the front, over his bench)
  orb('dlijeto', [-60.5, TOWN_Y + 0.95, -29.2], 1.4, 'close', TOWN_Y + 1.6, { at: V(-60.86, TOWN_Y + 2.0, -29.4), near: { p: [-60.86, TOWN_Y + 0.9, -29.4], r: 0.9 }, view: { from: [-58.7, TOWN_Y + 2.1, -30.4], to: [-58.9, TOWN_Y + 1.9, -28.7], look: [-60.4, TOWN_Y + 1.01, -29.2] } });      // (the bird stands behind the chisels, at the wall)
  orb('kasika', [-60.5, TOWN_Y + 1.35, -26.6], 1.2, 'close', TOWN_Y + 1.8, { at: V(-60.5, TOWN_Y + 2.2, -27.0), near: { p: [-60.5, TOWN_Y + 0.9, -27.0], r: 0.8 }, view: { from: [-58.4, TOWN_Y + 1.8, -27.8], to: [-58.4, TOWN_Y + 1.8, -25.4], look: [-60.5, TOWN_Y + 1.3, -26.6] } });
  orb('strugotina', [-58.6, TOWN_Y + 0.1, -31.3], 1.8, 'close', TOWN_Y + 0.6, { at: V(-57.4, TOWN_Y + 1.8, -31.6), near: { p: [-57.4, TOWN_Y, -31.6], r: 1.4 }, view: { from: [-61.6, TOWN_Y + 2.1, -33.8], to: [-60.7, TOWN_Y + 1.5, -33.1], look: [-58.5, TOWN_Y + 0.08, -31.3] } });      // (the bird stands behind them)
  orb('sanduk', [-55, TOWN_Y + 0.5, -32.4], 2.2, 'close', TOWN_Y + 1.1, { view: { from: [-52.2, TOWN_Y + 2.4, -28.9], to: [-52.8, TOWN_Y + 2.1, -28.9], look: [-55, TOWN_Y + 0.55, -32.3] } });
  orb('sofra', [-53.2, TOWN_Y + 0.38, -24.6], 2.0, 'close', TOWN_Y + 0.9, { view: { from: [-51.0, TOWN_Y + 1.6, -26.2], to: [-51.0, TOWN_Y + 1.6, -23.6], look: [-53.2, TOWN_Y + 0.4, -24.6] } });
  orb('stolica', [-55.8, TOWN_Y + 1.2, -24.4], 1.8, 'close', TOWN_Y + 1.0, { at: V(-55.7, TOWN_Y + 2.1, -25.4), near: { p: [-55.7, TOWN_Y, -25.8], r: 1.3 }, view: { from: [-52.0, TOWN_Y + 2.1, -22.5], to: [-52.3, TOWN_Y + 1.95, -22.7], look: [-55.8, TOWN_Y + 0.85, -24.3] } });      // (from in front of it, its back whole)
  orb('sara', [-61.7, TOWN_Y + 2.6, -24.6], 1.8, 'close', TOWN_Y + 3.0, { at: V(-60.6, TOWN_Y + 1.8, -23.6), near: { p: [-60.2, TOWN_Y, -23.8], r: 1.5 }, view: { from: [-57.6, TOWN_Y + 2.4, -25.6], to: [-57.6, TOWN_Y + 2.4, -23.4], look: [-61.7, TOWN_Y + 2.6, -24.6] } });
  orb('orah', [-56, TOWN_Y + 0.6, -36.6], 3.4, 'close', TOWN_Y + 1.2, { view: { from: [-51.9, TOWN_Y + 2.8, -41.6], to: [-52.9, TOWN_Y + 1.9, -40.2], look: [-56, TOWN_Y + 0.5, -36.6] } });

  orb('dzamija', [-46, TOWN_Y + 4, 18], 12, 'wide', TOWN_Y + 11, { also: ['munara'], wideView: { from: [2, 21, -16], to: [1, 19.5, -12], look: [-42.5, 12.2, 21] } });      // (with its minaret, or it is a house like any other)
  orb('munara', [-38.6, TOWN_Y + 12, 25.4], 6, 'close', TOWN_Y + 24.6, { at: V(-36.6, TOWN_Y + 16.4, 25.4), near: { p: [-37.3, TOWN_Y + 14.375, 25.4], r: 0.6 }, view: { from: [-11, TOWN_Y + 12, 64], to: [-15, TOWN_Y + 11, 58], look: [-38.4, TOWN_Y + 12, 25.4] } });      // (the whole of it, from the river)
  orb('cesma', [-38.2, TOWN_Y + 1.2, 11.5], 2.4, 'close', TOWN_Y + 2.6, { at: V(-36.6, TOWN_Y + 2.2, 11.5), near: { p: [-36.6, TOWN_Y, 11.5], r: 0.9 },
    view: { from: [-33.4, TOWN_Y + 2.6, 14.6], to: [-33.9, TOWN_Y + 2.5, 15.2], look: [-38.0, TOWN_Y + 1.05, 11.5] } });      // (from the side: one sees the pipe come out of the wall)
  orb('lipa', [-28, TOWN_Y + 5.6, 30], 7, 'close', TOWN_Y + 8.0, { view: { from: [-41, TOWN_Y + 10, 46], to: [-38.6, TOWN_Y + 8.4, 42.6], look: [-28, TOWN_Y + 5, 30] } });      // (from the side where the willow does not stand before it)
  orb('klupa', [-28, TOWN_Y + 0.6, 25.7], 2.6, 'close', TOWN_Y + 1.0, { view: { from: [-25.2, TOWN_Y + 2.1, 22.2], to: [-26.0, TOWN_Y + 1.7, 22.8], look: [-28, TOWN_Y + 0.62, 25.7] } });
  orb('pekara', [-58, TOWN_Y + 3, 4], 9, 'close', TOWN_Y + 7.2, { also: ['burek'], view: { from: [-42, 7.6, 11], to: [-43.6, 6.6, 9.6], look: [-55.8, 4.4, 4] } });
  orb('burek', [-53.4, TOWN_Y + 1.0, 4], 1.8, 'close', TOWN_Y + 1.8, { at: V(-52.2, TOWN_Y + 2.0, 4), near: { p: [-52.2, TOWN_Y, 4], r: 0.9 }, view: { from: [-50.4, TOWN_Y + 2.4, 5.6], to: [-51.2, TOWN_Y + 2.05, 5.0], look: [-53.4, TOWN_Y + 1.0, 4] } });
  orb('kafana', [-32, TOWN_Y + 2.4, -12], 8, 'close', TOWN_Y + 7.0, { also: ['kahva', 'terasa'], view: { from: [-13, 8, -3.5], to: [-15, 7, -4.6], look: [-27.6, 3.9, -12.4] } });
  orb('kahva', [-25.5, TOWN_Y + 0.95, -12], 1.4, 'close', TOWN_Y + 1.6, { at: V(-24.0, TOWN_Y + 2.0, -12), near: { p: [-24.0, TOWN_Y, -12], r: 0.9 }, view: { from: [-25.0, TOWN_Y + 2.1, -9.7], to: [-24.9, TOWN_Y + 1.75, -10.2], look: [-25.55, TOWN_Y + 0.95, -12] } });      // (from the side: from above a pot is only a circle)

  orb('stanica', [48, TOWN_Y + 4, -18], 14, 'close', TOWN_Y + 10.4, { also: ['pruga', 'lokomotiva', 'vagon'] });      // (with the train before it)
  orb('peron', [TX + 4.2, TOWN_Y + 0.6, -28.5], 6, 'close', TOWN_Y + 1.2, { at: V(TX + 4.6, TOWN_Y + 2.6, -29), near: { p: [TX + 4.6, TOWN_Y + 0.6, -29], r: 1.0 } });
  orb('pruga', [TX, TOWN_Y + 0.2, 30], 20, 'combo', TOWN_Y + 0.4, { at: V(TX, TOWN_Y + 2.4, 24), near: { p: [TX, TOWN_Y + 0.11, 24], r: 1.4 }, view: { from: [TX + 12, 6, 14], to: [TX + 12, 6, 34], look: [TX, TOWN_Y, 30] }, wideView: { from: [TX - 7, 12, 46], to: [TX - 3, 9.5, 34], look: [TX, TOWN_Y + 1, 2], lookTo: [TX, TOWN_Y + 1, -8] } });      // (then along it, to the station and the train)
  orb('lokomotiva', [TX, TOWN_Y + 2, -30], 9, 'close', TOWN_Y + 4.4, { at: V(TX, TOWN_Y + 5.0, -27.3) });
  orb('vagon', [TX, TOWN_Y + 2, -18.6], 14, 'close', TOWN_Y + 3.6);
  orb('otpravnik', [TX + 3.6, TOWN_Y + 1.6, -6.2], 2.4, 'close', TOWN_Y + 2.8, { at: V(TX + 5.2, TOWN_Y + 2.6, -7.4), near: { p: [TX + 5.2, TOWN_Y + 0.6, -7.4], r: 0.9 }, also: ['zvizdaljka'], view: { from: [TX + 1.7, TOWN_Y + 2.7, -1.8], to: [TX + 1.9, TOWN_Y + 2.4, -2.6], look: [TX + 3.6, TOWN_Y + 1.66, -6.3] } });      // (at head height, along the train)
  orb('semafor', [TX + 2.8, TOWN_Y + 4.0, -46], 3, 'close', TOWN_Y + 5.6, { at: V(TX + 4.2, TOWN_Y + 2.2, -46), near: { p: [TX + 4.2, TOWN_Y, -46], r: 1.0 } });
  orb('kofer', [TX + 4.9, TOWN_Y + 1.0, -14.2], 1.8, 'close', TOWN_Y + 2.2, { at: V(TX + 5.4, TOWN_Y + 2.6, -16.2), near: { p: [TX + 5.4, TOWN_Y + 0.6, -16.2], r: 0.9 }, view: { from: [TX + 3.7, TOWN_Y + 2.3, -10.7], to: [TX + 4.0, TOWN_Y + 2.05, -11.3], look: [TX + 4.95, TOWN_Y + 0.92, -14.2] } });
  orb('sat', [44.3, TOWN_Y + 6.2, -18], 1.6, 'close', TOWN_Y + 7.0, { at: V(TX + 5.4, TOWN_Y + 2.6, -20.6), near: { p: [TX + 5.4, TOWN_Y + 0.6, -20.6], r: 0.9 }, view: { from: [38.2, TOWN_Y + 6.6, -19.2], to: [40.9, TOWN_Y + 6.4, -17.7], look: [44.2, TOWN_Y + 6.19, -18] } });

  orb('plaza', [-23, BEACH_Y, 60], 18, 'combo', BEACH_Y + 0.6, { also: ['suncobran', 'peskir', 'lopta', 'rijeka'], at: V(-28, BEACH_Y + 2.2, 44), near: { p: [-28, BEACH_Y, 44], r: 1.4 }, view: { from: [-6, 7, 40], to: [-6, 7, 78], look: [-23, BEACH_Y, 60] }, wideView: { from: [8, 30, 84], to: [14, 34, 76], look: [-24, 0, 58], lookTo: [-24, 0, 58] } });
  orb('kupac', [-11, 0.2, 52.6], 3.0, 'close', 0.8, { at: V(-17.4, BEACH_Y + 2.0, 54), near: { p: [-17.4, BEACH_Y, 54], r: 0.9 }, view: { from: [-20.4, 8.4, 55], to: [-14.75, 4.04, 54.61], look: [-11, 0.05, 53] } });
  orb('peskir', [-24, BEACH_Y + 0.05, 50], 2.0, 'close', BEACH_Y + 0.6, { at: V(-24, BEACH_Y + 1.8, 52.2), near: { p: [-24, BEACH_Y, 52.2], r: 0.9 }, view: { from: [-20.6, BEACH_Y + 2.6, 52.4], to: [-20.9, BEACH_Y + 2.4, 51.5], look: [-24, BEACH_Y + 0.05, 50.3] } });
  orb('suncobran', [-26.5, BEACH_Y + 2.4, 57], 3.2, 'close', BEACH_Y + 3.0);
  orb('lopta', [-19.6, BEACH_Y + 0.26, 62], 1.2, 'close', BEACH_Y + 0.8, { at: V(-20.8, BEACH_Y + 1.6, 62), near: { p: [-20.8, BEACH_Y, 62], r: 0.8 } });
  orb('kamencic', [-22.4, BEACH_Y + 0.25, 67.4], 1.2, 'close', BEACH_Y + 0.8, { at: V(-22.4, BEACH_Y + 1.6, 69.2), near: { p: [-22.4, BEACH_Y, 69.2], r: 0.8 } });
  orb('sladoled', [-35, TOWN_Y + 1.5, 48.2], 1.8, 'close', TOWN_Y + 2.4, { at: V(-35, TOWN_Y + 2.4, 50.4), near: { p: [-35, TOWN_Y, 50.4], r: 0.9 }, view: { from: [-32.4, TOWN_Y + 2.38, 50.5], to: [-33.76, TOWN_Y + 1.84, 49.2], look: [-35, TOWN_Y + 1.44, 48.2] } });

  orb('caplja', [14.0, 0.9, 46.5], 2.4, 'close', 1.8, { at: V(17.0, BEACH_Y + 2.0, 46.4), near: { p: [17.0, BEACH_Y, 46.4], r: 0.9 } });
  orb('vodomar', [-15.2, TOWN_Y + 2.7, 30], 1.2, 'close', TOWN_Y + 3.0, { at: V(-16.4, TOWN_Y + 3.6, 30), near: { p: [-16.4, TOWN_Y + 2.35, 30], r: 0.6 }, view: { from: [-11.6, TOWN_Y + 3.4, 33.4], to: [-13.4, TOWN_Y + 2.95, 31.6], look: [-15.2, TOWN_Y + 2.76, 30] } });
  orb('vrba', [-21, TOWN_Y + 4, 30], 7, 'close', TOWN_Y + 7.6, { view: { from: [-16.5, TOWN_Y + 4.6, 46], to: [-20.5, TOWN_Y + 4.2, 45], look: [-20, TOWN_Y + 3.3, 30] } });      // (from the river side: its trunk, its hanging branches and the one over the water)
  orb('vidra', [9.5, 1.3, 100.2], 1.8, 'close', 2.0, { at: V(8.0, 2.6, 99.6), near: { p: [8.0, 1.0, 99.6], r: 0.7 }, view: { from: [8.6, 2.5, 103.5], to: [10.0, 2.05, 102.9], look: [9.6, 1.25, 100.2] } });      // (from its side: from in front it is short like a bear)
  orb('livada', [76, TOWN_Y + 0.2, -80], 24, 'combo', TOWN_Y + 0.6, { at: V(64, TOWN_Y + 2.4, -86), near: { p: [64, TOWN_Y + 0.2, -86], r: 1.6 }, view: { from: [38, TOWN_Y + 11, -57], to: [46, TOWN_Y + 9, -63], look: [73, TOWN_Y, -77] } });      // (from the railway: no house and no tree in front)
  orb('kosnica', [57.4, TOWN_Y + 0.8, -65], 3, 'close', TOWN_Y + 1.6, { at: V(57.4, TOWN_Y + 2.2, -62.8), near: { p: [57.4, TOWN_Y + 0.2, -62.8], r: 0.9 }, also: ['pcele'], view: { from: [52.6, TOWN_Y + 2.9, -59.9], to: [54.1, TOWN_Y + 2.0, -61.5], look: [57.4, TOWN_Y + 0.8, -65] } });
  orb('leptir', [74, TOWN_Y + 1.8, -74], 5, 'close', TOWN_Y + 2.6, { at: V(74, TOWN_Y + 2.2, -67.4), near: { p: [74, TOWN_Y + 0.2, -67.4], r: 1.2 }, view: { from: [72.3, 5.9, -74.6], to: [73.56, 4.75, -75.24], look: [74.5, 3.62, -76.04] } });
  orb('planina', [-120, 40, 120], 60, 'combo', 52, { at: V(-72, TOWN_Y + 2.4, 84), near: { p: [-72, TOWN_Y, 84], r: 2.0 }, view: { from: [-12, 40, 20], to: [-6, 46, 42], look: [-120, 41, 120] }, wideView: { from: [4, 62, 0], to: [-12, 70, 8], look: [-120, 41, 120], lookTo: [-120, 41, 120] } });      // (the whole of it, to the top)
  orb('snijeg', [-120, 64, 120], 26, 'wide', 72, { at: V(-118, 74.5, 118), also: ['planina'], wideView: { from: [-18, 46, 8], to: [-24, 50, 16], look: [-119, 50, 119] } });      // (on its mountain: alone it is a white cone)
  // the last: the bunker by the ordinary house
  orb('bunker', [-60, TOWN_Y + 3, -64], 12, 'combo', TOWN_Y + 7.4, {
    stage: 2, view: { from: [-42.5, 7.4, -49.4], to: [-44.4, 6.4, -51.4], look: [-52.6, 4.6, -66] },      // (the way in beside the house)
    wideView: { from: [-28, 24, -34], to: [-38, 27, -24], look: [-60, 7, -68], lookTo: [-60, 7, -68] },
  });

  return k.finish({
    start: V(-18, TOWN_Y + 0.02, 12),
    fleur: V(-60, 46, -90),
    leap: V(-6, 0, 24),
    BEACH_Y, dress: { cap, signal },
  });
}
