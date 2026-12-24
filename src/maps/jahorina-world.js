// Jahorina (winter): 3D Olympic mountain world built from scratch on the shared Slavuj engine.
// North up (-z = north pine forest, +z = south rising ski slopes to Ogorjelica Peak, -x = west chalets/dom, +x = east sled hill & frozen pond).
// Poljice plateau & 1984 Olympic plaza centred at (0, PLATEAU_Y, 0).
import * as THREE from 'three';
import { Builder, paintGeo, washMat, addHull, tag, PAT, shared } from '../paper.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as small from './small.js';
import { HONEYJAR, DIPPER, LOAF } from './things.js';

export const PLATEAU_Y = 4.0;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DOL = { x: -54, y: 14.4, z: 60, rx: 27, rz: 25 };      // the floor of Rajska dolina
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// The height of the drawn snow (its triangles, CELL metres wide): cabins, trees, skiers, chairlift, piste and orbs all stand on exactly that.
const CELL = 5, HALF = 120;
export function jahorinaGroundY(x, z) {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, y = (k, l) => snowY((i + k) * CELL - HALF, (j + l) * CELL - HALF);
  return p + q <= 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * p + (y(0, 1) - y(0, 0)) * q : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - p) + (y(1, 0) - y(1, 1)) * (1 - q);
}
// the smooth land under it
function snowY(x, z) {
  let y = PLATEAU_Y;
  // South ski slope climbing smoothly from Poljice (z = 18) up to Ogorjelica Peak (z = 108, y = 32)
  if (z > 18) {
    const u = sm((z - 18) / 88);
    y += u * 28.0;
    // Rajska dolina: a hollow with a level floor in the west side of the ski mountain (x = -84..-24, z = 32..88), the slope stands round it
    y += (DOL.y - y) * (1 - sm((Math.hypot((x - DOL.x) / DOL.rx, (z - DOL.z) / DOL.rz) - 0.42) / 0.72));
    // (and a long back of snow on both of its sides: a valley lies between heights, or it is a dent in a slope)
    const d = Math.abs(x - DOL.x);
    y += 7.5 * (d < 25 ? sm((d - 11) / 14) : 1 - sm((d - 25) / 9)) * sm((z - 32) / 14) * (1 - sm((z - 80) / 16));
  }
  // North forested hill rising gently behind Poljice (z < -18)
  if (z < -18) {
    const u = sm((-18 - z) / 56);
    y += u * 10.5;
  }
  // East gentle sledding hill north of the frozen pond (x = 18..58, z = -48..-12)
  if (x > 14 && z < -12) {
    const sx = sm((x - 14) / 14) * (1 - sm((x - 56) / 16));
    const sz = sm((-12 - z) / 34);
    y = Math.max(y, PLATEAU_Y + sx * sz * 7.8);
  }
  // Frozen mountain pond basin at (48, 3.85, 2)
  const pd = Math.hypot((x - 48) / 15, (z - 2) / 11.5);
  if (pd < 1.15) {
    const dip = 1 - sm((pd - 0.8) / 0.35);
    y -= dip * 0.25;
  }
  return y;
}

