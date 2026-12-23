// Banja Luka (spring / City of Greenery on the Vrbas): 3D world built from scratch on the shared Slavuj engine.
// North up (-z = Gospodska, Banski dvor, Park Petar Kočić & Park Mladen Stojanović,
// +z = emerald Vrbas river, Šeher thermal springs & rising green Banj brdo hill with monument).
import * as THREE from 'three';
import { Builder, paintGeo, washMat, addHull, tag, PAT, shared } from '../paper.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';

export const RIVER_Y = 0.0;
export const CITY_Y = 3.2;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

function makeRng(seed = 15790507) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function mat4(x, y, z, ry = 0, rx = 0, rz = 0, s = [1, 1, 1]) {
  return new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    V(s[0], s[1], s[2])
  );
}

// Gentle curve of the Vrbas river centreline as a function of x
export function vrbasCenterZ(x) {
  return 26.5 + Math.sin(x * 0.028) * 5.2;
}

// Continuous terrain height across the Vrbas valley and Banj brdo hill
export function blGroundY(x, z) {
  const rc = vrbasCenterZ(x);
  const dist = Math.abs(z - rc);
  // River channel (half-width ~10.5 m)
  if (dist < 13.5) {
    const bank = sm((dist - 7.5) / 6.0);
    return -2.2 * (1 - bank) + CITY_Y * bank;
  }
  // North flat city valley (Kastel, Ferhadija, Banski dvor, Gospodska, Parks)
  if (z < rc) return CITY_Y;
  // South bank climbing gently up to Banj brdo summit around (0, 26.5, 92)
  const hillU = sm((z - (rc + 13.5)) / 56);
  const peakBoost = Math.exp(-((x / 46) ** 2 + ((z - 92) / 34) ** 2)) * 9.5;
  return CITY_Y + hillU * 14.5 + peakBoost;
}

function gableRoof(w, d, h) {
  const hw = w / 2, hd = d / 2;
  const verts = new Float32Array([
    -hw, 0, -hd,  -hw, 0, hd,   0, h, hd,
    -hw, 0, -hd,   0, h, hd,    0, h, -hd,
     hw, 0, hd,    hw, 0, -hd,  0, h, -hd,
     hw, 0, hd,    0, h, -hd,   0, h, hd,
    -hw, 0, hd,    hw, 0, hd,   0, h, hd,
     hw, 0, -hd,  -hw, 0, -hd,  0, h, -hd,
    -hw, 0, -hd,   hw, 0, -hd,  hw, 0, hd,       // (its underside: one looks up under the eaves)
    -hw, 0, -hd,   hw, 0, hd,  -hw, 0, hd,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

// an arched window or door (a sheet of 1 x 1 that lies a little off its wall); a crescent roll (a half ring that thins out to its two tips); a stroke of foam lying on the water (2 x 1, pointed at both ends)
const ARCH = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(0.5, 0.12); s.quadraticCurveTo(0.46, 0.5, 0, 0.5); s.quadraticCurveTo(-0.46, 0.5, -0.5, 0.12); return new THREE.ShapeGeometry(s, 3).translate(0, 0, 0.35); })();
const ROLL = (() => {
  const g = new THREE.TorusGeometry(1, 0.46, 7, 10, Math.PI), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const a = Math.atan2(Math.max(0, q.getY(i)), q.getX(i)), c = Math.cos(a), d = Math.sin(a), k = 0.2 + 0.8 * d; q.setXYZ(i, c + (q.getX(i) - c) * k, d + (q.getY(i) - d) * k, q.getZ(i) * k); }
  g.computeVertexNormals(); return g.translate(0, -0.55, 0);
})();
const FOAM = (() => { const s = new THREE.Shape(); s.moveTo(-1, 0); s.quadraticCurveTo(-0.55, 0.62, 0.1, 0.36); s.quadraticCurveTo(0.6, 0.2, 1, -0.1); s.quadraticCurveTo(0.2, -0.02, -0.1, -0.22); s.quadraticCurveTo(-0.6, -0.5, -1, 0); return new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2); })();