// Deterministic RNG so every build produces identical layout & tree scatter
function makeRng(seed = 19840208) {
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

// Pitched gable / A-frame roof geometry
function gableRoof(w, d, h) {
  const hw = w / 2, hd = d / 2;
  const verts = new Float32Array([
    // Left slope
    -hw, 0, -hd,  -hw, 0, hd,  0, h, hd,
    -hw, 0, -hd,   0, h, hd,   0, h, -hd,
    // Right slope
     hw, 0, hd,    hw, 0, -hd, 0, h, -hd,
     hw, 0, hd,    0, h, -hd,  0, h, hd,
    // Front gable triangle
    -hw, 0, hd,    hw, 0, hd,  0, h, hd,
    // Back gable triangle
     hw, 0, -hd,  -hw, 0, -hd, 0, h, -hd,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

export function buildJahorinaWorld(scene) {
  // Configure crisp winter palette & alpenglow sun uniforms
  shared.uWaterDir.value.set(0, 1);
  shared.uSunShadow.value.set(0.55, 0.7, 0.92);
  shared.uSunGlow.value.set(1.0, 0.72, 0.52);
  shared.uSunTint.value.set(1.02, 0.94, 0.90);
  shared.uSkyGlow.value.set(0.98, 0.70, 0.56);

  const b = new Builder();
  const R = makeRng(19840208);
  const rr = (a, c) => a + R() * (c - a);
  const pick = (arr) => arr[Math.floor(R() * arr.length)];

  const BOX = new THREE.BoxGeometry(1, 1, 1), PANE = new THREE.PlaneGeometry(1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
  const CONE = new THREE.ConeGeometry(1, 1, 8);
  const CONE6 = new THREE.ConeGeometry(1, 1, 6);
  const SPHERE = new THREE.SphereGeometry(1, 12, 9);
  const ICO = new THREE.IcosahedronGeometry(1, 1);
  const TORUS = new THREE.TorusGeometry(1, 0.14, 8, 18), HANDLE = new THREE.TorusGeometry(1, 0.2, 5, 10);
  // A snowdrift: a long back that rises slowly on the side the wind comes from and breaks off steeply behind its crest
  const drift = (x, z) => { const h = Math.pow(Math.max(0, 1 - x * x - z * z), 0.8); return V(x, h * (1 + 0.12 * Math.sin(x * 4)), z + 0.42 * h * (1 - 0.4 * x * x)); };
  const crest = (u) => drift(u * Math.sqrt(0.98), 0.2 * Math.sqrt(1 - u * u / 2));
  const DRIFT = new THREE.PlaneGeometry(2, 2, 8, 5).rotateX(-Math.PI / 2);
  { const p = DRIFT.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), v = drift(x * Math.sqrt(1 - z * z / 2), z * Math.sqrt(1 - x * x / 2)); p.setXYZ(i, v.x, v.y, v.z); } DRIFT.computeVertexNormals(); }
  const pointed = (pts, d = 1) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  const ARROW = pointed([[-0.5, -0.5], [0.34, -0.5], [0.5, 0], [0.34, 0.5], [-0.5, 0.5]]);      // a board that points to +x
  // a round cheese (lying, as CYL does) from the angle a on, so much of it; the rest has been cut out
  const cheese = (a, turn) => pointed([[0, 0], ...Array.from({ length: 19 }, (_, i) => [Math.cos(a + turn * i / 18), Math.sin(a + turn * i / 18)])]).rotateX(Math.PI / 2);
  // The pond's round, uneven shore; the ice in it has the same outline
  const POND = new THREE.CylinderGeometry(1, 1, 1, 30);
  { const p = POND.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.045 * Math.sin(2 * a + 1) + 0.035 * Math.sin(3 * a + 0.4); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } POND.computeVertexNormals(); }

  const A = (geo, x, y, z, o, ry = 0, rx = 0, rz = 0, s = [1, 1, 1]) => b.add(geo, mat4(x, y, z, ry, rx, rz, s), o);
  const box = (w, h, d, x, y, z, o, ry = 0, rx = 0, rz = 0) => A(BOX, x, y, z, o, ry, rx, rz, [w, h, d]);

  // Tag paint modes & speeds
  for (const t of ['snijeg', 'bijela', 'staza', 'dolina', 'greben', 'vrh', 'peaks']) {
    tag(t).mode = 'one'; tag(t).radius = 120; tag(t).holdRest = 2.0;
  }
  tag('sjedez').mode = 'one'; tag('sjedez').radius = 120; tag('sjedez').holdRest = 2.2;
  tag('bor').waveDelay = 2.2; tag('jela').waveDelay = 2.2; tag('vikendica').waveDelay = 2.4;

  // Palette constants
  const SNOW_W = ['#f6f9fc', '#dce6f2'];
  const SNOW_B = ['#eef4fa', '#b4c9e2'];
  const WOOD_D = ['#6e4a2e', '#4c321e'];
  const WOOD_L = ['#9c6e44', '#754f2d'];
  const STONE_M = ['#9aa0a8', '#788088'];
  const PINE_G = ['#2c5840', '#1c3c2a'];
  const FIR_G = ['#244d38', '#173425'];
  const PR_W = { tag: 'props', col: WOOD_D[0], bleed: WOOD_D[1], pat: PAT.planks, ps: 3 };
  const PR_S = { tag: 'props', col: STONE_M[0], bleed: STONE_M[1], pat: PAT.blocks, ps: 0.7 };

  const people = [];
  const animals = [];
  const jahAnimals = [];
  const smoke = [];
  const orbs = [];
  const flags = [];

  const orb = (id, focus, size, tags, shot, landY, extra = {}) => {
    const f = V(...focus);
    orbs.push({
      id, focus: f, size, tags, shot,
      at: extra.at || V(f.x, (landY ?? f.y) + 2.0, f.z),
      stage: extra.stage ?? 1,
      ...extra,
    });
  };

  // ==================== 1. SKY, WINTER SUN, CLOUDS & DISTANT PEAKS ====================
  const sunPos = V(-105, 58, 135);
  // Winter sky dome (coloured in finale)
  {
    const skyGeo = new THREE.SphereGeometry(260, 24, 14);
    const pa = skyGeo.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      if (y < -20) pa.setY(i, -20);
    }
    const g = paintGeo(skyGeo, { col: '#b8d4ec', bleed: '#e8d8cc', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 360, dur: 5.5, hatch: 0 });
    const m = new THREE.Mesh(g, washMat('sky'));
    m.material.side = THREE.BackSide; m.material.depthWrite = false; m.renderOrder = -2;
    scene.add(m);
  }
  // Low pale winter sun
  {
    const m = new THREE.Mesh(paintGeo(new THREE.SphereGeometry(11, 16, 12), { col: '#ffe29c', bleed: '#ffbc72', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 22, dur: 3.5, hatch: 0 }), washMat('sun'));
    m.position.copy(sunPos); addHull(m, 1.5); scene.add(m);
  }
  // Soft winter clouds
  const clouds = [];
  for (const [cx, cy, cz, sc] of [[-60, 58, 70, 1.2], [48, 62, 85, 1.35], [-10, 64, -55, 1.1], [75, 56, -30, 1.0], [-95, 54, 15, 1.15]]) {
    const g = new THREE.Group(); g.position.set(cx, cy, cz); scene.add(g);
    const cm = washMat('sky');
    for (const [dx, dy, dz, r] of [[0, 0, 0, 5.2], [4.4, -0.5, 0.8, 3.8], [-4.2, -0.4, -0.6, 3.6], [1.2, 1.4, -0.8, 3.4]]) {
      const m = new THREE.Mesh(paintGeo(ICO, { col: '#fbf9f6', bleed: '#e2e6ee', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 260, dur: 5.0, hatch: 0 }), cm);
      m.position.set(dx * sc, dy * sc, dz * sc); m.scale.set(r * sc, r * 0.58 * sc, r * 0.72 * sc);
      addHull(m, 1.4); g.add(m);
    }
    clouds.push({ g, c: V(cx, cy, cz), r: 6.5 * sc, x0: cx, z0: cz, y0: cy, speed: 0.45 + R() * 0.3 });
  }
  // The land goes on from the edge of the snow into a ring of real mountains ('peaks' finale): ridges with a pointed top each, drawn in flat faces
  b.object(() => {
    const N = 84, PEAKS = [[0.12, 46, 0.34], [0.62, 30, 0.26], [0.98, 44, 0.3], [1.42, 34, 0.24], [1.78, 52, 0.36], [2.3, 36, 0.27], [2.72, 50, 0.33], [3.3, 38, 0.3], [3.86, 54, 0.36], [4.42, 34, 0.26], [4.86, 48, 0.32], [5.36, 38, 0.27], [5.8, 50, 0.3]];
    const rise = (a) => 7 + Math.max(...PEAKS.map(([c, h, w]) => { const d = Math.abs(((a - c + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); return h * Math.max(0, 1 - d / w); }));
    const rows = [[-1.5, 0], [0.4, 0.05], [0, 0.3], [0, 0.64], [0, 1], [0, 0.7], [0, 0.3]], P = [];
    rows.forEach(([lift, f], k) => { for (let i = 0; i <= N; i++) {
      const j = i % N, a = j / N * Math.PI * 2, D = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), edge = 126 * D, top = Math.max(186, edge + 36);
      const q = [113 * D, edge, edge + (top - edge) * 0.36, edge + (top - edge) * 0.7, top, Math.max(214, top + 14), Math.max(250, top + 24)][k] + (k > 1 && k < 6 ? 5 * Math.sin(j * 2.4 + k) : 0);
      const x = Math.cos(a) * q, z = Math.sin(a) * q;
      P.push(V(x, snowY(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF)) + lift + rise(a) * f * (1 + (k > 1 && k < 5 ? 0.11 * Math.sin(j * 1.9 + k * 2.2) : 0)), z));
    } });
    const g = new THREE.BufferGeometry(), at = (k, i) => P[k * (N + 1) + i], q = [];
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) for (const v of (i + k) % 2 ? [at(k, i), at(k, i + 1), at(k + 1, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)] : [at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k, i), at(k + 1, i + 1), at(k + 1, i)]) q.push(v.x, v.y, v.z);
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals();
    b.add(g, mat4(0, 0, 0), { tag: 'peaks', col: '#e2eaf4', bleed: '#9db4d0', pool: 0.4, ink: false });
    // the pen: the line of the ridge, and from each top a few strokes down its sides
    const pen = (A, B, h = 90) => { b.ink.push(A.x, A.y + 0.1, A.z, B.x, B.y + 0.1, B.z); b.press.push(h, h * 0.7, 0, 0); };
    for (let i = 0; i < N; i++) {
      pen(at(4, i), at(4, i + 1), 105);
      if (at(4, i).y > at(4, (i + N - 1) % N).y && at(4, i).y > at(4, i + 1).y) for (const s of [-1, 0, 1]) { const w = (k) => (i + s * k + N) % N; pen(at(4, i), at(3, w(1))); pen(at(3, w(1)), at(2, w(s ? 1 : 0)), 70); }
    }
  });

  // ==================== 2. SNOW TERRAIN, POLJICE PLATEAU, SLOPES & RAJSKA DOLINA ====================
  // A strip that lies on the snow along a line [[x, z], ...]: tracks, ridges blown by the wind
  const onSnow = (line, half, lift, o, n = line.length * 5, level = null) => {
    const way = new THREE.CatmullRomCurve3(line.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), q = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = way.getPointAt(i / n), t = way.getTangentAt(i / n), h = half * (o.taper ? Math.sin(Math.PI * (0.04 + 0.92 * i / n)) : 1);
      for (const s of [-1, 1]) { const x = p.x - t.z * s * h, z = p.z + t.x * s * h; q.push(x, (level ?? jahorinaGroundY(x, z)) + lift, z); }
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((_, k) => idx[k - k % 3 + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
    b.add(g, mat4(0, 0, 0), { solid: false, ink: false, ...o });
    if (o.pen) for (let i = 0; i < n; i++) for (const s of o.one ? [0] : [0, 1]) if ((i + s) % 5) { const A = (i * 2 + s) * 3, B = A + 6; b.ink.push(q[A], q[A + 1] + 0.02, q[A + 2], q[B], q[B + 1] + 0.02, q[B + 2]); b.press.push(o.pen, o.pen, 0, 0); }
  };

  // Visual sculpted mountain terrain ('bijela': wide white snow blanket across slopes & valley)
  b.object(() => {
    const geo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, HALF * 2 / CELL, HALF * 2 / CELL);
    geo.rotateX(-Math.PI / 2);
    const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const px = pa.getX(i), pz = pa.getZ(i);
      pa.setY(i, snowY(px, pz));
    }
    geo.computeVertexNormals();
    // (the crest of the mountain and the sledding hill are a part of their own: only they need an outline, against the sky; the triangles between belong to both, or a hair's breadth of paper would show there)
    const high = (i) => pa.getY(i) > 26 || (pa.getY(i) > 5.5 && pa.getX(i) > 24 && pa.getX(i) < 72 && pa.getZ(i) > -66 && pa.getZ(i) < -10);
    const part = (top) => { const g = new THREE.BufferGeometry(), I = geo.index.array, q = []; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]); for (let i = 0; i < I.length; i += 3) if (top ? [0, 1, 2].some((k) => high(I[i + k])) : ![0, 1, 2].every((k) => high(I[i + k]))) q.push(I[i], I[i + 1], I[i + 2]); g.setIndex(q); return g; };
    for (const top of [false, true]) b.add(part(top), mat4(0, 0, 0), { tag: 'bijela', col: SNOW_B[0], bleed: SNOW_B[1], pool: 0.5, ink: false, hull: top, orb: 'bijela' });
    // Snow is no blank paper: somebody has skied beside the piste, and a few strokes say which way the slopes fall
    const BL = { tag: 'bijela', col: '#d3e0ef', bleed: '#b3c8e2' };
    for (const [x0, x1, z0, z1, w, n, k] of [[27, 31, 99, 32, 1.5, 13, 72], [-15.5, -24, 96, 34, 1.3, 14, 70], [51, 55, 100, 36, 1.7, 11, 66], [41, 38.5, -44, -14.5, 0.35, 3, 78], [47, 41, -42, -16, 0.5, 3, 70]]) {
      const line = Array.from({ length: n * 4 + 1 }, (_, i) => { const u = i / (n * 4); return [x0 + (x1 - x0) * u + w * Math.sin(u * n * Math.PI), z0 + (z1 - z0) * u]; });
      onSnow(line, 0.17, 0.07, { ...BL, taper: false, pen: k, one: true }, n * 4);
    }
    const Q = makeRng(77), q = (a, c) => a + Q() * (c - a);
    for (let i = 0; i < 92; i++) {
      const x = q(-104, 104), z = i < 60 ? q(24, 116) : q(-100, -21), g = jahorinaGroundY(x, z), gx = jahorinaGroundY(x + 2, z) - g, gz = jahorinaGroundY(x, z + 2) - g, l = Math.hypot(gx, gz);
      if (l < 0.12 || (x > -16 && x < 24 && z > 0) || Math.hypot((x - DOL.x) / DOL.rx, (z - DOL.z) / DOL.rz) < 0.6) continue;
      const dx = -gx / l, dz = -gz / l, n = 2 + Math.floor(Q() * 3);
      for (let k = 0; k < n; k++) {      // (a few strokes side by side, down the fall of the slope)
        const L = q(1.8, 4.4), ax = x - dz * k * 0.8 + dx * q(-0.8, 0.8), az = z + dx * k * 0.8 + dz * q(-0.8, 0.8), P = (u) => { const X = ax + dx * L * u, Z = az + dz * L * u; return [X, jahorinaGroundY(X, Z) + 0.06, Z]; };
        b.ink.push(...P(0), ...P(1)); b.press.push(80, 46, 0, 0);
      }
    }
  });

  // Central Poljice snow blanket ('snijeg': Stage 0 FIRST WORD! Crisp snow plaza + snowdrifts right in front of the bird!)
  b.object(() => {
    const SN = { tag: 'snijeg', col: SNOW_W[0], bleed: SNOW_W[1], pool: 0.55, orb: 'snijeg' };
    box(118, 1.0, 38, 4, PLATEAU_Y - 0.48, 0, { ...SN, ink: false });
    // Sculpted soft snowdrifts framing the Poljice plateau
    for (const [dx, dz, rx, ry, rz] of [[-14, 12, 4.5, 0.9, 2.8], [15, -10, 5.2, 1.0, 3.0], [-24, -12, 6.0, 1.1, 3.2], [24, 12, 5.0, 0.95, 3.0], [2, 16, 4.2, 0.75, 2.4]]) {
      A(DRIFT, dx, PLATEAU_Y - 0.06, dz, { ...SN, bleed: '#b4c9e2', hull: true }, dx * 0.03, 0, 0, [rx, ry * 1.25, rz]);
      for (let i = -3; i < 3; i++) { const P = (u) => crest(u).multiply(V(rx, ry * 1.25, rz)).applyAxisAngle(V(0, 1, 0), dx * 0.03).add(V(dx, PLATEAU_Y - 0.03, dz)), A1 = P(i / 4), B1 = P((i + 1) / 4); b.ink.push(A1.x, A1.y, A1.z, B1.x, B1.y, B1.z); b.press.push(96 - Math.abs(i) * 8, 96 - Math.abs(i + 1) * 8, 0, 0); }
    }
    // the ways that many boots have trodden across the plaza: from the lift to the snowflake and the cabin, and off to the pond
    for (const line of [[[16, 14], [11.5, 8.5], [4.5, 3.2], [-2.5, 0.6], [-9.6, -0.8]], [[7, 4.9], [14, 2.6], [22, 1.4], [30, 2.4]]]) onSnow(line, 0.42, 0.05, { tag: 'snijeg', col: '#ecf1f8', bleed: '#d3dfed', pen: 54 }, 14, PLATEAU_Y + 0.02);
    // and ridges blown by the wind
    for (const [x, z, L, a] of [[-6, 11.5, 6, 0.2], [7, 12.8, 8, 0.1], [20, 5.4, 6, 0.3], [3, -1, 5, 0.15], [-2, -13.4, 8, 0.12], [12, -13.5, 7, 0.25], [27, -9, 6, 0.1], [-33, 9, 7, 0.2], [-32, -13, 6, 0.3], [21, 12.5, 5, 0.2], [-9, -15.5, 5, 0.1]]) {
      const c = Math.cos(a), w = Math.sin(a);
      onSnow([-0.7, -0.25, 0.2, 0.7].map((u, i) => [x + c * L * u - w * (i % 2) * 0.35, z + w * L * u + c * (i % 2) * 0.35]), 0.17, 0.06, { tag: 'snijeg', col: '#cddcee', bleed: '#a9c1de', taper: true, pen: 70, one: true }, 8, PLATEAU_Y + 0.02);
    }
  });

  // ==================== 3. ZONE 1: POLJICE & 1984 OLYMPIC PLAZA ====================
  // Stone plinth + 5 interlocking 1984 Olympic rings ('pet') at (6, PLATEAU_Y, -4)
  b.object(() => {
    const ox = 6, oz = -4;
    box(6.4, 1.1, 1.6, ox, PLATEAU_Y + 0.55, oz, PR_S);
    const ringCols = ['#1f66b5', '#222428', '#cf352c', '#e6b222', '#2f8a48'];
    const ringPos = [[-1.7, 2.75], [0, 2.75], [1.7, 2.75], [-0.85, 2.0], [0.85, 2.0]];
    ringPos.forEach(([rx, ry], i) => {
      A(TORUS, ox + rx, PLATEAU_Y + ry, oz, { tag: 'pet', col: ringCols[i], bleed: ringCols[i], hull: true, orb: 'pet' }, 0, 0, 0, [0.76, 0.76, 0.76]);
    });
  });

  // Iconic 1984 Sarajevo Winter Olympics 6-pointed stylized snowflake monument ('pahulja') at (-4, PLATEAU_Y, -8)
  b.object(() => {
    const fx = -4, fz = -8;
    box(2.2, 0.9, 2.2, fx, PLATEAU_Y + 0.45, fz, PR_S);
    const PF = { tag: 'pahulja', col: '#d9542b', bleed: '#b03918', hull: true, orb: 'pahulja' };
    A(CYL6, fx, PLATEAU_Y + 2.4, fz, { ...PF, wall: true }, 0, 0, 0, [0.16, 3.0, 0.16]);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const sx = Math.cos(a), sy = Math.sin(a);
      box(0.22, 2.6, 0.18, fx, PLATEAU_Y + 3.8, fz, PF, 0, 0, a);
      // Forked snowflake arms
      box(0.16, 0.72, 0.16, fx + sx * 0.85, PLATEAU_Y + 3.8 + sy * 0.85, fz, PF, 0, 0, a + 0.65);
      box(0.16, 0.72, 0.16, fx + sx * 0.85, PLATEAU_Y + 3.8 + sy * 0.85, fz, PF, 0, 0, a - 0.65);
    }
  });

  // Wooden mountain trail signpost ('putokaz') at (14, PLATEAU_Y, 6)
  b.object(() => {
    const px = 14, pz = 6;
    const PK = { tag: 'putokaz', col: WOOD_L[0], bleed: WOOD_L[1], pat: PAT.planks, ps: 3, orb: 'putokaz' };
    A(CYL, px, PLATEAU_Y + 1.5, pz, { ...PK, wall: true }, 0, 0, 0, [0.12, 3.0, 0.12]);
    A(ARROW, px + 0.55, PLATEAU_Y + 2.65, pz, PK, 0.2, 0, 0, [1.75, 0.4, 0.1]);
    A(ARROW, px - 0.5, PLATEAU_Y + 2.2, pz, PK, Math.PI - 0.4, 0, 0, [1.65, 0.4, 0.1]);
    A(ARROW, px + 0.45, PLATEAU_Y + 1.75, pz, PK, 0.6, 0, 0, [1.55, 0.4, 0.1]);
  });

  // Snowman ('snjesko') + carrot nose ('mrkva') + knitted hat ('kapa') + warm mittens ('rukavice') at (-8, PLATEAU_Y, 6)
  b.object(() => {
    const sx = -8, sz = 6;
    const SM = { tag: 'snjesko', col: '#f7fafd', bleed: '#d2e0ee', hull: true, orb: 'snjesko' };
    A(SPHERE, sx, PLATEAU_Y + 0.72, sz, SM, 0, 0, 0, [0.82, 0.76, 0.82]);
    A(SPHERE, sx, PLATEAU_Y + 1.72, sz, SM, 0, 0, 0, [0.58, 0.54, 0.58]);
    A(SPHERE, sx, PLATEAU_Y + 2.48, sz, SM, 0, 0, 0, [0.40, 0.38, 0.40]);
    // Coal eyes & buttons
    for (const dx of [-0.14, 0.14]) A(ICO, sx + dx, PLATEAU_Y + 2.58, sz + 0.35, { tag: 'snjesko', col: '#2a2a2e', ink: false, solid: false }, 0, 0, 0, [0.055, 0.055, 0.055]);
    for (const dy of [1.95, 1.72, 1.48]) A(ICO, sx, PLATEAU_Y + dy, sz + 0.55, { tag: 'snjesko', col: '#2a2a2e', ink: false, solid: false }, 0, 0, 0, [0.06, 0.06, 0.06]);
    // Twig arms
    for (const sd of [-1, 1]) box(0.9, 0.07, 0.07, sx + sd * 0.88, PLATEAU_Y + 1.82, sz, { tag: 'snjesko', col: '#5c3c24', solid: false }, 0, 0, sd * 0.32);
  });
  // Orange carrot nose ('mrkva')
  b.object(() => {
    A(CONE, -8, PLATEAU_Y + 2.46, 6.55, { tag: 'mrkva', col: '#e87424', bleed: '#b84c10', hull: true, orb: 'mrkva' }, 0, Math.PI / 2, 0, [0.09, 0.46, 0.09]);
  });
  // Knitted red-and-cream winter hat ('kapa') on snowman's head
  b.object(() => {
    const sx = -8, sz = 6;
    const KP = { tag: 'kapa', col: '#c43a2e', bleed: '#8f2218', hull: true, orb: 'kapa' };
    A(CYL, sx, PLATEAU_Y + 2.82, sz, { tag: 'kapa', col: '#f2ece0', bleed: '#d6cebc', hull: true }, 0, 0, 0, [0.41, 0.16, 0.41]);
    A(CONE, sx, PLATEAU_Y + 3.16, sz, KP, 0, 0, 0.12, [0.39, 0.62, 0.39]);
    A(ICO, sx - 0.06, PLATEAU_Y + 3.48, sz, { tag: 'kapa', col: '#f2ece0', hull: true }, 0, 0, 0, [0.13, 0.13, 0.13]);
  });
  // Warm wool mittens ('rukavice') on the snowman's twig hands (plus a spare pair on the fence!)
  b.object(() => {
    const sx = -8, sz = 6;
    const RK = { tag: 'rukavice', col: '#2c689c', bleed: '#1d476e', hull: true, orb: 'rukavice' };
    for (const sd of [-1, 1]) {
      A(small.MITTEN[sd > 0 ? 1 : 0], sx + sd * 1.42, PLATEAU_Y + 2.03, sz, RK, 0, 0, sd * 0.32, [0.46, 0.34, 0.26]);
    }
  });
  // Pile of packed snowballs ('grudva') beside the snowball-throwing kids at (3, PLATEAU_Y, 8)
  b.object(() => {
    const GR = { tag: 'grudva', col: '#f5f9fd', bleed: '#c8d8ea', hull: true, orb: 'grudva' };
    for (const [dx, dy, dz, r] of [[0, 0.14, 0, 0.16], [0.28, 0.14, 0.1, 0.15], [-0.25, 0.14, 0.14, 0.15], [0.04, 0.36, 0.08, 0.14]]) {
      A(ICO, 3.0 + dx, PLATEAU_Y + dy, 8.0 + dz, GR, dx * 9, 0, 0, [r, r, r]);
    }
  });

  // ==================== 4. ZONE 2 & 3: PLANINARSKI DOM, VIKENDICE, FIRE & WINTER TABLE ====================
  // Helper: steep-roofed Bosnian mountain chalet ('vikendica' or 'koliba')
  function chalet(x, y, z, rot, w, d, wallH, roofH, tg, orbId) {
    const CW = { tag: tg, col: '#8c603c', bleed: '#664226', pat: PAT.planks, ps: 3.5, orb: orbId };
    const CS = { tag: tg, col: STONE_M[0], bleed: STONE_M[1], pat: PAT.blocks, ps: 0.7, orb: orbId };
    const CR = { tag: tg, col: '#f4f8fc', bleed: '#b9cfe8', pool: 0.5, orb: orbId }; // snow-laden roof
    const CE = { tag: tg, col: '#5c3b22', bleed: '#3d2514', orb: orbId };
    b.push(mat4(x, y, z, rot));
    b.object(() => {
      box(w, 1.4, d, 0, 0.7, 0, CS);
      box(w + 0.2, wallH, d + 0.2, 0, 1.4 + wallH / 2, 0, CW);
      // Warm amber glowing cabin windows
      for (const wx of [-w * 0.26, w * 0.26]) {
        A(PANE, wx, 1.4 + wallH * 0.55, d / 2 + 0.15, { tag: tg, col: '#f4c05c', bleed: '#d89632', solid: false }, 0, 0, 0, [1.15, 1.25, 1]);
        box(1.28, 0.12, 0.22, wx, 1.4 + wallH * 0.55 - 0.66, d / 2 + 0.16, { ...CE, ink: false, hull: true });
      }
      // Wooden cabin door
      A(PANE, 0, 1.4 + 1.1, d / 2 + 0.15, CE, 0, 0, 0, [1.25, 2.2, 1]);
      // Steep snow-covered gable roof + dark timber under-eaves
      box(w + 1.7, 0.2, d + 1.84, 0, 1.4 + wallH, 0, CE);
      A(gableRoof(w + 1.6, d + 1.8, roofH), 0, 1.4 + wallH + 0.06, 0, CE);
      for (const zs of [-1, 1]) for (let x = 0.7; x < w / 2 + 0.5; x += 0.75) for (const sd of [-1, 1]) {      // (the boards of the gables, drawn with the pen)
        const P = V(sd * x, 1.4 + wallH + (x < 0.75 ? roofH * 0.3 + 0.5 : 0.12), zs * (d / 2 + 0.92)).applyMatrix4(b.M), T = V(sd * x, 1.4 + wallH + roofH * (1 - x / (w / 2 + 0.8)) - 0.1, zs * (d / 2 + 0.92)).applyMatrix4(b.M);
        b.ink.push(P.x, P.y, P.z, T.x, T.y, T.z); b.press.push(66, 54, 0, 0);
      }
      for (const sd of [-1, 1]) { const run = w / 2 + 0.8, L = Math.hypot(run, roofH), an = Math.atan2(roofH, run); box(L + 0.3, 0.3, d + 2.1, sd * (run / 2 + Math.sin(an) * 0.1), 1.4 + wallH + 0.06 + roofH / 2 + Math.cos(an) * 0.1, 0, CR, 0, 0, -sd * an); }
      A(PANE, 0, 1.4 + wallH + roofH * 0.3, d / 2 + 0.95, { tag: tg, col: '#f4c05c', bleed: '#d89632', solid: false }, 0, 0, 0, [0.9, 0.95, 1]);
      // Stone chimney
      box(0.85, 2.6, 0.85, w * 0.28, 1.4 + wallH + roofH * 0.65, -d * 0.18, CS);
    });
    b.pop();
  }

  // Main Planinarski dom ('koliba') at (-24, PLATEAU_Y, -4) facing east (+x toward Poljice)
  chalet(-26, PLATEAU_Y, -4, Math.PI / 2, 11.0, 8.4, 3.2, 4.4, 'koliba', 'koliba');
  // Covered wooden porch deck in front of Planinarski dom
  b.object(() => {
    const KP = { tag: 'koliba', col: WOOD_L[0], bleed: WOOD_L[1], pat: PAT.planks, ps: 3, orb: 'koliba' };
    box(4.6, 0.35, 11.4, -19.5, PLATEAU_Y + 0.18, -4, KP);
    for (const pz of [-9.0, -4.0, 1.0]) A(CYL, -17.5, PLATEAU_Y + 1.64, pz, { ...KP, wall: true }, 0, 0, 0, [0.11, 2.72, 0.11]);
    box(4.8, 0.28, 11.8, -19.5, PLATEAU_Y + 3.45, -4, { tag: 'koliba', col: SNOW_W[0], bleed: SNOW_W[1] }, 0, 0, -0.18);
  });
  smoke.push({ x: -24.5, y: PLATEAU_Y + 9.2, z: -6.8 }); // smoke #1 (Planinarski dom chimney)

  // Icicles ('ledenica') hanging from Planinarski dom front porch eaves at x = -17.2
  b.object(() => {
    const IC = { tag: 'ledenica', col: '#cde8f8', bleed: '#8cc0df', hull: true, orb: 'ledenica' };
    for (let i = 0; i < 11; i++) {
      const iz = -8.6 + i * 0.92;
      const len = 0.52 + (i % 3) * 0.24;
      A(CONE6, -17.2, PLATEAU_Y + 3.05 - len / 2, iz, IC, 0, Math.PI, 0, [0.075, len, 0.075]);
    }
  });

  // Glowing hanging lantern ('fenjer') beside the cabin door at (-17.5, PLATEAU_Y + 2.4, -4.0)
  b.object(() => {
    const fx = -17.1, fy = PLATEAU_Y + 2.35, fz = -4.0;
    const FN = { tag: 'fenjer', col: '#3a342e', bleed: '#201c18', orb: 'fenjer' };
    box(0.45, 0.08, 0.08, fx - 0.18, fy + 0.35, fz, FN);
    box(0.28, 0.38, 0.28, fx, fy, fz, { tag: 'fenjer', col: '#ffcf54', bleed: '#e89524', hull: true, orb: 'fenjer' });
    A(CONE6, fx, fy + 0.28, fz, FN, 0, 0, 0, [0.24, 0.22, 0.24]);
    box(0.32, 0.08, 0.32, fx, fy - 0.22, fz, FN);
  });

  // Cluster of steep-roofed Bosnian mountain chalets ('vikendica') on the western snow slope
  for (const [vx, vz, rot] of [[-46, -10, 0.65], [-54, 6, 1.35], [-42, 16, 1.8], [-38, -24, 0.25], [-56, -24, 0.4]]) {
    const vy = jahorinaGroundY(vx, vz);
    chalet(vx, vy, vz, rot, 6.2, 5.2, 2.5, 3.6, 'vikendica', 'vikendica');
  }
  smoke.push({ x: -45.2, y: jahorinaGroundY(-46, -10) + 7.4, z: -11.4 }); // smoke #2
  smoke.push({ x: -53.2, y: jahorinaGroundY(-54, 6) + 7.4, z: 4.8 });     // smoke #3

  // Stacked firewood ('drva'), wooden chopping stump ('panj'), and woodcutter ('cijepati' + 'sjekira') at (-21, PLATEAU_Y, 6)
  b.object(() => {
    const CUT = new THREE.CircleGeometry(1, 6, Math.PI / 6);
    const DR = { tag: 'drva', col: '#8c6239', bleed: '#5e3f22', hull: true, orb: 'drva' };
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const lx = -22.86 + col * 0.34 + (row % 2) * 0.17, ly = PLATEAU_Y + 0.18 + row * 0.285;      // (piled as logs lie, each row in the hollows of the one below; the cut ends are pale)
        A(CYL6, lx, ly, 4.6, DR, 0, Math.PI / 2, 0, [0.165, 0.85 + (col * 3 + row) % 4 * 0.05, 0.165]);
        for (const s of [-1, 1]) A(CUT, lx, ly, 4.6 + s * (0.46 + (col * 3 + row) % 4 * 0.025), { tag: 'drva', col: '#e2bd88', bleed: '#b98d55', ink: false, solid: false }, s < 0 ? Math.PI : 0, 0, 0, [0.125, 0.125, 1]);
      }
    }
    // Small roof overhang above firewood stack ('props')
    box(2.2, 0.12, 1.15, -22.1, PLATEAU_Y + 1.55, 4.6, PR_W, 0, 0.15, 0);
    for (const u of [-1.0, 1.0]) for (const [dz, h] of [[-0.48, 1.58], [0.48, 1.44]]) box(0.09, h, 0.09, -22.1 + u, PLATEAU_Y + h / 2, 4.6 + dz, { ...PR_W, ink: false, hull: true, wall: true });
  });
  // Chopping stump ('panj') at (-19.2, PLATEAU_Y, 6.4)
  b.object(() => {
    const PJ = { tag: 'panj', col: '#6e492a', bleed: '#4a2f1a', hull: true, orb: 'panj' };
    A(CYL, -19.2, PLATEAU_Y + 0.42, 6.4, PJ, 0, 0, 0, [0.42, 0.84, 0.42]);
    A(CYL, -19.2, PLATEAU_Y + 0.86, 6.4, { tag: 'panj', col: '#d8b482', bleed: '#b08b5a', solid: false }, 0, 0, 0, [0.38, 0.04, 0.38]);
  });

  // Outdoor stone hearth / fire pit ('vatra') & iron wood-burning stove ('pec') on the covered terrace!
  // Fire pit at (-14, PLATEAU_Y, -9.5)
  b.object(() => {
    const fx = -14, fz = -9.5;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      A(ICO, fx + Math.cos(a) * 0.85, PLATEAU_Y + 0.22, fz + Math.sin(a) * 0.85, PR_S, 0, 0, 0, [0.28, 0.22, 0.28]);
    }
    const VT = { tag: 'vatra', col: '#f26a22', bleed: '#c83412', hull: true, orb: 'vatra' };
    A(CONE6, fx, PLATEAU_Y + 0.56, fz, VT, 0, 0, 0, [0.38, 0.95, 0.38]);
    A(CONE6, fx + 0.18, PLATEAU_Y + 0.44, fz - 0.14, { tag: 'vatra', col: '#ffba2e', bleed: '#eb6c18', hull: true }, 0, 0, -0.18, [0.24, 0.65, 0.24]);
    A(CONE6, fx - 0.18, PLATEAU_Y + 0.42, fz + 0.14, { tag: 'vatra', col: '#ffba2e', bleed: '#eb6c18', hull: true }, 0, 0, 0.2, [0.22, 0.58, 0.22]);
  });
  smoke.push({ x: -14, y: PLATEAU_Y + 1.15, z: -9.5 }); // smoke #4 (hearth fire pit)

  // Cast-iron Bosnian wood stove ('pec') on the sheltered Planinarski dom porch at (-18.8, PLATEAU_Y + 0.35, -7.8)
  b.object(() => {
    const sx = -18.8, sy = PLATEAU_Y + 0.35, sz = -7.8;
    const PC = { tag: 'pec', col: '#34383e', bleed: '#1e2126', hull: true, orb: 'pec' };
    box(0.85, 0.95, 0.72, sx, sy + 0.62, sz, PC);
    box(0.06, 0.34, 0.46, sx + 0.43, sy + 0.72, sz, { tag: 'pec', col: '#f07828', bleed: '#b83c14', solid: false }); // glowing stove window
    box(0.08, 0.05, 0.54, sx + 0.44, sy + 0.48, sz, { ...PC, solid: false });
    for (const dx of [-0.34, 0.34]) for (const dz of [-0.27, 0.27]) box(0.09, 0.17, 0.09, sx + dx, sy + 0.08, sz + dz, PC);
    box(0.95, 0.07, 0.82, sx, sy + 1.12, sz, PC);
    A(CYL, sx, sy + 2.05, sz, { ...PC, wall: true }, 0, 0, 0, [0.11, 2.0, 0.11]); // stovepipe
  });

  // Deep boot footprints in fresh snow ('tragovi') leading from the plaza to Planinarski dom porch
  b.object(() => {
    const TR = { tag: 'tragovi', col: '#98aec6', bleed: '#758da8', solid: false, orb: 'tragovi' };
    for (let i = 0; i < 12; i++) {
      const fx = -10.5 - i * 0.62, fz = -0.8 + (i % 2 ? 0.22 : -0.22);
      A(CYL6, fx - 0.07, PLATEAU_Y + 0.03, fz, { ...TR, hull: true }, 0.1, 0, 0, [0.17, 0.04, 0.095]); A(CYL6, fx + 0.15, PLATEAU_Y + 0.03, fz, { ...TR, hull: true }, 0.1, 0, 0, [0.085, 0.04, 0.075]);      // (sole and heel)
    }
  });

  // Zone 3: Warm Cabin Terrace Table & Winter Props at (-18.6, PLATEAU_Y + 0.35, -1.6)
  // Wooden table + bench ('props')
  b.object(() => {
    const tx = -18.6, ty = PLATEAU_Y + 0.35, tz = -1.6;
    box(1.5, 0.1, 2.8, tx, ty + 0.78, tz, PR_W);
    for (const dz of [-1.05, 1.05]) box(1.2, 0.75, 0.12, tx, ty + 0.38, tz + dz, PR_W);
    // Wooden porch bench beside the table for the wool blanket ('deka') & winter boots ('cizme')
    box(0.65, 0.1, 2.4, tx - 1.25, ty + 0.48, tz, PR_W);
    box(0.1, 0.55, 2.4, tx - 1.54, ty + 0.78, tz, PR_W);
    for (const dz of [-1.0, 1.0]) box(0.55, 0.46, 0.1, tx - 1.25, ty + 0.22, tz + dz, PR_W);
  });
  // Hot mountain tea ('caj'), ceramic mug ('solja'), honey jar ('med'), bread ('hljeb'), cheese ('sir'), soup ('supa'), thermos ('termos')
  b.object(() => {
    const tx = -18.6, ty = PLATEAU_Y + 1.18, tz = -1.6;
    // Ceramic mug ('solja') + hot amber herbal tea ('caj')
    A(CYL, tx + 0.25, ty + 0.12, tz - 0.85, { tag: 'solja', col: '#e8e2d4', bleed: '#c8beaa', hull: true, orb: 'solja' }, 0, 0, 0, [0.11, 0.22, 0.11]);
    A(HANDLE, tx + 0.25, ty + 0.12, tz - 0.96, { tag: 'solja', col: '#e8e2d4', bleed: '#c8beaa', solid: false, ink: false, hull: true }, Math.PI / 2, 0, 0, [0.075, 0.075, 0.09]);      // (to the side, or it cannot be seen)
    A(CYL, tx + 0.25, ty + 0.22, tz - 0.85, { tag: 'caj', col: '#b85c22', bleed: '#8a3c10', hull: true, orb: 'caj' }, 0, 0, 0, [0.095, 0.04, 0.095]);
    // Second steaming tea glass for clarity
    A(CYL, tx + 0.25, ty + 0.12, tz - 0.48, { tag: 'caj', col: '#c46424', bleed: '#8a3c10', hull: true, orb: 'caj' }, 0, 0, 0, [0.085, 0.2, 0.085]);
    // Golden mountain honey jar ('med')
    // (a jar with its label and its cloth lid, the dipper beside it; a round loaf, floured and scored, its first slice cut: they were a plain tin and a brown
    // ball, which nobody knew for honey and bread. Still two pieces and one, so that every later piece keeps its number; the bird stands on the shapes it stood on before)
    A(HONEYJAR, tx - 0.15, ty + 0.01, tz - 0.72, { tag: 'med', ink: false, hull: true, solid: false }, Math.PI / 2 + 1.45);
    A(DIPPER, tx - 0.02, ty + 0.005, tz - 0.5, { tag: 'med', ink: false, hull: true, solid: false }, 2.2);
    b.block(CYL, mat4(tx - 0.15, ty + 0.14, tz - 0.72, 0, 0, 0, [0.12, 0.26, 0.12]), { orb: 'med', tag: 'med' });
    // Round warm Bosnian bread loaf ('hljeb')
    A(LOAF, tx + 0.15, ty + 0.005, tz + 0.05, { tag: 'hljeb', ink: false, hull: true, solid: false }, Math.PI / 2);
    b.block(SPHERE, mat4(tx + 0.15, ty + 0.12, tz + 0.05, 0, 0, 0, [0.28, 0.16, 0.24]), { orb: 'hljeb', tag: 'hljeb' });
    // White mountain cheese ('sir'), a wedge cut out of it: the wedge and the holes are further down
    A(cheese(-Math.PI / 2 + 0.2, Math.PI * 2 - 0.9), tx - 0.28, ty + 0.08, tz + 0.28, { tag: 'sir', col: '#f7eecb', bleed: '#dcc98a', hull: true, orb: 'sir' }, 0, 0, 0, [0.22, 0.14, 0.22]);
    // Steaming soup bowl ('supa')
    A(CYL, tx + 0.2, ty + 0.09, tz + 0.82, { tag: 'supa', col: '#d45834', bleed: '#9e381c', hull: true, orb: 'supa' }, 0, 0, 0, [0.22, 0.16, 0.22]);
    A(CYL, tx + 0.2, ty + 0.17, tz + 0.82, { tag: 'supa', col: '#e6a83c', bleed: '#b87a1c', solid: false }, 0, 0, 0, [0.18, 0.03, 0.18]);
    for (const [t, x, z, h] of [['supa', 0.2, 0.83, 0.42], ['caj', 0.25, -0.48, 0.3]]) A(small.STEAM, tx + x, ty + 0.21 + h / 2, tz + z, { tag: t, col: '#e4ebf1', bleed: '#9fb2c4', ink: false, solid: false }, x * 9, 0, 0, [t === 'supa' ? 0.15 : 0.1, h, 0.1]);      // (hot)
    // Tall steel thermos ('termos')
    A(CYL, tx - 0.25, ty + 0.24, tz + 1.05, { tag: 'termos', col: '#2d688a', bleed: '#1c4660', hull: true, orb: 'termos' }, 0, 0, 0, [0.1, 0.46, 0.1]);
    A(CYL, tx - 0.25, ty + 0.50, tz + 1.05, { tag: 'termos', col: '#d0d6dc', solid: false }, 0, 0, 0, [0.1, 0.1, 0.1]);
  });
  // Woven red-plaid wool blanket ('deka') draped over the porch bench at (-19.85, PLATEAU_Y + 0.9, -1.6)
  b.object(() => {
    const DK = { tag: 'deka', col: '#c0392f', bleed: '#84241c', jitter: 0.008, orb: 'deka' }, q = PLATEAU_Y;
    const FALL = [[0.2, 0.05, -20.14, 1.44], [0.05, 0.52, -20.055, 1.19], [0.62, 0.06, -19.8, 0.92], [0.055, 0.42, -19.5, 0.73]];      // (its four parts: over the back, down to the seat, on the seat, down in front)
    let z0 = -2.35;
    for (const [l, k] of [[0.17, 0], [0.12, 1], [0.24, 0], [0.07, 2], [0.24, 0], [0.12, 1], [0.24, 0], [0.07, 2], [0.23, 0]]) {      // (its stripes side by side)
      for (const [w, h, x, y] of FALL) box(w, h, l - 0.004, x, q + y, z0 + l / 2, { ...DK, ...[{}, { col: '#f0ddb8', bleed: '#cdb283' }, { col: '#5a1a18', bleed: '#3a0f0e' }][k], ink: false, hull: false });
      z0 += l;
    }
    for (const [x, y, X, Y] of [[-20.03, 1.42, -20.03, 0.96], [-20.02, 0.96, -19.47, 0.96], [-19.47, 0.94, -19.47, 0.53], [-20.24, 1.47, -20.04, 1.47]]) for (const z of [-2.35, -0.85]) { b.ink.push(x, q + y, z, X, q + Y, z); b.press.push(96, 96, 0, 0); }
    for (const [x, y] of [[-20.03, 1.47], [-20.24, 1.47], [-19.47, 0.96], [-19.47, 0.52], [-20.025, 1.2], [-19.85, 0.957], [-19.65, 0.957], [-19.468, 0.74]]) { b.ink.push(x, q + y, -2.35, x, q + y, -0.85); b.press.push(y === 1.2 || y === 0.957 || y === 0.74 ? 58 : 96, 80, 0, 0); }      // (its hems, and the threads across the stripes)
    for (let i = 0; i < 16; i++) { const z = -2.32 + i * 0.096; b.ink.push(-19.48, q + 0.52, z, -19.475, q + 0.44, z + 0.01); b.press.push(80, 60, 0, 0); }      // (the fringe)
  });
  // Pair of sturdy winter boots ('cizme') lined neatly by the cabin porch steps at (-17.6, PLATEAU_Y + 0.35, 0.4)
  b.object(() => {
    const CZ = { tag: 'cizme', col: '#694228', bleed: '#452816', hull: true, orb: 'cizme' };
    for (const dz of [-0.18, 0.18]) {
      A(CYL, -17.6, PLATEAU_Y + 0.62, 0.4 + dz, CZ, 0, 0, 0, [0.1, 0.42, 0.1]);
      box(0.32, 0.14, 0.16, -17.48, PLATEAU_Y + 0.45, 0.4 + dz, CZ);
    }
  });

  // ==================== 5. ZONE 4: SLEDDING HILL & FROZEN MOUNTAIN POND ====================
  // Frozen mountain pond ('jezero' shore + rim, 'led' smooth glossy glacier-blue ice sheet!) at (48, PLATEAU_Y, 2)
  b.object(() => {
    const px = 48, py = PLATEAU_Y, pz = 2;
    // Shore bank ring ('jezero')
    A(POND, px, py + 0.03, pz, { tag: 'jezero', col: '#90a6bc', bleed: '#688098', orb: 'jezero' }, 0, 0, 0, [15.2, 0.14, 12.0]);
    // Smooth glossy ice surface ('led') sitting cleanly above the plateau snow slab
    A(POND, px, py + 0.10, pz, { tag: 'led', col: '#9acae6', bleed: '#68a6cc', pool: 0.45, orb: 'led' }, 0, 0, 0, [13.8, 0.12, 10.6]);
    for (const [cx, cz, R1, a0, a1] of [[45, 3, 4.6, 0.4, 3.4], [51.5, 0.6, 3.6, 2.6, 6.2], [47, -2.2, 5.2, 3.6, 5.6], [53, 4.6, 3.0, -0.6, 1.8], [42.5, -1.5, 2.6, 1.4, 4.2]]) for (let i = 0; i < 9; i++) {      // (bows that the skates have cut into the ice)
      const P = (u) => { const a = a0 + (a1 - a0) * u; return [cx + Math.cos(a) * R1, py + 0.175, cz + Math.sin(a) * R1 * 0.8]; }; b.ink.push(...P(i / 9), ...P((i + 1) / 9)); b.press.push(52, 52, 0, 0);
    }
  });
  // Frosted wooden fence rails ('mraz') along the west edge of the pond at x = 33.2, z = -4..8
  b.object(() => {
    const MR = { tag: 'mraz', col: '#d8ebf8', bleed: '#9cc2dc', hull: true, orb: 'mraz' };
    for (let i = 0; i < 5; i++) {
      const fz = -4 + i * 3.0;
      A(CYL, 33.2, PLATEAU_Y + 0.55, fz, PR_W, 0, 0, 0, [0.09, 1.15, 0.09]);
      A(ICO, 33.2, PLATEAU_Y + 1.15, fz, MR, 0, 0, 0, [0.13, 0.08, 0.13]);
    }
    box(0.14, 0.14, 12.4, 33.2, PLATEAU_Y + 0.92, 2.0, MR);
    box(0.12, 0.12, 12.4, 33.2, PLATEAU_Y + 0.52, 2.0, PR_W);
  });
  // Parked empty wooden sled ('sanke') at the foot of the sledding hill at (34, PLATEAU_Y, -12)
  b.object(() => {
    const sx = 34, sz = -12;
    const SK = { tag: 'sanke', col: '#8f5c34', bleed: '#623c1e', pat: PAT.planks, ps: 3, ink: false, hull: true, orb: 'sanke' };
    for (const dx of [-0.26, 0.26]) {
      box(0.06, 0.08, 1.35, sx + dx, PLATEAU_Y + 0.07, sz, SK);
      for (const [y, z, a, l] of [[0.13, 0.75, -0.55, 0.22], [0.27, 0.86, -1.15, 0.2]]) box(0.06, 0.07, l, sx + dx, PLATEAU_Y + y, sz + z, SK, 0, a);
      for (const z of [-0.45, 0.45]) box(0.06, 0.18, 0.07, sx + dx, PLATEAU_Y + 0.18, sz + z, SK);
    }
    for (const z of [-0.45, 0.45]) box(0.62, 0.05, 0.08, sx, PLATEAU_Y + 0.28, sz + z, SK);
    for (const dx of [-0.24, -0.08, 0.08, 0.24]) box(0.13, 0.045, 1.3, sx + dx, PLATEAU_Y + 0.33, sz, SK);
    box(0.6, 0.05, 0.05, sx, PLATEAU_Y + 0.33, sz + 0.88, SK);
    { const R1 = [[-0.26, 0.33, 0.9], [-0.1, 0.05, 1.25], [0.15, 0.03, 1.35], [0.26, 0.33, 0.9]]; for (let i = 0; i < 3; i++) { b.ink.push(sx + R1[i][0], PLATEAU_Y + R1[i][1], sz + R1[i][2], sx + R1[i + 1][0], PLATEAU_Y + R1[i + 1][1], sz + R1[i + 1][2]); b.press.push(110, 110, 0, 0); } }      // (its rope)
  });

  // ==================== 6. ZONE 5: SKI SLOPES, CHAIRLIFT & SNOW GROOMER ====================
  // Wide groomed white ski piste ('staza') sweeping from Ogorjelica (0, 32, 102) down to Poljice (0, 4, 20)
  b.object(() => {
    // (its rows lie on the rows of the snow under it, so it follows that everywhere; the pen draws its edges and the grooves of the groomer)
    const c = (z) => Math.sin((z - 20) / 82 * Math.PI) * -8, w = (z, s) => 7.2 + 0.45 * Math.sin(z * 0.55 + s * 2) + 0.25 * Math.sin(z * 1.3 + s), M = 33, q = [], idx = [];
    const at = (i, u) => { const z = 20 + i * 2.5, x = c(z) + u * w(z, Math.sign(u)); return [x, jahorinaGroundY(x, z) + 0.05, z]; };
    for (let i = 0; i <= M; i++) { q.push(...at(i, 1), ...at(i, 0), ...at(i, -1)); if (i) for (const k of [0, 1]) { const n = i * 3 + k; idx.push(n - 3, n - 2, n, n - 2, n + 1, n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((_, k) => idx[k - k % 3 + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
    b.add(g, mat4(0, 0, 0), { tag: 'staza', col: '#e6eff9', bleed: '#a8c3e3', pool: 0.6, ink: false, orb: 'staza' });
    for (let i = 0; i < M; i++) for (const u of [-1, -0.6, -0.2, 0.2, 0.6, 1]) if (Math.abs(u) === 1 ? i % 5 !== 3 : (i * 7 + Math.round(u * 50) + 50) % 5 > 2) { const A = at(i, u), B = at(i + 1, u), h = Math.abs(u) === 1 ? 104 : 56; b.ink.push(A[0], A[1] + 0.02, A[2], B[0], B[1] + 0.02, B[2]); b.press.push(h, h, 0, 0); }
  });

  // Bright orange ski safety net ('mreza') lining the eastern border of the lower ski run
  b.object(() => {
    const MR = { tag: 'mreza', col: '#e86820', bleed: '#b84810', hull: true, orb: 'mreza' };
    for (let i = 0; i < 7; i++) {
      const mz = 24 + i * 4.5, mx = 8.5 - Math.sin(((mz - 20) / 82) * Math.PI) * 5.0;
      const my = jahorinaGroundY(mx, mz);
      A(CYL, mx, my + 0.75, mz, { ...MR, wall: true }, 0, 0, 0, [0.05, 1.5, 0.05]);
      if (i < 6) {
        const mz2 = 24 + (i + 1) * 4.5, mx2 = 8.5 - Math.sin(((mz2 - 20) / 82) * Math.PI) * 5.0;
        const my2 = jahorinaGroundY(mx2, mz2);
        const len = Math.hypot(mx2 - mx, mz2 - mz), ry = Math.atan2(mx2 - mx, mz2 - mz);
        // (a net: thin ropes slanting one way and the other from post to post, thicker ones along its edges; one looks through it. Nobody flies through it)
        const L = Math.hypot(len, my2 - my), lean = -Math.atan2(my2 - my, len), H = 1.15, K = 0.24, list = [], rope = (y0, z0, y1, z1, r) => list.push(new THREE.BoxGeometry(r, r, Math.hypot(y1 - y0, z1 - z0) + r).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2));
        for (let c = -L / 2 - H + K / 2; c < L / 2; c += K) for (const s of [-1, 1]) { const z0 = Math.max(-L / 2, c), z1 = Math.min(L / 2, c + H); if (z1 - z0 > 0.05) rope(s * (z0 - c - H / 2), z0, s * (z1 - c - H / 2), z1, 0.026); }
        for (const y of [-H / 2, H / 2]) rope(y, -L / 2, y, L / 2, 0.055);
        const M = mat4((mx + mx2) / 2, (my + my2) / 2 + 0.74, (mz + mz2) / 2, ry, lean); b.add(mergeGeometries(list), M, { ...MR, hull: false, ink: false, solid: false });
        b.block(BOX, M.clone().multiply(new THREE.Matrix4().makeScale(0.06, H, L)), { orb: 'mreza', tag: 'mreza' });
        for (const v of [0.165, 1.315]) { const P = (u) => [mx + (mx2 - mx) * u, my + (my2 - my) * u + v, mz + (mz2 - mz) * u]; b.ink.push(...P(0), ...P(1)); b.press.push(80, 80, 0, 0); }
      }
    }
  });

  // Red & blue Olympic slalom racing flags ('zastavica') zig-zagging down the upper ski slope
  for (let i = 0; i < 6; i++) {
    const fz = 36 + i * 10.5;
    const fx = (i % 2 ? -5.5 : 3.5) - Math.sin(((fz - 20) / 82) * Math.PI) * 6.0;
    const fy = jahorinaGroundY(fx, fz);
    const col = i % 2 ? '#d6382c' : '#2662b8';
    b.object(() => {
      A(CYL, fx, fy + 1.2, fz, { tag: 'zastavica', col: '#2c3038', wall: true }, 0, 0, 0, [0.05, 2.4, 0.05]);
    });
    const fg = new THREE.Group(); fg.position.set(fx, fy + 1.98, fz); scene.add(fg);
    const fm = new THREE.Mesh(paintGeo(new THREE.BoxGeometry(1.2, 0.78, 0.05).translate(0.62, 0, 0), { col, bleed: col, seed: [fx, fy + 1.7, fz], radius: 4, dur: 2.2, hatch: 0.3 }), washMat('zastavica'));
    addHull(fm, 1.3); fg.add(fm);
    flags.push({ g: fg, baseRy: 0.25, phase: i * 0.9 });
  }

  // Open Alpine Chairlift ('sjedez'): Poljice lower station (18, 4, 20) -> 4 towers -> Ogorjelica upper station (18, 31.6, 102)
  const LIFT_A = V(18, PLATEAU_Y + 5.0, 20), LIFT_B = V(18, jahorinaGroundY(18, 102) + 4.8, 102);
  // the chairs' loop: up the east side (+x), round the top wheel, down the west side, round the bottom wheel. Over the slope the cable
  // runs on the towers' line; near each station it dips down to the wheel (LIFT_WH above the snow), so seats pass half a metre over it
  const LIFT_WH = 2.4, LIFT_R = 1.8;
  const LIFT_PTS = [V(18, PLATEAU_Y + LIFT_WH, 20), LIFT_A.clone().lerp(LIFT_B, 0.1), LIFT_A.clone().lerp(LIFT_B, 0.9), V(18, jahorinaGroundY(18, 102) + LIFT_WH, 102)];
  const liftSeg = LIFT_PTS.slice(1).map((p, i) => p.distanceTo(LIFT_PTS[i])), LIFT_S = liftSeg.reduce((a, b) => a + b, 0), LIFT_L = 2 * LIFT_S + 2 * Math.PI * LIFT_R;
  const along = (s) => { for (let i = 0; i < liftSeg.length; i++) { if (s <= liftSeg[i] || i === liftSeg.length - 1) return LIFT_PTS[i].clone().lerp(LIFT_PTS[i + 1], Math.min(1, s / liftSeg[i])); s -= liftSeg[i]; } };
  const mod = (x, m) => ((x % m) + m) % m;
  // where the cable is at distance d round the loop, and which way a chair there faces (its seat hangs 1.8 below)
  const liftAt = (d) => {
    d = mod(d, LIFT_L); const S = LIFT_S, R = LIFT_R, PR = Math.PI * R;
    if (d < S) return { p: along(d).add(V(R, 0, 0)), ry: 0 };
    if (d < S + PR) { const th = (d - S) / R; return { p: LIFT_PTS[3].clone().add(V(R * Math.cos(th), 0, R * Math.sin(th))), ry: -th }; }
    if (d < 2 * S + PR) return { p: along(S - (d - S - PR)).add(V(-R, 0, 0)), ry: Math.PI };
    const th = (d - 2 * S - PR) / R; return { p: LIFT_PTS[0].clone().add(V(-R * Math.cos(th), 0, -R * Math.sin(th))), ry: Math.PI - th };
  };
  const LIFT_V = 3.4, LOAD_D = 0.5, UNLOAD_D = LIFT_S - 0.5;
  const liftDir = LIFT_B.clone().sub(LIFT_A), liftLen = liftDir.length();
  const liftPitch = -Math.atan2(liftDir.y, Math.hypot(liftDir.x, liftDir.z));
  b.object(() => {
    const LC = { tag: 'sjedez', col: '#4a5562', bleed: '#2e3640', orb: 'sjedez' };
    const LR = { tag: 'sjedez', col: '#c93c2e', bleed: '#96281c', orb: 'sjedez' };
    // Lower & upper stations: open shelters where the chairs swing round a big horizontal wheel, low enough to step on and off
    const topY = jahorinaGroundY(18, 102);
    for (const [gy, wz, cz, s] of [[PLATEAU_Y, 20, 18.6, -1], [topY, 102, 103.4, 1]]) {
      for (const px of [14.4, 21.6]) for (const pz of [cz - 3.0, cz + 3.0]) box(0.32, 4.8, 0.32, px, gy + 2.4, pz, { ...LC, wall: true });
      box(7.8, 0.45, 6.8, 18, gy + 4.95, cz, LR);
      A(CYL, 18, gy + LIFT_WH + 0.12, wz, LC, 0, 0, 0, [2.15, 0.22, 2.15]);                    // the bullwheel
      box(0.3, 4.6 - LIFT_WH, 0.3, 18, gy + (4.73 + LIFT_WH) / 2, wz, { ...LC, wall: true });      // its axle up to the roof
      box(6.6, 0.12, 2.4, 18, gy + 0.06, wz + s * 3.4, { ...LC, col: '#a8b2bc', bleed: '#7c8690', solid: false, ink: false });      // the boarding mat on the snow
    }
    // 4 steel lattice towers along the lift line
    for (const u of [0.2, 0.42, 0.65, 0.85]) {
      const p = LIFT_A.clone().lerp(LIFT_B, u);
      const gy = jahorinaGroundY(p.x, p.z) - 1.0;
      const th = Math.max(6.5, p.y - gy + 0.8);
      A(CYL, p.x, gy + th / 2, p.z, { ...LC, wall: true }, 0, 0, 0, [0.34, th, 0.34]);
      box(4.8, 0.35, 0.38, p.x, p.y + 0.3, p.z, { ...LC, wall: true });
    }
    // The haul cable on each side, dipping from the line down to each station's wheel
    for (const sd of [-LIFT_R, LIFT_R]) for (let i = 0; i < LIFT_PTS.length - 1; i++) {
      const a = LIFT_PTS[i], c = LIFT_PTS[i + 1], m = a.clone().lerp(c, 0.5), len = a.distanceTo(c);
      box(0.08, 0.08, len, m.x + sd, m.y + 0.06, m.z, { ...LC, solid: false, ink: false }, 0, -Math.atan2(c.y - a.y, Math.hypot(c.x - a.x, c.z - a.z)), 0);
    }
  });
  // 10 hanging chairs going round the loop once awake (four of them carry the skiers: see the people below)
  const chairs = [];
  const chairD = [];
  {
    const lMat = washMat('sjedez');
    for (let i = 0; i < 10; i++) {
      const d = (i + 0.5) * LIFT_L / 10, at = liftAt(d);
      const g = new THREE.Group(); g.position.set(at.p.x, at.p.y - 1.8, at.p.z); g.rotation.y = at.ry;
      const mk = (geo, col, x, y, z, sx, sy, sz) => {
        const m = new THREE.Mesh(paintGeo(geo, { col, bleed: col, seed: [18, PLATEAU_Y + 5, 20], radius: 115, dur: 4.0, hatch: 0.4 }), lMat);
        m.position.set(x, y, z); m.scale.set(sx, sy, sz); addHull(m, 1.3); g.add(m);
      };
      mk(BOX, '#363e46', 0, 0.95, 0, 0.08, 1.85, 0.08);   // hanger bar
      mk(BOX, '#d94432', 0, 0, 0, 1.45, 0.12, 0.58);      // seat bench
      mk(BOX, '#d94432', 0, 0.42, -0.25, 1.45, 0.72, 0.1); // backrest
      scene.add(g);
      chairs.push({ g, d0: d });
    }
  }

  // Red tracked snow groomer / snowcat ('ratrak') at (-16, PLATEAU_Y, 20), rolls gently along piste edge once awake!
  const ratrakGroup = new THREE.Group();
  const ratrakHome = V(-16, PLATEAU_Y + 0.05, 20);
  {
    const rMat = washMat('ratrak');
    // (painted piece by piece and then one shape: tracks on their wheels, a red body, a glass cab under a red roof, the curved blade in front, the roller behind)
    const parts = [], RED = ['#d43628', '#9c2218'], DARK = ['#2a2d32', '#15171a'];
    const part = (geo, [col, bleed], x = 0, y = 0, z = 0) => parts.push(paintGeo(geo.translate(x, y, z), { col, bleed, seed: [-16, PLATEAU_Y + 1.5, 20], radius: 10, dur: 3.4, hatch: 0.5 }));
    const side = (w, pts) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0);      // (seen from the side: z, y)
    const slab = (w, h, d, x, y, z, c, rx = 0) => part(new THREE.BoxGeometry(w, h, d).rotateX(rx), c, x, y, z), roll = (r, l, x, y, z, c, n = 12) => part(new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2), c, x, y, z);
    for (const s of [-1, 1]) {
      part(side(0.9, [[-1.95, 0.05], [1.8, 0.05], [2.2, 0.26], [2.36, 0.56], [2.2, 0.84], [1.85, 0.96], [-1.95, 0.96], [-2.3, 0.8], [-2.42, 0.5], [-2.3, 0.22]]), DARK, s * 1.45);
      for (const z of [-1.75, -0.88, 0, 0.88, 1.7]) roll(0.3, 0.08, s * 1.92, 0.5, z, ['#9aa2aa', '#646c74']);
      slab(0.12, 1.02, 0.12, s * 0.97, 2.32, 1.37, RED, -0.34); slab(0.12, 0.98, 0.12, s * 0.97, 2.32, -0.4, RED);
      part(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12).rotateX(Math.PI / 2), ['#fbe9a4', '#d8b44a'], s * 0.72, 1.62, 1.72); slab(0.16, 0.16, 1.2, s * 0.75, 0.74, 2.07, DARK);
    }
    slab(1.96, 0.62, 4.0, 0, 1.06, -0.3, RED); slab(2.06, 0.5, 2.12, 0, 1.6, 0.62, RED); slab(1.9, 0.52, 1.7, 0, 1.6, -1.32, RED); slab(1.5, 0.06, 1.2, 0, 1.88, -1.35, DARK);
    part(side(1.86, [[-0.36, 1.84], [1.56, 1.84], [1.2, 2.78], [-0.36, 2.78]]), ['#4c6a80', '#26394a']); slab(2.16, 0.16, 1.96, 0, 2.85, 0.42, RED);
    part(new THREE.CylinderGeometry(0.12, 0.15, 0.2, 12), ['#f2a01e', '#c07410'], -0.7, 3.02, 0.9);
    const arc = [-0.8, -0.4, 0, 0.4, 0.8]; part(side(4.1, [...arc.map((t) => [3.5 - 0.72 * Math.cos(t), 0.6 + 0.72 * Math.sin(t)]), ...[...arc].reverse().map((t) => [3.38 - 0.72 * Math.cos(t), 0.6 + 0.72 * Math.sin(t)])]), RED);
    roll(0.28, 4.1, 0, 0.32, -2.9, ['#7d8690', '#4a525a']); slab(4.2, 0.12, 0.8, 0, 0.7, -2.8, RED); slab(1.2, 0.16, 0.6, 0, 0.74, -2.3, DARK);
    const m = new THREE.Mesh(mergeGeometries(parts), rMat); addHull(m, 1.4); ratrakGroup.add(m);
    tag('ratrak').subs.push({ box: new THREE.Box3(V(-18.5, PLATEAU_Y, 17), V(-13.5, PLATEAU_Y + 3.2, 23)), ranges: [], hranges: [] });
    tag('ratrak').end = 3.5;
    ratrakGroup.position.copy(ratrakHome);
    scene.add(ratrakGroup);
  }
  const ratrakCollider = b.block(BOX, mat4(-16, PLATEAU_Y + 1.5, 20, 0, 0, 0, [4.2, 3.0, 5.8]), { orb: 'ratrak', tag: 'ratrak' });

  // ==================== 7. ZONE 6: SPRUCE & PINE FOREST + BOSNIAN WILDLIFE ====================
  // Helper: tall alpine pine ('bor') with bare lower trunk & umbrella-like upper crown
  function addPine(x, z, sc = 1, tg = 'bor', orbId = 'bor') {
    const y = jahorinaGroundY(x, z);
    const P_TR = { tag: tg, col: '#69462c', bleed: '#472d1b', wall: true, orb: orbId };
    const P_CR = { tag: tg, col: PINE_G[0], bleed: PINE_G[1], hull: true, orb: orbId, sway: (v) => 0.02 * Math.max(0, v.y - y - 3) };
    const P_SN = { tag: tg, col: SNOW_W[0], bleed: SNOW_W[1], hull: true, solid: false };
    b.object(() => {
      A(CYL6, x, y + 3.2 * sc, z, P_TR, 0, 0, 0, [0.28 * sc, 6.4 * sc, 0.28 * sc]);
      for (const [dx, dy, dz, r] of [[0.1, 8.0, 0, 1.55], [0.75, 6.45, 0.5, 2.05], [-0.8, 5.2, -0.45, 2.15]]) {
        A(ICO, x + dx * sc, y + dy * sc, z + dz * sc, P_CR, dx, 0, 0, [r * sc, r * 0.68 * sc, r * sc]);
        A(ICO, x + dx * sc, y + (dy + r * 0.42) * sc, z + dz * sc, P_SN, dx, 0, 0, [r * 0.8 * sc, r * 0.3 * sc, r * 0.8 * sc]);
      }
    });
  }
  // Helper: layered cone spruce/fir ('jela') dusted with snow
  function addFir(x, z, sc = 1, tg = 'jela', orbId = 'jela') {
    const y = jahorinaGroundY(x, z);
    const F_TR = { tag: tg, col: '#583b25', bleed: '#3b2617', wall: true, orb: orbId };
    const F_CR = { tag: tg, col: FIR_G[0], bleed: FIR_G[1], hull: true, orb: orbId };
    const F_SN = { tag: tg, col: SNOW_W[0], bleed: SNOW_W[1], hull: true, solid: false };
    b.object(() => {
      A(CYL6, x, y + 1.5 * sc, z, F_TR, 0, 0, 0, [0.22 * sc, 3.0 * sc, 0.22 * sc]);
      for (const [dy, r, h] of [[2.8, 2.2, 2.8], [4.6, 1.75, 2.6], [6.2, 1.25, 2.3]]) {
        A(CONE, x, y + dy * sc, z, F_CR, 0, 0, 0, [r * sc, h * sc, r * sc]);
        A(CONE, x, y + (dy + 0.32) * sc, z, F_SN, 0, 0, 0, [r * 0.78 * sc, h * 0.45 * sc, r * 0.78 * sc]);
      }
    });
  }

  // Hero pine ('bor') at (-12, -26) with sticking-out snow-laden branch ('grana') & pinecones ('sisarka')!
  addPine(-12, -26, 1.25, 'bor', 'bor');
  // Prominent horizontal snow-dusted pine branch ('grana') + pinecones ('sisarka') on hero pine
  const TWIG = new THREE.CylinderGeometry(0.45, 1, 1, 5), TUFT = new THREE.IcosahedronGeometry(1, 0);
  const branchY = jahorinaGroundY(-12, -26), onBranch = (u) => V(-11.8 + u * 3.6, branchY + 3.2 - u * 0.1, -25.85 + u * 0.95);
  b.object(() => {
    const GR = { tag: 'grana', col: '#6b4830', bleed: '#452b18', orb: 'grana', hull: true }, twig = (a, c, w) => { const d = c.clone().sub(a), L = d.length(); b.add(TWIG, new THREE.Matrix4().compose(a.clone().lerp(c, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(w, L, w)), GR); };
    twig(onBranch(-0.02), onBranch(1), 0.11);
    for (const [u, dx, dy, dz, k] of [[0.3, 0.45, 0.1, 0.8, 1], [0.42, 0.5, 0.12, -0.75, 0.95], [0.6, 0.55, 0.05, 0.75, 0.9], [0.72, 0.5, 0.1, -0.65, 0.85], [0.98, 0.35, 0.02, 0.12, 0.9]]) {
      const A1 = onBranch(u), C1 = A1.clone().add(V(dx, dy, dz)); twig(A1, C1, 0.05);
      for (const [f, w, l, tw] of [[0.62, 0.2, 0.42, 0.5], [0.7, 0.2, 0.42, -0.55], [1.1, 0.19, 0.5, 0]]) {      // (needles: two tufts beside each twig, one at its tip, snow lying on them)
        const T = A1.clone().lerp(C1, f), ry = Math.atan2(dx, dz) + tw, X = T.x + Math.sin(ry) * l * 0.5, Z = T.z + Math.cos(ry) * l * 0.5;
        A(TUFT, X, T.y + 0.01, Z, { tag: 'grana', col: '#3b7a50', bleed: '#1f4a33', hull: true, orb: 'grana' }, ry, 0, 0, [w * k, 0.13 * k, l * k]);
        A(TUFT, X, T.y + 0.1, Z, { tag: 'grana', col: SNOW_W[0], bleed: '#b4c9e2', ink: false, hull: !tw, solid: false }, ry, 0, 0, [w * 0.7 * k, 0.07 * k, l * 0.72 * k]);
        for (const j of [-0.55, 0, 0.55]) for (const s of [-1, 1]) { const P = (u, v) => [X + Math.sin(ry) * u * l * k + Math.cos(ry) * v * w * k, T.y + 0.02 - 0.05 * Math.abs(v), Z + Math.cos(ry) * u * l * k - Math.sin(ry) * v * w * k]; b.ink.push(...P(j, s * 0.8), ...P(j + 0.3, s * 1.5)); b.press.push(90, 50, 0, 0); }      // (its needles)
      }
    }
  });
  b.object(() => {
    const SS = { tag: 'sisarka', col: '#8a5630', bleed: '#4e2c12', hull: true, orb: 'sisarka' };
    const cone = (x, y, z, ry, rz) => { b.push(mat4(x, y, z, ry, 0, rz)); [[0.13, 0.075], [0.07, 0.115], [0, 0.13], [-0.07, 0.115], [-0.14, 0.08]].forEach(([h, w], k) => A(CONE6, 0, h, 0, SS, k * 0.5, 0, 0, [w, 0.15, w])); b.pop(); };      // (rings of scales, one over the other)
    for (const u of [0.52, 0.66, 0.82]) { const q = onBranch(u); cone(q.x, q.y - 0.25, q.z, u * 9, 0); }
    for (const [x, z, ry] of [[-10.1, -24.0, 0.5], [-9.5, -23.7, 1.9]]) cone(x, jahorinaGroundY(x, z) + 0.1, z, ry, 1.45);
  });

  // Hero fir/spruce ('jela') at (4, -26) with an owl branch at y + 3.6
  addFir(4, -26, 1.25, 'jela', 'jela');
  b.object(() => {
    const jy = jahorinaGroundY(4, -26);
    box(2.2, 0.18, 0.18, 5.2, jy + 3.4, -25.2, { tag: 'jela', col: '#583b25', orb: 'jela' }, -0.2);
  });

  // Additional pines & firs framing the forest, pond, chalets & ski slopes (budget friendly!)
  const pineCoords = [[-28, -32, 1.15], [-42, -38, 1.2], [-2, -42, 1.1], [-22, -48, 1.25], [-52, -46, 1.2], [58, -14, 1.05], [64, 10, 1.1], [34, 34, 1.15], [-34, 36, 1.2], [38, 62, 1.2], [-30, 74, 1.15]];
  for (const [px, pz, ps] of pineCoords) addPine(px, pz, ps, 'bor', 'bor');

  const firCoords = [[14, -36, 1.15], [-18, -36, 1.1], [24, -44, 1.2], [60, -2, 1.15], [56, 18, 1.1], [32, 24, 1.1], [34, 48, 1.2], [36, 78, 1.15], [-28, 24, 1.15], [-84, 53, 1.2], [-18, -56, 1.25], [8, -54, 1.2]];
  for (const [fx, fz, fs] of firCoords) addFir(fx, fz, fs, 'jela', 'jela');

  // Rocky snowy crag for the mountain wolf ('vuk') at (-34, y, -54)
  const wolfCragY = jahorinaGroundY(-34, -54);
  b.object(() => {
    A(ICO, -34, wolfCragY + 1.6, -54, PR_S, 0, 0, 0, [4.6, 2.8, 3.8]);
    A(ICO, -34, wolfCragY + 3.85, -54, { tag: 'props', col: SNOW_W[0], bleed: '#b4c9e2', hull: true }, 0, 0, 0, [3.6, 0.72, 2.8]);
  });

  // Snow fence perch for the glossy black crow ('vrana') at (26, PLATEAU_Y, -4)
  b.object(() => {
    for (const fx of [24.5, 27.5]) A(CYL, fx, PLATEAU_Y + 0.55, -4, PR_W, 0, 0, 0, [0.09, 1.1, 0.09]);
    box(3.4, 0.12, 0.12, 26, PLATEAU_Y + 0.96, -4, PR_W);
  });

  // 6 Bosnian mountain wildlife species in world.jahAnimals!
  jahAnimals.push(
    { kind: 'fox',  tag: 'lisica', x: -24, y: jahorinaGroundY(-24, -34), z: -34, ry: 0.9, r: 2.2 },
    { kind: 'hare', tag: 'zec',    x: -4,  y: jahorinaGroundY(-4, -32),  z: -32, ry: 0.4 },
    { kind: 'owl',  tag: 'sova',   x: 5.8, y: jahorinaGroundY(4, -26) + 3.48, z: -25.1, ry: 0.3 },
    { kind: 'roe',  tag: 'srna',   x: -14, y: jahorinaGroundY(-14, -44), z: -44, ry: 0.5 },
    { kind: 'wolf', tag: 'vuk',    x: -34, y: wolfCragY + 4.56,          z: -54, ry: 0.7 },
    { kind: 'crow', tag: 'vrana',  x: 26,  y: PLATEAU_Y + 1.02,          z: -4,  ry: -0.6 },
  );

  // ==================== 8. ZONE 7: OGORJELICA SUMMIT, RAJSKA DOLINA & WEATHER ====================
  // Rajska dolina ('dolina'): the very triangles of the snow that lie in the hollow, cut out along a round line and lifted by a hair
  b.object(() => {
    const RIM = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2; return [DOL.x + Math.cos(a) * DOL.rx * 0.94, DOL.z + Math.sin(a) * DOL.rz * 0.94]; }), q = [];
    for (let i = Math.floor((DOL.x - DOL.rx + HALF) / CELL); i < (DOL.x + DOL.rx + HALF) / CELL; i++) for (let j = Math.floor((DOL.z - DOL.rz + HALF) / CELL); j < (DOL.z + DOL.rz + HALF) / CELL; j++) {
      const C = (k, l) => [(i + k) * CELL - HALF, (j + l) * CELL - HALF];
      for (let poly of [[C(0, 0), C(0, 1), C(1, 0)], [C(0, 1), C(1, 1), C(1, 0)]]) {
        for (let k = 0; k < 30 && poly.length; k++) {
          const A = RIM[k], B = RIM[(k + 1) % 30], side = (p) => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]), out = [];
          poly.forEach((p, n) => { const r = poly[(n + 1) % poly.length], a = side(p), c = side(r); if (a >= 0) out.push(p); if (a * c < 0) out.push([p[0] + (r[0] - p[0]) * a / (a - c), p[1] + (r[1] - p[1]) * a / (a - c)]); });
          poly = out;
        }
        for (let k = 1; k < poly.length - 1; k++) for (const p of [poly[0], poly[k], poly[k + 1]]) q.push(p[0], jahorinaGroundY(p[0], p[1]) + 0.05, p[1]);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals();
    b.add(g, mat4(0, 0, 0), { tag: 'dolina', col: '#dfe9f6', bleed: '#93b2da', pool: 0.6, ink: false, orb: 'dolina' });
    // the pen: the rim of the hollow, and strokes down its banks to the level floor
    const P = (a, k) => { const x = DOL.x + Math.cos(a) * DOL.rx * k, z = DOL.z + Math.sin(a) * DOL.rz * k; return [x, jahorinaGroundY(x, z) + 0.08, z]; };
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; if (i % 6) { b.ink.push(...P(a, 0.94), ...P(a + Math.PI / 30, 0.94)); b.press.push(84, 84, 0, 0); } if (i % 3) { b.ink.push(...P(a, 0.86 - (i % 4) * 0.04), ...P(a + 0.02, 0.62 - (i % 5) * 0.03)); b.press.push(74, 40, 0, 0); } }
  });
  // Mist ('magla'): long veils that hang between the firs, before some and behind others, a little off the ground, so that the trees look out of them and the snow shows below (solid lumps looked like snowed-up stones and floes of ice)
  const veil = (seed) => {      // (1 long and 1 high to either side: tongues of different length lying over each other, thin strokes at their edges; paler above, blue-grey below)
    const Q = makeRng(seed), q = (lo, hi) => lo + Q() * (hi - lo), p = [], N = [], tint = [], dark = [], TOP = new THREE.Color('#edf6f3'), LOW = new THREE.Color('#c2dcdb'), c = new THREE.Color();
    const tongue = (x, y, l, h, w, n) => { const s = q(0, 6.28), dip = q(-0.12, 0.12), at = (k) => { const a = k / n * Math.PI * 2, e = Math.cos(a), f = Math.sin(a); return [x + e * l, y + f * h * (1 - 0.35 * e * e) * (1 + 0.16 * Math.sin(a * 3 + s)) + dip * e * e, w]; }; for (let k = 0; k < n; k++) for (const [u, v, o] of [[x, y, w], at(k), at(k + 1)]) { p.push(o, v, u); N.push(0.5, 0.82, 0.28); c.copy(LOW).lerp(TOP, Math.min(1, Math.max(0, 0.5 + v * 0.7))); tint.push(c.r, c.g, c.b); c.multiplyScalar(0.8); dark.push(c.r, c.g, c.b); } };
    for (let i = 0; i < 8; i++) { const t = i / 7 * 2 - 1; tongue(t * 0.5 + q(-0.12, 0.12), (i % 2 ? 0.34 : -0.3) * q(0.5, 1.2), q(0.3, 0.52), q(0.2, 0.34), q(-0.3, 0.3), 20); }
    for (let i = 0; i < 18; i++) { const t = q(-0.85, 0.85); tongue(t, (i % 2 ? 1 : -1) * q(0.35, 0.95) * (1 - 0.5 * t * t), q(0.1, 0.3), q(0.025, 0.07), q(-0.4, 0.4), 8); }
    const g = new THREE.BufferGeometry(); for (const [n, l] of [['position', p], ['normal', N], ['tint', tint], ['dark', dark]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, 3)); return g;
  };
  const VEILS = [5, 11, 23].map(veil), mist = (x, z, up, l, h = 1.5) => A(VEILS[Math.abs(Math.round(x * 3 + z)) % 3], x, jahorinaGroundY(x, z) + up, z, { tag: 'magla', pool: 0.2, hatch: 0, hull: false, ink: false, solid: false, air: true, sway: -0.9, orb: 'magla' }, 0, 0, 0, [1.4, h, l]);
  tag('magla').sheer = true;      // (it is not seen before its own paint comes: in the painted valley it would be holes)
  b.object(() => { for (const [x, z, up, l, h] of [[-61, 50, 1.9, 8, 1.3], [-60.4, 62, 1.6, 9, 1.2], [-61, 73, 2.0, 8, 1.4], [-64.4, 45, 3.0, 8, 1.6], [-64.6, 57, 2.7, 10, 1.6]]) mist(x, z, up, l, h); });
  b.nAdd += 10;      // (there were three pieces to each: whatever comes after keeps the number it had)

  // Rocky snowy Ogorjelica mountain ridge ('greben') running east-west behind the summit at z = 114
  b.object(() => {
    // (one row of jagged tops: bare rock on its steep sides, snow on the crest and in the notches)
    const n = 26, top = (i) => { const u = i / n; return Math.sin(Math.PI * clamp(u * 1.04 - 0.02, 0, 1)) ** 0.5 * (4.6 + 2.6 * Math.abs(Math.sin(i * 1.13 + 0.6)) + 2.2 * Math.abs(Math.sin(i * 0.47 + 1.2))); };
    const row = (i, k, f, lift) => { const h = top(i), wob = Math.sin(i * 2.3 + k * 1.7); return V(-46 + i * 100 / n + wob * 0.5, 31.6 + h * f + lift, 119.5 + k * (7.6 + wob * 0.8) + Math.sin(i * 0.9) * 0.8); };
    const sheet = (rows) => {
      const q = []; for (let i = 0; i < n; i++) for (let k = 0; k < rows.length - 1; k++) { const A = row(i, ...rows[k]), B = row(i + 1, ...rows[k]), C = row(i, ...rows[k + 1]), D = row(i + 1, ...rows[k + 1]); for (const v of (i + k) % 2 ? [A, B, C, B, D, C] : [A, B, D, A, D, C]) q.push(v.x, v.y, v.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]]; g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); }
      return g;
    };
    A(sheet([[-1, 0, -0.4], [-0.56, 0.34, 0], [-0.24, 0.7, 0], [0, 1, 0], [0.3, 0.68, 0], [1, 0, -0.4]]), 0, 0, 0, { tag: 'greben', col: '#a3adb9', bleed: '#66717f', pool: 0.4, hull: true, orb: 'greben' });
    A(sheet([[-0.36, 0.52, 0.28], [-0.2, 0.76, 0.24], [0, 1, 0.22], [0.26, 0.74, 0.22]]), 0, 0, 0, { tag: 'greben', col: SNOW_W[0], bleed: '#b9cce4', hull: true, solid: false });
    for (let i = 0; i < n; i++) if (i % 4 !== 1) { const A1 = row(i, -0.24, 0.62, 0.1), B1 = row(i, -0.62, 0.26, 0.1); b.ink.push(A1.x, A1.y, A1.z, B1.x, B1.y, B1.z); b.press.push(96, 60, 0, 0); }
  });

  // Summit timber lookout platform ('vidikovac') at (-8, 32.0, 106) looking north over the whole mountain!
  b.object(() => {
    const vx = -8, vy = 32.0, vz = 106;
    const VD = { tag: 'vidikovac', col: WOOD_L[0], bleed: WOOD_L[1], pat: PAT.planks, ps: 3, orb: 'vidikovac' };
    box(7.6, 0.35, 5.2, vx, vy + 0.25, vz, VD);
    for (const dx of [-3.5, 0, 3.5]) {
      A(CYL, vx + dx, vy + 0.85, vz - 2.4, { ...VD, wall: true }, 0, 0, 0, [0.1, 1.15, 0.1]);
    }
    box(7.4, 0.14, 0.14, vx, vy + 1.38, vz - 2.4, VD);
    box(2.2, 0.12, 0.55, vx, vy + 0.82, vz + 1.6, VD);
    for (const u of [-0.85, 0.85]) box(0.12, 0.38, 0.45, vx + u, vy + 0.59, vz + 1.6, VD);
  });

  // Orange-and-white ridge windsock ('vjetar') at (6, 32.0, 105)
  b.object(() => {
    A(CYL, 6, 32.0 + 2.1, 105, { tag: 'vjetar', col: '#5a626a', wall: true, orb: 'vjetar' }, 0, 0, 0, [0.07, 4.2, 0.07]);
  });
  const windsock = new THREE.Group(); windsock.position.set(6, 32.0 + 4.1, 105); scene.add(windsock);
  {
    const wMat = washMat('vjetar');
    for (let i = 0; i < 4; i++) {
      const col = i % 2 ? '#f7f7f5' : '#eb5e24';
      const r0 = 0.28 - i * 0.045, r1 = 0.235 - i * 0.045;
      const m = new THREE.Mesh(paintGeo(new THREE.CylinderGeometry(r1, r0, 0.48, 10).rotateZ(-Math.PI / 2).translate(0.28 + i * 0.46, 0, 0), { col, bleed: col, seed: [6, 36.1, 105], radius: 5, dur: 2.2, hatch: 0.3 }), wMat);
      addHull(m, 1.3); windsock.add(m);
    }
  }

  // Ogorjelica Summit cairn & Olympic peak sign ('vrh': Stage 2 LAST ORB!) at (0, 32.0, 108)
  b.object(() => {
    const px = 0, py = 32.0, pz = 108;
    const VR = { tag: 'vrh', col: '#8a94a0', bleed: '#5f6874', pat: PAT.blocks, ps: 0.7, hull: true, orb: 'vrh' };
    A(CYL6, px, py + 0.7, pz, VR, 0, 0, 0, [2.2, 1.4, 2.2]);
    A(CYL6, px, py + 1.8, pz, VR, 0, 0, 0, [1.4, 1.1, 1.4]);
    A(CYL, px, py + 3.2, pz, { tag: 'vrh', col: WOOD_D[0], wall: true, orb: 'vrh' }, 0, 0, 0, [0.14, 3.0, 0.14]);
    box(2.2, 0.65, 0.16, px, py + 4.2, pz, { tag: 'vrh', col: '#d94c2c', bleed: '#a6341a', orb: 'vrh' });
  });

  // ==================== 9. PEOPLE (22 WINTER FIGURES, ALL BRAND-NEW jah* KINDS) ====================
  const skiPath1 = [[-2, jahorinaGroundY(-2, 92), 92], [-7, jahorinaGroundY(-7, 68), 68], [-3.2, jahorinaGroundY(-3.2, 46), 46], [2, jahorinaGroundY(2, 21.2), 21.2]];      // (they end so that the way to the lift goes between the posts of its shelter)
  const skiPath2 = [[3, jahorinaGroundY(3, 86), 86], [-5.2, jahorinaGroundY(-5.2, 62), 62], [-6, jahorinaGroundY(-6, 36), 36], [-3, jahorinaGroundY(-3, 20.6), 20.6]];
  // Each skier rides one chair: on it from the bottom wheel to the top one, then steps off, glides over to the top of a run, skis down,
  // glides back to the bottom station and waits for the same chair to come round again; so they stay in step with the lift for ever.
  // world.lift.clock (seconds awake) drives it all; before the finale everyone stays where they stand (or sit) in the sketch.
  const lift = { chairs, liftAt, L: LIFT_L, S: LIFT_S, v: LIFT_V, clock: 0 };
  const skierLoop = (path, ci) => {
    const P = path.map(([x, , z]) => V(x, 0, z)), seg = P.slice(1).map((q, i) => q.distanceTo(P[i])), runLen = seg.reduce((a, b) => a + b, 0);
    const runAt = (s) => { for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const f = Math.min(1, s / seg[i]); return { p: P[i].clone().lerp(P[i + 1], f), dir: P[i + 1].clone().sub(P[i]) }; } s -= seg[i]; } };
    const U = liftAt(UNLOAD_D).p.setY(0), Q = liftAt(LOAD_D).p.setY(0), E = P[P.length - 1];      // (off and on right under the seat)
    const dA = U.distanceTo(P[0]), dC = E.distanceTo(Q), rest = (LIFT_L - (UNLOAD_D - LOAD_D)) / LIFT_V;
    let tA = dA / 2.8, tB = runLen / 7, tC = dC / 2.6; const k = Math.min(1, (rest - 2.5) / (tA + tB + tC)); tA *= k; tB *= k; tC *= k;
    const ground = (x, z) => jahorinaGroundY(x, z) + 0.06;      // (on top of the piste)
    const pose = (clock) => {
      const d = mod(chairs[ci].d0 + LIFT_V * clock, LIFT_L);
      if (d >= LOAD_D && d <= UNLOAD_D) { const c = liftAt(d); return { x: c.p.x, y: c.p.y - 1.8 - 0.34, z: c.p.z, ry: c.ry, seated: true }; }
      const tau = mod(d - UNLOAD_D, LIFT_L) / LIFT_V;
      let q, ry;
      if (tau < tA) { q = U.clone().lerp(P[0], tau / tA); ry = Math.atan2(P[0].x - U.x, P[0].z - U.z); }
      else if (tau < tA + tB) { const r = runAt((tau - tA) / tB * runLen), u = (tau - tA) / tB; q = r.p; ry = Math.atan2(r.dir.x, r.dir.z) + Math.sin(u * Math.PI * 6) * 0.28; }
      else if (tau < tA + tB + tC) { q = E.clone().lerp(Q, (tau - tA - tB) / tC); ry = Math.atan2(Q.x - E.x, Q.z - E.z); }
      else { q = Q.clone(); ry = 0; }      // waiting for the chair, facing up the lift
      return { x: q.x, y: ground(q.x, q.z), z: q.z, ry, seated: false };
    };
    // the loop distance at which this skier is d metres down its run at time 0 (for the two frozen on the slope in the sketch)
    pose.atRun = (frac) => mod(UNLOAD_D + (tA + frac * tB) * LIFT_V, LIFT_L);
    return pose;
  };
  // the run fraction where each of the slope's two skiers stands in the sketch (their runs pass exactly through those spots)
  const runFrac = (path, idx) => { const P = path.map(([x, , z]) => V(x, 0, z)); let a = 0, all = 0; for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); if (i < idx) a += l; all += l; } return a / all; };
  const loop1 = skierLoop(skiPath1, 0), loop2 = skierLoop(skiPath2, 1), loop3 = skierLoop(skiPath1, 2), loop4 = skierLoop(skiPath2, 3);
  const want = [loop1.atRun(runFrac(skiPath1, 2)), loop2.atRun(runFrac(skiPath2, 1)), LIFT_S * 0.32, LIFT_S * 0.74];
  // give those four their chairs, and spread the other six round the loop in the biggest gaps
  {
    const ds = [...want], free = [];
    for (let i = 0; i < chairs.length - want.length; i++) {
      const sorted = [...ds].sort((a, b) => a - b); let best = 0, at = 0;
      for (let j = 0; j < sorted.length; j++) { const a = sorted[j], b = j + 1 < sorted.length ? sorted[j + 1] : sorted[0] + LIFT_L; if (b - a > best) { best = b - a; at = a + (b - a) / 2; } }
      ds.push(mod(at, LIFT_L)); free.push(mod(at, LIFT_L));
    }
    ds.forEach((d, i) => { const c = chairs[i]; c.d0 = d; const a = liftAt(d); c.g.position.set(a.p.x, a.p.y - 1.8, a.p.z); c.g.rotation.y = a.ry; });
  }

  const sledPath = [[38, jahorinaGroundY(38, -36), -36], [36, jahorinaGroundY(36, -24), -24], [35, jahorinaGroundY(35, -15), -15]];

  people.push(
    // Poljice snowball throwers ('bacati')
    { kind: 'jahThrow', tag: 'bacati', x: 1.8, y: PLATEAU_Y, z: 8.2, ry: 1.4, sc: 0.72, beanie: true, hatCol: '#2e6aa8', top: '#c44634' },
    { kind: 'jahThrow', tag: 'bacati', x: 5.4, y: PLATEAU_Y, z: 7.8, ry: -1.6, sc: 0.72, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#d48a28', top: '#3c7a5c' },

    // Woodcutter chopping logs ('cijepati', holds 'sjekira')
    { kind: 'jahChop', tag: 'cijepati', x: -19.2, y: PLATEAU_Y, z: 7.45, ry: Math.PI, beanie: true, hatCol: '#584434', top: '#7a422e' },
    // Woman clearing snow off cabin path ('cistiti', holds 'lopata')
    { kind: 'jahShovel', tag: 'cistiti', x: -14.8, y: PLATEAU_Y, z: 1.2, ry: 1.1, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#b84c3c', top: '#4a6b7c' },

    // Two hikers warming hands at the outdoor hearth fire ('grijati')
    { kind: 'jahWarm', tag: 'grijati', x: -12.6, y: PLATEAU_Y, z: -9.5, ry: -Math.PI / 2, beanie: true, hatCol: '#3a5e4a', top: '#685042' },
    { kind: 'jahWarm', tag: 'grijati', x: -14.0, y: PLATEAU_Y, z: -8.1, ry: Math.PI, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c45a3a', top: '#5a4e68' },

    // Cabin terrace winter clothing figures: patterned sweater ('dzemper'), padded jacket ('jakna'), shivering ('hladno')
    { kind: 'stand', tag: 'passerby', x: -14.8, y: PLATEAU_Y, z: -4.2, ry: 1.4, woman: true, scarfChoice: 'no', topTag: 'dzemper', topCol: '#3b7466', topBleed: '#265246', beanie: true, hatCol: '#e0b03a' },
    { kind: 'stand', tag: 'passerby', x: -14.8, y: PLATEAU_Y, z: -5.8, ry: 1.2, topTag: 'jakna', topCol: '#c84232', topBleed: '#8e281e', padded: true, beanie: true, hatCol: '#2e4a6e' },
    { kind: 'jahShiver', tag: 'hladno', x: -11.4, y: PLATEAU_Y, z: -4.6, ry: 0.7, beanie: true, hatCol: '#486078', top: '#587088' },

    // Sledding hill: sledding child ('sankati'), parent pulling sled uphill ('vuci'), laughing child ('smijati')
    { kind: 'jahSledRide', groundY: jahorinaGroundY, tag: 'sankati', x: 37.0, y: jahorinaGroundY(37, -30), z: -30, ry: 0.1, sc: 0.72, beanie: true, hatCol: '#d44234', top: '#3c70a8', path: sledPath },
    { kind: 'jahSledPull', tag: 'vuci', x: 42.5, y: jahorinaGroundY(42.5, -24), z: -24, ry: Math.PI, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c87c2c', top: '#6b4a5e' },
    { kind: 'jahLaugh', tag: 'smijati', x: 31.8, y: jahorinaGroundY(31.8, -18), z: -18, ry: 0.8, sc: 0.7, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#e0a22e', top: '#c44a3a' },

    // Frozen pond: 2 graceful ice skaters ('klizati', boots have 'klizaljke') + 1 slipping figure ('klizavo')
    { kind: 'jahSkater', tag: 'klizati', x: 46.0, y: PLATEAU_Y + 0.16, z: 3.5, ry: 0.8, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c43e4c', top: '#2e5d8c', orbit: { cx: 48, cz: 2, rx: 7.5, rz: 5.5, speed: 0.42 } },
    { kind: 'jahSkater', tag: 'klizati', x: 52.5, y: PLATEAU_Y + 0.16, z: -0.5, ry: -2.2, beanie: true, hatCol: '#386e52', top: '#b85c34', orbit: { cx: 48, cz: 2, rx: 5.2, rz: 3.8, speed: -0.52 } },
    { kind: 'jahSlip', tag: 'klizavo', x: 37.2, y: PLATEAU_Y + 0.16, z: 4.2, ry: -0.8, beanie: true, hatCol: '#4a5a70', top: '#c47a2e' },

    // Ski slope: hero skier ('skijas' with 'skije', 'stapovi', 'kaciga', 'naocale'), second carving skier ('skijati'), tumbled beginner ('padati')
    { kind: 'jahSkier', tag: 'skijas', x: -3.2, y: jahorinaGroundY(-3.2, 46) + 0.06, z: 46, ry: Math.PI, helmetTag: 'kaciga', helmetCol: '#2458a6', gogglesTag: 'naocale', gogglesCol: '#f08222', top: '#d43a2c', skiCol: '#2458a6', loop: loop1, lift },
    { kind: 'jahSkier', tag: 'skijati', x: -5.2, y: jahorinaGroundY(-5.2, 62) + 0.06, z: 62, ry: Math.PI, woman: true, scarfChoice: 'no', helmetTag: 'kaciga', helmetCol: '#d44834', gogglesTag: 'naocale', gogglesCol: '#3498c8', top: '#2c7a5c', skiCol: '#d44834', loop: loop2, lift },
    { kind: 'jahSkier', tag: 'passerby', helmetTag: 'passerby', helmetCol: '#f2c12e', gogglesTag: 'passerby', gogglesCol: '#2c2c2c', top: '#3a6ea8', skiCol: '#f2c12e', loop: loop3, lift, frozenOnLoop: true, ...(() => { const q = loop3(0); return { x: q.x, y: q.y, z: q.z, ry: q.ry }; })() },
    { kind: 'jahSkier', tag: 'passerby', woman: true, scarfChoice: 'no', helmetTag: 'passerby', helmetCol: '#e8e4dc', gogglesTag: 'passerby', gogglesCol: '#c84a8a', top: '#8a3a6a', skiCol: '#2c2c2c', loop: loop4, lift, frozenOnLoop: true, ...(() => { const q = loop4(0); return { x: q.x, y: q.y, z: q.z, ry: q.ry }; })() },
    { kind: 'jahTumble', tag: 'padati', x: 4.5, y: jahorinaGroundY(4.5, 34), z: 34, ry: -0.6, beanie: true, hatCol: '#d99a28', top: '#5a4e7c' },

    // Summit lookout admirer ('passerby' finale)
    { kind: 'stand', tag: 'passerby', x: -8.0, y: 32.42, z: 105.2, ry: Math.PI, woman: true, scarfChoice: 'no', beanie: true, hatCol: '#c44834', top: '#3c6858' },
  );

  // ==================== 10. ALL 75 ORBS (CLEAR CAMERAS & REACHABLE LANDINGS) ====================
  // Zone 1: Poljice Plateau & 1984 Olympic Plaza (11)
  orb('snijeg', [0, PLATEAU_Y + 0.3, 4], 14, ['snijeg'], 'combo', PLATEAU_Y, {
    stage: 0, at: V(0, PLATEAU_Y + 2.1, 4), near: { p: [0, PLATEAU_Y + 0.2, 4], r: 5.5 },
    view: { from: [8, PLATEAU_Y + 5.5, 15], to: [-8, PLATEAU_Y + 5.5, 14], look: [0, PLATEAU_Y + 0.4, 3] },
    wideView: { from: [24, PLATEAU_Y + 18, 28], to: [-24, PLATEAU_Y + 18, 26], look: [0, PLATEAU_Y + 1, 0], lookTo: [0, PLATEAU_Y + 1, 0] },
  });
  orb('pahulja', [-4, PLATEAU_Y + 3.4, -8], 3.0, ['pahulja'], 'close', PLATEAU_Y + 1.0, {
    at: V(-4, PLATEAU_Y + 2.4, -5.2), near: { p: [-4, PLATEAU_Y + 0.2, -5.2], r: 4.2 },
    view: { from: [-9, PLATEAU_Y + 4.4, -1.5], to: [1, PLATEAU_Y + 4.4, -1.5], look: [-4, PLATEAU_Y + 3.4, -8] },
  });
  orb('pet', [6, PLATEAU_Y + 2.4, -4], 3.8, ['pet'], 'close', PLATEAU_Y + 1.2, {
    at: V(6, PLATEAU_Y + 2.4, -1.0), near: { p: [6, PLATEAU_Y + 0.2, -1.0], r: 4.5 },
    view: { from: [1, PLATEAU_Y + 3.4, 3.5], to: [11, PLATEAU_Y + 3.4, 3.5], look: [6, PLATEAU_Y + 2.4, -4] },
  });
  orb('putokaz', [14, PLATEAU_Y + 2.0, 6], 2.2, ['putokaz'], 'close', PLATEAU_Y + 1.5, {
    at: V(14, PLATEAU_Y + 2.4, 8.2), near: { p: [14, PLATEAU_Y + 0.2, 8.2], r: 4.0 },
    view: { from: [10.5, PLATEAU_Y + 3.0, 11.5], to: [17.5, PLATEAU_Y + 3.0, 11.5], look: [14, PLATEAU_Y + 2.0, 6] },
  });
  orb('snjesko', [-8, PLATEAU_Y + 1.6, 6], 2.4, ['snjesko'], 'close', PLATEAU_Y + 0.4, {
    at: V(-8, PLATEAU_Y + 2.4, 8.8), near: { p: [-8, PLATEAU_Y + 0.2, 8.8], r: 4.0 },
    view: { from: [-11.5, PLATEAU_Y + 2.8, 11.2], to: [-4.5, PLATEAU_Y + 2.8, 11.2], look: [-8, PLATEAU_Y + 1.6, 6] },
  });
  orb('mrkva', [-8, PLATEAU_Y + 2.46, 6.55], 0.9, ['mrkva'], 'wide', PLATEAU_Y + 1.8, {
    requires: ['snjesko'], at: V(-7.2, PLATEAU_Y + 2.5, 8.0), near: { p: [-7.2, PLATEAU_Y + 0.2, 8.0], r: 3.6 },
    wideView: { from: [-5.9, PLATEAU_Y + 2.75, 8.0], to: [-5.7, PLATEAU_Y + 2.75, 7.4], look: [-7.9, PLATEAU_Y + 2.45, 6.7] },      // (from the side: from in front it is a red dot)
  });
  orb('kapa', [-8, PLATEAU_Y + 3.1, 6], 1.1, ['kapa'], 'close', PLATEAU_Y + 2.5, {
    requires: ['snjesko'], at: V(-9.2, PLATEAU_Y + 2.6, 7.6), near: { p: [-9.2, PLATEAU_Y + 0.2, 7.6], r: 3.6 },
    view: { from: [-10.8, PLATEAU_Y + 3.8, 8.8], to: [-5.5, PLATEAU_Y + 3.8, 8.8], look: [-8, PLATEAU_Y + 3.1, 6] },
  });
  orb('rukavice', [-6.7, PLATEAU_Y + 2.0, 6], 2.0, ['rukavice'], 'close', PLATEAU_Y + 1.8, {
    requires: ['snjesko'], crowd: 2, at: V(-5.4, PLATEAU_Y + 2.2, 8.4), near: { p: [-5.4, PLATEAU_Y + 0.2, 8.4], r: 3.6 },
    view: { from: [-5.2, PLATEAU_Y + 2.6, 9.2], to: [-10.6, PLATEAU_Y + 2.6, 9.2], look: [-8, PLATEAU_Y + 2.0, 6] },
  });
  orb('grudva', [3.0, PLATEAU_Y + 0.25, 8.0], 1.2, ['grudva'], 'close', PLATEAU_Y + 0.4, {
    at: V(3.0, PLATEAU_Y + 2.0, 9.4), near: { p: [3.0, PLATEAU_Y + 0.2, 9.4], r: 3.6 },
    view: { from: [1.2, PLATEAU_Y + 1.4, 10.6], to: [4.8, PLATEAU_Y + 1.4, 10.6], look: [3.0, PLATEAU_Y + 0.25, 8.0] },
  });
  orb('bacati', [3.6, PLATEAU_Y + 1.0, 8.0], 2.8, ['bacati'], 'close', PLATEAU_Y + 1.2, {
    requires: ['grudva'], at: V(3.6, PLATEAU_Y + 2.3, 10.4), near: { p: [3.6, PLATEAU_Y + 0.2, 10.4], r: 4.2 },
    view: { from: [0.5, PLATEAU_Y + 2.6, 13.5], to: [7.0, PLATEAU_Y + 2.6, 13.5], look: [3.6, PLATEAU_Y + 1.0, 8.0] },
  });
  orb('bijela', [0, 14, 52], 32, ['bijela'], 'combo', PLATEAU_Y + 1, {
    at: V(8, PLATEAU_Y + 2.4, 14), near: { p: [8, PLATEAU_Y + 0.2, 14], r: 5.0 },
    view: { from: [14, PLATEAU_Y + 14, 4], to: [-14, PLATEAU_Y + 14, 4], look: [0, 14, 56] },
    wideView: { from: [46, 36, -18], to: [-44, 38, -14], look: [0, 14, 54], lookTo: [0, 16, 62] },
  });

  // Zone 2: Planinarski dom & Vikendice Village (14)
  orb('koliba', [-24, PLATEAU_Y + 3.8, -4], 9.0, ['koliba'], 'combo', PLATEAU_Y + 4.5, {
    at: V(-14.5, PLATEAU_Y + 2.5, -4), near: { p: [-14.5, PLATEAU_Y + 0.2, -4], r: 4.8 },
    view: { from: [-6, PLATEAU_Y + 7.5, 8], to: [-6, PLATEAU_Y + 7.5, -14], look: [-24, PLATEAU_Y + 3.8, -4] },
    wideView: { from: [2, PLATEAU_Y + 14, 14], to: [0, PLATEAU_Y + 14, -20], look: [-24, PLATEAU_Y + 3.8, -4], lookTo: [-24, PLATEAU_Y + 3.8, -4] },
  });
  orb('vikendica', [-46, jahorinaGroundY(-46, -10) + 3.2, -10], 11.0, ['vikendica'], 'combo', PLATEAU_Y + 4, {
    at: V(-36, jahorinaGroundY(-36, -6) + 2.6, -6), near: { p: [-36, jahorinaGroundY(-36, -6) + 0.3, -6], r: 5.0 },
    view: { from: [-28, PLATEAU_Y + 9.5, 0], to: [-37, PLATEAU_Y + 9, 9], look: [-46, PLATEAU_Y + 3.2, -10] },      // (its front with the lit windows, not its back)
    wideView: { from: [-14, 24, 22], to: [-20, 26, -34], look: [-46, 8, -8], lookTo: [-46, 8, -10] },
  });
  orb('ledenica', [-17.2, PLATEAU_Y + 2.7, -4.5], 2.5, ['ledenica'], 'wide', PLATEAU_Y + 2.2, {
    requires: ['koliba'], at: V(-15.2, PLATEAU_Y + 2.8, -4.5), near: { p: [-15.2, PLATEAU_Y + 0.2, -4.5], r: 3.8 },
    wideView: { from: [-15.0, PLATEAU_Y + 2.2, -7.9], to: [-14.9, PLATEAU_Y + 2.2, -7.2], look: [-17.2, PLATEAU_Y + 2.72, -5.4] },      // (from under the eaves, along the whole row)
  });
  orb('fenjer', [-17.1, PLATEAU_Y + 2.35, -4.0], 1.1, ['fenjer'], 'close', PLATEAU_Y + 1.8, {
    requires: ['koliba'], at: V(-15.4, PLATEAU_Y + 2.3, -3.2), near: { p: [-15.4, PLATEAU_Y + 0.2, -3.2], r: 3.6 },
    view: { from: [-14.2, PLATEAU_Y + 2.5, -2.0], to: [-14.2, PLATEAU_Y + 2.5, -5.6], look: [-17.1, PLATEAU_Y + 2.35, -4.0] },
  });
  orb('drva', [-22.1, PLATEAU_Y + 0.7, 4.6], 2.0, ['drva'], 'close', PLATEAU_Y + 0.8, {
    at: V(-22.1, PLATEAU_Y + 2.2, 6.8), near: { p: [-22.1, PLATEAU_Y + 0.2, 6.8], r: 3.8 },
    view: { from: [-24.8, PLATEAU_Y + 2.2, 8.8], to: [-19.4, PLATEAU_Y + 2.2, 8.8], look: [-22.1, PLATEAU_Y + 0.7, 4.6] },
  });
  orb('panj', [-19.2, PLATEAU_Y + 0.5, 6.4], 1.2, ['panj'], 'close', PLATEAU_Y + 0.9, {
    at: V(-18.2, PLATEAU_Y + 2.0, 5.2), near: { p: [-18.2, PLATEAU_Y + 0.2, 5.2], r: 3.6 },
    view: { from: [-16.6, PLATEAU_Y + 1.8, 4.4], to: [-19.6, PLATEAU_Y + 1.8, 4.2], look: [-19.2, PLATEAU_Y + 0.5, 6.4] },
  });
  orb('sjekira', [-19.2, PLATEAU_Y + 1.2, 6.9], 1.3, ['sjekira'], 'close', PLATEAU_Y + 1.4, {
    requires: ['panj'], at: V(-17.8, PLATEAU_Y + 2.1, 7.6), near: { p: [-17.8, PLATEAU_Y + 0.2, 7.6], r: 3.6 },
    view: { from: [-16.0, PLATEAU_Y + 2.1, 5.8], to: [-16.0, PLATEAU_Y + 2.1, 9.2], look: [-19.2, PLATEAU_Y + 1.2, 6.9] },
  });
  orb('cijepati', [-19.2, PLATEAU_Y + 1.1, 7.45], 1.8, ['cijepati'], 'close', PLATEAU_Y + 1.5, {
    requires: ['panj'], also: ['sjekira'], at: V(-19.2, PLATEAU_Y + 2.4, 9.6), near: { p: [-19.2, PLATEAU_Y + 0.2, 9.6], r: 3.8 },
    view: { from: [-13.9, PLATEAU_Y + 1.95, 4.6], to: [-15.05, PLATEAU_Y + 1.95, 2.8], look: [-19.2, PLATEAU_Y + 1.5, 7.0] },      // (from in front, up to the axe over his head)
  });
  orb('lopata', [-14.2, PLATEAU_Y + 0.7, 1.5], 1.3, ['lopata'], 'close', PLATEAU_Y + 1.0, {
    at: V(-13.4, PLATEAU_Y + 2.0, 2.2), near: { p: [-13.4, PLATEAU_Y + 0.2, 2.2], r: 3.6 },
    view: { from: [-11.4, PLATEAU_Y + 2.1, 3.6], to: [-11.8, PLATEAU_Y + 2.1, -0.8], look: [-14.4, PLATEAU_Y + 0.8, 1.4] },
  });
  orb('cistiti', [-14.8, PLATEAU_Y + 1.1, 1.2], 1.8, ['cistiti'], 'close', PLATEAU_Y + 1.4, {
    requires: ['lopata'], at: V(-13.2, PLATEAU_Y + 2.3, 0.2), near: { p: [-13.2, PLATEAU_Y + 0.2, 0.2], r: 3.8 },
    view: { from: [-10.8, PLATEAU_Y + 2.4, 4.0], to: [-11.2, PLATEAU_Y + 2.4, -1.4], look: [-14.8, PLATEAU_Y + 1.0, 1.2] },
  });
  orb('vatra', [-14.0, PLATEAU_Y + 0.55, -9.5], 1.6, ['vatra'], 'close', PLATEAU_Y + 0.8, {
    at: V(-14.0, PLATEAU_Y + 2.2, -11.4), near: { p: [-14.0, PLATEAU_Y + 0.2, -11.4], r: 3.8 },
    view: { from: [-11.2, PLATEAU_Y + 2.2, -12.6], to: [-16.8, PLATEAU_Y + 2.2, -12.6], look: [-14.0, PLATEAU_Y + 0.55, -9.5] },
  });
  orb('pec', [-18.8, PLATEAU_Y + 1.2, -7.8], 1.6, ['pec'], 'close', PLATEAU_Y + 1.2, {
    requires: ['koliba'], at: V(-16.6, PLATEAU_Y + 2.1, -7.8), near: { p: [-16.6, PLATEAU_Y + 0.2, -7.8], r: 3.6 },
    view: { from: [-15.8, PLATEAU_Y + 2.1, -6.8], to: [-15.8, PLATEAU_Y + 2.1, -9.2], look: [-18.8, PLATEAU_Y + 1.1, -7.8] },
  });
  orb('grijati', [-13.3, PLATEAU_Y + 1.0, -8.8], 2.2, ['grijati'], 'close', PLATEAU_Y + 1.2, {
    requires: ['vatra'], at: V(-11.4, PLATEAU_Y + 2.2, -8.6), near: { p: [-11.4, PLATEAU_Y + 0.2, -8.6], r: 3.8 },
    view: { from: [-17.2, PLATEAU_Y + 2.4, -12.6], to: [-18.2, PLATEAU_Y + 2.4, -11.8], look: [-13.5, PLATEAU_Y + 0.95, -9.0] },      // (their faces and their hands over the fire)
  });
  orb('tragovi', [-13.8, PLATEAU_Y + 0.1, -0.8], 3.2, ['tragovi'], 'close', PLATEAU_Y + 0.2, {
    at: V(-11.5, PLATEAU_Y + 1.9, -0.8), near: { p: [-11.5, PLATEAU_Y + 0.2, -0.8], r: 3.8 },
    view: { from: [-9.2, PLATEAU_Y + 3.4, 2.8], to: [-9.2, PLATEAU_Y + 3.4, -4.4], look: [-14.0, PLATEAU_Y + 0.1, -0.8] },
  });

  // Zone 3: Warm Cabin Terrace, Food & Winter Clothes (12)
  orb('caj', [-18.35, PLATEAU_Y + 1.35, -2.28], 0.9, ['caj'], 'close', PLATEAU_Y + 1.2, {
    at: V(-17.0, PLATEAU_Y + 2.1, -2.4), near: { p: [-17.0, PLATEAU_Y + 0.2, -2.4], r: 3.4 },
    view: { from: [-16.6, PLATEAU_Y + 2.2, -1.2], to: [-16.6, PLATEAU_Y + 2.2, -3.4], look: [-18.35, PLATEAU_Y + 1.35, -2.28] },
  });
  orb('solja', [-18.35, PLATEAU_Y + 1.3, -2.45], 0.9, ['solja'], 'close', PLATEAU_Y + 1.2, {
    requires: ['caj'], at: V(-17.0, PLATEAU_Y + 2.1, -3.0), near: { p: [-17.0, PLATEAU_Y + 0.2, -3.0], r: 3.4 },
    view: { from: [-16.5, PLATEAU_Y + 2.1, -1.6], to: [-16.8, PLATEAU_Y + 2.1, -3.6], look: [-18.35, PLATEAU_Y + 1.3, -2.45] },
  });
  orb('med', [-18.75, PLATEAU_Y + 1.35, -2.32], 0.9, ['med'], 'close', PLATEAU_Y + 1.2, {
    at: V(-17.2, PLATEAU_Y + 2.1, -2.0), near: { p: [-17.2, PLATEAU_Y + 0.2, -2.0], r: 3.4 },
    view: { from: [-17.7, PLATEAU_Y + 2.3, -3.6], to: [-18.5, PLATEAU_Y + 2.35, -3.9], look: [-18.75, PLATEAU_Y + 1.33, -2.32] },
  });
  orb('hljeb', [-18.45, PLATEAU_Y + 1.3, -1.55], 0.9, ['hljeb'], 'close', PLATEAU_Y + 1.2, {
    at: V(-17.0, PLATEAU_Y + 2.1, -1.55), near: { p: [-17.0, PLATEAU_Y + 0.2, -1.55], r: 3.4 },
    view: { from: [-16.6, PLATEAU_Y + 2.1, -0.4], to: [-16.6, PLATEAU_Y + 2.1, -2.7], look: [-18.45, PLATEAU_Y + 1.3, -1.55] },
  });
  orb('sir', [-18.88, PLATEAU_Y + 1.28, -1.32], 0.9, ['sir'], 'close', PLATEAU_Y + 1.2, {
    at: V(-17.1, PLATEAU_Y + 2.1, -1.1), near: { p: [-17.1, PLATEAU_Y + 0.2, -1.1], r: 3.4 },
    view: { from: [-18.95, PLATEAU_Y + 2.45, -2.75], to: [-19.3, PLATEAU_Y + 2.5, -2.85], look: [-18.88, PLATEAU_Y + 1.26, -1.32] },      // (from the side where the bread does not hide it)
  });
  orb('supa', [-18.4, PLATEAU_Y + 1.3, -0.78], 0.9, ['supa'], 'close', PLATEAU_Y + 1.2, {
    at: V(-17.0, PLATEAU_Y + 2.1, -0.7), near: { p: [-17.0, PLATEAU_Y + 0.2, -0.7], r: 3.4 },
    view: { from: [-16.5, PLATEAU_Y + 2.1, 0.4], to: [-16.5, PLATEAU_Y + 2.1, -1.9], look: [-18.4, PLATEAU_Y + 1.3, -0.78] },
  });
  orb('termos', [-18.85, PLATEAU_Y + 1.45, -0.55], 1.0, ['termos'], 'close', PLATEAU_Y + 1.3, {
    at: V(-17.2, PLATEAU_Y + 2.1, -0.2), near: { p: [-17.2, PLATEAU_Y + 0.2, -0.2], r: 3.4 },
    view: { from: [-16.4, PLATEAU_Y + 2.2, 0.6], to: [-16.4, PLATEAU_Y + 2.2, -0.15], look: [-18.85, PLATEAU_Y + 1.45, -0.55] },
  });
  orb('deka', [-19.8, PLATEAU_Y + 0.9, -1.6], 1.4, ['deka'], 'close', PLATEAU_Y + 1.0, {
    at: V(-19.8, PLATEAU_Y + 2.1, -0.1), near: { p: [-19.8, PLATEAU_Y + 0.2, -0.1], r: 3.6 },
    view: { from: [-18.3, PLATEAU_Y + 2.15, 1.0], to: [-19.3, PLATEAU_Y + 2.1, 1.2], look: [-19.8, PLATEAU_Y + 0.95, -1.5] },      // (from the end of the terrace: the table is not in front of it)
  });
  orb('cizme', [-17.5, PLATEAU_Y + 0.65, 0.4], 1.0, ['cizme'], 'close', PLATEAU_Y + 0.6, {
    at: V(-16.4, PLATEAU_Y + 1.9, 0.8), near: { p: [-16.4, PLATEAU_Y + 0.2, 0.8], r: 3.4 },
    view: { from: [-15.8, PLATEAU_Y + 1.7, 1.5], to: [-15.8, PLATEAU_Y + 1.7, -0.7], look: [-17.5, PLATEAU_Y + 0.65, 0.4] },
  });
  orb('dzemper', [-14.8, PLATEAU_Y + 1.25, -4.2], 1.2, ['dzemper'], 'wide', PLATEAU_Y + 1.4, {
    at: V(-13.4, PLATEAU_Y + 2.1, -4.2), near: { p: [-13.4, PLATEAU_Y + 0.2, -4.2], r: 3.4 },
    wideView: { from: [-12.6, PLATEAU_Y + 1.65, -3.4], to: [-12.4, PLATEAU_Y + 1.6, -4.2], look: [-14.8, PLATEAU_Y + 1.25, -4.2] },
  });
  orb('jakna', [-14.8, PLATEAU_Y + 1.25, -5.8], 1.2, ['jakna'], 'wide', PLATEAU_Y + 1.4, {
    at: V(-13.4, PLATEAU_Y + 2.1, -5.8), near: { p: [-13.4, PLATEAU_Y + 0.2, -5.8], r: 3.4 },
    wideView: { from: [-12.7, PLATEAU_Y + 1.65, -4.7], to: [-12.5, PLATEAU_Y + 1.6, -5.4], look: [-14.8, PLATEAU_Y + 1.25, -5.8] },
  });
  orb('hladno', [-11.4, PLATEAU_Y + 1.15, -4.6], 1.6, ['hladno'], 'wide', PLATEAU_Y + 1.4, {
    at: V(-10.0, PLATEAU_Y + 2.1, -4.0), near: { p: [-10.0, PLATEAU_Y + 0.2, -4.0], r: 3.6 },
    wideView: { from: [-7.4, PLATEAU_Y + 1.7, -4.6], to: [-7.3, PLATEAU_Y + 1.7, -3.7], look: [-11.4, PLATEAU_Y + 1.15, -4.6] },      // (from the east: the fire stands to the north of him, and a fire says warm)
  });

  // Zone 4: Sledding Hill & Frozen Pond (10)
  orb('sanke', [34, PLATEAU_Y + 0.3, -12], 1.6, ['sanke'], 'wide', PLATEAU_Y + 0.5, {
    at: V(34, PLATEAU_Y + 2.0, -10.2), near: { p: [34, PLATEAU_Y + 0.2, -10.2], r: 3.8 },
    wideView: { from: [37.0, PLATEAU_Y + 1.5, -10.4], to: [37.2, PLATEAU_Y + 1.4, -11.4], look: [34, PLATEAU_Y + 0.35, -12] },      // (from the side: its runners and their curl)
  });
  orb('sankati', [37, jahorinaGroundY(37, -30) + 0.9, -30], 2.4, ['sankati'], 'close', jahorinaGroundY(37, -30) + 1.0, {
    requires: ['sanke'], at: V(37, jahorinaGroundY(37, -27) + 2.2, -27), near: { p: [37, jahorinaGroundY(37, -27) + 0.3, -27], r: 4.5 },
    view: { from: [32, jahorinaGroundY(37, -30) + 3.2, -23], to: [42, jahorinaGroundY(37, -30) + 3.2, -23], look: [37, jahorinaGroundY(37, -30) + 0.9, -30] },
  });
  orb('vuci', [42.5, jahorinaGroundY(42.5, -24) + 1.0, -24], 2.4, ['vuci'], 'close', jahorinaGroundY(42.5, -24) + 1.2, {
    at: V(44.5, jahorinaGroundY(44.5, -22) + 2.2, -22), near: { p: [44.5, jahorinaGroundY(44.5, -22) + 0.3, -22], r: 4.2 },
    view: { from: [47.5, jahorinaGroundY(42.5, -24) + 2.8, -20], to: [47.5, jahorinaGroundY(42.5, -24) + 2.8, -28], look: [42.5, jahorinaGroundY(42.5, -24) + 1.0, -24] },
  });
  orb('smijati', [31.8, jahorinaGroundY(31.8, -18) + 1.0, -18], 1.8, ['smijati'], 'close', jahorinaGroundY(31.8, -18) + 1.2, {
    at: V(30.4, jahorinaGroundY(30.4, -16) + 2.2, -16), near: { p: [30.4, jahorinaGroundY(30.4, -16) + 0.3, -16], r: 3.8 },
    view: { from: [28.2, jahorinaGroundY(31.8, -18) + 2.4, -14.5], to: [34.5, jahorinaGroundY(31.8, -18) + 2.4, -14.5], look: [31.8, jahorinaGroundY(31.8, -18) + 1.0, -18] },
  });
  orb('jezero', [48, PLATEAU_Y, 2], 14, ['jezero'], 'wide', PLATEAU_Y, {
    also: ['led'], at: V(48, PLATEAU_Y + 2.4, 12.5), near: { p: [48, PLATEAU_Y + 0.2, 12.5], r: 5.5 },
    view: { from: [48, PLATEAU_Y + 12, 22], to: [36, PLATEAU_Y + 12, 18], look: [48, PLATEAU_Y, 2] },
    wideView: { from: [32, PLATEAU_Y + 18, 22], to: [64, PLATEAU_Y + 18, 22], look: [48, PLATEAU_Y, 2], lookTo: [48, PLATEAU_Y, 2] },
  });
  orb('led', [48, PLATEAU_Y, 2], 11, ['led'], 'close', PLATEAU_Y, {
    requires: ['jezero'], at: V(48, PLATEAU_Y + 2.0, 2), near: { p: [48, PLATEAU_Y + 0.2, 2], r: 5.5 },
    view: { from: [38, PLATEAU_Y + 6.5, 13], to: [56, PLATEAU_Y + 6.5, 13], look: [48, PLATEAU_Y, 2] },
  });
  orb('klizaljke', [46.0, PLATEAU_Y + 0.2, 3.5], 1.1, ['klizaljke'], 'close', PLATEAU_Y + 0.3, {
    requires: ['led'], at: V(44.2, PLATEAU_Y + 1.9, 5.2), near: { p: [44.2, PLATEAU_Y + 0.2, 5.2], r: 3.8 },
    view: { from: [44.4, PLATEAU_Y + 1.0, 5.9], to: [46.6, PLATEAU_Y + 0.8, 5.6], look: [46.0, PLATEAU_Y + 0.32, 3.5] },
  });
  orb('klizati', [49.0, PLATEAU_Y + 1.0, 1.5], 4.5, ['klizati'], 'wide', PLATEAU_Y + 1.2, {
    requires: ['led'], also: ['klizaljke'], at: V(50.5, PLATEAU_Y + 2.2, 4.5), near: { p: [50.5, PLATEAU_Y + 0.2, 4.5], r: 4.5 },
    wideView: { from: [41.5, PLATEAU_Y + 3.0, 8.8], to: [43.0, PLATEAU_Y + 3.0, 9.6], look: [48.6, PLATEAU_Y + 1.0, 1.9] },      // (the two of them one behind the other, so that a narrow window shows both)
  });
  orb('klizavo', [37.2, PLATEAU_Y + 1.0, 4.2], 1.8, ['klizavo'], 'wide', PLATEAU_Y + 1.2, {
    also: ['led', 'jezero'], at: V(35.8, PLATEAU_Y + 2.1, 6.2), near: { p: [35.8, PLATEAU_Y + 0.2, 6.2], r: 3.8 },
    wideView: { from: [34.6, PLATEAU_Y + 2.7, 9.6], to: [36.6, PLATEAU_Y + 2.7, 10.0], look: [37.3, PLATEAU_Y + 1.1, 4.2] },
  });
  orb('mraz', [33.2, PLATEAU_Y + 0.95, 2.0], 3.2, ['mraz'], 'wide', PLATEAU_Y + 1.0, {
    at: V(31.4, PLATEAU_Y + 2.1, 2.0), near: { p: [31.4, PLATEAU_Y + 0.2, 2.0], r: 3.8 },
    wideView: { from: [31.3, PLATEAU_Y + 1.6, 4.2], to: [31.2, PLATEAU_Y + 1.6, 3.2], look: [33.2, PLATEAU_Y + 0.95, 2.4] },
  });

  // Zone 5: Ski Slopes, Chairlift & Groomer (11)
  orb('staza', [-3, jahorinaGroundY(-3, 54), 54], 18, ['staza'], 'combo', jahorinaGroundY(-3, 24), {
    at: V(0, PLATEAU_Y + 2.4, 22), near: { p: [0, PLATEAU_Y + 0.2, 22], r: 5.5 },
    view: { from: [10, PLATEAU_Y + 12, 10], to: [-10, PLATEAU_Y + 12, 10], look: [-3, 14, 54] },
    wideView: { from: [20, 27, 16], to: [-24, 30, 22], look: [-3, 13, 52], lookTo: [-4, 17, 62] },
  });
  orb('skije', [-3.2, jahorinaGroundY(-3.2, 46) + 0.3, 46], 1.8, ['skije'], 'close', jahorinaGroundY(-3.2, 46) + 0.4, {
    at: V(-1.2, jahorinaGroundY(-1.2, 44) + 2.2, 44), near: { p: [-1.2, jahorinaGroundY(-1.2, 44) + 0.3, 44], r: 4.0 },
    view: { from: [-6.0, jahorinaGroundY(-3.2, 46) + 2.2, 42.5], to: [0.0, jahorinaGroundY(-3.2, 46) + 2.2, 42.5], look: [-3.2, jahorinaGroundY(-3.2, 46) + 0.35, 46] },
  });
  orb('stapovi', [-3.2, jahorinaGroundY(-3.2, 46) + 0.9, 46], 1.6, ['stapovi'], 'close', jahorinaGroundY(-3.2, 46) + 1.0, {
    requires: ['skije'], at: V(-5.2, jahorinaGroundY(-5.2, 44) + 2.2, 44), near: { p: [-5.2, jahorinaGroundY(-5.2, 44) + 0.3, 44], r: 4.0 },
    view: { from: [-5.6, jahorinaGroundY(-3.2, 46) + 1.7, 43.4], to: [-1.8, jahorinaGroundY(-3.2, 46) + 1.6, 43.2], look: [-3.2, jahorinaGroundY(-3.2, 46) + 0.8, 45.9] },
  });
  orb('skijas', [-3.2, jahorinaGroundY(-3.2, 46) + 1.1, 46], 2.2, ['skijas'], 'close', jahorinaGroundY(-3.2, 46) + 1.2, {
    also: ['skije', 'stapovi', 'kaciga', 'naocale'], at: V(-3.2, jahorinaGroundY(-3.2, 42) + 2.4, 42), near: { p: [-3.2, jahorinaGroundY(-3.2, 42) + 0.3, 42], r: 4.5 },
    view: { from: [-7.2, jahorinaGroundY(-3.2, 46) + 2.8, 41.2], to: [1.0, jahorinaGroundY(-3.2, 46) + 2.8, 41.2], look: [-3.2, jahorinaGroundY(-3.2, 46) + 1.1, 46] },
  });
  orb('kaciga', [-3.2, jahorinaGroundY(-3.2, 46) + 1.85, 46], 1.0, ['kaciga'], 'wide', jahorinaGroundY(-3.2, 46) + 1.8, {
    requires: ['skijas'], also: ['naocale'], at: V(-1.4, jahorinaGroundY(-1.4, 46) + 2.3, 46), near: { p: [-1.4, jahorinaGroundY(-1.4, 46) + 0.3, 46], r: 3.8 },
    wideView: { from: [-4.5, jahorinaGroundY(-3.2, 46) + 2.05, 44.6], to: [-4.0, jahorinaGroundY(-3.2, 46) + 2.0, 44.45], look: [-3.2, jahorinaGroundY(-3.2, 46) + 1.72, 45.95] },
  });
  orb('naocale', [-3.2, jahorinaGroundY(-3.2, 46) + 1.7, 46], 1.0, ['naocale'], 'close', jahorinaGroundY(-3.2, 46) + 1.7, {
    requires: ['skijas'], at: V(-5.0, jahorinaGroundY(-5.0, 46) + 2.3, 46), near: { p: [-5.0, jahorinaGroundY(-5.0, 46) + 0.3, 46], r: 3.8 },
    view: { from: [-4.7, jahorinaGroundY(-3.2, 46) + 2.0, 43.8], to: [-3.7, jahorinaGroundY(-3.2, 46) + 1.8, 44.0], look: [-3.2, jahorinaGroundY(-3.2, 46) + 1.62, 45.8] },      // (from in front: they sit on his face)
  });
  orb('skijati', [-5.2, jahorinaGroundY(-5.2, 62) + 1.1, 62], 2.6, ['skijati'], 'close', jahorinaGroundY(-5.2, 62) + 1.2, {
    also: ['skije', 'stapovi', 'kaciga', 'naocale'], at: V(-5.2, jahorinaGroundY(-5.2, 58) + 2.4, 58), near: { p: [-5.2, jahorinaGroundY(-5.2, 58) + 0.3, 58], r: 4.5 },
    view: { from: [-9.8, jahorinaGroundY(-5.2, 62) + 3.2, 56.5], to: [-0.8, jahorinaGroundY(-5.2, 62) + 3.2, 56.5], look: [-5.2, jahorinaGroundY(-5.2, 62) + 1.1, 62] },
  });
  orb('padati', [4.5, jahorinaGroundY(4.5, 34) + 0.7, 34], 2.0, ['padati'], 'close', jahorinaGroundY(4.5, 34) + 0.8, {
    at: V(4.5, jahorinaGroundY(4.5, 31) + 2.2, 31), near: { p: [4.5, jahorinaGroundY(4.5, 31) + 0.3, 31], r: 4.0 },
    view: { from: [1.0, jahorinaGroundY(4.5, 34) + 2.6, 29.5], to: [8.0, jahorinaGroundY(4.5, 34) + 2.6, 29.5], look: [4.5, jahorinaGroundY(4.5, 34) + 0.7, 34] },
  });
  orb('mreza', [6.5, jahorinaGroundY(6.5, 36) + 0.9, 36], 4.5, ['mreza'], 'close', jahorinaGroundY(6.5, 36) + 1.0, {
    at: V(9.8, jahorinaGroundY(9.8, 34) + 2.2, 34), near: { p: [9.8, jahorinaGroundY(9.8, 34) + 0.3, 34], r: 4.5 },
    view: { from: [12.5, jahorinaGroundY(6.5, 36) + 3.6, 28], to: [12.5, jahorinaGroundY(6.5, 36) + 4.4, 44], look: [6.5, jahorinaGroundY(6.5, 36) + 0.9, 36] },
  });
  orb('sjedez', [18, PLATEAU_Y + 4.0, 20], 9.0, ['sjedez'], 'combo', PLATEAU_Y + 4.5, {
    at: V(18, PLATEAU_Y + 7.0, 18.6), near: { p: [18, PLATEAU_Y + 5.2, 18.6], r: 5.5 },
    view: { from: [1, PLATEAU_Y + 7.5, 15], to: [6, PLATEAU_Y + 8, 7.5], look: [18, PLATEAU_Y + 6.4, 30] },
    wideView: { from: [36, 26, 20], to: [36, 48, 82], look: [18, 12, 48], lookTo: [18, 28, 92] },
  });
  orb('ratrak', [-16, PLATEAU_Y + 1.5, 20], 4.2, ['ratrak'], 'close', PLATEAU_Y + 2.0, {
    at: V(-16, PLATEAU_Y + 4.6, 20), near: { p: [-16, PLATEAU_Y + 3.0, 20], r: 5.2 },
    view: { from: [-25.4, PLATEAU_Y + 4.7, 27.8], to: [-9, PLATEAU_Y + 4.5, 30], look: [-16, PLATEAU_Y + 1.2, 20.3] },
  });

  // Zone 6: Spruce Forest & Bosnian Mountain Wildlife (10)
  orb('bor', [-12, jahorinaGroundY(-12, -26) + 4.5, -26], 4.5, ['bor'], 'combo', jahorinaGroundY(-12, -26) + 1.0, {
    at: V(-12, jahorinaGroundY(-12, -22) + 2.4, -22), near: { p: [-12, jahorinaGroundY(-12, -22) + 0.3, -22], r: 4.5 },
    view: { from: [-17, jahorinaGroundY(-12, -26) + 7.5, -9.2], to: [-6, jahorinaGroundY(-12, -26) + 7.5, -8.5], look: [-12, jahorinaGroundY(-12, -26) + 5.6, -26] },
    wideView: { from: [-34, 24, -10], to: [12, 24, -10], look: [-18, 11, -36], lookTo: [-24, 12, -40] },
  });
  orb('grana', [-10.2, jahorinaGroundY(-12, -26) + 3.3, -25.2], 2.0, ['grana'], 'close', jahorinaGroundY(-12, -26) + 3.4, {
    requires: ['bor'], at: V(-9.6, jahorinaGroundY(-12, -26) + 4.6, -24.6), near: { p: [-9.6, jahorinaGroundY(-12, -26) + 3.3, -24.6], r: 3.8 },
    view: { from: [-8.5, jahorinaGroundY(-12, -26) + 4.4, -21.2], to: [-12.0, jahorinaGroundY(-12, -26) + 4.4, -21.2], look: [-10.2, jahorinaGroundY(-12, -26) + 3.3, -25.2] },
  });
  orb('sisarka', [-9.6, jahorinaGroundY(-12, -26) + 3.0, -25.0], 1.1, ['sisarka'], 'close', jahorinaGroundY(-12, -26) + 3.0, {
    requires: ['bor'], at: V(-8.6, jahorinaGroundY(-12, -26) + 2.2, -23.5), near: { p: [-8.6, jahorinaGroundY(-12, -26) + 0.3, -23.5], r: 3.8 },
    view: { from: [-7.6, jahorinaGroundY(-12, -26) + 3.4, -22.2], to: [-10.8, jahorinaGroundY(-12, -26) + 3.4, -22.2], look: [-9.6, jahorinaGroundY(-12, -26) + 3.0, -25.0] },
  });
  orb('jela', [4, jahorinaGroundY(4, -26) + 4.0, -26], 4.2, ['jela'], 'combo', jahorinaGroundY(4, -26) + 1.0, {
    at: V(4, jahorinaGroundY(4, -22) + 2.4, -22), near: { p: [4, jahorinaGroundY(4, -22) + 0.3, -22], r: 4.5 },
    view: { from: [-3, jahorinaGroundY(4, -26) + 6.4, -12.5], to: [11, jahorinaGroundY(4, -26) + 6.4, -12.5], look: [4, jahorinaGroundY(4, -26) + 4.6, -26] },
    wideView: { from: [-10, 24, -10], to: [32, 24, -12], look: [8, 10, -34], lookTo: [18, 12, -42] },
  });
  orb('sova', [5.8, jahorinaGroundY(4, -26) + 3.8, -25.1], 1.1, ['sova'], 'close', jahorinaGroundY(4, -26) + 3.5, {
    requires: ['jela'], at: V(6.4, jahorinaGroundY(4, -26) + 4.8, -24.0), near: { p: [6.4, jahorinaGroundY(4, -26) + 3.5, -24.0], r: 3.8 },
    view: { from: [8.4, jahorinaGroundY(4, -26) + 4.4, -22.2], to: [7.0, jahorinaGroundY(4, -26) + 4.3, -21.8], look: [5.8, jahorinaGroundY(4, -26) + 3.8, -25.1] },      // (from the open side: further round, the fir's skirt hides its face)
  });
  orb('lisica', [-24, jahorinaGroundY(-24, -34) + 0.6, -34], 1.5, ['lisica'], 'close', jahorinaGroundY(-24, -34) + 0.6, {
    at: V(-22, jahorinaGroundY(-22, -32) + 2.1, -32), near: { p: [-22, jahorinaGroundY(-22, -32) + 0.3, -32], r: 4.0 },
    view: { from: [-20.5, jahorinaGroundY(-24, -34) + 2.2, -30.5], to: [-27.0, jahorinaGroundY(-24, -34) + 2.2, -30.5], look: [-24, jahorinaGroundY(-24, -34) + 0.6, -34] },
  });
  orb('zec', [-4, jahorinaGroundY(-4, -32) + 0.45, -32], 1.1, ['zec'], 'close', jahorinaGroundY(-4, -32) + 0.4, {
    at: V(-4, jahorinaGroundY(-4, -29.5) + 2.0, -29.5), near: { p: [-4, jahorinaGroundY(-4, -29.5) + 0.3, -29.5], r: 3.8 },
    view: { from: [-1.5, jahorinaGroundY(-4, -32) + 1.8, -29.0], to: [-6.5, jahorinaGroundY(-4, -32) + 1.8, -29.0], look: [-4, jahorinaGroundY(-4, -32) + 0.45, -32] },
  });
  orb('srna', [-14, jahorinaGroundY(-14, -44) + 1.0, -44], 2.0, ['srna'], 'close', jahorinaGroundY(-14, -44) + 1.0, {
    at: V(-12, jahorinaGroundY(-12, -41) + 2.2, -41), near: { p: [-12, jahorinaGroundY(-12, -41) + 0.3, -41], r: 4.2 },
    view: { from: [-10, jahorinaGroundY(-14, -44) + 2.6, -39.5], to: [-18, jahorinaGroundY(-14, -44) + 2.6, -39.5], look: [-14, jahorinaGroundY(-14, -44) + 1.0, -44] },
  });
  orb('vuk', [-34, wolfCragY + 5.2, -54], 2.2, ['vuk'], 'close', wolfCragY + 4.0, {
    at: V(-31.5, wolfCragY + 6.2, -51.5), near: { p: [-31.5, wolfCragY + 4.0, -51.5], r: 4.8 },
    view: { from: [-28, wolfCragY + 7.0, -48], to: [-39, wolfCragY + 7.0, -48], look: [-34, wolfCragY + 5.2, -54] },
  });
  orb('vrana', [26, PLATEAU_Y + 1.25, -4], 1.1, ['vrana'], 'close', PLATEAU_Y + 1.1, {
    at: V(26, PLATEAU_Y + 2.3, -2.5), near: { p: [26, PLATEAU_Y + 0.2, -2.5], r: 3.6 },
    view: { from: [23.5, PLATEAU_Y + 2.2, -1.2], to: [28.5, PLATEAU_Y + 2.2, -1.2], look: [26, PLATEAU_Y + 1.25, -4] },
  });

  // Zone 7: Ogorjelica Summit, Rajska dolina & Weather (7)
  orb('dolina', [DOL.x, DOL.y + 0.6, DOL.z], 18, ['dolina'], 'wide', DOL.y, {
    also: ['jela'],
    at: V(-43, DOL.y + 2.6, 51), near: { p: [-43, DOL.y + 0.3, 51], r: 5.5 },
    wideView: { from: [-58, 21, 24], to: [-50, 21, 24], look: [-54, 16.5, 69] },      // (from its open end: the brook on its floor, a slope on either hand)
  });
  orb('magla', [DOL.x - 6, DOL.y + 2.8, DOL.z], 14, ['magla'], 'wide', DOL.y, {
    also: ['jela', 'dolina'],
    at: V(-43, DOL.y + 2.8, 66), near: { p: [-43, DOL.y + 0.3, 66], r: 5.5 },
    wideView: { from: [-41, 20.5, 49], to: [-40, 21, 57], look: [-66, 17.5, 64] },      // (it drifts between the firs, over the brook and the snow of the valley)
  });
  orb('zastavica', [-4, jahorinaGroundY(-4, 58) + 1.6, 58], 6.0, ['zastavica'], 'wide', jahorinaGroundY(-4, 54), {
    at: V(2, jahorinaGroundY(2, 54) + 2.4, 54), near: { p: [2, jahorinaGroundY(2, 54) + 0.3, 54], r: 4.8 },
    wideView: { from: [-1, 14.5, 45], to: [-3, 14.5, 44], look: [-6.5, 17.5, 62] },      // (up along the gates: a blue one near, a red one behind it)
  });
  orb('vidikovac', [-8, 32.8, 106], 4.8, ['vidikovac'], 'wide', 32.5, {
    at: V(-8, 34.4, 106), near: { p: [-8, 32.4, 106], r: 5.0 },
    wideView: { from: [-13, 36.6, 114.5], to: [-9, 36.6, 115.5], look: [-8, 32.9, 104] },      // (from behind: the deck and all the land that one looks out over)
  });
  orb('vjetar', [6.8, 36.0, 105], 2.5, ['vjetar'], 'close', 32.5, {
    at: V(6, 34.4, 103.5), near: { p: [6, 32.2, 103.5], r: 4.5 },
    view: { from: [2, 36.8, 99], to: [11, 36.8, 99], look: [6.8, 36.0, 105] },
  });
  orb('greben', [0, 35.5, 116], 18, ['greben'], 'combo', 32.5, {
    at: V(-18, 34.4, 107), near: { p: [-18, 32.2, 107], r: 5.5 },
    view: { from: [-24, 42, 92], to: [24, 42, 92], look: [0, 35, 116] },
    wideView: { from: [-38, 46, 84], to: [6, 48, 80], look: [0, 35, 118], lookTo: [2, 35, 118] },
  });
  // Stage 2 (LAST WORD): 'vrh' on top of Ogorjelica Peak
  orb('vrh', [0, 34.2, 108], 9.0, ['vrh'], 'combo', 32.5, {
    stage: 2, at: V(0, 35.2, 103.2), near: { p: [0, 32.2, 103.2], r: 6.0 },
    view: { from: [-12, 38.5, 96], to: [12, 38.5, 96], look: [0, 34.0, 108] },
    wideView: { from: [10, 37.4, 95], to: [-10, 38, 95.5], look: [0, 34.1, 108], lookTo: [0, 34.1, 108] },
  });

  // ==================== 11. MORE FOR THE WORDS' PICTURES ====================
  // ('dolina') a frozen brook winds down along the floor of the valley, from its head to the plateau
  b.object(() => { onSnow([[-52, 84], [-57, 76], [-50, 68], [-58, 60], [-51, 52], [-57, 45], [-53, 37.5]], 1.15, 0.2, { tag: 'dolina', col: '#7fbfe0', bleed: '#4a8fbe', pool: 0.5, taper: true, pen: 84 }, 60); });
  // ('magla') more of the low cloud, and firs that look out of it: that is what one knows a mist by
  b.object(() => { for (const [x, z, up, l, h] of [[-64.2, 69, 2.6, 10, 1.6], [-68.6, 51, 2.4, 10, 1.9], [-69, 63, 2.8, 11, 2.0], [-68.6, 75, 2.6, 9, 1.8], [-74, 47, 2.6, 10, 2.0], [-74.4, 59, 3.0, 12, 2.2], [-74, 71, 2.8, 11, 2.0]]) mist(x, z, up, l, h); }); b.nAdd += 14;
  for (const [x, z, s] of [[-67, 51, 0.95], [-70.8, 57, 1.15], [-66.4, 64.4, 1.0], [-71.4, 67.4, 1.2], [-67.6, 73, 1.05]]) addFir(x, z, s, 'jela', 'jela');
  // ('vidikovac') the telescope on its stand by the railing: that is what one comes up here for
  b.object(() => {
    const x = -10.4, y = 32.42, z = 104.3, TV = { tag: 'vidikovac', col: '#3f6f95', bleed: '#274a68', hull: true, orb: 'vidikovac' }, IRON = { ...TV, col: '#5b6670', bleed: '#3a434c' }, t = 0.16;
    A(CYL, x, y + 0.03, z, IRON, 0, 0, 0, [0.24, 0.06, 0.24]); A(CYL, x, y + 0.6, z, { ...IRON, wall: true }, 0, 0, 0, [0.06, 1.14, 0.06]); box(0.2, 0.2, 0.24, x, y + 1.24, z, IRON);
    const D = V(0, -Math.sin(t), -Math.cos(t)), at = (u) => [x + D.x * u, y + 1.46 + D.y * u, z + D.z * u];      // (it looks out to the north, a little down)
    A(CYL, ...at(0.1), TV, 0, Math.PI / 2 - t, 0, [0.14, 0.72, 0.14]); A(CYL, ...at(0.5), { ...TV, col: '#d9a63a', bleed: '#a3761c' }, 0, Math.PI / 2 - t, 0, [0.165, 0.12, 0.165]); A(CYL, ...at(-0.36), IRON, 0, Math.PI / 2 - t, 0, [0.08, 0.24, 0.08]);
  });
  // ('mraz') ice crystals stand on the frosted rail and hang under it
  b.object(() => {
    const Q = makeRng(29), q = (a, c) => a + Q() * (c - a), list = [], NEEDLE = new THREE.ConeGeometry(1, 1, 4).translate(0, 0.5, 0), up = V(0, 1, 0);
    for (let i = 0; i < 112; i++) {
      const z = -4.1 + i * 12.2 / 111 + q(-0.03, 0.03), down = i % 4 === 3;
      for (let k = 0; k < 4; k++) {      // (a tuft of four needles each)
        const d = V(q(-0.8, 0.8), down ? -1 : 1, q(-0.7, 0.7)).normalize(), h = q(0.12, 0.3), w = h * 0.15;
        list.push(NEEDLE.clone().applyMatrix4(new THREE.Matrix4().compose(V(33.2 + d.x * 0.05, PLATEAU_Y + 0.92 + (down ? -0.06 : 0.06), z), new THREE.Quaternion().setFromUnitVectors(up, d), V(w, h, w))));
      }
    }
    b.add(mergeGeometries(list), mat4(0, 0, 0), { tag: 'mraz', col: '#e2f2fd', bleed: '#6cb0de', pool: 0.5, hull: true, solid: false, orb: 'mraz' });
  });
  // ('sir') the wedge that was cut out of the cheese, and the holes in both
  b.object(() => {
    const x = -18.88, y = PLATEAU_Y + 1.26, z = -1.32, a0 = -Math.PI / 2 - 0.7, a1 = -Math.PI / 2 + 0.2, a = (a0 + a1) / 2, SR = { tag: 'sir', col: '#f7eecb', bleed: '#dcc98a', hull: true, orb: 'sir' }, wx = x + Math.cos(a) * 0.3, wz = z + Math.sin(a) * 0.3;
    A(cheese(a0 + 0.04, 0.82), wx, y, wz, SR, 0, 0, 0, [0.22, 0.14, 0.22]);
    const hole = (hx, hy, hz, r) => A(ICO, hx, hy, hz, { tag: 'sir', col: '#d9bd6c', bleed: '#a78634', ink: false, solid: false }, 0, 0, 0, [r, r, r]);
    for (const [k, dy, r] of [[0.06, 0.02, 0.018], [0.115, -0.025, 0.024], [0.17, 0.022, 0.02]]) for (const c of [a0, a1]) hole(x + Math.cos(c) * k * 1.1, y + dy, z + Math.sin(c) * k * 1.1, r);
    for (const [c, k, r] of [[0.5, 0.12, 0.024], [1.9, 0.15, 0.02], [2.9, 0.1, 0.026], [-0.6, 0.15, 0.02], [1.2, 0.06, 0.018]]) hole(x + Math.cos(c) * k, y + 0.064, z + Math.sin(c) * k, r);
    for (const [k, r] of [[0.1, 0.018], [0.17, 0.022]]) hole(wx + Math.cos(a) * k, y + 0.064, wz + Math.sin(a) * k, r);
  });

  // ('cijepati') the log on the stump is just splitting: its halves fall apart; some that he has split before lie in the snow, chips all round
  b.object(() => {
    const side = new THREE.CylinderGeometry(1, 1, 1, 9, 1, false, 0, Math.PI).toNonIndexed(), HALF = mergeGeometries([side, new THREE.PlaneGeometry(2, 1).rotateY(-Math.PI / 2).toNonIndexed()]), N = HALF.attributes.normal, tint = [], dark = [], c = new THREE.Color();      // (half a log, standing: its bark towards +x, its split side towards -x)
    for (let i = 0; i < N.count; i++) { const bark = N.getX(i) > -0.5 && Math.abs(N.getY(i)) < 0.5; for (const [l, a, e] of [[tint, '#7d5535', '#f0cf98'], [dark, '#472d1a', '#c4965c']]) { c.set(bark ? a : e); l.push(c.r, c.g, c.b); } }
    HALF.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); HALF.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 3));
    const log = (m, r, h, solid) => { m = m.multiply(new THREE.Matrix4().makeScale(r, h, r)); b.add(HALF, m, { tag: 'cijepati', edge: 40, hatch: 0.5, solid, orb: 'cijepati' }); for (const z of [-0.55, -0.12, 0.4]) { const P = V(-0.05, -0.42, z).applyMatrix4(m), E = V(-0.05, 0.4, z * 0.85).applyMatrix4(m); b.ink.push(P.x, P.y, P.z, E.x, E.y, E.z); b.press.push(46, 30, 0, 0); } };
    for (const [turn, a] of [[0, 0.72], [Math.PI, 0.26]]) { const r = 0.2, h = 0.46; log(mat4(-19.2, PLATEAU_Y + 0.89, 6.4, turn).multiply(mat4(0.03 + h / 2 * Math.sin(a), h / 2 * Math.cos(a) + r * Math.sin(a), 0, 0, 0, -a)), r, h, false); }
    for (const [x, z, turn, r, tip] of [[-18.3, 6.75, 0.5, 0.16, 0.35], [-18.62, 5.85, -0.35, 0.15, 0.3], [-19.95, 5.75, 0.9, 0.17, -0.35], [-20.3, 6.45, 0.15, 0.16, 0.3]]) log(mat4(x, PLATEAU_Y + r * 0.95, z, turn, tip).multiply(mat4(0, 0, 0, 0, 0, -Math.PI / 2)), r, 0.46);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.62 + (i * 7 % 5) * 0.13; box(0.1 + (i % 3) * 0.03, 0.025, 0.05, -19.2 + Math.cos(a) * d, PLATEAU_Y + 0.03, 6.2 + Math.sin(a) * d * 0.8, { tag: 'cijepati', col: '#f0cf98', bleed: '#c4965c', solid: false, ink: false }, a * 1.7, 0.12); }
  });
  // ('klizati') the bows their skates have cut into the ice, white, up to where they are now
  tag('klizati').sheer = true;      // (not to be seen before their own paint comes: on the painted ice they would be holes)
  b.object(() => { for (const line of [[[39.6, 2.6], [41.3, 0.9], [43.4, 0.9], [44.9, 2.2], [46.0, 3.4]], [[39.4, 3.6], [41.0, 1.6], [43.3, 1.4], [44.7, 2.6], [45.6, 3.7]], [[56.8, 3.6], [56.4, 1.4], [54.6, 0.4], [52.6, -0.5]], [[42.6, 8.6], [44.6, 6.2], [47.2, 6.1], [48.2, 7.9], [46.6, 9.2], [45.0, 7.8], [46.2, 5.4], [49.0, 4.4], [51.2, 2.4]]]) onSnow(line, 0.045, 0.19, { tag: 'klizati', col: '#ffffff', bleed: '#cfe2ef', hatch: 0, orb: 'klizati', taper: true }, line.length * 9, PLATEAU_Y); });

  // Paint sources for every orb tag & sky/sun
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals,
    jahAnimals,
    clouds,
    smoke,
    start: V(-10.5, PLATEAU_Y + 0.08, 1.5),
    fleur: V(0, 44.5, 106),
    sunPos,
    movers: [],
    // Jahorina handles
    lift,
    ratrak: { group: ratrakGroup, home: ratrakHome, collider: ratrakCollider, active: false },
    flags,
    windsock,
  };
}

// What the people of the shared code wear are plain shapes. The sweater gets its knitted pattern, the jacket its seams, its zip and its collar, the
// helmet its ear pads, its strap and its slots: they hang on the figure, so they go along when it moves (called once, src/maps/jahorina.js)
export function dress(people) {
  const BODY = [[0, 0.15], [0.14, 0.155], [0.28, 0.145], [0.5, 0.19], [0.57, 0.2], [0.64, 0.15], [0.68, 0.07], [0.74, 0.06]];      // (the chest: how wide at which height)
  const wide = (y) => { const i = Math.max(1, BODY.findIndex(([h]) => h >= y)), [h0, r0] = BODY[i - 1], [h1, r1] = BODY[i]; return r0 + (r1 - r0) * (y - h0) / (h1 - h0); }, mats = {};
  let flakes = [];
  for (const p of people) {
    if (p.o.kind === 'jahShiver') flakes = freeze(p);
    const o = p.o, put = (t, parent, geo, col, bleed, out) => { const m = new THREE.Mesh(paintGeo(geo, { col, bleed, seed: [o.x, o.y + 1.2, o.z], radius: 2.6, dur: 3.2, hatch: 0.4 }), mats[t] ||= washMat(t)); if (out) addHull(m, 1.1); parent.add(m); return m; };
    if (o.topTag === 'dzemper' || o.topTag === 'jakna') {
      const t = o.topTag, on = new THREE.Group(); on.scale.set(o.padded ? 1.14 : 1.04, 1, o.padded ? 0.92 : 0.76); p.torso.add(on);
      const band = (y0, y1, up, a = 0, turn = Math.PI * 2) => new THREE.LatheGeometry([0, 1, 2, 3].map((i) => { const y = y0 + (y1 - y0) * i / 3; return new THREE.Vector2(wide(y) + up, y); }), turn > 6 ? 20 : 3, a, turn);
      const ring = (r, h, y) => new THREE.CylinderGeometry(r, r, h, 12, 1, true).translate(0, y, 0);
      if (t === 'dzemper') {
        const teeth = (y0, y1, n = 16) => { const q = []; for (let i = 0; i < n; i++) for (const [u, y] of [[0, y0], [1, y0], [0.5, y1]]) { const a = (i + u) / n * Math.PI * 2, r = wide(y) + 0.008; q.push(Math.sin(a) * r, y, Math.cos(a) * r); } if (y1 < y0) for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) [q[i + k], q[i + 3 + k]] = [q[i + 3 + k], q[i + k]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); return g; };
        const CREAM = ['#f6ead0', '#d9c59a'], RED = ['#cf4a35', '#96301f'];
        for (const [y0, y1, c] of [[0.004, 0.05, CREAM], [0.22, 0.236, CREAM], [0.3, 0.34, RED], [0.405, 0.42, CREAM]]) put(t, on, band(y0, y1, 0.006), ...c);
        put(t, on, teeth(0.236, 0.295), ...CREAM); put(t, on, teeth(0.405, 0.345), ...CREAM); put(t, on, teeth(0.42, 0.475), ...RED);
        put(t, on, new THREE.LatheGeometry([[0.1, 0.655], [0.088, 0.68], [0.086, 0.745], [0.07, 0.75]].map(([r, y]) => new THREE.Vector2(r, y)), 14), ...CREAM, true);
        for (const a of p.arms) { for (const [y, c] of [[-0.12, CREAM], [-0.15, RED], [-0.18, CREAM]]) put(t, a.el, ring(0.054, 0.022, y), ...c); put(t, a.el, ring(0.056, 0.05, -0.245), ...CREAM); }
      } else {
        const SEAM = ['#7d2018', '#581510'], ZIP = ['#e8edf2', '#a9b4c0'];
        for (const y of [0.09, 0.185, 0.28, 0.375, 0.47, 0.56]) put(t, on, band(y, y + 0.014, 0.006), ...SEAM);
        put(t, on, band(0.0, 0.655, 0.011, -0.07, 0.14), ...ZIP); for (const s of [-1, 1]) put(t, on, band(0.1, 0.19, 0.012, s * 0.72 - 0.03, 0.06), ...ZIP);
        put(t, on, new THREE.LatheGeometry([[0.13, 0.64], [0.102, 0.68], [0.1, 0.77], [0.08, 0.775]].map(([r, y]) => new THREE.Vector2(r, y)), 14), '#a93426', '#7d2018', true);
        for (const a of p.arms) { for (const y of [-0.06, -0.14, -0.22]) put(t, a.sh, ring(0.057, 0.013, y), ...SEAM); for (const y of [-0.06, -0.14]) put(t, a.el, ring(0.053, 0.013, y), ...SEAM); put(t, a.el, ring(0.056, 0.035, -0.25), ...SEAM); }
      }
    }
    if (o.helmetTag) {
      const t = o.helmetTag, DARK = ['#2b3038', '#171a1f'], ball = (x, y, z, sx, sy, sz) => new THREE.SphereGeometry(1, 10, 7).scale(sx, sy, sz).translate(x, y, z);
      for (const s of [-1, 1]) put(t, p.head, ball(s * 0.142, -0.035, -0.015, 0.026, 0.062, 0.055), ...DARK, true);
      put(t, p.head, new THREE.TorusGeometry(0.136, 0.008, 5, 16, Math.PI).rotateZ(Math.PI).rotateX(-0.42), ...DARK);
      for (const [x, z] of [[-0.06, 0.07], [0, 0.085], [0.06, 0.07], [-0.05, -0.02], [0.05, -0.02]]) put(t, p.head, ball(x, 0.025 + Math.sqrt(0.159 ** 2 - x * x - (z + 0.005) ** 2), z, 0.011, 0.008, 0.026), ...DARK);
    }
  }
  return flakes;
}