// a round arch: the wall over an opening of 2.35 with its spring line at y 0, and the band round it; a mask of the theatre, and the crescent that is its mouth or its eye (turned over: a sad mouth, a laughing eye)
const VAULT = (() => { const s = new THREE.Shape(); s.moveTo(-1.2, 0); s.lineTo(-1.2, 1.36); s.lineTo(1.2, 1.36); s.lineTo(1.2, 0); s.absarc(0, 0, 1.175, 0, Math.PI, false); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.5); })();
const BOW = (() => { const s = new THREE.Shape(); s.absarc(0, 0, 1.33, 0, Math.PI, false); s.absarc(0, 0, 1.16, Math.PI, 0, true); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.5); })();
const MASK = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0.5); s.quadraticCurveTo(0, 0.38, 0.5, 0.5); s.bezierCurveTo(0.56, -0.1, 0.36, -0.62, 0, -0.66); s.bezierCurveTo(-0.36, -0.62, -0.56, -0.1, -0.5, 0.5); return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 7 }); })();
const GRIN = (() => { const s = new THREE.Shape(); s.moveTo(-1, 0.3); s.quadraticCurveTo(0, -1.2, 1, 0.3); s.quadraticCurveTo(0, -0.25, -1, 0.3); return new THREE.ShapeGeometry(s, 6); })();
// a blossom with five petals, lying on its back; a chair of the cafe, a cup on its saucer, two notes of a song
const PETALS = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 25 }, (_, i) => { const a = (Math.floor(i / 5) * 72 + [-27, -10, 10, 27, 36][i % 5]) * Math.PI / 180, r = [0.78, 1, 1, 0.78, 0.4][i % 5]; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }))).rotateX(-Math.PI / 2);
const boxes = (l) => mergeGeometries(l.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
const CHAIR = boxes([[0.46, 0.06, 0.46, 0, 0.46, 0], [0.46, 0.42, 0.05, 0, 0.74, -0.21], ...[-1, 1].flatMap((i) => [-1, 1].map((k) => [0.05, 0.44, 0.05, i * 0.2, 0.22, k * 0.2]))]);
const CUP = mergeGeometries([new THREE.CylinderGeometry(0.13, 0.1, 0.02, 12).translate(0, 0.01, 0), new THREE.CylinderGeometry(0.075, 0.052, 0.1, 10).translate(0, 0.07, 0), new THREE.TorusGeometry(0.032, 0.011, 5, 8).translate(0.088, 0.075, 0)]);
const note = (x) => [new THREE.SphereGeometry(1, 8, 6).scale(0.08, 0.058, 0.035).rotateZ(0.4).translate(x, 0, 0), new THREE.BoxGeometry(0.026, 0.3, 0.026).translate(x + 0.066, 0.16, 0)];
const NOTES = [mergeGeometries([...note(0), new THREE.BoxGeometry(0.13, 0.05, 0.026).rotateZ(-0.7).translate(0.11, 0.26, 0)]), mergeGeometries([...note(-0.12), ...note(0.12), new THREE.BoxGeometry(0.266, 0.07, 0.026).translate(0.066, 0.3, 0)])];

export function buildBanjaLukaWorld(scene) {
  // Lush green late-spring palette & warm golden afternoon finale light
  shared.uWaterDir.value.set(1.0, 0.0);
  shared.uSunShadow.value.set(0.36, 0.56, 0.72);
  shared.uSunGlow.value.set(1.0, 0.76, 0.44);
  shared.uSunTint.value.set(1.03, 0.98, 0.90);
  shared.uSkyGlow.value.set(0.98, 0.74, 0.48);

  const b = new Builder();
  const R = makeRng(15790507);
  const rr = (a, c) => a + R() * (c - a);

  const BOX = new THREE.BoxGeometry(1, 1, 1), PANE = new THREE.PlaneGeometry(1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  const CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8);
  const CONE = new THREE.ConeGeometry(1, 1, 8), CANDLE = new THREE.ConeGeometry(1, 1, 5);
  const SPH = new THREE.SphereGeometry(1, 9, 7), SPH_S = new THREE.SphereGeometry(1, 8, 6), MOUND = new THREE.SphereGeometry(1, 6, 4);      // (small things need fewer faces)
  const ICO = new THREE.IcosahedronGeometry(1, 1);
  const TORUS = new THREE.TorusGeometry(1, 0.25, 6, 13);
  const DOME = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);      // (the upper half of a ball: it sits on its drum)

  // (whatever is drawn with an outline is solid, as a wall; `solid: true` can be landed on; flat paint on a wall, without an outline, is not)
  const add = (g, t, col, m, o = {}) => b.add(g, m, {
    tag: t, col,
    bleed: o.bleed,
    pat: o.pat,
    ps: o.ps,
    hatch: o.hatch,
    ink: o.noOutline ? false : o.ink,
    hull: o.hull,
    edge: o.edge,
    solid: o.solid ?? !o.noOutline,
    wall: o.wall ?? (o.solid === undefined && !o.noOutline ? true : undefined),
    water: o.water,
    orb: o.orb,
    sway: o.sway,
    jitter: o.jitter,
  });
  const blk = (x, y, z, sx, sy, sz, data = {}) =>
    b.block(BOX, mat4(x, y, z, data.ry || 0, data.rx || 0, data.rz || 0, [sx, sy, sz]), data);

  const box = (t, col, x, y, z, sx, sy, sz, o = {}) => {
    const m = mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [sx, sy, sz]);
    add(BOX, t, col, m, { ...o, solid: false });
    if (o.solid !== false) {
      const c = blk(x, y, z, sx, sy, sz, { wall: o.wall !== false, ry: o.ry || 0, rx: o.rx || 0, rz: o.rz || 0, orb: o.orb, water: o.water });
      if (o.water) c.userData.water = true;
    }
  };
  const cyl = (t, col, x, y, z, r, h, o = {}) => {
    const m = mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [r, h, r]);
    add(o.oct ? CYL8 : CYL, t, col, m, { ...o, hull: o.noOutline ? false : (o.hull ?? true), solid: o.wall === false });
    if (o.solid) blk(x, y, z, r * 2, h, r * 2, { wall: o.wall !== false, orb: o.orb });
  };
  const sph = (t, col, x, y, z, sx, sy, sz, o = {}) => {
    add(Math.max(sx, sy, sz) < 0.7 ? SPH_S : SPH, t, col, mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [sx, sy, sz]), { ...o, hull: o.noOutline ? false : (o.hull ?? true) });
  };
  const cone = (t, col, x, y, z, r, h, o = {}) => {
    add(CONE, t, col, mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [r, h, r]), { ...o, hull: o.noOutline ? false : (o.hull ?? true) });
  };

  for (const t of ['terrain', 'river', 'aleja', 'park', 'travnjak', 'zidine', 'dvor']) {
    tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 1.8;
  }
  tag('aleja').holdRest = 0.3;      // (one shot shows the whole avenue: nothing to wait for)

  // ==================== 1. SKY DOME, SPRING SUN & CLOUDS ====================
  const sunPos = V(-70, 56, 132);
  {
    const skyGeo = new THREE.SphereGeometry(260, 24, 14);
    const pa = skyGeo.attributes.position;
    for (let i = 0; i < pa.count; i++) if (pa.getY(i) < -20) pa.setY(i, -20);
    const g = paintGeo(skyGeo, { col: '#92cef2', bleed: '#f2dfb8', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 360, dur: 5.5, hatch: 0 });
    const m = new THREE.Mesh(g, washMat('sky'));
    m.material.side = THREE.BackSide; m.material.depthWrite = false; m.renderOrder = -2;
    scene.add(m);
  }
  {
    const m = new THREE.Mesh(paintGeo(new THREE.SphereGeometry(11, 16, 12), { col: '#ffea92', bleed: '#ffc266', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 22, dur: 3.5, hatch: 0 }), washMat('sun'));
    m.position.copy(sunPos); addHull(m, 1.5); scene.add(m);
  }
  const clouds = [];
  for (const [cx, cy, cz, sc] of [[-62, 54, 78, 1.25], [22, 58, 92, 1.4], [76, 52, 68, 1.15], [-44, 56, -60, 1.2], [48, 56, -54, 1.15]]) {
    const cg = new THREE.Group(); cg.position.set(cx, cy, cz); scene.add(cg);
    const cm = washMat('sky');
    for (const [dx, dy, dz, r] of [[0, 0, 0, 4.6], [3.6, -0.4, 0.5, 3.3], [-3.5, -0.5, -0.4, 3.1], [1.1, 1.2, -0.3, 2.9]]) {
      const m = new THREE.Mesh(paintGeo(ICO, { col: '#fbfaf5', bleed: '#e2e6ee', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 260, dur: 5.0, hatch: 0 }), cm);
      m.position.set(dx * sc, dy * sc, dz * sc); m.scale.set(r * sc, r * 0.55 * sc, r * 0.7 * sc);
      addHull(m, 1.4); cg.add(m);
    }
    clouds.push({ g: cg, c: V(cx, cy, cz), r: 6.5 * sc, x0: cx, z0: cz, y0: cy, speed: 0.45 + R() * 0.3 });
  }

  // ==================== 2. LUSH GREEN VALLEY TERRAIN & EMERALD VRBAS ====================
  const NX = 74, NZ = 74, X0 = -112, X1 = 112, Z0 = -96, Z1 = 114;
  const tGeo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ);
  tGeo.rotateX(-Math.PI / 2);
  tGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const posA = tGeo.attributes.position;
  for (let i = 0; i < posA.count; i++) {
    let x = posA.getX(i), z = posA.getZ(i), hill = 0;
    if (Math.abs(x) > 111 || z < -95 || z > 113) {      // (the last ring lies far out and rises in low hills, open only where the river comes and goes: nobody sees where the land stops)
      if (Math.abs(x) > 111) x *= 2.2;
      if (z < -95 || z > 113) z *= 2.2;
      hill = (10 + 5 * Math.sin(x * 0.031 + z * 0.017) + 4 * Math.sin(z * 0.043 - x * 0.021)) * sm((Math.abs(z - vrbasCenterZ(x)) - 14) / 40);
    }
    posA.setXYZ(i, x, blGroundY(x, z) + hill, z);
  }
  tGeo.computeVertexNormals();
  // (the top of Banj brdo is a part of its own: only that needs an outline, against the sky)
  const high = (i) => posA.getY(i) > 21 && Math.abs(posA.getX(i)) < 112 && posA.getZ(i) < 114;
  const part = (top) => { const g = new THREE.BufferGeometry(), I = tGeo.index.array, q = []; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, tGeo.attributes[k]); for (let i = 0; i < I.length; i += 3) if (top ? [0, 1, 2].some((k) => high(I[i + k])) : ![0, 1, 2].every((k) => high(I[i + k]))) q.push(I[i], I[i + 1], I[i + 2]); g.setIndex(q); return g; };
  b.object(() => { for (const top of [false, true]) add(part(top), 'terrain', '#8eb668', new THREE.Matrix4(), { bleed: '#628c46', hatch: 0.32, pat: PAT.grass, hull: top, noOutline: true, solid: false }); });
  const terrCol = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ visible: false }));
  terrCol.userData.ground = true;
  b.colliders.push(terrCol);
  for (let k = 0; k < NX; k += 2) for (const [i, j] of [[k, k + 2], [NZ * 75 + k, NZ * 75 + k + 2], [k * 75, k * 75 + 150], [k * 75 + NX, k * 75 + 150 + NX]]) {      // (the line of the hills against the sky)
    b.ink.push(posA.getX(i), posA.getY(i), posA.getZ(i), posA.getX(j), posA.getY(j), posA.getZ(j)); b.press.push(120, 120, 0, 0);
  }

  // how high the land is drawn at a place (its triangles, not the smooth formula under them)
  const drawnY = (x, z) => {
    const u = (x - X0) / (X1 - X0) * NX, v = (z - Z0) / (Z1 - Z0) * NZ, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, y = (k, l) => posA.getY((j + l) * (NX + 1) + i + k);
    return p + q <= 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * p + (y(0, 1) - y(0, 0)) * q : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - p) + (y(1, 0) - y(1, 1)) * (1 - q);
  };
  // the footpath that winds from the bridge up to the monument on Banj brdo (props), its two edges drawn with the pen
  {
    const way = new THREE.CatmullRomCurve3([[22, 42.5], [21, 47], [11, 51], [10, 56], [21, 61], [21, 66], [8, 69], [6, 74], [13, 79], [9, 85], [6.4, 89]].map(([x, z]) => V(x, 0, z)), false, 'centripetal'), N = 66, q = [], idx = [];
    for (let i = 0; i <= N; i++) { const p = way.getPointAt(i / N), t = way.getTangentAt(i / N); for (const s of [-1, 1]) { const x = p.x - t.z * s * 1.05, z = p.z + t.x * s * 1.05; q.push(x, drawnY(x, z) + 0.07, z); } if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((_, k) => idx[k - k % 3 + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
    add(g, 'props', '#e2d6ba', new THREE.Matrix4(), { bleed: '#bcab86', hatch: 0.3, noOutline: true });
    for (let i = 0; i < N; i++) for (const s of [0, 1]) if ((i + s) % 3) { const a = (i * 2 + s) * 3, c = a + 6; b.ink.push(q[a], q[a + 1], q[a + 2], q[c], q[c + 1], q[c + 2]); b.press.push(80, 80, 0, 0); }
  }

  // Emerald Vrbas river sheet ('river' painted in finale, swim collider enabled!)
  const rivGeo = new THREE.PlaneGeometry(224, 36, 32, 6);
  rivGeo.rotateX(-Math.PI / 2);
  const rPos = rivGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i) * (Math.abs(rPos.getX(i)) > 111 ? 2.2 : 1), rz = rPos.getZ(i);      // (as far as the land)
    rPos.setX(i, rx); rPos.setZ(i, vrbasCenterZ(rx) + rz);
    rPos.setY(i, RIVER_Y);
  }
  rivGeo.computeVertexNormals();
  add(rivGeo, 'river', '#2a9c84', new THREE.Matrix4(), { bleed: '#197060', pat: PAT.water, noOutline: true, hatch: 0.1, solid: true, water: true });

  // Foaming Vrbas rapids ('brzak') around x = 44..62
  // strokes of quick green water and of foam along the current, rocks in it ('props'), and white water that piles up in front of them
  {
    const SHADE = [['#f8fdfc', '#a5dcd2'], ['#8fdccf', '#48ab99'], ['#4fb8a4', '#2f8c7b']], fr = (x) => x - Math.floor(x);
    const ROCK = new THREE.DodecahedronGeometry(1, 0), stroke = (x, u, L, w, ry, k, q) => add(FOAM, 'brzak', SHADE[k][0], mat4(x, 0.05 + (q % 7) * 0.013, vrbasCenterZ(x) + u, ry, 0, 0, [L, 1, w]), { bleed: SHADE[k][1], noOutline: true });
    for (let i = 0; i < 34; i++) stroke(42 + fr(i * 0.618) * 17, (fr(i * 0.755) - 0.5) * 13, 1.3 + fr(i * 0.37) * 1.5, 0.5 + fr(i * 0.71) * 0.6, (fr(i * 0.29) - 0.5) * 0.3, [1, 2, 0, 2, 1, 0][i % 6], i);
    [[44, -4.2, 0.9], [46.4, 2.4, 1.15], [48.6, -1.4, 0.75], [50.6, 4.9, 0.9], [51.8, -5.2, 1.1], [53.4, 0.6, 1.25], [56.2, -2.8, 0.8], [57.4, 3.6, 0.95]].forEach(([x, u, r], i) => {
      const z = vrbasCenterZ(x) + u;
      add(ROCK, 'props', i % 2 ? '#8d949a' : '#a09c92', mat4(x, 0.06, z, i * 1.3, 0.2, 0, [r, r * 0.72, r * 0.85]), { bleed: '#5f666d', hull: true, solid: true });
      for (let k = -1; k <= 1; k++) add(MOUND, 'brzak', '#fbfefd', mat4(x - r * (0.98 - Math.abs(k) * 0.3), 0.07, z + k * r * 0.56, k, 0, 0, [0.32 * r + 0.06, 0.22 * r, 0.36 * r + 0.04]), { bleed: '#a9ddd4', noOutline: true, sway: 10.05 });
      for (const k of [-1, 1]) stroke(x + r * 1.5, u + k * r * 0.95, 1.7 * r, 0.62, -k * 0.2, 0, i + 3);
    });
  }

  // Deep swirling emerald river eddy ('vir') below Kastel bend at (-48, 0.05, 22)
  {
    const vx = -48, vz = vrbasCenterZ(vx), POOL = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
    for (const [r, y, col, bleed] of [[3.5, 0.05, '#23826f', '#1a6658'], [2.0, 0.09, '#17685b', '#0f4c43'], [0.9, 0.13, '#0c4038', '#072c27']]) add(POOL, 'vir', col, mat4(vx, y, vz, r, 0, 0, [r, 1, r * 0.9]), { bleed, noOutline: true, solid: true, water: true });      // (the deeper, the darker; the bird floats on it as it is drawn)
    // three bands of foam that run round and round into its hole, with a pen line in each
    const W = (k, u) => { const r = 3.5 - u * 2.85, a = k * 2.094 + u * 4.6; return [vx + Math.cos(a) * r, vz + Math.sin(a) * r * 0.9, r]; };
    for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) {
      const [x, z, r] = W(k, i / 8), [X, Z] = W(k, (i + 1) / 8), L = Math.hypot(X - x, Z - z);
      add(FOAM, 'vir', i % 2 ? '#8fdccf' : '#f4fbf9', mat4((x + X) / 2, 0.17 + (i % 3) * 0.012, (z + Z) / 2, Math.atan2(z - Z, X - x), 0, 0, [L * 0.56, 1, 0.1 + 0.09 * r]), { bleed: i % 2 ? '#48ab99' : '#a5dcd2', noOutline: true });
      b.ink.push(x, 0.22, z, X, 0.22, Z); b.press.push(84 - i * 5, 80 - i * 5, 0, 0);
    }
  }

  // Smooth river stones along bank ('kamenje') at (14, y, 17)
  for (let i = 0; i < 18; i++) {
    const kx = 10 + (i % 6) * 1.35 + (R() - 0.5) * 0.4 + Math.floor(i / 6) * 0.35;
    const kz = vrbasCenterZ(kx) - 10.3 - Math.floor(i / 6) * 0.75 - Math.sin(i * 5.7) * 0.32;      // (from the edge of the water up the bank)
    const ky = drawnY(kx, kz) + 0.08;
    { const q = [rr(0.32, 0.58), rr(0.18, 0.30), rr(0.28, 0.52)]; add(ICO, 'kamenje', ['#b8bcc0', '#d4d0c4', '#989ea4', '#c8c4b8'][i % 4], mat4(kx, ky, kz, rr(0, 3), 0, 0, q), { bleed: '#7e848a', hull: true, solid: true }); }
  }

  // Wooden dajak river dock ('pristaniste') on north bank at (-22, y, 16)
  {
    const px = -22, pz = vrbasCenterZ(px) - 8.2;
    box('pristaniste', '#9e7244', px, 0.72, pz, 8.8, 0.24, 3.8, { bleed: '#745230', pat: PAT.planks, ps: 2.5, wall: false, orb: 'pristaniste' });
    for (const dx of [-3.8, 0, 3.8]) for (const dz of [-1.5, 1.5]) {
      cyl('pristaniste', '#6c4c2e', px + dx, 0.35, pz + dz, 0.14, 1.6, { solid: true });
    }
    // Timber steps connecting dock up to Kastel bank
    for (let s = 0; s < 5; s++) {
      box('pristaniste', '#8c6238', px, 1.1 + s * 0.42, pz - 2.3 - s * 0.7, 2.8, 0.22, 0.75, { solid: true });
    }
  }

  // Iconic green-arched Vrbas footbridge ('mostic') spanning the river at x = 22
  {
    const mx = 22, mz = vrbasCenterZ(mx);
    // Stone piers on both banks
    box('mostic', '#dcd4c0', mx, 2.2, mz - 12.2, 5.2, 4.4, 2.4, { bleed: '#b4ac98', wall: false, orb: 'mostic' });
    box('mostic', '#dcd4c0', mx, 2.2, mz + 12.2, 5.2, 4.4, 2.4, { bleed: '#b4ac98', wall: false, orb: 'mostic' });
    // Arched green steel & timber deck spanning 24 m across the emerald Vrbas
    for (let i = -5; i <= 5; i++) {
      const u = i / 5;
      const archY = 4.6 + (1 - u * u) * 1.8;
      const rx = Math.atan(0.313 * u), L = 2.3 * Math.hypot(1, 0.313 * u) + 0.12;      // (each piece leans as the arch does there)
      box('mostic', '#347a58', mx, archY, mz + u * 11.5, 4.4, 0.32, L, { rx, bleed: '#20523a', pat: PAT.planks, ps: 1.2, solid: true, wall: false, orb: 'mostic' });
      for (const sd of [-2.05, 2.05]) {      // the railing: two rails on posts
        for (const h of [0.62, 1.12]) box('mostic', '#2b6a4c', mx + sd, archY + h, mz + u * 11.5, 0.1, 0.1, L, { rx, hull: true, solid: false });
        box('mostic', '#2b6a4c', mx + sd, archY + 0.62, mz + u * 11.5, 0.12, 1.0, 0.12, { hull: true, solid: false });
        blk(mx + sd, archY + 0.65, mz + u * 11.5, 0.14, 1.05, L, { wall: true, rx });
      }
    }
    // High twin green steel arch ribs
    for (const sd of [-2.05, 2.05]) {
      for (let i = -4; i <= 4; i++) {
        const u = i / 4;
        const ay = 5.4 + (1 - u * u) * 3.8;
        box('mostic', '#2a6b4c', mx + sd, ay, mz + u * 10.0, 0.24, 0.28, 2.6 * Math.hypot(1, 0.76 * u), { rx: Math.atan(0.76 * u), hull: true, bleed: '#1a4832' });
        const dy = 4.6 + (1 - (u / 1.15) ** 2) * 1.8;      // a rod carries the deck here
        if (ay - dy > 0.6) box('mostic', '#2a6b4c', mx + sd, (ay + dy) / 2, mz + u * 10.0, 0.09, ay - dy, 0.09, { hull: true });
      }
    }
    for (const u of [-0.3, 0, 0.3]) box('mostic', '#2a6b4c', mx, 5.45 + (1 - u * u) * 3.8, mz + u * 10.0, 4.1, 0.16, 0.18, { hull: true });      // (they hold the two arches together)
  }

  // Animated traditional Banja Luka dajak boats ('dajak' — FIRST ORB!)
  const dajaks = [];
  function buildDajak(cx, cz, ry, woodCol, phaseOffset) {
    const g = new THREE.Group();
    g.position.set(cx, 0.12, cz);
    g.rotation.y = ry;
    scene.add(g);
    const DP = (geo, col, x, y, z, sx, sy, sz, bleed) => {
      const m = new THREE.Mesh(paintGeo(geo, { col, bleed: bleed || col, seed: [cx, 0.6, cz], radius: 4.5, delay: 0, dur: 2, hatch: 0.25 }), washMat('dajak'));
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); addHull(m, 1.3); g.add(m); return m;
    };
    // Long narrow sleek wooden hull (signature Banja Luka dajak silhouette!)
    DP(BOX, woodCol, 0, 0.24, 0, 1.05, 0.42, 6.2, '#623c20');
    const prow = DP(CONE, woodCol, 0, 0.46, 3.85, 0.55, 1.9, 0.24, '#623c20'); prow.rotation.x = Math.PI / 2 - 0.18;
    const stern = DP(CONE, woodCol, 0, 0.34, -3.55, 0.50, 1.3, 0.22, '#623c20'); stern.rotation.x = -Math.PI / 2 + 0.12;
    // Wooden cross benches
    for (const bz of [-1.4, 0.2, 1.6]) DP(BOX, '#b8864c', 0, 0.44, bz, 0.96, 0.08, 0.32, '#8a6032');
    // Traditional painted accent trim on upturned prow
    DP(BOX, '#d94234', 0, 0.54, 3.3, 0.28, 0.12, 0.85, '#a22a20');
    // solid just as drawn (hull with its two pointed ends, trim on the prow, benches), so that the bird can sit on it
    const ends = [prow, stern].map((m) => { m.updateMatrix(); return CONE.clone().applyMatrix4(m.matrix); });
    const col = b.block(mergeGeometries([...ends, ...[[0.24, 0, 1.05, 0.42, 6.2], [0.54, 3.3, 0.28, 0.12, 0.85], ...[-1.4, 0.2, 1.6].map((bz) => [0.44, bz, 0.96, 0.08, 0.32])].map(([y, z, w, h, l]) => new THREE.BoxGeometry(w, h, l).translate(0, y, z))]), mat4(cx, 0.12, cz, ry));
    dajaks.push({ g, home: V(cx, 0.12, cz), ry, phaseOffset, collider: col, active: false });
  }
  buildDajak(-8, vrbasCenterZ(-8) - 1.5, -Math.PI / 2, '#966236', 0);
  buildDajak(6, vrbasCenterZ(6) + 2.2, -Math.PI / 2, '#84542c', 2.4);

  // Šeher thermal springs ('banja') + warm steam wisps ('para') on south bank at (36, y, 42)
  {
    const bx = 36, bz = vrbasCenterZ(bx) + 12.2, by = blGroundY(bx, bz);
    box('banja', '#dcd4c0', bx, by - 1.2, bz, 7.2, 4, 5.4, { bleed: '#b4ac98', pat: PAT.blocks, wall: false, orb: 'banja' });      // (built up from the bank of the river; the bird sits on its rim)
    box('banja', '#44c8c0', bx, by + 0.72, bz, 6.0, 0.22, 4.2, { bleed: '#289c94', pat: PAT.water, noOutline: true });
    // Little timber changing gazebo beside thermal pool, on a stone foot of its own
    box('banja', '#cdc4ae', bx + 4.75, by - 1.6, bz, 2.5, 3.4, 2.9, { bleed: '#a69d88', pat: PAT.blocks, wall: false, orb: 'banja' });
    box('banja', '#9c6e40', bx + 4.4, by + 1.35, bz, 2.2, 2.7, 2.6, { bleed: '#704c2a' });
    add(PANE, 'banja', '#e4d2ac', mat4(bx + 4.4, by + 1.2, bz - 1.35, Math.PI, 0, 0, [1.1, 2.0, 1]), { bleed: '#b79f72', solid: false }); add(PANE, 'banja', '#e4d2ac', mat4(bx + 3.25, by + 1.8, bz, -Math.PI / 2, 0, 0, [1.0, 0.9, 1]), { bleed: '#b79f72', solid: false });      // (its door and its window)
    add(gableRoof(2.6, 3.0, 0.9), 'banja', '#c46038', mat4(bx + 4.4, by + 2.68, bz), { bleed: '#904022', solid: true });
    // Rising translucent white steam puffs ('para')
    // (three wavy wisps, thin at both ends: even ones stood in the pool like white posts)
    const MIST = mergeGeometries([[-0.5, 0, 1], [0.1, 0.5, 0.8], [0.5, -0.5, 0.9]].map(([x, z, h], i) => {
      const c = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5].map((k) => new THREE.Vector3(x + Math.sin(k * 1.5 + i * 2) * 0.2, (k / 5) * h - 0.5, z + Math.cos(k * 1.2 + i) * 0.2)));
      const g = new THREE.TubeGeometry(c, 14, 0.1, 5), p = g.attributes.position, q = new THREE.Vector3();
      for (let n = 0; n < p.count; n++) { const t = Math.floor(n / 6) / 14, w = Math.sin(Math.PI * t) ** 0.8; c.getPointAt(t, q); p.setXYZ(n, q.x + (p.getX(n) - q.x) * w, q.y + (p.getY(n) - q.y) * w, q.z + (p.getZ(n) - q.z) * w); }
      return g;
    }));
    for (let k = 0; k < 3; k++) {      // (thin wisps that stand on the warm water)
      const h = [2.0, 2.7, 1.7, 2.3][k];
      add(MIST, 'para', '#dbe6ef', mat4(bx - 1.8 + k * 1.7, by + 0.9 + h / 2, bz + [0.8, -0.7, 0.9, -0.3][k], k * 1.1, 0, 0, [0.8, h, 0.6]), { bleed: '#7f9bb7', noOutline: true, sway: 0.16 });
    }
  }

  // Mossy log for otter ('vidra') on river edge at (-36, 0.3, 18)
  cyl('props', '#6e4e30', -36, 0.25, vrbasCenterZ(-36) - 8.5, 0.34, 3.2, { rz: Math.PI / 2, ry: 0.3, wall: false, orb: 'vidra' });
  blk(-36.14, 0.81, vrbasCenterZ(-36) - 8.46, 0.36, 0.4, 1.52, { wall: true, ry: 1.87 });      // the otter lying along it: the bird lands on the log's ends

  // ==================== 3. KASTEL FORTRESS & OPEN-AIR CONCERT STAGE ====================
  {
    const kx = -34, kz = 0, ky = CITY_Y;
    // Medieval stone curtain walls ('zidine') framing Kastel courtyard
    box('zidine', '#d8cfba', kx, ky + 2.6, kz - 14.5, 34, 5.2, 1.8, { bleed: '#b2a892', pat: PAT.blocks, wall: false, orb: 'zidine' });
    box('zidine', '#d8cfba', kx - 17, ky + 0.8, kz - 1.5, 1.8, 8.8, 26, { bleed: '#b2a892', pat: PAT.blocks, wall: false, orb: 'zidine' });
    box('zidine', '#d8cfba', kx + 17, ky + 0.8, kz - 1.5, 1.8, 8.8, 26, { bleed: '#b2a892', pat: PAT.blocks, wall: false, orb: 'zidine' });
    // Low riverside parapet wall along the river: it stands in the bank, and the steps from the landing stage come up between its end and the tower
    box('zidine', '#d8cfba', kx - 3.5, ky - 0.4, kz + 11.5, 27, 6.4, 1.5, { bleed: '#b2a892', pat: PAT.blocks, wall: false, orb: 'zidine' });
    // Crenellations along walls
    for (let x = kx - 15; x <= kx + 15; x += 3.2) box('zidine', '#dfd6c2', x, ky + 5.5, kz - 14.5, 1.4, 0.8, 1.9, { wall: false, orb: 'zidine' });
    // Arched stone fortress entrance gate on north wall
    box('zidine', '#4e4238', kx, ky + 1.6, kz - 14.5, 3.8, 3.2, 2.0, { solid: false });

    // Thick round stone corner bastions ('bastion') guarding Kastel
    for (const [bx, bz, h] of [[kx - 17, kz + 11.5, 7.6], [kx + 17, kz + 11.5, 7.2], [kx - 17, kz - 14.5, 8.2], [kx + 17, kz - 14.5, 7.4]]) {
      cyl('bastion', '#d6cdb8', bx, ky + h / 2, bz, 3.6, h, { bleed: '#afa58e', pat: PAT.blocks, solid: true });
      if (bz > kz) cyl('bastion', '#c8bfa8', bx, ky - 1.8, bz, 3.74, 4, { bleed: '#a49a84', pat: PAT.blocks, wall: false, orb: 'bastion' });      // (its foot, down the bank of the river)
      cyl('bastion', '#c8bfa8', bx, ky + h + 0.35, bz, 3.85, 0.7, { bleed: '#a49a84', wall: false, orb: 'bastion' });
      cone('bastion', '#a85838', bx, ky + h + 2.1, bz, 3.8, 2.9, { bleed: '#7a3c24', solid: true, orb: 'bastion' });
    }

    // Open-air wooden festival stage ('pozornica') + concert backdrop ('koncert') + truss spotlights ('reflektor')
    const sx = kx - 2, sz = kz - 8.2;
    box('pozornica', '#8e6238', sx, ky + 0.55, sz, 11.5, 1.1, 6.2, { bleed: '#664424', pat: PAT.planks, ps: 2.5, wall: false, orb: 'pozornica' });
    for (const dx of [-5.2, 5.2]) {
      cyl('koncert', '#3a4048', sx + dx, ky + 3.6, sz - 2.6, 0.14, 5.2, { solid: true });
      cyl('koncert', '#3a4048', sx + dx, ky + 3.6, sz + 2.4, 0.14, 5.2, { solid: true });
    }
    blk(sx, ky + 1.54, sz + 0.21, 0.6, 0.84, 0.64, { wall: true });      // the drum (people.js draws it with its drummer): the bird lands beside it, not in it
    // Concert awning & banner ('koncert')
    box('koncert', '#26466e', sx, ky + 6.1, sz - 0.1, 11.8, 0.45, 5.8, { bleed: '#18304e', solid: true, wall: false, orb: 'koncert' });
    box('koncert', '#e8b630', sx, ky + 5.65, sz + 2.75, 9.6, 0.65, 0.14, { solid: false });
    // Stage spotlights ('reflektor') mounted on front truss
    for (const rx of [-3.6, -1.2, 1.2, 3.6]) {
      box('reflektor', '#2c3238', sx + rx, ky + 5.72, sz + 2.9, 0.45, 0.38, 0.55, { rx: 0.45, solid: false });
      sph('reflektor', '#fff098', sx + rx, ky + 5.56, sz + 3.12, 0.22, 0.22, 0.14, { noOutline: true });
    }
    // Low stone audience benches in Kastel yard (props)
    for (const bz of [kz + 3.5, kz + 6.5]) {
      box('props', '#d8d0bc', sx, ky + 0.22, bz, 12.0, 0.44, 1.0, { bleed: '#b4ac98' });
    }
  }

  // ==================== 4. FERHADIJA, BANSKI DVOR, THEATRE, GALLERY & TRG KRAJINE ====================
  // Ferhadija Mosque (props main body) + domed portico ('trijem') + octagonal 'turbe' at (8, CITY_Y, 0)
  {
    const fx = 8, fz = 0, fy = CITY_Y;
    box('props', '#f6f1e4', fx, fy + 4.4, fz - 2.2, 9.6, 8.8, 9.6, { bleed: '#d6cebc' });
    box('props', '#e9e1cf', fx, fy + 8.75, fz - 2.2, 10.1, 0.36, 10.1, { bleed: '#c4bba6', wall: false });
    cyl('props', '#f2ecdd', fx, fy + 9.5, fz - 2.2, 4.4, 1.3, { oct: true, bleed: '#cfc6b2', wall: false });
    add(DOME, 'props', '#7e9098', mat4(fx, fy + 10.1, fz - 2.2, 0, 0, 0, [4.45, 3.9, 4.45]), { bleed: '#5a6b72', hull: true, solid: true });
    sph('props', '#e4bc3e', fx, fy + 14.3, fz - 2.2, 0.22, 0.5, 0.22);
    // two rows of arched windows on the three sides without the portico
    for (const ry of [0, Math.PI / 2, -Math.PI / 2]) for (const u of [-3, 0, 3]) for (const [y, h] of [[2.7, 2.0], [6.2, 1.6]]) {
      const c = Math.cos(ry), d = Math.sin(ry);
      add(ARCH, 'props', '#8ba2b2', mat4(fx + d * 4.82 + c * u, fy + y, fz - 2.2 + c * 4.82 - d * u, ry, 0, 0, [1.05, h, 0.14]), { bleed: '#5c7484', solid: false });
    }
    // Slender stone minaret on west side
    cyl('props', '#f4efe2', fx - 5.6, fy + 10.5, fz - 1.5, 0.85, 21.0, { bleed: '#d2cab6', solid: true });
    cyl('props', '#e6decb', fx - 5.6, fy + 16.5, fz - 1.5, 1.25, 0.9, { solid: true });
    cone('props', '#6e8088', fx - 5.6, fy + 22.8, fz - 1.5, 0.95, 3.8, { bleed: '#4c5c64' });
    // Graceful triple-domed stone portico ('trijem') on north entrance
    box('trijem', '#f4eee0', fx, fy + 0.25, fz - 8.6, 9.8, 0.5, 3.6, { bleed: '#d0c8b4', wall: false, orb: 'trijem' });
    for (const dx of [-4.2, -1.4, 1.4, 4.2]) cyl('trijem', '#f0eadc', fx + dx, fy + 2.4, fz - 10.1, 0.24, 4.2, { solid: true });
    box('trijem', '#ebe4d4', fx, fy + 4.6, fz - 8.6, 9.8, 0.65, 3.6, { bleed: '#c8c0ac' });
    for (const dx of [-2.8, 0, 2.8]) sph('trijem', '#7c8e96', fx + dx, fy + 5.1, fz - 8.6, 1.35, 1.2, 1.35, { bleed: '#5a6b72', solid: true, orb: 'trijem' });
    // Octagonal stone mausoleum ('turbe') in Ferhadija's garden at (19, fy, -4)
    const tx = 19, tz = -4;
    cyl('turbe', '#f2ecde', tx, fy + 2.3, tz, 2.5, 4.6, { oct: true, bleed: '#cfc7b4', solid: true });
    cyl('turbe', '#e6dcc6', tx, fy + 4.55, tz, 2.68, 0.3, { oct: true, bleed: '#bdb29a', solid: true, wall: false });
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; add(ARCH, 'turbe', k ? '#8ba2b2' : '#7a5434', mat4(tx + Math.sin(a) * 2.31, fy + (k ? 2.7 : 1.5), tz + Math.cos(a) * 2.31, a, 0, 0, [0.95, k ? 2.0 : 2.8, 0.14]), { bleed: k ? '#5c7484' : '#50341e', solid: false }); }
    sph('turbe', '#7b8d94', tx, fy + 4.8, tz, 2.35, 2.1, 2.35, { bleed: '#586970', solid: true, orb: 'turbe' });
    sph('turbe', '#e4bc3e', tx, fy + 7.1, tz, 0.16, 0.32, 0.16, { solid: true, wall: true });
  }

  // Grand Banski dvor ('dvor'), fluted columns ('stub'), stone arcade ('arkada') & golden domes ('zlatna') at (14, CITY_Y, -28)
  {
    const dx = 14, dz = -28, dy = CITY_Y;
    box('dvor', '#f2e0b4', dx, dy + 4.8, dz, 24, 9.6, 12.5, { bleed: '#d4be8c' });
    add(gableRoof(24.8, 13.2, 2.8), 'dvor', '#b85c3a', mat4(dx, dy + 9.6, dz), { bleed: '#8a4024', solid: true, orb: 'dvor' });
    // Grand pediment & tall white columns ('stub') across south portico
    box('dvor', '#f6e8c2', dx, dy + 8.6, dz + 6.8, 13.2, 1.1, 2.2, { bleed: '#d4c298' });
    add(gableRoof(13.6, 2.4, 2.1), 'dvor', '#e8d4a2', mat4(dx, dy + 9.2, dz + 6.8), { bleed: '#c4ae7c', solid: true, orb: 'dvor' });
    for (let i = 0; i < 6; i++) {
      cyl('stub', '#faf6ec', dx - 5.5 + i * 2.2, dy + 4.2, dz + 7.4, 0.36, 8.4, { bleed: '#dad2c0', solid: true });
      box('stub', '#f4eee0', dx - 5.5 + i * 2.2, dy + 0.35, dz + 7.4, 0.92, 0.7, 0.92);
    }
    // windows in two rows: beside the portico and behind its columns, along the back and the west side; the door in the middle
    const pane = (x, y, z, ry = 0) => add(PANE, 'dvor', '#6d8798', mat4(dx + x, dy + y, dz + z, ry, 0, 0, [1.15, 1.9, 1]), { bleed: '#465e6e', solid: false });
    for (const y of [2.6, 6.3]) {
      for (const x of [-10.3, -8, -4.4, -2.2, 2.2, 4.4, 8, 10.3]) pane(x, y, 6.3);
      for (const x of [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5]) pane(x, y, -6.3, Math.PI);
      for (const z of [-4, 0]) pane(-12.05, y, z, -Math.PI / 2);
    }
    box('dvor', '#6a4a30', dx, dy + 1.7, dz + 6.28, 1.9, 3.4, 0.18, { bleed: '#452e1c', solid: false });
    // Stone arcade ('arkada') on the palace's west side: posts and the beam on them, up to the palace's wall (its round arches: 9b)
    for (let i = 0; i < 4; i++) {
      const ax = dx - 14.5 - i * 3.0, [bx, bw] = [[0.75, 2.5], [-2, 3], [-5, 3], [-8.2, 3.4]][i];
      box('arkada', '#f2e6c8', ax, dy + 2.6, dz + 4.2, 0.65, 5.2, 1.4, { bleed: '#cec09e' });
      box('arkada', '#f2e6c8', bx, dy + 4.8, dz + 4.2, bw, 0.9, 1.4, { bleed: '#cec09e', wall: false, orb: 'arkada' });
    }
    // Christ the Saviour, the great church of the town (props), at (34, dy, -26): stone striped in two tones, a cross of gables, arched windows, the bell tower
    // at its corner; its golden domes on their drums are the word ('zlatna')
    const zx = 34, zz = -26, SAND = '#f4e2bf', BAND = '#d99f80', tx = 41.25, tz = -20.4;
    const gold = (x, y, z, w, h) => add(DOME, 'zlatna', '#f0c434', mat4(x, dy + y, z, 0, 0, 0, [w, h, w]), { bleed: '#c4961a', hull: true, solid: true, orb: 'zlatna' });
    const cross = (x, y, z, k) => { box('zlatna', '#e8b82c', x, dy + y, z, 0.13 * k, 1.5 * k, 0.13 * k, { hull: true }); box('zlatna', '#e8b82c', x, dy + y + 0.22 * k, z, 0.8 * k, 0.13 * k, 0.13 * k, { hull: true }); };
    const stripes = (x, z, w, from, to) => { for (let y = from; y < to; y += 1.5) box('props', BAND, x, dy + y, z, w + 0.1, 0.55, w + 0.1, { bleed: '#b0755a', noOutline: true, solid: false }); };
    const arch = (x, y, z, w, h, ry, col = '#7f97a8') => add(ARCH, 'props', col, mat4(x, dy + y, z, ry, 0, 0, [w, h, 0.2]), { bleed: '#54697a', solid: false });
    box('props', SAND, zx, dy + 3.4, zz, 11.5, 6.8, 11.5, { bleed: '#d8bd90', pat: PAT.blocks, ps: 0.6, wall: false });
    stripes(zx, zz, 11.5, 0.9, 6.6);
    box('props', SAND, zx, dy + 8.0, zz, 6.0, 2.4, 11.5, { bleed: '#d8bd90', pat: PAT.blocks, ps: 0.6, wall: false });
    box('props', SAND, zx, dy + 7.97, zz, 11.5, 2.34, 6.06, { bleed: '#d8bd90', pat: PAT.blocks, ps: 0.6, wall: false });
    for (const ry of [0, Math.PI / 2]) add(gableRoof(6.6, 12.1, 1.7), 'props', '#b8643e', mat4(zx, dy + 9.16 - ry * 0.03, zz, ry), { bleed: '#874022', solid: true });
    cyl('props', SAND, zx, dy + 10.9, zz, 3.05, 3.8, { oct: true, bleed: '#d8bd90', solid: true });
    cyl('props', BAND, zx, dy + 12.65, zz, 3.3, 0.36, { bleed: '#b0755a', wall: false });
    gold(zx, 12.8, zz, 3.3, 3.2); cross(zx, 16.6, zz, 1);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; arch(zx + Math.sin(a) * 2.82, 11.7, zz + Math.cos(a) * 2.82, 0.85, 1.3, a); }
    for (const ox of [-4.4, 4.4]) for (const oz of [-4.4, 4.4]) { cyl('props', SAND, zx + ox, dy + 7.6, zz + oz, 1.24, 1.7, { bleed: '#d8bd90', solid: true }); gold(zx + ox, 8.42, zz + oz, 1.34, 1.5); }
    for (let k = 0; k < 4; k++) {      // on each of the four fronts one great window, two small ones; the door towards the square
      const a = k * Math.PI / 2, c = Math.cos(a), d = Math.sin(a), at = (u, y, w, h, col) => arch(zx + d * 5.8 + c * u, y, zz + c * 5.8 - d * u, w, h, a, col);
      at(0, 6.9, 2.6, 3.4); for (const u of [-3.9, 3.9]) at(u, 3.4, 1.0, 2.3); at(0, 1.7, 2.0, 3.4, k ? '#7f97a8' : '#6e4a2e');
    }
    box('props', SAND, tx, dy + 8.3, tz, 3.0, 16.6, 3.0, { bleed: '#d8bd90', pat: PAT.blocks, ps: 0.6, wall: false }); stripes(tx, tz, 3.0, 0.9, 12.6);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; arch(tx + Math.sin(a) * 1.5, 14.6, tz + Math.cos(a) * 1.5, 1.5, 2.6, a, '#5c4636'); }
    box('props', BAND, tx, dy + 16.75, tz, 3.5, 0.34, 3.5, { bleed: '#b0755a', wall: false });
    cyl('props', SAND, tx, dy + 17.4, tz, 1.25, 1.1, { bleed: '#d8bd90', solid: true }); gold(tx, 17.9, tz, 1.45, 1.9); cross(tx, 20.5, tz, 0.8);
  }

  // National Theatre ('pozoriste') & Art Gallery ('galerija') on civic square
  {
    const px = 42, pz = -46, py = CITY_Y;
    box('pozoriste', '#f4e6cc', px, py + 4.4, pz, 16, 8.8, 11, { bleed: '#d4c2a2' });
    add(gableRoof(16.8, 11.8, 2.5), 'pozoriste', '#b85636', mat4(px, py + 8.8, pz), { bleed: '#883c22', solid: true, orb: 'pozoriste' });
    box('pozoriste', '#c83430', px, py + 2.4, pz + 5.65, 6.4, 3.2, 0.3, { solid: false });
    // its portico: steps, four columns, a gable; windows beside it
    box('pozoriste', '#e6dcc6', px, py + 0.2, pz + 6.9, 11.4, 0.44, 3.0, { bleed: '#c0b49a', wall: false });
    for (const x of [-4.5, -1.5, 1.5, 4.5]) cyl('pozoriste', '#faf4e6', px + x, py + 3.5, pz + 7.7, 0.34, 6.3, { bleed: '#d2c8b2', solid: true });
    box('pozoriste', '#f4e6cc', px, py + 7.0, pz + 6.95, 11, 0.8, 2.8, { bleed: '#d4c2a2' });
    add(gableRoof(11.6, 3.2, 1.7), 'pozoriste', '#e0c89a', mat4(px, py + 7.37, pz + 6.95), { bleed: '#b89c6a', solid: true });
    for (const x of [-6.7, 6.7]) for (const y of [2.6, 6.2]) add(PANE, 'pozoriste', '#7d97a6', mat4(px + x, py + y, pz + 5.55, 0, 0, 0, [1.2, 1.9, 1]), { bleed: '#546c7a', solid: false });
    // Art Gallery ('galerija') with framed canvases visible on terrace wall at (20, py, -48)
    const gx = 20, gz = -48;
    box('galerija', '#f6f2e8', gx, py + 3.6, gz, 13, 7.2, 9.5, { bleed: '#d6d0c0' });
    box('galerija', '#5a6e7e', gx, py + 7.4, gz, 13.6, 0.65, 10.0, { bleed: '#3e4e5c', wall: false, orb: 'galerija' });
    for (const [dx, col] of [[-3.4, '#e06444'], [0, '#3888b8'], [3.4, '#e6b830']]) {
      box('galerija', '#8a6238', gx + dx, py + 3.2, gz + 4.82, 2.2, 1.7, 0.14, { solid: false });
      box('galerija', col, gx + dx, py + 3.2, gz + 4.90, 1.85, 1.35, 0.08, { noOutline: true, solid: false });
    }
  }

  // Trg Krajine square paving (props), fountain ('fontana'), bronze statue ('kip') & newsstand kiosk ('kiosk')
  box('props', '#e8e2d2', 14, CITY_Y - 0.11, -14, 34, 0.36, 16, { bleed: '#c6bfb0', pat: PAT.cobble, wall: false });      // (the paving lies 5 to 7 cm over the grass)
  {
    const fx = 14, fz = -14, fy = CITY_Y;
    cyl('fontana', '#dfd8c6', fx, fy + 0.45, fz, 2.8, 0.9, { bleed: '#b8b09e', solid: true });
    cyl('fontana', '#52c4d4', fx, fy + 0.83, fz, 2.35, 0.25, { pat: PAT.water, noOutline: true });
    cyl('fontana', '#dcd4c2', fx, fy + 1.55, fz, 0.42, 1.6, { solid: true });
    cyl('fontana', '#dfd8c6', fx, fy + 2.25, fz, 1.15, 0.26);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      add(MOUND, 'fontana', '#ccf0f8', mat4(fx + Math.cos(a) * 0.85, fy + 2.1 + (k % 2) * 0.4, fz + Math.sin(a) * 0.85, 0, 0, 0, [0.12, 0.32, 0.12]), { noOutline: true });
    }
  }
  // Bronze statue of Petar Kočić ('kip') at (32, CITY_Y, -14)
  {
    const sx = 32, sz = -14, sy = CITY_Y;
    box('kip', '#dcd4c2', sx, sy + 0.85, sz, 1.65, 1.7, 1.65, { bleed: '#b6ae9c' });
    // a man in a long open coat, a book in his hand
    const BR = '#5d6d5c', BD = { bleed: '#33423a' }, FZ = sz;
    box('kip', BR, sx, sy + 1.76, FZ, 1.0, 0.12, 1.0, BD);
    for (const u of [-0.15, 0.15]) { cyl('kip', BR, sx + u, sy + 2.25, FZ, 0.12, 0.9, BD); box('kip', BR, sx + u, sy + 1.88, FZ + 0.1, 0.2, 0.13, 0.42, BD); }
    add(new THREE.CylinderGeometry(0.62, 1, 1, 9), 'kip', BR, mat4(sx, sy + 2.95, FZ - 0.04, 0, 0, 0, [0.42, 1.15, 0.32]), { ...BD, hull: true });
    sph('kip', BR, sx, sy + 3.48, FZ, 0.38, 0.17, 0.24, BD);
    for (const [u, ry, rx] of [[-0.42, 0, 0.12], [0.4, 0, -0.2]]) cyl('kip', BR, sx + u, sy + 3.12, FZ + 0.05, 0.1, 0.78, { ...BD, ry, rx, rz: u * 0.35 });
    cyl('kip', BR, sx + 0.3, sy + 2.86, FZ + 0.28, 0.085, 0.5, { ...BD, rx: 1.35, rz: 0.5 });
    box('kip', '#74846e', sx + 0.16, sy + 2.98, FZ + 0.44, 0.34, 0.44, 0.09, { ...BD, rx: -0.35 });
    cyl('kip', BR, sx, sy + 3.66, FZ, 0.09, 0.2, BD); sph('kip', BR, sx, sy + 3.86, FZ + 0.02, 0.19, 0.23, 0.2, BD);
    sph('kip', '#46554a', sx, sy + 3.96, FZ - 0.05, 0.21, 0.17, 0.2, BD); box('kip', '#46554a', sx, sy + 3.79, FZ + 0.2, 0.2, 0.05, 0.05, { ...BD, noOutline: true });      // (hair and moustache)
  }
  // Street kiosk ('kiosk') at (2, CITY_Y, -14)
  {
    const kx = 2, kz = -14, ky = CITY_Y;
    box('kiosk', '#2b6ea8', kx, ky + 1.4, kz, 3.2, 2.8, 2.6, { bleed: '#1c4d78' });
    box('kiosk', '#f2c230', kx, ky + 2.95, kz, 3.6, 0.35, 3.0, { bleed: '#c4961a', wall: false, orb: 'kiosk' });
    box('kiosk', '#bfe4f2', kx, ky + 1.65, kz + 1.32, 2.2, 1.15, 0.12, { solid: false });
  }

  // ==================== 5. GOSPODSKA ULICA, SHOPS, CAFES & BANJA LUKA FOOD ====================
  // Pedestrian promenade pavement (props) along x = -34..4, z = -34..-22
  box('props', '#ece4d4', -16, CITY_Y - 0.11, -28, 38, 0.32, 14, { bleed: '#cac2b0', pat: PAT.cobble, wall: false });
  // Pastel Austro-Hungarian townhouses on north edge of Gospodska: Bookshop ('knjizara'), Flower Shop ('cvjecara'), Cafe ('kafic')
  {
    const py = CITY_Y, pz = -39;
    // Bookshop ('knjizara') at (-28, py, pz)
    box('knjizara', '#f2d6a6', -28, py + 4.0, pz, 9.6, 8.0, 8.2, { bleed: '#d2b484' });
    add(gableRoof(10.2, 8.8, 2.2), 'knjizara', '#c45c38', mat4(-28, py + 8.0, pz), { bleed: '#924022', solid: true, orb: 'knjizara' });
    // Books stacked neatly inside bookshop display
    for (let k = 0; k < 5; k++) box('knjizara', ['#d94234', '#2a78b8', '#48a056', '#e6b228', '#8a58b8'][k], -30 + k * 1.0, py + 1.15, pz + 4.35, 0.72, 0.95, 0.32, { solid: false });
    // Flower shop ('cvjecara') + bouquets ('buket') at (-17, py, pz)
    box('cvjecara', '#f4c8cc', -17, py + 3.8, pz, 9.4, 7.6, 8.2, { bleed: '#d4a6aa' });
    add(gableRoof(10.0, 8.8, 2.1), 'cvjecara', '#b85436', mat4(-17, py + 7.6, pz), { bleed: '#883a22', solid: true, orb: 'cvjecara' });
    for (const [dx, col] of [[-2.4, '#e03e44'], [-1.1, '#f2c430'], [0.4, '#d868a8'], [1.9, '#8a58c8']]) {
      cyl('buket', '#a9bcc8', -17 + dx, py + 0.4, pz + 4.65, 0.28, 0.62, { bleed: '#74899a' });      // (a zinc bucket; the paper round the flowers: 9b)
      sph('buket', '#5c9a4c', -17 + dx, py + 1.3, pz + 4.65, 0.38, 0.32, 0.38, { bleed: '#38692e' });
      for (let k = 0; k < 8; k++) { const t = k ? (k < 5 ? 0.75 : 1.3) : 0, a = k * 1.57 + (k > 4 ? 0.8 : 0); add(PETALS, 'buket', k % 3 ? col : '#fbf3e4', mat4(-17 + dx + Math.sin(t) * Math.sin(a) * 0.385, py + 1.31 + Math.cos(t) * 0.345, pz + 4.65 + Math.sin(t) * Math.cos(a) * 0.385, a, t, 0, [0.19, 1, 0.19]), { bleed: k % 3 ? '#8c3040' : '#d2b98a', solid: false }); }
    }
    for (const [t, x, h] of [['knjizara', -28, 6.0], ['cvjecara', -17, 5.7], ['kafic', -6, 6.2]]) for (const u of [-3, 0, 3]) {      // the windows of the flats upstairs, and those at the back
      add(PANE, t, '#7d97a6', mat4(x + u, py + h, pz + 4.15, 0, 0, 0, [1.15, 1.75, 1]), { bleed: '#546c7a', solid: false });
      for (const y of [2.4, h]) add(PANE, t, '#7d97a6', mat4(x + u, py + y, pz - 4.15, Math.PI, 0, 0, [1.15, 1.75, 1]), { bleed: '#546c7a', solid: false });
    }
    // Shop window glass frames ('izlog') & striped awnings ('tenda') across Gospodska facades
    for (const ix of [-28, -17, -6]) {
      box('izlog', '#b8e0f0', ix, py + 1.75, pz + 4.18, 5.8, 2.5, 0.16, { bleed: '#84b8d0', solid: false });
      box('izlog', '#523828', ix, py + 3.05, pz + 4.22, 6.1, 0.22, 0.24, { solid: false });
      box('tenda', '#d93e34', ix, py + 3.45, pz + 5.2, 6.4, 0.24, 2.2, { rx: 0.28, bleed: '#a4261e', solid: true, wall: false, orb: 'tenda' });
      box('tenda', '#faf6ec', ix, py + 3.48, pz + 5.2, 2.2, 0.24, 2.22, { rx: 0.28, noOutline: true, wall: false, orb: 'tenda' });
    }
    // Sidewalk Cafe ('kafic') at (-6, py, pz)
    box('kafic', '#d8e8d4', -6, py + 4.2, pz, 9.6, 8.4, 8.2, { bleed: '#b4cab0' });
    add(gableRoof(10.2, 8.8, 2.2), 'kafic', '#c4603a', mat4(-6, py + 8.4, pz), { bleed: '#924424', solid: true, orb: 'kafic' });
    // Outdoor cafe tables & Banja Luka specialties along z = -31.5
    const CTABS = [[-22, -31.5], [-14, -31.5], [-8, -31.5], [-2, -31.5]];
    for (const [tx, tz] of CTABS) {
      cyl('kafic', '#4a382c', tx, py + 0.45, tz, 0.08, 0.82);
      cyl('kafic', '#faf4e6', tx, py + 0.86, tz, 0.78, 0.10, { bleed: '#d6cebe', solid: true });
    }
    const ty = py + 0.94;
    // Banja Luka square flatbread bun ('lepinja'), clotted cream ('kajmak') & chopped red onion ('luk') at (-22, ty, -31.5)
    sph('lepinja', '#dba75c', -22.24, ty + 0.125, -31.5, 0.36, 0.125, 0.36, { bleed: '#a8712c', solid: false });
    for (const k of [-0.16, 0, 0.16]) { const P = (u) => { const x = k + u * 0.05, z = u * Math.sqrt(0.1296 - k * k) * 0.8; return [-22.24 + x, ty + 0.13 + 0.125 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.1296)), -31.5 + z]; }; b.ink.push(...P(-1), ...P(0), ...P(0), ...P(1)); b.press.push(60, 84, 0, 0, 84, 60, 0, 0); }      // (the marks of the grill)
    cyl('props', '#a9804e', -21.6, ty + 0.06, -31.42, 0.3, 0.16, { bleed: '#7a5630' });      // the wooden bowl of the kajmak
    sph('kajmak', '#fdf7e2', -21.6, ty + 0.17, -31.42, 0.265, 0.15, 0.265, { bleed: '#cdb67c' });
    for (const [ox, oy, oz, q] of [[0.05, 0.3, 0.03, 0.15], [-0.12, 0.27, 0.08, 0.1], [0.06, 0.26, -0.13, 0.11]]) sph('kajmak', '#fffaea', -21.6 + ox, ty + oy, -31.42 + oz, q, q * 0.62, q, { bleed: '#d3bd86' });
    sph('luk', '#a83c78', -21.9, ty + 0.11, -30.98, 0.16, 0.12, 0.16, { bleed: '#7a2454' });
    sph('luk', '#c45492', -22.15, ty + 0.11, -31.02, 0.14, 0.10, 0.14);
    for (const [x, z, y, r] of [[-21.9, -30.98, 0.12, 0.16], [-22.15, -31.02, 0.1, 0.14]]) {      // (the dry tip of an onion, and the lines of its skins)
      cone('luk', '#d9a86a', x, ty + 0.11 + y + 0.05, z, 0.035, 0.15, { bleed: '#a87a40' });
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3, P = (q) => [x + Math.sin(a) * Math.sin(q) * r * 1.03, ty + 0.11 + Math.cos(q) * y * 1.03, z + Math.cos(a) * Math.sin(q) * r * 1.03]; b.ink.push(...P(0.3), ...P(0.95), ...P(0.95), ...P(1.6)); b.press.push(60, 80, 0, 0, 80, 50, 0, 0); }
    }
    // Festive layered cake ('torta') at (-14, ty, -31.5)
    cyl('torta', '#f8d8dc', -14, ty + 0.14, -31.5, 0.34, 0.26, { bleed: '#d8a4ac' });
    cyl('torta', '#faf6ec', -14, ty + 0.32, -31.5, 0.24, 0.18, { bleed: '#dcd4c4' });
    sph('torta', '#e03838', -14, ty + 0.45, -31.5, 0.09, 0.09, 0.09);
    // Sugar-dusted doughnuts ('krofna') at (-8, ty, -31.5)
    for (const [dx, dz] of [[-0.2, 0], [0.22, 0.08], [0, -0.22]]) {
      add(TORUS, 'krofna', '#d89844', mat4(-8 + dx, ty + 0.08, -31.5 + dz, 0, Math.PI / 2, 0, [0.14, 0.14, 0.16]), { bleed: '#a87024', hull: true });
    }
    // Golden flaky croissants ('kroasan') at (-2, ty, -31.5)
    for (const [dx, dy, dz, ry2, rx] of [[-0.27, 0.13, 0.1, 0.3, -1.25], [0.28, 0.13, 0.12, -0.35, -1.25], [0, 0.17, -0.18, 0.05, -0.95]]) {
      add(ROLL, 'kroasan', '#e2a346', mat4(-2 + dx, ty + dy, -31.5 + dz, ry2, rx, 0, [0.21, 0.21, 0.24]), { bleed: '#a8691c', edge: 60, hull: true });
    }
    // Red flower planters & red accent bench ('crvena') along Gospodska at (-13.8, py, -24.5)
    box('crvena', '#d9322c', -13.8, py + 0.52, -24.5, 2.4, 0.48, 0.72, { bleed: '#a21e1a' });
    box('crvena', '#d9322c', -13.8, py + 0.96, -24.8, 2.4, 0.48, 0.12);
    for (const rx of [-16, -11.6]) { cyl('props', '#b8a68a', rx, py + 0.24, -24.5, 0.44, 0.48, { bleed: '#8e7c60' }); sph('crvena', '#e02c28', rx, py + 0.78, -24.5, 0.56, 0.48, 0.56, { bleed: '#a21818' }); }
    for (const rx of [-14.7, -12.9]) box('props', '#5a4a3c', rx, py + 0.15, -24.5, 0.14, 0.32, 0.6, { solid: false });
  }

  // ==================== 6. PARK PETAR KOČIĆ, GREEN AVENUE OF 7 TREES & FLORA ====================
  // Shady green avenue ('aleja') + neat row of 7 tall chestnut trees ('sedam') along x = 44..72, z = -34..8
  box('aleja', '#ddd6c4', 52, CITY_Y - 0.07, -15.4, 8.2, 0.24, 50.8, { bleed: '#b8b09c', pat: PAT.cobble, wall: false });
  for (let i = 0; i < 7; i++) {
    const az = -38 + i * 7.2;
    cyl('sedam', '#6c4e32', 47.2, CITY_Y + 2.2, az, 0.34, 4.4, { bleed: '#4c3420', solid: true });
    add(ICO, 'sedam', '#4a8e42', mat4(47.2, CITY_Y + 5.6, az, i, 0, 0, [2.65, 2.3, 2.65]), { bleed: '#30662a', hull: true, solid: true, orb: 'sedam' });
    for (let k = 0; k < 6; k++) { const a = k * 2.4 + i, q = 0.35 + (k % 3) * 0.3; add(CANDLE, 'sedam', '#fff8ea', mat4(47.2 + 2.5 * Math.sin(q) * Math.cos(a), CITY_Y + 5.85 + 2.2 * Math.cos(q), az + 2.5 * Math.sin(q) * Math.sin(a), a, 0, 0, [0.21, 0.75, 0.21]), { bleed: '#f0b9bd', hull: true, solid: false }); }      // (their candles of blossom)
    // Mirror avenue trees on east side ('aleja')
    cyl('aleja', '#6c4e32', 56.8, CITY_Y + 2.1, az, 0.32, 4.2, { solid: true });
    add(ICO, 'aleja', '#549a4a', mat4(56.8, CITY_Y + 5.4, az, i, 0, 0, [2.45, 2.1, 2.45]), { bleed: '#366e30', hull: true, solid: true, orb: 'aleja' });
  }

  // Lush city park ('park'), wide green lawn ('travnjak') & octagonal gazebo ('paviljon') at (68, CITY_Y, -28)
  box('park', '#dcd6c4', 68, CITY_Y - 0.06, -28, 22, 0.22, 22, { bleed: '#b8b2a0', pat: PAT.cobble, wall: false });
  box('travnjak', '#66aa4c', 68, CITY_Y - 0.04, -52, 28, 0.18, 22, { bleed: '#448230', noOutline: true, wall: false });
  // Octagonal glass-and-wood park pavilion ('paviljon') at (68, CITY_Y, -28)
  {
    const px = 68, pz = -28, py = CITY_Y;
    cyl('paviljon', '#e4dcc8', px, py + 0.35, pz, 4.2, 0.7, { oct: true, bleed: '#beb6a2', solid: true });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      cyl('paviljon', '#faf6ec', px + Math.cos(a) * 3.5, py + 2.3, pz + Math.sin(a) * 3.5, 0.14, 3.4, { solid: true });
    }
    cone('paviljon', '#3c7a58', px, py + 5.2, pz, 4.6, 2.4, { bleed: '#24523a', solid: true, orb: 'paviljon' });
  }

  // Mighty oak tree ('hrast') at (66, CITY_Y, -46) & slender white birch ('breza') at (78, CITY_Y, -44)
  {
    const hx = 66, hz = -46, hy = CITY_Y;
    cyl('hrast', '#5e4228', hx, hy + 2.4, hz, 0.58, 4.8, { bleed: '#3e2a18', solid: true });
    sph('hrast', '#3e7c38', hx, hy + 6.4, hz, 4.2, 3.2, 4.0, { bleed: '#245422', solid: true, orb: 'hrast' });
    sph('hrast', '#529446', hx + 1.8, hy + 5.8, hz + 1.2, 2.6, 2.2, 2.5, { noOutline: true, solid: true, orb: 'hrast' });
    const bx = 78, bz = -44;
    cyl('breza', '#f4f2ec', bx, hy + 3.0, bz, 0.22, 6.0, { bleed: '#c8c6be', solid: true });
    for (const dy of [1.2, 2.4, 3.6, 4.8]) box('breza', '#2e3034', bx, hy + dy, bz + 0.2, 0.24, 0.08, 0.06, { solid: false });
    sph('breza', '#7cc25a', bx, hy + 6.8, bz, 2.2, 2.6, 2.1, { bleed: '#549638', solid: true, orb: 'breza' });
  }

  // Park flora: red roses ('ruza'), tall sunflowers ('suncokret'), purple violets ('ljubicica'), trimmed shrubs ('grm')
  // Roses along sunny trellis at (60, CITY_Y, -14)
  for (let i = 0; i < 6; i++) {
    const rx = 57 + i * 1.15, rz = -14;
    cyl('ruza', '#3c7834', rx, CITY_Y + 0.5, rz, 0.04, 1.0, { oct: true });
    sph('ruza', '#d92e3a', rx, CITY_Y + 1.05, rz, 0.28, 0.24, 0.28, { bleed: '#9c1822' });
    for (const [h, sd] of [[0.42, 1], [0.6, -1]]) add(FOAM, 'ruza', '#4a8c3e', mat4(rx + sd * 0.17, CITY_Y + h + 0.06, rz + 0.03, sd * 0.2, 0.5, sd * 0.5, [0.17, 1, 0.13]), { bleed: '#2c5e26', noOutline: true });
    const P = (t, a) => [rx + Math.sin(t) * Math.sin(a) * 0.285, CITY_Y + 1.05 + Math.cos(t) * 0.246, rz + Math.sin(t) * Math.cos(a) * 0.285];      // (its petals: a snail's line on top, bows round it)
    for (let k = 0; k < 9; k++) { b.ink.push(...P(0.12 + k * 0.1, k * 1.1 + i), ...P(0.22 + k * 0.1, k * 1.1 + 1.1 + i)); b.press.push(76, 84, 0, 0); }
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; b.ink.push(...P(1.05, a), ...P(1.55, a + 0.35), ...P(1.55, a + 0.35), ...P(2.0, a + 1.0)); b.press.push(84, 84, 0, 0, 84, 50, 0, 0); }
  }
  // Tall sunflowers ('suncokret') at (74, CITY_Y, -14)
  for (let i = 0; i < 5; i++) {
    const sx = 72 + i * 1.15, sz = -14 + (i % 2) * 0.7;
    cyl('suncokret', '#4c8838', sx, CITY_Y + 1.1, sz, 0.06, 2.2);
    sph('suncokret', '#f4c824', sx, CITY_Y + 2.28, sz, 0.42, 0.42, 0.14, { bleed: '#c89a14' });
    sph('suncokret', '#4a301e', sx, CITY_Y + 2.28, sz + 0.10, 0.20, 0.20, 0.08, { hull: false });
  }
  // Purple violets ('ljubicica') at (62, CITY_Y, -38)
  for (let i = 0; i < 9; i++) {
    const lx = 60 + (i % 3) * 0.95, lz = -38 + Math.floor(i / 3) * 0.85;
    add(MOUND, 'ljubicica', '#4c843c', mat4(lx, CITY_Y + 0.18, lz, lx, 0, 0, [0.35, 0.16, 0.35]), { noOutline: true });
    sph('ljubicica', '#7a44c2', lx, CITY_Y + 0.36, lz, 0.22, 0.16, 0.22, { bleed: '#542894' });
  }
  // Trimmed rounded park shrubs ('grm') at (78, CITY_Y, -28)
  for (let i = 0; i < 5; i++) {
    add(ICO, 'grm', '#44863c', mat4(77 + (i % 2) * 2.2, CITY_Y + 0.75, -33 + i * 2.4, i, 0, 0, [1.18, 0.85, 1.18]), { bleed: '#2a5e24', hull: true, solid: true });
  }
  // Park bench for sparrow & broad sunny leaf for ladybug (props)
  box('props', '#8c6238', 62, CITY_Y + 0.45, -24, 2.2, 0.14, 0.65);
  for (const u of [-0.85, 0.85]) box('props', '#6a482a', 62 + u, CITY_Y + 0.2, -24, 0.12, 0.42, 0.55, { solid: false });
  cyl('props', '#3f7c34', 60, CITY_Y + 0.21, -18, 0.045, 0.46);
  for (const [ry, y, L, x, z] of [[0.3, 0.45, 1.35, 0, 0], [2.4, 0.24, 0.9, 0.42, -0.4], [4.2, 0.2, 0.85, -0.5, -0.3]]) add(small.LEAF, 'props', '#4e9640', mat4(60 + x, CITY_Y + y, -18 + z, ry, 0, 0, [L * 0.75, 0.06, L]), { bleed: '#33702c', solid: true });

  // ==================== 7. PARK MLADEN STOJANOVIĆ (TENNIS, BASKETBALL, PLAYGROUND) ====================
  // Red-clay Tennis Court ('tenis') at (-56, CITY_Y, -44)
  {
    const tx = -56, tz = -44, ty = CITY_Y;
    box('tenis', '#c86a42', tx, ty + 0.05, tz, 14.5, 0.12, 22.0, { bleed: '#9c4c2a', wall: false });
    // White court lines
    box('tenis', '#faf8f2', tx, ty + 0.12, tz - 10.2, 12.6, 0.04, 0.14, { wall: false });
    box('tenis', '#faf8f2', tx, ty + 0.12, tz + 10.2, 12.6, 0.04, 0.14, { wall: false });
    box('tenis', '#faf8f2', tx - 6.3, ty + 0.12, tz, 0.14, 0.04, 20.4, { wall: false });
    box('tenis', '#faf8f2', tx + 6.3, ty + 0.12, tz, 0.14, 0.04, 20.4, { wall: false });
    // Tennis net across centre
    for (const dx of [-6.8, 6.8]) cyl('tenis', '#384048', tx + dx, ty + 0.6, tz, 0.07, 1.2, { solid: true });
    box('tenis', '#faf8f2', tx, ty + 1.05, tz, 13.6, 0.12, 0.1, { solid: false });
    box('tenis', '#d4dce2', tx, ty + 0.56, tz, 13.5, 0.86, 0.015, { solid: false });
  }
  // Basketball court ('kosarka') + hoop ('kos') at (-56, CITY_Y, -70)
  {
    const bx = -56, bz = -70, by = CITY_Y;
    box('kosarka', '#74828e', bx, by + 0.05, bz, 15.0, 0.12, 14.0, { bleed: '#54606a', wall: false });
    box('kosarka', '#faf8f2', bx, by + 0.12, bz, 13.8, 0.04, 0.14, { wall: false });
    // Basketball hoop & backboard ('kos') at north end of court
    const hx = bx, hz = bz - 6.2;
    cyl('kos', '#424a52', hx, by + 1.85, hz - 0.55, 0.11, 3.7, { solid: true });
    box('kos', '#424a52', hx, by + 3.5, hz - 0.28, 0.14, 0.14, 0.62);      // the arm that carries the board
    box('kos', '#faf8f2', hx, by + 3.55, hz, 1.9, 1.25, 0.12, { bleed: '#aab7c6', solid: true });
    box('kos', '#e05828', hx, by + 3.45, hz + 0.08, 0.72, 0.56, 0.04, { solid: false });
    add(TORUS, 'kos', '#e05828', mat4(hx, by + 3.12, hz + 0.42, 0, Math.PI / 2, 0, [0.34, 0.34, 0.22]), { hull: true });
    for (let k = 0; k < 10; k++) for (const s of [-1, 1]) {      // the net, drawn with the pen
      const P = (u, q, y) => [hx + Math.sin(u) * q, by + y, hz + 0.42 + Math.cos(u) * q], a = k / 10 * Math.PI * 2, e = s * Math.PI / 10, A = P(a, 0.33, 3.1), M = P(a + e, 0.26, 2.84), E = P(a, 0.2, 2.56);
      b.ink.push(...A, ...M, ...M, ...E); b.press.push(80, 70, 0, 0, 70, 60, 0, 0);
    }
  }
  // Playground wooden seesaw ('klackalica') & sandbox ('pjescanik') at (-72, CITY_Y, -34)
  {
    const kx = -72, kz = -34, ky = CITY_Y;
    box('klackalica', '#6e4c2e', kx, ky + 0.42, kz, 0.45, 0.84, 0.65, { solid: true });
    box('klackalica', '#e05838', kx, ky + 0.92, kz, 4.4, 0.14, 0.46, { rz: 0.18, bleed: '#aa3820', solid: true });
    for (const dx of [-1.85, 1.85]) box('klackalica', '#f2c430', kx + dx, ky + 0.92 + dx * 0.18 + 0.18, kz, 0.48, 0.10, 0.46, { rz: 0.18, solid: false });
    // Timber sandbox ('pjescanik') at (-72, ky, -44)
    const sx = -72, sz = -44;
    box('pjescanik', '#a87846', sx, ky + 0.28, sz, 4.8, 0.56, 4.8, { bleed: '#7e5630', solid: true });
    box('pjescanik', '#ebd08a', sx, ky + 0.36, sz, 4.1, 0.42, 4.1, { bleed: '#c8ab62', noOutline: true, solid: false });
    cyl('pjescanik', '#e04838', sx + 0.8, ky + 0.75, sz + 0.6, 0.22, 0.36);
  }

  // ==================== 8. BANJ BRDO MONUMENT ('spomenik' — STAGE 2 LAST ORB!) ====================
  {
    const mx = 0, mz = 92, my = blGroundY(mx, mz);
    // Lush dark-green forest trees ringing Banj brdo hillside (props)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = mx + Math.cos(a) * rr(14, 28), rz = mz + Math.sin(a) * rr(12, 22);
      const ry = blGroundY(rx, rz);
      cyl('props', '#5e4228', rx, ry + 1.4, rz, 0.28, 2.8);
      add(ICO, 'props', i % 2 ? '#3e7a3c' : '#4e8c44', mat4(rx, ry + 4.0, rz, i, 0, 0, [2.45, 2.6, 2.45]), { bleed: '#265224', hull: true, solid: true });
    }
    // Iconic stepped white stone terrace & soaring modernist Banj brdo monument ('spomenik')
    box('spomenik', '#e8e2d4', mx, my - 0.25, mz, 13.0, 3.1, 9.0, { bleed: '#c2baa8', wall: false, orb: 'spomenik' });
    box('spomenik', '#f2ede0', mx, my + 1.65, mz, 9.2, 0.85, 6.4, { bleed: '#ccc4b2', wall: false, orb: 'spomenik' });
    // Sculpted white limestone memorial pylon rising proudly over the whole city
    box('spomenik', '#faf7ef', mx, my + 7.2, mz, 4.2, 10.6, 2.4, { bleed: '#d6d0c2', wall: false, orb: 'spomenik' });
    box('spomenik', '#f4f0e4', mx - 2.6, my + 5.2, mz, 1.8, 6.6, 2.0, { bleed: '#d0cab8', wall: false, orb: 'spomenik' });
    box('spomenik', '#f4f0e4', mx + 2.6, my + 5.2, mz, 1.8, 6.6, 2.0, { bleed: '#d0cab8', wall: false, orb: 'spomenik' });
    box('spomenik', '#e8c448', mx, my + 12.8, mz, 1.2, 1.2, 1.2, { wall: false, orb: 'spomenik' });
  }

  // ==================== 9. PEOPLE & WILDLIFE ====================
  const people = [
    // Standing dajak boatman ('dajakas' holding 'motka') on dajak[0]
    { kind: 'blDajak', tag: 'dajakas', x: -6.2, y: 0.42, z: vrbasCenterZ(-8) - 1.5, ry: -Math.PI / 2, top: '#faf6ec', bottom: '#265080', poleTag: 'motka' },
    // Stage musicians in Kastel ('violina', 'bubanj', 'truba')
    { kind: 'blViolin', tag: 'koncert', x: -39.0, y: CITY_Y + 1.12, z: -8.0, ry: 0.2, woman: true, scarfChoice: 'no', top: '#d94c44', bottom: '#263444', violinTag: 'violina' },
    { kind: 'blDrum', tag: 'koncert', x: -36.0, y: CITY_Y + 1.12, z: -8.6, ry: 0, top: '#2b6ea8', bottom: '#2c343e', drumTag: 'bubanj' },
    { kind: 'blTrumpet', tag: 'koncert', x: -33.0, y: CITY_Y + 1.12, z: -8.0, ry: -0.2, top: '#e2a628', bottom: '#263444', trumpetTag: 'truba' },
    // Joyful dancing couple ('plesati') + seated listeners ('slusati') + audience ('publika') in Kastel yard
    { kind: 'blDance', tag: 'plesati', x: -37.2, y: CITY_Y, z: -1.8, ry: 1.4, woman: true, scarfChoice: 'no', top: '#e85a68', bottom: '#2c5480' },
    { kind: 'blDance', tag: 'plesati', x: -35.4, y: CITY_Y, z: -1.8, ry: -1.4, top: '#3c7aa8', bottom: '#3a424c' },
    { kind: 'blListen', tag: 'slusati', x: -38.5, y: CITY_Y + 0.02, z: 3.28, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#589c68', bottom: '#3a4856' },
    { kind: 'blListen', tag: 'slusati', x: -35.5, y: CITY_Y + 0.02, z: 3.28, ry: Math.PI, top: '#c87238', bottom: '#344252' },
    { kind: 'blListen', tag: 'publika', x: -39.5, y: CITY_Y + 0.02, z: 6.28, ry: Math.PI, top: '#4a78a8', bottom: '#2e3844' },
    { kind: 'blListen', tag: 'publika', x: -36.5, y: CITY_Y + 0.02, z: 6.28, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#d86888', bottom: '#3a4654' },
    { kind: 'blListen', tag: 'publika', x: -33.5, y: CITY_Y + 0.02, z: 6.28, ry: Math.PI, top: '#5e9654', bottom: '#343c46' },
    // Friendly Gospodska waitress ('konobarica')
    { kind: 'blWaitress', tag: 'konobarica', x: -11.0, y: CITY_Y + 0.05, z: -31.5, ry: 0.4, woman: true, scarfChoice: 'no', top: '#faf8f2', bottom: '#2c3a4c' },
    // Park Mladen Stojanović activities: scooter, frisbee, tennis ('reket'), basketball ('kosarka'), stroller ('kolica'), photographer, sketcher
    { kind: 'blScooter', tag: 'passerby', x: -42, y: CITY_Y, z: -34, ry: 0.5, sc: 0.72, top: '#e24a38', bottom: '#2c5480', scooterTag: 'romobil' },
    { kind: 'blFrisbee', tag: 'passerby', x: -44, y: CITY_Y, z: -56, ry: -0.6, top: '#f2b828', bottom: '#2a5a8a', sport: true, frisbeeTag: 'frizbi' },
    { kind: 'blTennis', tag: 'tenis', x: -56, y: CITY_Y + 0.12, z: -38, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#faf8f2', bottom: '#2b6ea8', sport: true, racketTag: 'reket' },
    { kind: 'blTennis', tag: 'tenis', x: -56, y: CITY_Y + 0.12, z: -50, ry: 0, top: '#2ca478', bottom: '#faf8f2', sport: true, racketTag: 'reket' },
    { kind: 'blBasket', tag: 'kosarka', x: -56, y: CITY_Y + 0.12, z: -72.5, ry: Math.PI, top: '#e04834', bottom: '#1e3858', sport: true, ballTag: 'kosarka' },
    { kind: 'blStroller', tag: 'passerby', x: 52, y: CITY_Y + 0.05, z: -6, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#6898c8', bottom: '#384654', strollerTag: 'kolica' },
    { kind: 'blPhoto', tag: 'fotograf', x: -12, y: CITY_Y, z: 11.2, ry: 0.3, top: '#4a5a68', bottom: '#363e46' },
    { kind: 'blDraw', tag: 'crtati', x: 65, y: CITY_Y + 0.05, z: -34, ry: -0.5, woman: true, scarfChoice: 'no', top: '#d87848', bottom: '#384a5e' },
    // Strollers along the green avenue & Gospodska ('passerby')
    { kind: 'walk', tag: 'passerby', x: -24, y: CITY_Y + 0.05, z: -26, to: [2, -26], speed: 1.1, woman: true, scarfChoice: 'no' },
    { kind: 'walk', tag: 'passerby', x: 54.4, y: CITY_Y + 0.05, z: -32, to: [54.4, 4], speed: 1.05 },
  ];

  const blAnimals = [
    { kind: 'heron', tag: 'caplja', x: 32, y: 0.06, z: vrbasCenterZ(32) - 6.8, ry: -0.6 },
    { kind: 'otter', tag: 'vidra', x: -36, y: 0.58, z: vrbasCenterZ(-36) - 8.5, ry: 1.87 },
    { kind: 'hedgehog', tag: 'jez', x: 64, y: CITY_Y, z: -42, ry: 0.9 },
    { kind: 'sparrow', tag: 'vrabac', x: 62, y: CITY_Y + 0.52, z: -24, ry: -0.4 },
    { kind: 'ladybug', tag: 'bubamara', x: 60, y: CITY_Y + 0.48, z: -18, ry: 0.2 },
    { kind: 'goose', tag: 'guska', x: 2, y: drawnY(2, vrbasCenterZ(2) - 10.5), z: vrbasCenterZ(2) - 10.5, ry: 0.8 },
  ];

  // ==================== 9b. WHAT A WORD'S PICTURE NEEDS TO BE KNOWN AT A GLANCE (built last: nothing above moves by a hair) ====================
  // The round arches of the arcade with a band round each, the heads and feet of its posts, the ledge on top
  {
    const y = CITY_Y, z = -23.8, STONE = { bleed: '#b39a64' };
    for (const [x, k] of [[0.9125, 0.9255], [-2, 1], [-5, 1], [-8, 1]]) {
      add(VAULT, 'arkada', '#f2e6c8', mat4(x, y + 3, z, 0, 0, 0, [k, 1, 1.3]), { bleed: '#cec09e' });
      add(BOW, 'arkada', '#dcc592', mat4(x, y + 3, z, 0, 0, 0, [k, 1, 1.5]), { ...STONE, solid: false });
    }
    for (const x of [-0.5, -3.5, -6.5, -9.5]) { box('arkada', '#dcc592', x, y + 2.89, z, 0.9, 0.22, 1.6, STONE); box('arkada', '#dcc592', x, y + 0.2, z, 0.86, 0.4, 1.58, STONE); }
    box('arkada', '#dcc592', -4.05, y + 5.34, z, 12.1, 0.2, 1.8, { ...STONE, wall: false, orb: 'arkada' });
  }
  // The flowers before the shop stand there as bouquets: each in its paper, with a ribbon round it (and each blossom has its yellow heart)
  for (const [dx, col, bleed] of [[-2.4, '#fff3dc', '#d9bd8c'], [-1.1, '#f7c9d4', '#cf8598'], [0.4, '#d7ecc9', '#93b97c'], [1.9, '#fdeaa8', '#d5b04c']]) {
    const x = -17 + dx, z = -34.35;
    add(new THREE.CylinderGeometry(0.46, 0.15, 0.66, 11, 1, true), 'buket', col, mat4(x, CITY_Y + 1.0, z), { bleed, hull: true, solid: false });
    cyl('buket', '#d9322c', x, CITY_Y + 0.85, z, 0.255, 0.07, { bleed: '#a21e1a' });
    for (const s of [-1, 1]) cone('buket', '#d9322c', x + s * 0.11, CITY_Y + 0.85, z + 0.27, 0.075, 0.2, { bleed: '#a21e1a', rz: s * 1.35 });
    for (let k = 0; k < 8; k++) { const t = k ? (k < 5 ? 0.75 : 1.3) : 0, a = k * 1.57 + (k > 4 ? 0.8 : 0); sph('buket', '#ffd23c', x + Math.sin(t) * Math.sin(a) * 0.395, CITY_Y + 1.31 + Math.cos(t) * 0.355, z + Math.sin(t) * Math.cos(a) * 0.395, 0.045, 0.045, 0.045, { bleed: '#cf9512', noOutline: true }); }
    blk(x, CITY_Y + 0.88, z, 0.72, 1.56, 0.72, { wall: true });
  }
  // The shop windows: posts, bars and a sill, a gleam on the glass; in the florist's a shelf of potted plants, in the cafe's cakes on their stands
  for (const x of [-28, -17, -6]) {
    for (const u of [-2.95, -0.98, 0.98, 2.95]) box('izlog', '#523828', x + u, CITY_Y + 1.75, -34.75, Math.abs(u) > 1 ? 0.18 : 0.09, 2.6, 0.16, { bleed: '#33221a', solid: false });
    box('izlog', '#523828', x, CITY_Y + 0.46, -34.72, 6.1, 0.18, 0.3, { bleed: '#33221a', solid: false });
    for (const [u, w] of [[-2.2, 0.22], [-1.85, 0.1], [1.75, 0.22], [2.1, 0.1]]) add(PANE, 'izlog', '#eaf7fb', mat4(x + u, CITY_Y + 2.1, -34.735, 0, 0, -0.45, [w, 1.3, 1]), { bleed: '#c5e2ee', noOutline: true });
  }
  box('izlog', '#c99a62', -17, CITY_Y + 2.02, -34.68, 5.6, 0.07, 0.2, { bleed: '#96693a', solid: false });
  for (const [k, u] of [-2.35, -1.45, -0.45, 0.45, 1.45, 2.35].entries()) {
    const x = -17 + u, z = -34.66, y = CITY_Y + 2.06;
    add(new THREE.CylinderGeometry(0.15, 0.11, 0.2, 10), 'izlog', '#c8693f', mat4(x, y + 0.1, z), { bleed: '#94431f', hull: true, solid: false }); cyl('izlog', '#c8693f', x, y + 0.2, z, 0.17, 0.06, { bleed: '#94431f' });
    sph('izlog', '#5fa34e', x, y + 0.38, z, 0.2, 0.17, 0.12, { bleed: '#38692e' });
    for (const [a, h] of [[-0.11, 0.44], [0.1, 0.48], [0, 0.34]]) sph('izlog', ['#f2c430', '#ffffff', '#e8503f'][k % 3], x + a, y + h, z + 0.1, 0.06, 0.06, 0.04, { bleed: ['#c08c14', '#c9d3da', '#a92c22'][k % 3] });
  }
  // (the bookseller's: a shelf full of spines over the five books, and these with a title on the cover and a spine)
  box('knjizara', '#8a5c34', -28, CITY_Y + 2.02, -34.66, 5.6, 0.07, 0.3, { bleed: '#5c3a1e', solid: false });
  for (let k = 0, x = -30.7; x < -25.4; k++) { const w = 0.13 + 0.03 * Math.sin(k * 5.1), h = 0.62 + 0.09 * Math.sin(k * 2.3), [col, bleed] = [['#d94234', '#9c241a'], ['#2a78b8', '#1a4f7c'], ['#f1e7d0', '#c4b38c'], ['#48a056', '#2b6b36'], ['#e6b228', '#a87c10'], ['#8a58b8', '#5c3484'], ['#7a4a30', '#4e2c1a']][k * 3 % 7]; box('knjizara', col, x + w / 2, CITY_Y + 2.055 + h / 2, -34.64, w, h, 0.22, { bleed, solid: false, jitter: 0.008 }); x += w + (k % 9 === 8 ? 0.12 : 0.006); }
  for (let k = 0; k < 5; k++) { box('knjizara', '#fffaf0', -29.94 + k, CITY_Y + 1.36, -34.48, 0.42, 0.18, 0.02, { bleed: '#d9cfb8', noOutline: true, solid: false }); box('knjizara', '#4a3426', -30.3 + k, CITY_Y + 1.15, -34.485, 0.08, 0.95, 0.02, { bleed: '#2c1d14', noOutline: true, solid: false }); }
  for (const [u, col, bleed] of [[-1.9, '#f6b9c6', '#cf7f92'], [0, '#7a4a30', '#4e2c1a'], [1.9, '#fbe08a', '#cfa540']]) {
    const x = -6 + u, z = -34.62, y = CITY_Y + 0.55;
    cyl('izlog', '#f6f2e8', x, y + 0.2, z, 0.05, 0.4, { bleed: '#c9c2b2' }); cyl('izlog', '#f6f2e8', x, y + 0.42, z, 0.34, 0.05, { bleed: '#c9c2b2' });
    cyl('izlog', col, x, y + 0.58, z, 0.26, 0.28, { bleed }); sph('izlog', '#d92e3a', x, y + 0.77, z, 0.06, 0.06, 0.06, { bleed: '#9c1822' });
  }
  // The cafe's chairs and cups
  for (const tx of [-8, -2]) {
    for (const [x, z, ry] of [[-1.16, 0.06, Math.PI / 2], [0.72, -1.0, -0.6]]) { add(CHAIR, 'kafic', '#c48a4c', mat4(tx + x, CITY_Y + 0.02, -31.5 + z, ry), { bleed: '#8c5c2c', solid: false }); blk(tx + x, CITY_Y + 0.5, -31.5 + z, 0.5, 0.98, 0.5, { wall: true }); }
    for (const [x, z] of [[-0.46, -0.36], [0.44, -0.42]]) { add(CUP, 'kafic', '#fffdf6', mat4(tx + x, CITY_Y + 0.92, -31.5 + z, x * 2), { bleed: '#aab7c2', hull: true, solid: false }); cyl('kafic', '#5a3620', tx + x, CITY_Y + 1.037, -31.5 + z, 0.064, 0.01, { bleed: '#3a2012', noOutline: true }); }
  }
  // The newsstand's counter with the papers of the day, and the covers of magazines on its side and beside the window
  {
    const x = 2, y = CITY_Y, z = -14, COVERS = [['#d94234', '#9c241a'], ['#f2c230', '#b98a12'], ['#48a056', '#2b6b36'], ['#e87ab0', '#b84c80'], ['#f6f2e8', '#c4bba6'], ['#8a58b8', '#5c3484']];
    box('kiosk', '#e6d3a8', x, y + 0.98, z + 1.5, 2.9, 0.1, 0.44, { bleed: '#b89c62' });
    for (const [k, u] of [-1.05, -0.36, 0.34, 1.04].entries()) {
      box('kiosk', '#f7f4ea', x + u, y + 1.09, z + 1.52, 0.54, 0.12, 0.36, { bleed: '#bdb8a8', solid: false });
      box('kiosk', '#4a4f56', x + u, y + 1.152, z + 1.42, 0.46, 0.008, 0.06, { noOutline: true, solid: false }); box('kiosk', '#9aa3ab', x + u + (k % 2 ? 0.1 : -0.1), y + 1.152, z + 1.57, 0.22, 0.008, 0.16, { noOutline: true, solid: false });
    }
    const cover = (X, Y, Z, ry, k) => { const [col, bleed] = COVERS[k % 6]; for (const [c, d, h, sx, sy, e] of [[col, bleed, 0, 0.48, 0.64, 0], ['#fffdf6', '#d9d3c4', 0.22, 0.38, 0.1, 0.012], [k % 2 ? '#3f6fa8' : '#5a3a2c', '#24405f', -0.09, 0.22, 0.26, 0.012]]) add(PANE, 'kiosk', c, mat4(X + Math.sin(ry) * e, Y + h, Z + Math.cos(ry) * e, ry, 0, 0, [sx, sy, 1]), { bleed: d, noOutline: e > 0, solid: false }); };
    for (let k = 0; k < 6; k++) cover(x - 1.62, y + 2.1 - Math.floor(k / 3) * 0.78, z - 0.72 + (k % 3) * 0.72, -Math.PI / 2, k);
    for (const [s, k] of [[-1, 3], [1, 0]]) cover(x + s * 1.35, y + 1.72, z + 1.32, 0, k);
  }
  // The two masks on the theatre's gable, one laughing and one weeping
  for (const [u, col, bleed, up, turn] of [[-1.05, '#fffaf0', '#c9bfa8', 7.72, 0.12], [1.05, '#4f78b0', '#2c4a78', 7.52, -0.12]]) {
    const m = mat4(42 + u, CITY_Y + up, -37.42, 0, 0, turn, [1.75, 1.75, 1.75]), put = (g, x, y, a, sx, sy) => add(g, 'pozoriste', u < 0 ? '#5a3324' : '#16263f', m.clone().multiply(mat4(x, y, 0.09, 0, 0, a, [sx, sy, 1])), { noOutline: true });
    add(MASK, 'pozoriste', col, m, { bleed, edge: 40, hull: false, solid: false });
    put(GRIN, 0, -0.24, u < 0 ? 0 : Math.PI, 0.25, 0.2);
    for (const s of [-1, 1]) put(GRIN, s * 0.21, 0.13, u < 0 ? Math.PI : s * -0.45, 0.13, u < 0 ? 0.13 : 0.1);
  }
  // What is painted on the gallery's three canvases: a sunset, green hills under a cloud, flowers in a jug
  {
    const HILL = new THREE.CircleGeometry(1, 14, 0, Math.PI), DISC = new THREE.CircleGeometry(1, 14), put = (g, col, bleed, u, v, sx, sy, lie = 0) => add(g, 'galerija', col, mat4(20 + u, CITY_Y + 3.2 + v, -43.045 + sx * 0.02, 0, lie, 0, lie ? [sx, 1, sy] : [sx, sy, 1]), { bleed, solid: false, jitter: 0.008 });
    put(DISC, '#ffd95a', '#f0a030', -3.15, 0.18, 0.27, 0.27); put(HILL, '#8a3f5c', '#5a2440', -3.78, -0.66, 0.5, 0.42); put(HILL, '#6a3560', '#431e3e', -3.0, -0.66, 0.6, 0.3);
    put(HILL, '#fdfbf2', '#cfdbe6', -0.36, 0.22, 0.32, 0.18); put(HILL, '#6cb04e', '#3f7a2c', -0.4, -0.66, 0.48, 0.62); put(HILL, '#4e9446', '#2c6028', 0.34, -0.66, 0.56, 0.42);
    put(HILL, '#3f6fa8', '#24466f', 3.4, -0.58, 0.3, 0.52); for (const [u, v, col] of [[-0.27, 0.16, '#e0403a'], [0.24, 0.2, '#f6f2e8'], [0, 0.38, '#d868a8']]) { put(PETALS, col, '#8c3040', 3.4 + u, v, 0.23, 0.23, Math.PI / 2); put(DISC, '#7a4a30', '#4e2c1a', 3.4 + u, v, 0.07, 0.07); }
  }
  // The music that reaches the listeners
  for (const [i, x, y, z, k] of [[1, -39.0, 1.95, 1.7, 1.5], [0, -37.6, 2.3, 0.7, 1.4], [1, -36.3, 1.95, 1.6, 1.5], [0, -34.9, 2.35, 0.9, 1.4]]) add(NOTES[i], 'slusati', '#3f78b8', mat4(x, CITY_Y + y, z, 0, 0, 0.14 * Math.sin(x * 9), [k, k, k]), { bleed: '#264f80', hull: true, solid: false, sway: 0.14 });

  // ==================== 10. ALL 75 ORBS (CLEAR CAMERAS & REACHABLE LANDINGS) ====================
  const orbs = [];
  const O = (id, x, y, z, cam, look, extra = {}) => {
    const f = V(x, y, z);
    const lk = look || [x, Math.max(0.4, y - 1.2), z];
    const dx = lk[0] - cam[0], dz = lk[2] - cam[2];
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len * (extra.pan ?? 2.2), pz = dx / len * (extra.pan ?? 2.2);
    const from = extra.from || [cam[0] - px, cam[1], cam[2] - pz];
    const to = extra.to || [cam[0] + px, cam[1], cam[2] + pz];
    orbs.push({
      id,
      focus: V(...lk),
      size: extra.size ?? 3.0,
      tags: [id],
      shot: extra.shot || (extra.wideView ? 'combo' : 'close'),
      at: f,
      stage: extra.stage ?? 1,
      near: extra.near || { p: [x, Math.max(0.2, y - 1.8), z], r: extra.r ?? 4.8 },
      view: { from, to, look: lk },
      ...(extra.wideView ? { wideView: extra.wideView } : {}),
      ...(extra.also ? { also: extra.also } : {}),      // (what belongs to other words, without which one would not know what is seen)
    });
  };

  // Zone 1: Vrbas, Dajak & Thermal Springs (12)
  O('dajak',      -8, 3.0, vrbasCenterZ(-8) - 1.5,   [-8, 6.2, vrbasCenterZ(-8) - 13],  [-8, 0.8, vrbasCenterZ(-8) - 1.5], { stage: 0, size: 6, r: 6.0, pan: 3.5, wideView: { from: [8, 12, vrbasCenterZ(0) - 18], to: [-11, 12, vrbasCenterZ(-20) - 14], look: [-4, 1, vrbasCenterZ(-4)], lookTo: [-4, 1, vrbasCenterZ(-4)] } });
  O('dajakas',    -6.2, 3.8, vrbasCenterZ(-8) - 1.5, [-2, 4.4, vrbasCenterZ(-8) - 8.5], [-6.2, 1.8, vrbasCenterZ(-8) - 1.5], { size: 2.5, also: ['motka'] });
  O('motka',      -6.2, 3.2, vrbasCenterZ(-8) - 3.2, [-3.6, 3.0, vrbasCenterZ(-8) - 6], [-6.0, 1.7, vrbasCenterZ(-8) - 1.8], { size: 2.5, pan: 1.0 });
  O('pristaniste',-22, 3.4, vrbasCenterZ(-22) - 8.2, [-14, 6.2, vrbasCenterZ(-22) + 2], [-22, 1.2, vrbasCenterZ(-22) - 8.2], { size: 6 });
  O('banja',      36, 4.8, vrbasCenterZ(36) + 12.2,  [30, 8.2, vrbasCenterZ(36) + 2],   [36, 2.2, vrbasCenterZ(36) + 12.2], { size: 6, also: ['para'] });
  O('para',       36, 5.4, vrbasCenterZ(36) + 10.6,  [32, 6.6, vrbasCenterZ(36) + 3],   [36, 3.4, vrbasCenterZ(36) + 11.8], { size: 3.5, near: { p: [36, 5, vrbasCenterZ(36) + 10.6], r: 4.8 } });
  O('brzak',      50, 2.8, vrbasCenterZ(50),         [50, 7.2, vrbasCenterZ(50) - 12],  [50, 0.3, vrbasCenterZ(50)], { size: 7, also: ['river', 'props'] });
  O('vir',       -48, 2.8, vrbasCenterZ(-48),        [-48, 7.6, vrbasCenterZ(-48) + 10],[-48, 0.2, vrbasCenterZ(-48)], { size: 6 });
  O('kamenje',    8.8, 3.2, vrbasCenterZ(9) - 10.2,   [14, 4.4, vrbasCenterZ(14) - 5.6], [13.4, 1.2, vrbasCenterZ(14) - 11], { size: 3.5 });
  O('caplja',     32, 2.8, vrbasCenterZ(32) - 6.8,   [35.9, 2.4, vrbasCenterZ(32) - 4.6], [32, 1.0, vrbasCenterZ(32) - 6.8], { size: 2.0, pan: 0.8, near: { p: [32.9, 0.5, vrbasCenterZ(32) - 8.2], r: 4.8 } });
  O('vidra',     -36, 2.6, vrbasCenterZ(-36) - 8.5,  [-34, 2.6, vrbasCenterZ(-36) - 3.2],[-36, 0.75, vrbasCenterZ(-36) - 8.5], { size: 1.8, pan: 1.2, near: { p: [-34.75, 0.62, vrbasCenterZ(-36) - 8.87], r: 4.8 } });      // (the bird at the end of the log, not on the otter)
  O('mostic',     22, 11.0, vrbasCenterZ(22),        [42, 13.0, vrbasCenterZ(22) - 11], [22, 5.4, vrbasCenterZ(22)], { size: 12, pan: 4 });

  // Zone 2: Kastel Fortress & Summer Concert Stage (11)
  O('bastion',   -17, 15.7, 11.5,    [-4, 14.5, 22],     [-17, 7.5, 11.5], { size: 7, pan: 3, near: { p: [-17, 13.4, 11.5], r: 4.8 } });
  O('zidine',    -34, 11.2, -14.5,   [-34, 16.5, 18],    [-34, 6.2, -12],  { size: 14, also: ['bastion'], r: 3.2, pan: 5, shot: 'wide', wideView: { from: [-10, 22, 24], to: [-54, 22, 24], look: [-34, 5, -2], lookTo: [-34, 5, -2] } });
  O('pozornica', -36, 6.8, -8.2,     [-36, 8.2, 4.5],    [-36, 4.4, -8.2], { size: 7, also: ['koncert', 'violina', 'bubanj', 'truba'] });
  O('koncert',   -36, 11.2, -8.2,    [-26, 11.5, 5.5],   [-36, 6.8, -8.2], { size: 9, also: ['pozornica', 'reflektor', 'violina', 'bubanj', 'truba'], pan: 3.5 });
  O('violina',   -39, 6.4, -8.0,     [-39, 6.2, -3.5],   [-39, 5.4, -8.0], { size: 2.0, pan: 1.2 });
  O('bubanj',    -36, 6.2, -8.6,     [-36, 6.0, -3.8],   [-36, 5.0, -8.6], { size: 2.0, pan: 1.2 });
  O('truba',     -33, 6.4, -8.0,     [-31.2, 6.6, -5],   [-33.1, 5.9, -7.7], { size: 2.0, from: [-30.5, 7.3, -4.0], to: [-31.8, 6.6, -6.4] });
  O('plesati',   -36.3, 5.8, -1.8,   [-36.3, 6.0, 2.5],  [-36.3, 4.3, -1.8], { size: 3.0, pan: 1.5 });
  O('slusati',   -37.0, 5.6, 3.5,    [-37, 7.2, 9.6],   [-37.0, 4.87, 0.6], { size: 3.5, pan: 0.7, near: { p: [-37, 3.4, 2.1], r: 4.8 }, also: ['pozornica', 'koncert', 'violina', 'bubanj', 'truba'] });      // (over their shoulders to the band)
  O('publika',   -36.5, 5.8, 6.5,    [-28, 7.2, 10.5],   [-36.5, 4.2, 6.5], { size: 5, also: ['slusati'] });
  O('reflektor', -36, 10.2, -5.2,    [-36, 9.8, 2.0],    [-36, 8.8, -5.2], { size: 4, pan: 2.0, near: { p: [-36, 9.6, -6.4], r: 4.8 } });

  // Zone 3: Ferhadija, Banski Dvor & Trg Krajine (13)
  O('dvor',       14, 17.5, -28,     [18, 16.5, -6],     [14, 9.2, -28],   { size: 14, also: ['stub'], pan: 4.5, shot: 'wide', wideView: { from: [32, 20, -4], to: [-4, 20, -4], look: [14, 9, -28], lookTo: [14, 9, -28] } });
  O('stub',       14, 5.8, -19.6,    [15.0, 11.2, -6.0], [14, 7.5, -20.6], { size: 6, pan: 1.0, near: { p: [14, 3.4, -20.6], r: 2.2 } });      // (all six, from foot to top)
  O('arkada',     -4, 9.8, -23.8,    [-12.2, 6.2, -13.6], [-3.8, 5.6, -23.8], { size: 6, near: { p: [-4, 8.64, -23.8], r: 4.8 }, from: [-12.9, 6.2, -14.0], to: [-11.4, 6.2, -13.2] });      // (along the row: one arch behind the other)
  O('fontana',    14, 7.2, -14,      [21.0, 7.8, -14.5], [14, 4.8, -14],   { size: 4.5, pan: 1.8, near: { p: [14, 4, -14], r: 5 } });
  O('kip',        32, 8.0, -14,      [32, 7.6, -7.8],    [32, 5.8, -14],   { size: 2.8, r: 5.8, pan: 1.5 });
  O('pozoriste',  42, 16.2, -46,     [42.6, 22.0, -23],  [42, 8.5, -44], { size: 11, pan: 0.8 });      // (from high up, over the church and most of the chestnut)
  O('galerija',   20, 12.6, -48,     [26.7, 8.0, -35.6],  [20.2, 6.6, -43.2], { size: 9, from: [27.6, 8.2, -35.4], to: [25.8, 7.8, -35.8] });      // (from the corner by the theatre: the three pictures)
  O('kiosk',       2, 7.4, -14,      [2, 6.8, -7.5],     [2, 4.8, -14],    { size: 3.5, from: [-3.0, 6.4, -8.2], to: [0.4, 6.2, -7.2] });      // (no farther to the right: there the columns of the mosque's porch come before it)
  O('trijem',      8, 10.5, -8.6,    [8, 10.2, -17.5],   [8, 6.6, -8.6],   { size: 6 });
  O('turbe',      19, 11.6, -4,      [27, 10.5, -11],    [19, 6.8, -4],    { size: 5 });
  O('zlatna',     34, 22.0, -26,     [23, 22, -2.5], [36.5, 16.2, -24.5], { size: 9, pan: 2.5, near: { p: [34, 18.8, -26], r: 4.8 } });
  O('crvena',    -13.8, 5.8, -24.5,  [-13.8, 6.0, -19.5], [-13.8, 4.0, -24.5], { size: 3.5, pan: 1.5, near: { p: [-13.8, 3.4, -23.4], r: 4.8 } });

  // Zone 4: Gospodska Ulica, Cafes & Food (13)
  O('izlog',     -17, 7.2, -34.8,    [-17, 6.6, -27.5],  [-17, 5.2, -34.8], { size: 4.5, also: ['buket', 'tenda'], near: { p: [-17, 6.2, -33.8], r: 4.8 } });
  O('tenda',      -6, 8.6, -33.8,    [-6, 8.4, -26.5],   [-6, 6.6, -33.8], { size: 4.5 });
  O('knjizara',  -28, 14.5, -39,     [-31.2, 6.5, -24.1], [-28, 5.5, -35], { size: 8, from: [-32.1, 6.6, -24.4], to: [-30.3, 6.4, -23.8], also: ['izlog', 'tenda'] });      // (its books large)
  O('cvjecara',  -17, 14.2, -39,     [-20.3, 6.5, -24.1], [-17, 5.5, -35], { size: 8, from: [-21.2, 6.6, -24.4], to: [-19.4, 6.4, -23.8], also: ['buket', 'izlog', 'tenda'] });      // (its flowers large)
  O('buket',     -17, 5.8, -34.3,    [-17, 5.6, -30.2],  [-17, 4.1, -34.3], { size: 2.8, pan: 1.5, near: { p: [-17, 3.4, -32.1], r: 4.8 } });
  O('lepinja',   -22.2, 5.4, -31.5,  [-22.3, 6.6, -29.6],[-22.2, 4.2, -31.4], { size: 1.6, pan: 0.7, near: { p: [-24, 3.4, -31.9], r: 4.8 } });      // (one lands beside a small thing, not on it; three words share this table: a side for each)
  O('kajmak',    -21.6, 5.4, -31.4,  [-21.9, 5.3, -29.3],[-21.6, 4.33, -31.4], { size: 1.4, pan: 0.4, near: { p: [-20.4, 3.4, -30.9], r: 4.8 } });
  O('luk',       -22.0, 5.4, -31.0,  [-22.8, 5.4, -28.2],[-22.0, 4.2, -31.0], { size: 1.4, pan: 0.9, near: { p: [-21.9, 3.4, -29.8], r: 4.8 } });
  O('torta',     -14, 5.5, -31.5,    [-14, 5.5, -28.4],  [-14, 4.35, -31.5], { size: 1.6, pan: 1.0, near: { p: [-15.8, 3.4, -31.9], r: 4.8 } });
  O('krofna',     -8, 5.4, -31.5,    [-8, 5.4, -28.5],   [-8, 4.2, -31.5],  { size: 1.6, pan: 1.0, near: { p: [-6.3, 3.4, -31.9], r: 4.8 } });
  O('kroasan',    -2, 5.4, -31.5,    [-2, 5.4, -28.5],   [-2, 4.2, -31.5],  { size: 1.6, pan: 1.0, near: { p: [-0.3, 3.4, -31.9], r: 4.8 } });
  O('kafic',      -6, 14.8, -39,     [-13.3, 6.2, -25.6], [-6.2, 4.7, -33], { size: 8, from: [-13.8, 6.3, -25.8], to: [-12.8, 6.2, -25.5], also: ['tenda', 'izlog', 'konobarica'] });      // (between the arcade and the house: the tables)
  O('konobarica',-11, 6.2, -31.5,    [-11, 5.8, -27.2],  [-11, 4.5, -31.5], { size: 2.2, pan: 1.4 });

  // Zone 5: Park Petar Kočić, Green Avenues & Flora (14)
  O('aleja',      54, 6.0, -27.2,    [52.4, 9.5, 13.5],  [52.4, 5.0, -10], { size: 14, also: ['sedam'], pan: 1.2, near: { p: [54, 3.4, -27.2], r: 3.8 } });
  O('park',       69.5, 6.0, -20.6,  [82, 16.0, -8],     [68, 5.0, -30],   { size: 12, also: ['paviljon', 'grm', 'hrast', 'breza', 'travnjak', 'props'], pan: 5, near: { p: [69.5, 3.4, -20.6], r: 3.2 } });
  O('paviljon',   68, 11.2, -28,     [58, 10.9, -18],    [68, 6.4, -28],   { size: 7, pan: 3 });
  O('hrast',      66, 13.2, -46,     [56, 13.0, -34],    [66, 8.6, -46],   { size: 7, pan: 3, near: { p: [66, 12.6, -46], r: 4.8 } });
  O('breza',      78, 14.0, -44,     [86, 12.2, -34],    [78, 8.4, -44],   { size: 6, pan: 2.5, near: { p: [78, 12.4, -44], r: 4.8 } });
  O('ruza',       60, 5.6, -14,      [60, 5.6, -9.5],    [60, 4.2, -14],   { size: 3.0, pan: 1.5 });
  O('suncokret',  74, 6.8, -14,      [74, 6.6, -8.5],    [74, 5.0, -14],   { size: 3.5, pan: 1.8 });
  O('ljubicica',  61, 5.2, -37,      [61, 5.6, -32.8],   [61, 3.6, -37],   { size: 2.5, pan: 1.4 });
  O('grm',        78, 5.8, -28,      [85, 6.6, -24],     [78, 4.0, -28],   { size: 4.0, pan: 2.0 });
  O('travnjak',   68, 6.6, -54,      [55, 11.5, -69],    [69, 3.4, -53],   { size: 12, pan: 2.5 });      // (from behind the lawn: the oak stands on its near side)
  O('jez',        64, 4.8, -42,      [61, 4.8, -39],     [64, 3.4, -42],   { size: 1.5, pan: 1.2, near: { p: [65.2, 3.4, -41], r: 4.8 } });
  O('vrabac',     62, 5.0, -24,      [60, 5.0, -20.8],   [62, 3.85, -24],  { size: 1.4, pan: 1.0, near: { p: [63.7, 3.4, -22.9], r: 4.8 } });
  O('bubamara',   60, 4.9, -18,      [58.5, 4.8, -15.6], [60, 3.7, -18],   { size: 1.4, pan: 1.0, near: { p: [61.5, 3.4, -17.2], r: 4.8 } });
  O('guska',       2, 4.2, vrbasCenterZ(2) - 10.5, [0.9, 2.8, vrbasCenterZ(2) - 7.9], [2, 1.2, vrbasCenterZ(2) - 10.5], { size: 2.0, pan: 0.5, near: { p: [3.3, 2.3, vrbasCenterZ(2) - 11.9], r: 4.8 } });

  // Zone 6: Park Mladen Stojanović, Sports & Banj Brdo (12)
  O('romobil',   -42, 5.4, -34,      [-37.3, 5.0, -34.8], [-42, 3.75, -34], { size: 2.2, pan: 1.0, near: { p: [-40.9, 3.4, -32], r: 4.8 } });      // (from the side: deck, wheels and bar)
  O('frizbi',    -44, 5.8, -56,      [-41, 5.6, -51.6],  [-44, 4.6, -56],  { size: 2.5, also: ['passerby'], shot: 'wide', wideView: { from: [-38.7, 6.0, -51.6], to: [-38.0, 5.9, -52.6], look: [-43.8, 4.75, -56], lookTo: [-43.8, 4.75, -56] }, near: { p: [-42.8, 3.4, -57.1], r: 4.8 } });      // (the whole man, and the disc a little from the side: from the front it would be a ball)
  O('tenis',     -56, 7.6, -44,      [-42, 11.5, -44],   [-56, 4.0, -44],  { size: 10, pan: 4 });
  O('reket',     -56, 5.6, -38,      [-52, 5.6, -34.5],  [-56, 4.5, -38],  { size: 2.2, pan: 1.3 });
  O('kosarka',   -56, 7.6, -70,      [-51, 4.9, -66.2],  [-56, 5.4, -74.5], { size: 8, also: ['kos'], pan: 0.6 });      // (low, so that the man and the basket are large, not the ground)
  O('kos',       -56, 8.2, -76.2,    [-52, 8.2, -70.5],  [-56, 6.4, -76.2], { size: 3.5, r: 5.6, pan: 1.8 });
  O('klackalica',-72, 6.0, -34,      [-72, 6.4, -27.5],  [-72, 4.2, -34],  { size: 4.0, pan: 2.0 });
  O('pjescanik', -72, 5.6, -44,      [-66, 7.0, -38.5],  [-72, 3.8, -44],  { size: 4.5, pan: 2.0 });
  O('kolica',     52, 5.8, -6,       [49.7, 5.1, -11.2], [52, 4.0, -7],    { size: 2.5, pan: 0.8 });      // (from in front: the pram, and the woman behind it)
  O('fotograf',  -12, 5.8, 11.2,     [-7.5, 5.8, 15.2],  [-12, 4.6, 11.2], { size: 2.2, pan: 1.4 });
  O('crtati',     65, 5.6, -34,      [61, 5.6, -30],     [65, 4.0, -34],   { size: 2.2, from: [63.4, 5.2, -30.2], to: [66.2, 5.1, -30.9] });      // (from in front, a little from above: the sheet on her knees)
  O('sedam',      47.2, 12.2, -16.4, [35, 17.5, 21],     [47.2, 6.0, -13], { size: 14, pan: 3 });      // (along the row: all seven)

  // Stage 2 (LAST WORD): Banj brdo white stone monument ('spomenik')
  {
    const my = blGroundY(0, 92);
    O('spomenik', 0, my + 14.5, 92, [16, my + 15.0, 74], [0, my + 7.5, 92], {
      stage: 2, size: 12, r: 6.5, pan: 5,
      wideView: { from: [-24, my + 18, 70], to: [24, my + 18, 70], look: [0, my + 7, 92], lookTo: [0, my + 7, 92] },
    });
  }

  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals: [],
    blAnimals,
    clouds,
    smoke: [],
    start: V(-6, CITY_Y + 0.25, 11.2),
    fleur: V(0, blGroundY(0, 92) + 18.0, 92),
    sunPos,
    water: { y: RIVER_Y, driftX: -0.25, driftZ: 0.0, clamp: (p) => { p.x = clamp(p.x, -98, 98); const c = vrbasCenterZ(p.x); p.z = clamp(p.z, c - 9.2, c + 9.2); } },
    movers: [],
    dajaks,
  };
}