// He who is cold ('hladno') hugs himself: the arms of the shared code are only bent, so he gets two that are crossed over his chest and shiver with him.
// His breath stands in the air, strokes on both sides say how he trembles, and flakes of snow come down round him (src/maps/jahorina.js lets them fall)
function freeze(p) {
  const o = p.o, mat = washMat('hladno'), down = new THREE.Vector3(0, -1, 0), way = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(down, new THREE.Vector3(x, y, z).normalize());
  for (const a of p.arms) {
    const c = a.sh.clone(), up = way(a.s * 0.045, -0.225, 0.135); c.quaternion.copy(up); a.sh.visible = false; p.torso.add(c);
    c.children[a.sh.children.indexOf(a.el)].quaternion.copy(up).invert().multiply(way(a.s * -0.31, a.s > 0 ? 0.12 : 0.03, a.s > 0 ? 0.09 : 0.05));
  }
  const put = (to, geo, col, bleed, out) => { const m = new THREE.Mesh(paintGeo(geo, { col, bleed, seed: [o.x, o.y + 1.2, o.z], radius: 2.6, dur: 3.2, hatch: 0 }), mat); if (out) addHull(m, out); to.add(m); return m; };
  for (const [x, y, z, r] of [[0.02, -0.05, 0.24, 0.035], [0.05, -0.03, 0.33, 0.055], [0.02, 0.01, 0.44, 0.075], [0.1, 0.03, 0.48, 0.06]]) put(p.head, new THREE.SphereGeometry(r, 10, 7).translate(x, y, z), '#e6f2fa', '#9cc6e2', 0.8);
  const g = new THREE.Group(), bar = (l, x, y, a, turn) => new THREE.BoxGeometry(l, 0.1, 0.1).rotateZ(a).translate(x, y, 0).rotateZ(turn); g.rotation.y = 1.4 - o.ry; p.root.add(g);      // (all this faces the one who looks)
  for (const s of [-1, 1]) for (const [x, y, k] of [[0.44, 1.25, 1], [0.57, 1.25, 1.4], [0.36, 0.45, 0.9], [0.48, 0.45, 1.25]]) put(g, new THREE.TorusGeometry(0.2 * k, 0.015, 5, 10, 1.5).rotateZ(s > 0 ? -0.75 : Math.PI - 0.75).translate(s * (x - 0.2 * k), y, 0), '#3f86bd', '#27608f');
  const FLAKE = mergeGeometries([0, 1, 2, 3, 4, 5].flatMap((i) => [bar(0.5, 0.25, 0, 0, i * Math.PI / 3), bar(0.2, 0.36, 0.07, 0.9, i * Math.PI / 3), bar(0.2, 0.36, -0.07, -0.9, i * Math.PI / 3)]));
  return [[-0.92, 1.95, 0.2], [0.9, 1.78, 0.24], [-0.88, 0.95, 0.24], [0.98, 0.98, 0.19], [-0.42, 1.98, 0.17], [0.46, 2.04, 0.18], [-1.3, 1.45, 0.17], [1.36, 1.4, 0.16], [0.8, 0.22, 0.17], [-0.78, 0.2, 0.18]].map(([x, y, k], i) => { const m = put(g, FLAKE.clone().rotateZ(i).scale(k, k, k), '#7dbde6', '#3f8abd', 0.7); m.position.set(x, y, (i % 3 - 1) * 0.12); return { m, y }; });
}

// Two poses of the shared code are too quiet for their words, so their joints are hung into groups that turn a little more (called once; what it returns
// is called every moment, src/maps/jahorina.js). Whoever skates ('klizati') glides on one leg, the other stretched out behind, on bright blades; the
// woodcutter ('cijepati') has his axe up over his head while his word is asked, and strikes when it has been answered
export function pose(people) {
  const wrap = (x) => { const g = new THREE.Group(); g.position.copy(x.position); x.parent.add(g); x.position.set(0, 0, 0); g.add(x); return g; }, all = [], ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (const p of people) {
    if (p.o.kind === 'jahSkater') {
      const hips = p.legs.map((l) => wrap(l.hip)), knees = p.legs.map((l) => wrap(l.knee)), arms = p.arms.map((a) => wrap(a.sh)), body = wrap(p.torso), head = wrap(p.head), fast = !p.o.woman, mat = washMat('klizaljke');
      const put = (parent, geo, col, bleed) => { const m = new THREE.Mesh(paintGeo(geo, { col, bleed, seed: [p.o.x, p.o.y + 0.5, p.o.z], radius: 2.6, dur: 3.2, hatch: 0 }), mat); addHull(m, 1.2); parent.add(m); };
      body.rotation.x = fast ? 0.42 : 0.3; head.rotation.x = -body.rotation.x * 0.9;
      for (const l of p.legs) {
        put(l.knee, mergeGeometries([new THREE.BoxGeometry(0.034, 0.062, 0.44).translate(0, -0.555, 0.06), new THREE.BoxGeometry(0.034, 0.062, 0.13).rotateX(-0.75).translate(0, -0.52, 0.31)]), '#f7fbfd', '#8fa9bd');
        put(l.knee, new THREE.CylinderGeometry(0.108, 0.1, 0.09, 12).translate(0, -0.26, 0), '#fdf8ec', '#cfc3a6');      // (a blade that shines, with a curled tip, and a white cuff on the boot)
      }
      const foot = new THREE.Vector3(), low = () => { p.hips.updateWorldMatrix(true, true); return Math.min(...p.legs.flatMap((l) => [-0.16, 0.28].map((z) => foot.set(0, -0.586, z).applyMatrix4(l.knee.matrixWorld).y))); };      // (the lower one of the two blades)
      all.push((dt, time, alive) => {
        const s = alive ? Math.sin((time + p.phase) * 2.2) : fast ? -1 : 1;
        for (const i of [0, 1]) { const k = ease(i ? -s : s), o = i ? 1 : -1; hips[i].rotation.x = (i ? 1.3 : 1.08) * k; knees[i].rotation.x = -0.32 * k; if (fast) arms[i].rotation.set(o * s * -1.0, 0, o * 0.1); else arms[i].rotation.z = o * 0.75; }
        p.hips.position.y += p.o.y - 0.012 - low();      // (however he swings his legs, he stands on the ice)
      });
    }
    if (p.o.kind === 'jahChop') {
      const body = wrap(p.torso), ax = new THREE.Group(); let up = 0; p.torso.add(ax); ax.add(p.axe);
      for (const s of tag('cijepati').subs) if (!s.ranges.length) s.box.max.y = p.o.y + 2.8;      // (the picture leaves room for what he holds up)
      all.push((dt, time, alive, asked) => {      // (in the shared code's resting pose the axe lies at y 0.281, z 0.241, turned by -0.343)
        const want = !alive && asked === 'cijepati' ? 1 : 0; up += (want - up) * (1 - Math.exp(-(want ? 5 : 16) * dt)); if (alive) up = 0;
        const a = -1.5 * up, c = Math.cos(a), s = Math.sin(a), y = 0.281, z = 0.241; ax.rotation.x = a; ax.position.set(0, y + 0.66 * up - (y * c - z * s), z - 0.08 * up - (y * s + z * c)); body.rotation.x = -0.3 * up;
      });
    }
  }
  return (...now) => { for (const f of all) f(...now); };
}
