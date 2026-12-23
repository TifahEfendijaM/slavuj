// Neum (summer / Adriatic Sea): 3D coastal world built from scratch on the shared Slavuj engine.
// North up (-z = rising Herzegovinian hillside & villas, +z = open Adriatic Sea & Klek peninsula,
// -x = west harbour, pier & lighthouse, +x = east pebble beach, rocky cove & island).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, paintGeo, washMat, addHull, tag, PAT, shared } from '../paper.js';
import { beast } from '../fauna.js';
import * as small from './small.js';
import * as things from './things.js';

export const SEA_Y = 0.0;
export const PROM_Y = 2.6;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

function makeRng(seed = 20260721) {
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

// Continuous coastal terrain height (land north of shore, seabed sloping under sea south of shore)
export function neumGroundY(x, z) {
  if (z <= -12) {
    const u = sm((-12 - z) / 80);
    const hotelMask = sm((x + 22) / 6) * (1 - sm((x - 28) / 6)) * (1 - sm((-30 - z) / 6));
    let y = PROM_Y + u * 25.5;
    if (hotelMask > 0.01) y = y * (1 - hotelMask) + 5.2 * hotelMask;
    y += Math.sin(x * 0.045) * 1.1 * u;
    return y;
  }
  if (z <= 4) {
    if (x >= -78 && x <= 58) return PROM_Y;
    const wing = x < -78 ? sm((-78 - x) / 30) : sm((x - 58) / 30);
    return PROM_Y + wing * 6.5;
  }
  if (x < -44) {
    const wall = sm((z - 4) / 3.5);
    const outerHill = sm((-84 - x) / 22);
    return (PROM_Y * (1 - wall) - 2.6 * wall) + outerHill * 11.5;
  }
  if (x > 46) {
    const capeZ = 22 + sm((x - 46) / 30) * 18;
    const t = sm((z - 4) / Math.max(8, capeZ - 4));
    const ridge = sm((x - 66) / 22) * 8.5 * (1 - sm((z - 26) / 24));
    return PROM_Y * (1 - t) - 2.4 * t + ridge;
  }
  const edgeZ = 22.5;
  if (z <= edgeZ) {
    const t = (z - 4) / (edgeZ - 4);
    return PROM_Y * (1 - t) + 0.08 * t;
  }
  const d = sm((z - edgeZ) / 14);
  return 0.08 * (1 - d) - 2.8 * d;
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
    -hw, 0, -hd,   hw, 0, -hd,  hw, 0, hd,      // (closed below too, or one looks in under the eaves)
    -hw, 0, -hd,   hw, 0, hd,  -hw, 0, hd,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

// a sheet through rows of points, its good side up
const sheet = (rows) => {
  const m = rows[0].length, ix = [], g = new THREE.BufferGeometry(), p = new Float32Array(rows.flat(2));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; ix.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  let up = 0; for (let i = 1; i < p.length; i += 3) up += g.attributes.normal.array[i]; if (up < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
  return g;
};
// a round patch with an uneven edge, lying on the height y(x, z)
const patch = (cx, cz, rx, rz, y, s = 0, n = 44) => sheet([0.02, 0.45, 0.8, 1].map((q) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, k = q * (1 + 0.07 * Math.sin(a * 3 + s) + 0.05 * Math.sin(a * 5 + s * 2) + 0.03 * Math.sin(a * 9 + s)), x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k; return [x, y(x, z), z]; })));
// a wave that is about to break: long and low behind, steep in front (towards -z), the ends hanging back; and the foam along its crest
const crest = (across, n = 14) => sheet(Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1, h = 0.5 * Math.max(0, 1 - u * u) ** 0.7, w = 0.2 + 0.56 * Math.sqrt(Math.max(0, 1 - u * u)); return across(i).map(([z, y]) => [u * 4.2, y * h, z * w + 0.7 * u * u]); }));
const WAVE = crest(() => [[1.6, 0], [0.85, 0.42], [0.28, 0.9], [0, 1], [-0.18, 0.8], [-0.22, 0.35], [-0.12, -0.02]]);
const FOAM = crest((i) => [[0.1 + ((i * 5) % 7) * 0.05, 0.98 - ((i * 5) % 7) * 0.03], [0, 1.05], [-0.21, 0.83], [-0.25, 0.7 - ((i * 3) % 5) * 0.1 - (i % 2) * 0.08]], 24);
// a palm's leaf, folded along its rib, toothed at the edge: arching out (+x) and down
const FROND = (() => {
  const way = [[0.05, 0, 0.05], [0.4, 0.3, 0.1], [0.5, 0.36, 0.3], [0.62, 0.42, 0.14], [0.9, 0.51, 0.45], [1.05, 0.53, 0.17], [1.4, 0.52, 0.46], [1.56, 0.47, 0.15], [1.9, 0.31, 0.37], [2.04, 0.2, 0.11], [2.4, -0.15, 0.2], [2.62, -0.45, 0.01]];
  return sheet(way.map(([r, y, w]) => [[r - w * 0.25, y - w * 0.5, -w], [r, y, 0], [r - w * 0.25, y - w * 0.5, w]]));
})();
// a crag: a ball broken into flat faces
const crag = (s, detail = 1) => {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 3.1 + s) * Math.cos(y * 2.7 + s * 1.3) + 0.12 * Math.sin(z * 4.3 + s * 2) + 0.07 * Math.sin((x - y) * 8 + s * 3); p.setXYZ(i, x * k, y * k + 0.05 * Math.sin(y * 13 + s), z * k); }
  g.computeVertexNormals(); return g;
};
// a hill or a mountain in a box of 1 (half) x 1 x 1 (half): a dome with ridges and hollows, so that its outline is not a ball's
const mountain = (s, n = 20, m = 6) => {
  const g = new THREE.SphereGeometry(1, n, m, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = Math.sqrt(x * x + z * z), k = 1 + low * (0.08 * Math.sin(a * 3 + s) + 0.05 * Math.sin(a * 7 + s * 2.3));
    p.setXYZ(i, x * k, y * (0.88 + 0.12 * Math.cos(x * 4.2 + s) + 0.06 * Math.sin(x * 9 + z * 5 + s * 1.7)), z * k);
  }
  g.computeVertexNormals(); return g;
};

// several shapes in one, each in its own colours: [shape, colour, colour of the paint's edge]. (What lies flat on another thing belongs in one piece with it: single pieces are shifted by up to a centimetre each)
const tinted = (parts) => mergeGeometries(parts.map(([g, col, low]) => {
  const q = g.index ? g.toNonIndexed() : g.clone(), n = q.attributes.position.count;
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  for (const [k, c] of [['tint', new THREE.Color(col)], ['dark', new THREE.Color(low || col)]]) q.setAttribute(k, new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return q;
}));
const placed = (g, x, y, z, s, ry = 0, rx = 0, rz = 0) => g.clone().applyMatrix4(mat4(x, y, z, ry, rx, rz, Array.isArray(s) ? s : [s, s, s]));
const CUBE = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 12, 8), BEAD = new THREE.SphereGeometry(1, 7, 5), ROUND = new THREE.CylinderGeometry(1, 1, 1, 16);
const slab = (draw, depth = 1) => { const s = new THREE.Shape(); draw(s); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2); };
// a slice of watermelon, 1 high, its point up: rind, white, red, and the seeds on both sides
const SLICE = (() => {
  const a = -Math.PI / 2, w = 0.72, ring = (r0, r1) => slab((s) => { if (r0) { s.absarc(0, 0, r1, a - w, a + w, false); s.absarc(0, 0, r0, a + w, a - w, true); } else { s.moveTo(0, 0); s.lineTo(r1 * Math.cos(a - w), r1 * Math.sin(a - w)); s.absarc(0, 0, r1, a - w, a + w, false); } }, 0.3).translate(0, 1, 0);
  const seeds = [[0.34, 0], [0.5, -0.36], [0.52, 0.34], [0.7, -0.52], [0.68, -0.08], [0.7, 0.4]];
  return tinted([[ring(0.9, 1), '#2f8a44', '#1d5c2c'], [ring(0.83, 0.9), '#eef3cf', '#cfdba0'], [ring(0, 0.83), '#e83a42', '#b81f2c'], ...[-1, 1].flatMap((e) => seeds.map(([r, t]) => [placed(BEAD, r * Math.sin(t), 1 - r * Math.cos(t), e * 0.15, [0.032, 0.055, 0.02], 0, 0, t), '#2a1a18']))]);
})();
// a pomegranate, its little crown up
const POME = (() => { const c = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [placed(new THREE.ConeGeometry(0.13, 0.42, 4), Math.cos(a) * 0.2, 1.13, Math.sin(a) * 0.2, 1, -a, 0, -0.35), '#c4423c', '#8a1e22']; }); return tinted([[new THREE.LatheGeometry([[0, -0.94], [0.5, -0.86], [0.86, -0.5], [1, 0], [0.9, 0.44], [0.6, 0.78], [0.28, 0.9], [0.2, 1.0], [0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 12), '#d2343a', '#961c26'], ...c]); })();
// a volleyball in yellow and blue
const VOLLEY = tinted([[new THREE.SphereGeometry(1, 16, 12), '#f7cd45', '#d39c1e'], ...[[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]].map(([rx, ry]) => [new THREE.TorusGeometry(0.93, 0.12, 5, 24).applyMatrix4(mat4(0, 0, 0, ry, rx)), '#2f6fb8', '#1c4a86'])]);
// four postcards (0.5 x 0.37): a sail on the sea, a palm on the beach, the lighthouse; and one from its back, with its stamp and its lines
const CARDS = (() => {
  const at = (g, x, y, sx, sy, col, low, up = 1, rz = 0) => [placed(g, x, y, 0.02 + up * 0.003, [sx, sy, 0.004], 0, 0, rz), col, low], paper = [placed(CUBE, 0, 0, 0, [0.5, 0.37, 0.04]), '#fffdf6', '#dcd6c6'];
  const view = (...l) => tinted([paper, at(CUBE, 0, 0.075, 0.45, 0.17, '#9ad6f2', '#5fb0dc'), at(CUBE, 0, -0.085, 0.45, 0.15, '#2b8fc6', '#1b6c9e'), ...l]), tri = slab((s) => { s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(-0.5, 0.5); });
  return [
    view(at(BALL, 0.13, 0.095, 0.035, 0.035, '#f9cf36', '#e0a41c', 2), at(tri, 0.01, 0.02, 0.12, 0.2, '#ffffff', '#d8e2e8', 3), at(CUBE, -0.02, -0.1, 0.19, 0.035, '#c8412f', '#8e2a1c', 3)),
    view(at(CUBE, 0, -0.13, 0.45, 0.07, '#f1cf82', '#cfa651', 2), at(CUBE, -0.07, -0.02, 0.022, 0.2, '#8a5f38', '#5f3f22', 3, 0.12), ...[-1.25, -0.6, 0, 0.6, 1.25].map((a) => at(CUBE, -0.082 - Math.sin(a) * 0.055, 0.082 + Math.cos(a) * 0.03, 0.028, 0.11, '#3f9a48', '#256a2e', 4, a))),
    view(at(BALL, -0.13, -0.01, 0.1, 0.06, '#5fa050', '#3d7434', 2), at(BALL, 0.02, -0.01, 0.1, 0.045, '#74b061', '#4c8640', 2), at(CUBE, 0.12, 0.0, 0.055, 0.19, '#ffffff', '#d5dde2', 4), at(CUBE, 0.12, 0.11, 0.075, 0.035, '#d23c2e', '#92241a', 5), at(CUBE, 0.1, -0.11, 0.2, 0.045, '#cbbfa6', '#a3967c', 3)),
    tinted([paper, at(CUBE, 0.01, -0.01, 0.006, 0.29, '#9aa6b2'), ...[0.06, 0.015, -0.03, -0.075, -0.12].map((y, i) => at(CUBE, -0.115, y, i % 2 ? 0.17 : 0.2, 0.012, '#5c7fb4')), ...[-0.03, -0.075, -0.12].map((y) => at(CUBE, 0.125, y, 0.18, 0.009, '#9aa6b2')), at(CUBE, 0.175, 0.1, 0.095, 0.115, '#d8483a', '#a52a20', 2), at(CUBE, 0.175, 0.1, 0.068, 0.088, '#f7e3a8', '#dcb965', 3), at(CUBE, 0.175, 0.095, 0.03, 0.05, '#3a78a8', '#24557c', 4)]),
  ];
})();

export function buildNeumWorld(scene) {
  // Bright sunlit Adriatic summer palette + warm golden-coral sunset finale uniforms
  shared.uWaterDir.value.set(0.15, 1.0);
  shared.uSunShadow.value.set(0.32, 0.56, 0.82);
  shared.uSunGlow.value.set(1.0, 0.68, 0.36);
  shared.uSunTint.value.set(1.05, 0.96, 0.86);
  shared.uSkyGlow.value.set(0.98, 0.62, 0.40);

  const b = new Builder();
  const R = makeRng(20260721);
  const rr = (a, c) => a + R() * (c - a);

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
  const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
  const CONE = new THREE.ConeGeometry(1, 1, 8);
  const SPH = new THREE.SphereGeometry(1, 9, 7);
  const ICO = new THREE.IcosahedronGeometry(1, 1);
  const TORUS = new THREE.TorusGeometry(1, 0.28, 7, 16);
  const GLASS = new THREE.LatheGeometry([[0, 0], [0.055, 0], [0.066, 0.12], [0.08, 0.26], [0.07, 0.26], [0.058, 0.14]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const SOLE = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.24); s.bezierCurveTo(0.13, -0.24, 0.09, -0.02, 0.115, 0.08); s.bezierCurveTo(0.14, 0.28, -0.14, 0.28, -0.115, 0.08); s.bezierCurveTo(-0.09, -0.02, -0.13, -0.24, 0, -0.24); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2).translate(0, 0.04, 0); })();      // (a sandal's sole, toes to +z)
  const ICO0 = new THREE.IcosahedronGeometry(1, 0), PEBBLE = new THREE.SphereGeometry(1, 7, 4), BUSH = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2), ROCK = [1, 2, 3].map((s) => crag(s * 2.1, 0)), CRAG = [1, 2, 3].map((s) => crag(s * 1.7, 2));

  // Clean wrappers around Builder.add(geo, m, opts) & Builder.block(geo, m, data)
  const add = (g, t, col, m, o = {}) => b.add(g, m, {
    tag: t, col,
    bleed: o.bleed,
    pat: o.pat,
    ps: o.ps,
    hatch: o.hatch,
    ink: o.noOutline ? false : o.ink,
    hull: o.hull,
    edge: o.edge,
    solid: o.solid === true,
    wall: o.wall,
    water: o.water,
    orb: o.orb,
    sway: o.sway,
    jitter: o.jitter,
  });
  // pieces that a redrawn thing no longer needs: every piece after it keeps its number, and with it its hair's breadth (see Builder.add)
  const skip = (n) => { b.nAdd += n; };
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
  // round things: solid: true makes them solid exactly as drawn. Like a box they are then a wall, unless wall: false says that a bird may sit there
  const cyl = (t, col, x, y, z, r, h, o = {}) => {
    add(o.hex ? CYL6 : CYL, t, col, mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [r, h, r]), { ...o, hull: o.noOutline ? false : (o.hull ?? true), wall: o.wall !== false });
  };
  const sph = (t, col, x, y, z, sx, sy, sz, o = {}) => {
    add(SPH, t, col, mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [sx, sy, sz]), { ...o, hull: o.noOutline ? false : (o.hull ?? true), wall: o.wall !== false });
  };
  const cone = (t, col, x, y, z, r, h, o = {}) => {
    add(CONE, t, col, mat4(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0, [r, h, r]), { ...o, hull: o.noOutline ? false : (o.hull ?? true), wall: o.wall !== false });
  };

  for (const t of ['more', 'plava', 'zaljev', 'plaza', 'setaliste', 'hills', 'luka']) {
    tag(t).mode = 'one'; tag(t).radius = 125; tag(t).holdRest = 1.8;
  }
  tag('zaljev').holdRest = 0; tag('setaliste').holdRest = 0.3;      // (their first shot shows all of it: nothing to wait for)
  tag('vila').waveDelay = 2.0; tag('palma').waveDelay = 1.8; tag('suncobran').waveDelay = 1.8;

  // ==================== 1. SKY DOME, ADRIATIC SUN & CLOUDS ====================
  const sunPos = V(-62, 54, 138);
  {
    const skyGeo = new THREE.SphereGeometry(260, 24, 14);
    const pa = skyGeo.attributes.position;
    for (let i = 0; i < pa.count; i++) if (pa.getY(i) < -20) pa.setY(i, -20);
    const g = paintGeo(skyGeo, { col: '#84c6ee', bleed: '#f2d8b4', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 360, dur: 5.5, hatch: 0 });
    const m = new THREE.Mesh(g, washMat('sky'));
    m.material.side = THREE.BackSide; m.material.depthWrite = false; m.renderOrder = -2;
    scene.add(m);
  }
  {
    const m = new THREE.Mesh(paintGeo(new THREE.SphereGeometry(11, 16, 12), { col: '#ffe88a', bleed: '#ffbc5c', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 22, dur: 3.5, hatch: 0 }), washMat('sun'));
    m.position.copy(sunPos); addHull(m, 1.5); scene.add(m);
  }
  const clouds = [];
  for (const [cx, cy, cz, sc] of [[-64, 54, 86, 1.3], [12, 58, 98, 1.5], [74, 52, 82, 1.2], [-48, 56, -56, 1.15], [46, 58, -52, 1.2]]) {
    const cg = new THREE.Group(); cg.position.set(cx, cy, cz); scene.add(cg);
    const cm = washMat('sky');
    for (const [dx, dy, dz, r] of [[0, 0, 0, 4.6], [3.8, -0.4, 0.5, 3.4], [-3.6, -0.5, -0.4, 3.2], [1.2, 1.2, -0.3, 3.0]]) {
      const m = new THREE.Mesh(paintGeo(ICO, { col: '#fbf9f4', bleed: '#e2e6ee', seed: [sunPos.x, sunPos.y, sunPos.z], radius: 260, dur: 5.0, hatch: 0 }), cm);
      m.position.set(dx * sc, dy * sc, dz * sc); m.scale.set(r * sc, r * 0.55 * sc, r * 0.7 * sc);
      addHull(m, 1.4); cg.add(m);
    }
    clouds.push({ g: cg, c: V(cx, cy, cz), r: 6.5 * sc, x0: cx, z0: cz, y0: cy, speed: 0.45 + R() * 0.3 });
  }

  // ==================== 2. SUNLIT KARST HILLSIDE & TERRAIN ====================
  const NX = 72, NZ = 72, X0 = -115, X1 = 115, Z0 = -98, Z1 = 112;
  const tGeo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ);
  tGeo.rotateX(-Math.PI / 2);
  tGeo.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const posA = tGeo.attributes.position;
  for (let i = 0; i < posA.count; i++) posA.setY(i, neumGroundY(posA.getX(i), posA.getZ(i)));
  tGeo.computeVertexNormals();
  add(tGeo, 'hills', '#c8c49a', new THREE.Matrix4(), { bleed: '#98a674', hatch: 0.35, pat: PAT.grass, noOutline: true, solid: false });
  const terrCol = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ visible: false }));
  terrCol.userData.ground = true;
  b.colliders.push(terrCol);

  // the land goes on behind the ridge, to the bare mountains of Herzegovina, and east and west along the coast
  add(BOX, 'hills', '#c8c49a', mat4(0, 12, -390, 0, 0, 0, [1300, 28, 590]), { bleed: '#98a674', hatch: 0.35, pat: PAT.grass, noOutline: true, solid: true, wall: false });
  [[-230, -210, 130, 74, 90], [-95, -235, 110, 92, 80], [45, -250, 130, 80, 90], [180, -215, 120, 98, 90], [330, -190, 120, 70, 110], [-370, -170, 120, 62, 110]].forEach(([x, z, rx, ry, rz], i) => add(mountain(i * 1.7, 26, 7), 'hills', '#c2beaa', mat4(x, 0, z, 0, 0, 0, [rx, ry, rz]), { bleed: '#9a9a86', hatch: 0.3, pat: PAT.grass, hull: true, noOutline: true, solid: true, wall: false }));
  [[-172, -48, 66, 30, 66], [176, -44, 70, 33, 66], [-262, -60, 70, 38, 80], [272, -50, 74, 40, 80]].forEach(([x, z, rx, ry, rz], i) => add(mountain(i * 2.3 + 1), 'hills', '#b9bc8e', mat4(x, -2, z, 0, 0, 0, [rx, ry, rz]), { bleed: '#8a9a66', hatch: 0.35, pat: PAT.grass, hull: true, noOutline: true, solid: true, wall: false }));

  // ==================== 3. ADRIATIC SEA, BAY, WAVES & DEEP BLUE ====================
  const seaGeo = new THREE.PlaneGeometry(236, 126, 20, 14);
  seaGeo.rotateX(-Math.PI / 2);
  seaGeo.translate(0, SEA_Y, 64);
  add(seaGeo, 'more', '#2ca4bc', new THREE.Matrix4(), { bleed: '#197896', pat: PAT.water, noOutline: true, hatch: 0.1, solid: false });
  const seaCol = blk(0, SEA_Y - 0.12, 66, 224, 0.24, 118, { wall: false, water: true });
  seaCol.userData.water = true;

  // farther out it is deeper; and beyond the peninsula it goes on to the horizon
  add(sheet(Array.from({ length: 31 }, (_, i) => { const x = -118 + i * 236 / 30, e = 67 + 2.6 * Math.sin(x * 0.05) + 1.4 * Math.sin(x * 0.13 + 1); return [[x, SEA_Y + 0.03, e], [x, SEA_Y + 0.03, 127]]; })), 'more', '#2583bd', new THREE.Matrix4(), { bleed: '#1a5c96', pat: PAT.water, noOutline: true, hatch: 0.1, solid: false });
  add(new THREE.PlaneGeometry(1300, 700).rotateX(-Math.PI / 2), 'more', '#2583bd', mat4(0, SEA_Y - 0.25, 330), { bleed: '#1a5c96', pat: PAT.water, noOutline: true, hatch: 0, solid: false });
  // the deep blue hole in the middle of the bay ('plava'): it lies on the sea and is not seen before its own paint comes
  tag('plava').sheer = true;
  add(patch(14, 55, 34, 11.5, () => SEA_Y + 0.05, 2), 'plava', '#1b64b8', new THREE.Matrix4(), { bleed: '#12468a', pat: PAT.water, noOutline: true, hatch: 0.08, solid: false });

  // Waves breaking on the beach ('talas'), and the foam they leave on the sand
  for (const [wx, wz, s, ry] of [[-37, 24.5, 0.95, 0.06], [-28.5, 24.2, 1.05, -0.04], [-20.6, 24.5, 0.9, 0.05], [-11.8, 24.3, 1.1, 0], [2.4, 24.4, 1.05, -0.05], [11.4, 24.2, 0.95, 0.06], [20.4, 24.6, 1.05, 0], [29.6, 24.8, 1, -0.12], [-33, 28.4, 1.15, 0], [-23.6, 28.8, 1, 0.05], [-10.4, 29.2, 1.15, -0.04], [6.6, 28.4, 1.1, 0.05], [15.8, 28.8, 1.2, 0], [34.4, 28.6, 1, -0.15]]) {
    const m = mat4(wx, 0.02, wz, ry, 0, 0, [s, s, s]);
    add(WAVE, 'talas', '#48b4ca', m, { bleed: '#1c86a2', edge: 70, hatch: 0.15 }); add(FOAM, 'talas', '#fbfdfd', m, { bleed: '#9fd2e0', noOutline: true, hatch: 0 });
  }
  add(sheet(Array.from({ length: 90 }, (_, i) => { const x = -42 + i * 0.95, z = 23 + 0.42 * Math.sin(x * 0.55) + 0.2 * Math.sin(x * 1.7), w = 0.16 + 0.12 * Math.sin(x * 2.3) ** 2; return [[x, 0.17, z - w], [x, 0.13, z + w]]; })), 'talas', '#fbfdfd', new THREE.Matrix4(), { bleed: '#b8e0ec', noOutline: true, hatch: 0 });

  // Sheltered Klek peninsula & enclosing bay headlands ('zaljev')
  const klekPts = [
    [-98, 86, 26, 12, 16], [-62, 102, 34, 15, 18], [-18, 110, 42, 17, 16],
    [28, 108, 40, 16, 16], [74, 96, 32, 14, 18], [102, 76, 24, 13, 18],
    [-100, 42, 18, 14, 24], [102, 40, 18, 13, 22],
  ];
  klekPts.forEach(([kx, kz, rx, ry, rz], n) => {
    const hill = mountain(n * 1.9 + 2), at = mat4(kx, -0.8, kz, 0, 0, 0, [rx * 1.04, ry * 1.12, rz * 1.04]), land = new THREE.Mesh(hill), ray = new THREE.Raycaster(); land.applyMatrix4(at); land.updateMatrixWorld();
    add(hill, 'zaljev', '#7c9a68', at, { bleed: '#5a784a', hatch: 0.35, pat: PAT.grass, hull: true, noOutline: true, solid: true, wall: false, orb: 'zaljev' });
    sph('zaljev', '#d8d0b8', kx, 0.2, kz - rz * 0.5, rx * 0.74, ry * 0.13, rz * 0.62, { bleed: '#b5ab92', noOutline: true, solid: true, wall: false, orb: 'zaljev' });      // (the pale rock along the water)
    const on = (u, v) => { ray.set(new THREE.Vector3(kx + u * rx, 99, kz + v * rz), new THREE.Vector3(0, -1, 0)); return [kx + u * rx, ray.intersectObject(land)[0]?.point.y ?? 0, kz + v * rz]; };
    for (let i = 0; i < 10; i++) { const a = i * 2.4 + n, q = 0.25 + ((i * 7 + n * 3) % 10) * 0.055, [x, y, z] = on(Math.cos(a) * q, Math.sin(a) * q), s = rx * (0.05 + (i % 3) * 0.014); add(BUSH, 'zaljev', i % 2 ? '#5f8450' : '#6c9058', mat4(x, y - 0.35 * s, z, i, 0, 0, [s, s * 1.25, s]), { bleed: '#44663a', hull: n > 0 && n < 5 && i % 2 > 0, noOutline: true, solid: true, wall: false, orb: 'zaljev' }); }      // (the scrub on it)
    if (n > 0 && n < 5) for (let i = 0; i < 3; i++) {      // (fishermen's houses down by the water)
      const u = -0.36 + i * 0.31 + (n % 2) * 0.1, x = kx + u * rx, y = 0.5, z = kz - rz * (1.05 - (i % 2) * 0.03) * Math.sqrt(1 - u * u);
      box('zaljev', '#f6f0e2', x, y + 0.7, z, 3, 3.2, 2.6, { bleed: '#d2c8b2', wall: false, orb: 'zaljev' }); add(gableRoof(3.5, 3.1, 1.1), 'zaljev', '#c8663e', mat4(x, y + 2.3, z), { bleed: '#944424', solid: true, wall: false, orb: 'zaljev' });
    }
  });

  // Offshore rocky pine-crowned island ('ostrvo') at (58, 0, 58)
  sph('ostrvo', '#d8d0ba', 58, 0.2, 58, 12.5, 4.2, 10.5, { bleed: '#b5ab94', solid: true, wall: false, orb: 'ostrvo' });
  sph('ostrvo', '#84a266', 58, 2.4, 58, 10.2, 3.6, 8.6, { bleed: '#5e7e46', solid: true, wall: false, orb: 'ostrvo' });
  for (const [dx, dz, h] of [[-3.2, -1.8, 5.4], [1.5, -2.5, 6.2], [3.8, 1.2, 4.8], [-1.5, 2.6, 5.0]]) {
    cyl('ostrvo', '#6a4c32', 58 + dx, 4.6, 58 + dz, 0.24, 2.0, { solid: true });
    cone('ostrvo', '#3b6a42', 58 + dx, 4.8 + h * 0.5, 58 + dz, 1.05, h, { bleed: '#284c2e', solid: true });
  }

  // Pale coastal limestone sea cliff & crag ('hrid') at (72, 0, 26)
  [['#e6dfd0', '#bfb6a2', 72, 2.2, 26, 6.8, 6.6, 5.6], ['#dcd4c2', '#b4ab96', 76.5, 1.4, 28.5, 4.6, 4.4, 4.4], ['#ede7da', '#c8bfaa', 68.2, 0.8, 24.2, 3.7, 3.6, 3.8]].forEach(([c, bl, x, y, z, sx, sy, sz], i) => add(CRAG[i], 'hrid', c, mat4(x, y, z, i, 0, 0, [sx, sy, sz]), { bleed: bl, hull: true, edge: 34, solid: true, wall: false, orb: 'hrid' }));

  // ==================== 4. MARINE REEF PROPS ====================
  // (rocks to sit on, beside the crab, the mask and the fins, and the octopus)
  sph('props', '#cfc8b8', 54, 0.1, 22, 2.4, 0.52, 2.1, { bleed: '#a8a090', hull: true, solid: true, wall: false });
  sph('props', '#d4cdb8', 47, 0.2, 22, 2.8, 0.65, 2.2, { bleed: '#aea692', hull: true, solid: true, wall: false });
  sph('props', '#c6bfb0', 64, -0.05, 32, 2.5, 0.45, 2.2, { bleed: '#9c9586', hull: true, solid: true, wall: false });
  for (const [x, z, s, i] of [[55.9, 20.2, 0.62, 0], [56.7, 21.3, 0.42, 1], [51.9, 20.3, 0.46, 2], [65.9, 30.0, 0.8, 1], [66.8, 31.5, 0.5, 2], [62.2, 30.0, 0.55, 0]]) add(ROCK[i], 'props', '#c2baa9', mat4(x, 0.05, z, i * 1.3 + x, 0, 0, [s * 1.2, s, s]), { bleed: '#978f7f', hull: true, solid: true, wall: false });      // (wet rocks around them)
  blk(54, 0.72, 22, 1.5, 0.36, 0.8, { wall: true, ry: 0.4 }); blk(64, 0.6, 32, 1.4, 0.6, 1.4, { wall: true }); blk(48, 0.9, 22, 0.84, 0.3, 0.8, { wall: true });      // the crab, the octopus and the fins themselves

  // Fluted seashells ('skoljka') at (38, 0.24, 21.5)
  for (const [dx, dz, ry, col, band] of [[0, 0, 0.2, '#f29a84', '#c95a44'], [0.65, 0.35, 1.1, '#f8c877', '#d08a2c'], [-0.6, 0.4, -0.7, '#ee8fae', '#c2557a'], [0.25, -0.5, 2.1, '#f4b08a', '#c7703f'], [-0.5, -0.4, 0.8, '#e3a0c4', '#b0608e']]) {
    add(beast('scallop', { col, band }), 'skoljka', undefined, mat4(38 + dx, neumGroundY(38 + dx, 21.5 + dz) + 0.035, 21.5 + dz, ry, 0.1, 0, [1.45, 1.45, 1.45]), { orb: 'skoljka', hull: true, edge: 40, solid: true, wall: false });
  }

  // Spiny sea urchins ('jezic') at (58, 0.18, 26)
  for (const [dx, dz, sc] of [[0, 0, 1.0], [0.75, 0.4, 0.85], [-0.7, 0.35, 0.9], [0.3, -0.65, 0.8]]) {
    const ux = 58 + dx, uz = 26 + dz;
    add(beast('urchin'), 'jezic', undefined, mat4(ux, 0.03, uz, dx * 5, 0, 0, Array(3).fill(1.15 * sc)), { orb: 'jezic', hull: true, solid: true });
  }

  // Diving mask & snorkel ('maska') at (46, 0.86, 22)
  sph('maska', '#2482c4', 46, 0.95, 22, 0.28, 0.165, 0.13, { bleed: '#185c8c', solid: true });
  for (const s of [-1, 1]) cyl('maska', '#bde8f5', 46 + s * 0.125, 0.97, 22.1, 0.1, 0.05, { rx: Math.PI / 2, rz: -s * 0.3, noOutline: true, solid: false });      // (two round panes, the nose between them)
  sph('maska', '#2482c4', 46, 0.89, 22.12, 0.05, 0.08, 0.06, { bleed: '#185c8c', solid: false });
  cyl('maska', '#f2b82a', 46.37, 1.18, 21.95, 0.032, 0.56, { rz: -0.22, solid: true });
  cyl('maska', '#f2b82a', 46.31, 0.905, 22.03, 0.034, 0.2, { rx: Math.PI / 2, solid: false });      // (the bend to the mouth)

  // Yellow swim fins ('peraje') at (48, 0.86, 22)
  for (const [dx, dz, ry] of [[-0.23, 0, 0.24], [0.23, 0.05, -0.2]]) add(things.FLIPPER, 'peraje', '#ffffff', mat4(48 + dx, 0.855, 22 + dz, ry), { edge: 40, jitter: 0.008 });
  skip(2);

  // ==================== 5. MAIN NEUM BEACH, SAND, PEBBLES & BEACH PROPS ====================
  add(sheet(Array.from({ length: 45 }, (_, i) => { const x = -43 + i * 2, e = 22.6 + 0.45 * Math.sin(x * 0.21) + 0.25 * Math.sin(x * 0.53) - 3.5 * sm((-38 - x) / 6) - 5 * sm((x - 37) / 9); return Array.from({ length: 7 }, (_, j) => { const z = 4 + (e - 4) * j / 6; return [x, neumGroundY(x, z) + 0.06, z]; }); })), 'plaza', '#efe2c2', new THREE.Matrix4(), { bleed: '#d6c49e', noOutline: true, hatch: 0.2, solid: true });
  for (let i = 0; i < 13; i++) { const z = 5.4 + i * 1.12, s = 0.9 + ((i * 5) % 7) * 0.12; add(ROCK[i % 3], 'props', i % 2 ? '#d6cfbe' : '#c8c0ae', mat4(-43.7 + Math.sin(i * 2.6) * 0.7, Math.max(-0.1, neumGroundY(-43, z) - 0.25), z, i * 1.3, 0, 0, [s * 1.2, s, s * 1.1]), { bleed: '#a49c8a', hull: true, solid: true, wall: false }); }      // (boulders between the beach and the harbour)

  add(patch(-3, 17.1, 12.4, 4.6, (x, z) => neumGroundY(x, z) + 0.11, 1), 'pijesak', '#e8c474', new THREE.Matrix4(), { bleed: '#cca452', noOutline: true, hatch: 0.18, solid: true });

  for (let i = 0; i < 34; i++) {
    const px = 12.5 + (i % 11) * 1.9 + (R() - 0.5) * 0.7;
    const pz = 12.5 + Math.floor(i / 11) * 2.4 + (R() - 0.5) * 0.8;
    const py = neumGroundY(px, pz) + 0.12;
    const col = ['#ddd5c4', '#a3adb3', '#c4a988', '#8d969b'][i % 4];      // (not paper white: the word painted nothing one could see)
    const sx = rr(0.32, 0.56), sy = rr(0.11, 0.18), sz = rr(0.28, 0.48); add(PEBBLE, 'sljunak', col, mat4(px, py, pz, rr(0, 3), 0, 0, [sx, sy, sz]), { bleed: '#7d766a', noOutline: true, solid: true, wall: false });
  }

  // Striped beach umbrellas ('suncobran') — crisp bold canopies visible from ground and air
  const UMB_COLS = ['#d94234', '#2874b8', '#e6a622', '#26948c', '#d85c7a', '#3a8a52', '#e07228', '#3c5ea8'];
  const UMB_POS = [[-34, 10.2], [-22, 10.2], [-11, 11.4], [-2, 10.0], [10.2, 13.0], [16.5, 10.6], [-28, 15.2], [2.5, 15.2]];
  for (let i = 0; i < UMB_POS.length; i++) {
    const [ux, uz] = UMB_POS[i], uy = neumGroundY(ux, uz) + 0.08;
    const c1 = UMB_COLS[i % UMB_COLS.length];
    cyl('suncobran', '#d8d2c6', ux, uy + 1.25, uz, 0.055, 2.5, { solid: true });
    cone('suncobran', c1, ux, uy + 2.56, uz, 1.72, 0.68, { bleed: '#8a3026', edge: 18, solid: true, wall: false, orb: 'suncobran' });
    cyl('suncobran', '#faf6ec', ux, uy + 2.24, uz, 1.74, 0.08, { bleed: '#dcd6c8' });
    sph('suncobran', '#faf6ec', ux, uy + 2.94, uz, 0.14, 0.14, 0.14, { solid: true, wall: false, orb: 'suncobran' });
  }

  // Beach towels ('peskir')
  const TOWELS = [
    [-34, 12.2, '#e05844'], [-28, 16.5, '#2b82b8'], [-11, 13.0, '#e8b030'],
    [8.5, 13.6, '#2e9c88'], [6.5, 12.2, '#d86488'], [2.5, 16.8, '#4a7cc2'],
  ];
  for (const [tx, tz, col] of TOWELS) {
    const ty = neumGroundY(tx, tz) + 0.12;
    add(things.towel(col, '#8a4838'), 'peskir', '#ffffff', mat4(tx, ty - 0.025, tz), { jitter: 0.012 }); skip(2);
    blk(tx, ty, tz, 1.15, 0.05, 2.05, { wall: false });
  }
  blk(8.42, neumGroundY(8.5, 13.6) + 0.35, 13.34, 0.76, 0.6, 2.1, { wall: true });      // (the man asleep on one of them, from head to toe)

  // Sun loungers ('lezaljka')
  for (const [lx, lz, taken = false] of [[-24, 9.8, true], [-20, 9.8, true], [-18, 12.8], [-3.5, 10.2], [0.5, 10.2]]) {      // (taken: somebody lies on it)
    const ly = neumGroundY(lx, lz) + 0.08;
    box('lezaljka', '#b8864e', lx, ly + 0.28, lz, 0.82, 0.08, 1.95, { bleed: '#8a6034', wall: taken, orb: 'lezaljka' });
    box('lezaljka', '#faf6ee', lx, ly + 0.34, lz + 0.15, 0.68, 0.06, 1.25, { wall: taken, orb: 'lezaljka' });
    box('lezaljka', '#faf6ee', lx, ly + (taken ? 0.37 : 0.58), lz - 0.62, 0.68, 0.06, 0.72, { rx: taken ? 0.33 : 0.58, wall: taken, orb: 'lezaljka' });
    for (const dx of [-0.34, 0.34]) for (const dz of [-0.75, 0.75]) cyl('lezaljka', '#8a6034', lx + dx, ly + 0.14, lz + dz, 0.035, 0.28);
    blk(lx, ly, lz, 0.8, 0.5, 1.9, { wall: true });      // (no way in underneath)
  }

  // Sandcastle ('dvorac') + beach spade ('lopatica')
  {
    const cx = -4, cz = 17.5, cy = neumGroundY(cx, cz) + 0.1;
    box('dvorac', '#e2be70', cx, cy + 0.35, cz, 1.65, 0.7, 1.65, { bleed: '#ba9648', solid: false });
    blk(cx, cy + 0.8, cz, 2.15, 1.7, 2.15, { wall: true });      // (with its towers)
    box('dvorac', '#e8c87e', cx, cy + 0.85, cz, 0.92, 0.6, 0.92, { bleed: '#c09c50', solid: false });
    cone('dvorac', '#d4a64e', cx, cy + 1.38, cz, 0.55, 0.52);
    for (const sx of [-0.78, 0.78]) for (const sz of [-0.78, 0.78]) {
      cyl('dvorac', '#e4c274', cx + sx, cy + 0.55, cz + sz, 0.28, 1.1, { bleed: '#bc984a' });
      cone('dvorac', '#d4a64e', cx + sx, cy + 1.28, cz + sz, 0.32, 0.38);
    }
    const lx = -1.9, lz = 17.8, ly = neumGroundY(lx, lz) + 0.1;
    add(things.BUCKET, 'props', '#ffffff', mat4(lx + 0.62, ly, lz - 0.1, 0.6, 0, 0, [1.35, 1.35, 1.35]), { edge: 40, jitter: 0.008 });      // (the bucket stays a drawing: the word names the spade)
    b.block(CYL, mat4(lx + 0.62, ly + 0.2, lz - 0.1, 0, 0, 0, [0.21, 0.4, 0.21]), { wall: true });
    add(things.TOYSPADE, 'lopatica', '#ffffff', mat4(lx, ly - 0.07, lz, 0.55, -0.12, -0.2, [1.3, 1.3, 1.3]), { ink: false, hull: true }); skip(1);
    blk(lx + 0.08, ly + 0.4, lz, 0.3, 0.86, 0.1, { wall: true, ry: 0.55, rz: -0.2 });
  }

  // Air mattress ('dusek') + swim rings ('kolut')
  {
    const mx = -16, mz = 26;
    add(things.LILO, 'dusek', '#ffffff', mat4(mx, 0.03, mz, 0.22), { edge: 40 }); skip(2);
    blk(mx, 0.12, mz, 0.86, 0.2, 1.96, { ry: 0.22, wall: false, orb: 'dusek' });
  }
  add(TORUS, 'kolut', '#f29828', mat4(-6, 0.18, 25, 0, Math.PI / 2, 0, [0.58, 0.58, 0.58]), { bleed: '#c47218', hull: true, solid: true, wall: true });
  add(TORUS, 'kolut', '#3498d8', mat4(-4.5, 0.16, 26.2, 0.4, Math.PI / 2, 0, [0.46, 0.46, 0.46]), { bleed: '#206ea2', hull: true, solid: true, wall: true });

  // Flip-flops ('papuce')
  {
    const px = 7.45, pz = 12.2, py = neumGroundY(px, pz) + 0.05;
    for (const [dx, ry] of [[-0.16, 0.15], [0.16, -0.18]]) {
      const m = mat4(px + dx * 1.15, py + 0.015, pz, ry), part = (g, col, x, y, z, a, s, o) => add(g, 'papuce', col, m.clone().multiply(mat4(x, y, z, a, 0, 0, s)), o);
      part(SOLE, '#28a6b4', 0, 0, 0, 0, [1, 1, 1], { bleed: '#1c7a86', edge: 50, solid: true, wall: false }); part(SOLE, '#7fd0d8', 0, 0.034, 0, 0, [0.86, 0.5, 0.9], { bleed: '#3f9aa8', noOutline: true });
      for (const s of [-1, 1]) part(BOX, '#f2b828', s * 0.055, 0.075, 0.06, -s * 0.52, [0.035, 0.035, 0.22], { bleed: '#c08a10' });      // (the strap: a V from between the toes)
    }
  }

  // Straw sun hat on side stool ('sesir')
  {
    const sx = -18.2, sz = 10.4, sy = neumGroundY(sx, sz) + 0.1;
    box('props', '#b8864e', sx, sy + 0.25, sz, 0.56, 0.5, 0.56, { solid: true });
    cyl('sesir', '#e6c884', sx, sy + 0.54, sz, 0.42, 0.04, { bleed: '#c2a260', solid: true, wall: false, orb: 'sesir' });
    cyl('sesir', '#e6c884', sx, sy + 0.68, sz, 0.20, 0.24, { bleed: '#c2a260', solid: true, wall: false, orb: 'sesir' });
    cyl('sesir', '#cc3c32', sx, sy + 0.59, sz, 0.215, 0.06);
  }

  // Open summer book ('knjiga')
  {
    const bx = -9.6, bz = 12.0, by = neumGroundY(bx, bz) + 0.14;
    box('knjiga', '#2a78aa', bx, by + 0.03, bz, 0.62, 0.04, 0.42, { ry: 0.35, bleed: '#1c567c', wall: false });
    box('knjiga', '#fbf6ea', bx - 0.14, by + 0.07, bz, 0.26, 0.04, 0.36, { ry: 0.35, rz: 0.12, wall: false });
    box('knjiga', '#fbf6ea', bx + 0.14, by + 0.07, bz, 0.26, 0.04, 0.36, { ry: 0.35, rz: -0.12, wall: false });
  }

  // ==================== 6. LIFEGUARD TOWER, SHOWER, VOLLEYBALL & PEDAL BOAT ====================
  {
    const tx = 28, tz = 9.5, ty = neumGroundY(tx, tz);
    for (const dx of [-1.05, 1.05]) for (const dz of [-1.05, 1.05]) cyl('spasilac', '#9e7444', tx + dx, ty + 1.4, tz + dz, 0.09, 2.8);
    box('spasilac', '#c4965a', tx, ty + 2.7, tz, 2.5, 0.18, 2.5, { bleed: '#98703c', solid: true });
    for (const dz of [-1.15, 1.15]) box('spasilac', '#f4f0e4', tx, ty + 3.45, tz + dz, 2.4, 0.10, 0.08, { solid: false });
    for (const dx of [-1.15, 1.15]) box('spasilac', '#f4f0e4', tx + dx, ty + 3.45, tz, 0.08, 0.10, 2.4, { solid: false });
    for (const dx of [-1.05, 1.05]) for (const dz of [-1.05, 1.05]) cyl('spasilac', '#f4f0e4', tx + dx, ty + 3.85, tz + dz, 0.06, 2.1);
    box('spasilac', '#d94234', tx, ty + 4.95, tz, 2.7, 0.14, 2.7, { rx: 0.08, bleed: '#a22a20', wall: false, orb: 'spasilac' });
    for (const dx of [-0.35, 0.35]) cyl('spasilac', '#9e7444', tx + dx, ty + 1.35, tz - 1.25, 0.04, 2.7);
    for (let r = 0; r < 6; r++) box('spasilac', '#9e7444', tx, ty + 0.4 + r * 0.42, tz - 1.25, 0.72, 0.06, 0.06, { solid: false });
    blk(tx, ty + 1.4, tz, 2.4, 2.8, 2.4, { wall: true });
    add(TORUS, 'pojas', '#e03c2e', mat4(tx + 0.9, ty + 2.35, tz + 1.25, 0, 0, 0, [0.42, 0.42, 0.42]), { bleed: '#aa261c', hull: true });
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      box('pojas', '#faf6ec', tx + 0.9 + Math.cos(a) * 0.42, ty + 2.35 + Math.sin(a) * 0.42, tz + 1.26, 0.16, 0.16, 0.24, { solid: false });
    }
  }

  // Beach shower ('tus')
  {
    const sx = 22, sz = 4.5, sy = neumGroundY(sx, sz);
    box('tus', '#b48a56', sx, sy + 0.06, sz, 1.35, 0.12, 1.35, { wall: false, orb: 'tus' });
    cyl('tus', '#b8c4cc', sx, sy + 1.35, sz - 0.45, 0.065, 2.6, { solid: true });
    cyl('tus', '#b8c4cc', sx, sy + 2.6, sz - 0.15, 0.055, 0.65, { rx: Math.PI / 2 });
    cone('tus', '#8c9aa4', sx, sy + 2.48, sz + 0.12, 0.18, 0.16);
    for (let k = 0; k < 5; k++) sph('tus', '#bfeaf5', sx + (k - 2) * 0.06, sy + 1.9 - (k % 3) * 0.38, sz + 0.12, 0.035, 0.09, 0.035, { noOutline: true });
  }

  // Beach volleyball ('odbojka')
  {
    const vx = 24, vz = 16, vy = neumGroundY(vx, vz) + 0.08;
    cyl('odbojka', '#e8e4da', vx, vy + 1.35, vz - 3.6, 0.07, 2.7, { solid: true });
    cyl('odbojka', '#e8e4da', vx, vy + 1.35, vz + 3.6, 0.07, 2.7, { solid: true });
    box('odbojka', '#faf6ec', vx, vy + 2.48, vz, 0.06, 0.14, 7.2);
    box('odbojka', '#dcebf0', vx, vy + 1.98, vz, 0.04, 0.88, 7.1, { bleed: '#7f9aa8', pat: PAT.blocks, ps: 3.4 });
    for (const s of [-1, 1]) {      // (the lines lie on the sand, which falls towards the water)
      box('odbojka', '#fbf7ec', vx, neumGroundY(vx, vz + s * 3.8) + 0.08, vz + s * 3.8, 10.4, 0.03, 0.14, { bleed: '#d8cfb8', solid: false });
      const x = vx + s * 5.2, y0 = neumGroundY(x, vz - 3.8), y1 = neumGroundY(x, vz + 3.8); box('odbojka', '#fbf7ec', x, (y0 + y1) / 2 + 0.08, vz, 0.14, 0.03, 7.7, { rx: Math.atan((y0 - y1) / 7.6), bleed: '#d8cfb8', solid: false });
    }
    add(VOLLEY, 'odbojka', '#ffffff', mat4(vx - 0.35, vy + 2.98, vz - 0.2, 0.5, 0.3, 0.2, [0.27, 0.27, 0.27]), { ink: false, hull: true, wall: true });
  }

  // Pedal boat ('pedolina'): its bow to the left of the picture, so that the floats, the seats with their pedals and the slide all show from the side
  {
    b.push(mat4(26, -0.1, 32, -1.3));
    add(things.PEDALO, 'pedolina', '#ffffff', mat4(0, 0, 0), { edge: 40 }); skip(6);
    for (const x of [-0.74, 0.74]) blk(x, 0.24, 0.09, 0.54, 0.48, 3.62, { wall: false, orb: 'pedolina' });      // the floats and the deck: for standing on
    blk(0, 0.3, -0.38, 1.6, 0.48, 2.54, { wall: false, orb: 'pedolina' });
    blk(0, 0.95, 0.1, 1.5, 0.84, 1.72, { wall: true });      // (no room for a bird among the seats and the pedals, nor under the slide)
    blk(0, 1.3, -1.0, 0.72, 1.56, 0.2, { wall: true }); blk(0, 1.05, -1.74, 0.66, 0.3, 1.9, { wall: true, rx: -0.64 }); blk(0, 0.86, -1.4, 0.66, 0.66, 0.8, { wall: true });
    b.pop();
  }

  // ==================== 7. HARBOUR, PIER, BOATS & LIGHTHOUSE ====================
  box('luka', '#ddd5c2', -64, 1.36, 2.0, 44, 2.6, 12, { bleed: '#b8af9a', pat: PAT.cobble, wall: false, orb: 'luka' });
  box('luka', '#cbc3b0', -84, 1.33, 20, 7, 2.6, 28, { bleed: '#a69d8a', wall: false, orb: 'luka' });
  for (let i = 0; i < 4; i++) cyl('luka', '#3c4248', -81, 2.88, 10 + i * 7, 0.22, 0.56, { solid: true });

  box('mol', '#e2dac8', -58, 1.25, 34, 7.6, 2.5, 58, { bleed: '#beb6a2', pat: PAT.cobble, wall: false, orb: 'mol' });
  box('mol', '#a67b4b', -58, 2.54, 32, 4.4, 0.10, 50, { bleed: '#7e5a34', pat: PAT.planks, ps: 2.5, wall: false, orb: 'mol' });
  for (let z = 12; z <= 54; z += 7) {
    cyl('mol', '#705032', -54.0, 1.65, z, 0.20, 3.6, { solid: true });
    cyl('mol', '#705032', -62.0, 1.65, z, 0.20, 3.6, { solid: true });
  }
  add(TORUS, 'pojas', '#e03c2e', mat4(-54.27, 3.0, 33, Math.PI / 2, 0, 0, [0.38, 0.38, 0.38]), { bleed: '#aa261c', hull: true, solid: true, wall: true });

  // Heavy anchor ('sidro')
  {
    const ax = -55.4, az = 22, ay = 2.6;
    cyl('sidro', '#3c444c', ax, ay + 0.95, az, 0.09, 1.85, { rz: 0.15, solid: true });
    cyl('sidro', '#3c444c', ax - 0.1, ay + 1.55, az, 0.06, 0.92, { rx: Math.PI / 2 });
    add(TORUS, 'sidro', '#3c444c', mat4(ax - 0.14, ay + 1.92, az, 0, Math.PI / 2, 0, [0.22, 0.22, 0.22]), { hull: true });
    box('sidro', '#3c444c', ax + 0.12, ay + 0.36, az, 0.14, 0.16, 1.35, { rx: 0.1, bleed: '#242a30', solid: false });
    cone('sidro', '#3c444c', ax + 0.12, ay + 0.62, az + 0.68, 0.18, 0.36, { rx: 0.45 });
    cone('sidro', '#3c444c', ax + 0.12, ay + 0.62, az - 0.68, 0.18, 0.36, { rx: -0.45 });
    blk(ax, ay + 1, az, 0.62, 2, 1.56, { wall: true });      // (all of it one wall, down to the pier)
  }

  // Coiled rope ('konopac')
  {
    const kx = -55.2, kz = 14, ky = 2.6;
    cyl('props', '#343a40', kx, ky + 0.32, kz, 0.22, 0.64, { solid: true, wall: false, orb: 'konopac' });
    // a coil of two flat layers beside the bollard, the rope led from it twice round the bollard, its end lying on the quay
    const r = 0.045, cx = kx - 0.95, cz = kz + 0.55, pts = [], t0 = Math.atan2(0.55, -0.95) + 0.6;
    for (let i = 0; i <= 54; i++) { const t = i / 54, a = t * 9 * Math.PI, q = 0.09 + 0.4 * t; pts.push([cx + Math.cos(a) * q, ky + r, cz + Math.sin(a) * q]); }
    for (let i = 1; i <= 30; i++) { const t = i / 30, a = (9 + t * 5) * Math.PI, q = 0.44 - 0.2 * t; pts.push([cx + Math.cos(a) * q, ky + r * 2.8, cz + Math.sin(a) * q]); }
    pts.push([cx + 0.5, ky + r * 2.2, cz - 0.12], [cx + 0.62, ky + r * 1.2, cz - 0.3]);
    for (let i = 0; i <= 36; i++) { const t = i / 36, a = t0 + t * 4.5 * Math.PI; pts.push([kx + Math.cos(a) * 0.268, ky + 0.07 + 0.2 * t, kz + Math.sin(a) * 0.268]); }
    { const a = t0 + 4.5 * Math.PI, tx = -Math.sin(a), tz = Math.cos(a), nx = Math.cos(a), nz = Math.sin(a); for (const [f, n, y] of [[0.3, 0.02, 0.16], [0.7, 0.1, r], [1.1, -0.1, r], [1.45, 0.06, r]]) pts.push([kx + nx * (0.268 + n) + tx * f, ky + y, kz + nz * (0.268 + n) + tz * f]); }
    add(things.rope(pts, r), 'konopac', '#ffffff', mat4(0, 0, 0), { ink: false, hull: true }); skip(4);
    b.block(CYL, mat4(cx, ky + 0.09, cz, 0, 0, 0, [0.54, 0.18, 0.54]), { wall: false, orb: 'konopac', tag: 'konopac' });
    b.block(CYL, mat4(kx, ky + 0.265, kz, 0, 0, 0, [0.4, 0.53, 0.4]), { orb: 'konopac' });      // (no hole between post and coil)
  }

  // Swim-zone buoys ('bova')
  for (let i = 0; i < 8; i++) {
    const bx = -30 + i * 9.5, bz = 36 + Math.sin(i * 0.8) * 1.6;
    sph('bova', i % 2 ? '#faf6ec' : '#e03e30', bx, 0.18, bz, 0.38, 0.34, 0.38, { bleed: '#a82a1e', solid: true });
    cyl('bova', '#e03e30', bx, 0.56, bz, 0.04, 0.45, { solid: true });
  }

  // Motor yacht ('jahta')
  {
    const yx = -47, yz = 24;
    add(things.hull({ len: 11.3, beam: 3.3, depth: 1.55, full: 0.42, stern: 0.9, sheer: 0.28, col: '#faf8f2', low: '#d0ccc0', strake: '#1e5494', deck: '#e4d4b4' }), 'jahta', '#ffffff', mat4(yx, -0.22, yz + 1.25), { edge: 40 });
    add(things.YACHT_TOP, 'jahta', '#ffffff', mat4(yx, 1.33, yz), { edge: 40 }); skip(4);
    blk(yx, 0.65, yz, 3.2, 1.3, 8.8, { wall: true }); b.block(CONE, mat4(yx, 0.65, yz + 5.6, 0, Math.PI / 2, 0, [1.6, 2.5, 1.6]), { wall: true, tag: 'jahta' });
    blk(yx, 1.83, yz - 0.7, 2.4, 1.0, 4.6, { wall: false, orb: 'jahta' }); blk(yx, 2.53, yz - 1.6, 2.0, 0.4, 2.2, { wall: false, orb: 'jahta' }); blk(yx, 3.1, yz - 2.55, 2.0, 0.75, 0.4, { wall: true });
  }

  // Wooden excursion boat ('brod')
  {
    const bx = -72, bz = 18;
    add(things.hull({ len: 12.1, beam: 3.7, depth: 1.62, full: 0.6, stern: 0.87, sheer: 0.3, col: '#8c5a34', low: '#623c20', strake: '#c44032', deck: '#b98a54' }), 'brod', '#ffffff', mat4(bx, -0.36, bz + 1.25), { edge: 40 }); skip(1);
    blk(bx, 0.62, bz, 3.6, 1.25, 9.6, { wall: true }); b.block(CONE, mat4(bx, 0.62, bz + 6.0, 0, Math.PI / 2, 0, [1.8, 2.6, 1.8]), { wall: true, tag: 'brod' });
    box('brod', '#faf4e6', bx, 1.32, bz, 3.2, 0.16, 8.8, { wall: false, orb: 'brod' });
    skip(1);      // (its red strake is painted on the hull now)
    for (const dx of [-1.45, 1.45]) for (const dz of [-3.2, 0.2, 3.6]) cyl('brod', '#faf4e6', bx + dx, 2.62, bz + dz, 0.06, 2.54, { solid: true });
    box('brod', '#2b6ea8', bx, 3.92, bz + 0.2, 3.3, 0.14, 7.6, { bleed: '#1c4d78', wall: false, orb: 'brod' });
    add(TORUS, 'brod', '#6e4626', mat4(bx + 0.5, 2.3, bz + 2.5, 0, 0, 0, [0.34, 0.34, 0.26]), { hull: true });
    box('brod', '#6e4626', bx + 0.5, 1.84, bz + 2.62, 0.16, 0.92, 0.16, { bleed: '#4a2c14' }); for (const r of [0, Math.PI / 3, -Math.PI / 3]) box('brod', '#8c5a34', bx + 0.5, 2.3, bz + 2.5, 0.86, 0.06, 0.06, { rz: r, solid: false });      // (its spokes, and the post it sits on)
    blk(bx + 0.72, 2.3, bz + 2, 1.25, 1.8, 1.2, { wall: true });      // the captain at his wheel
  }

  // Animated sailboats ('jedrilica' + 'jedro')
  const sailboats = [];
  function buildSailboat(cx, cz, ry, hullCol, orbit) {
    const g = new THREE.Group();
    g.position.set(cx, 0.12, cz);
    g.rotation.y = ry;
    scene.add(g);
    const HP = (geo, col, x, y, z, sx, sy, sz, bleed) => {
      const m = new THREE.Mesh(paintGeo(geo, { col, bleed: bleed || col, seed: [cx, 1.5, cz], radius: 5, delay: 0, dur: 2, hatch: 0.25 }), washMat('jedrilica'));
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); addHull(m, 1.4); g.add(m); return m;
    };
    const SP = (geo, col, x, y, z, sx, sy, sz, bleed) => {
      const m = new THREE.Mesh(paintGeo(geo, { col, bleed: bleed || '#d4d0c4', seed: [cx, 4.0, cz], radius: 6, delay: 0, dur: 2, hatch: 0.15 }), washMat('jedro'));
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); addHull(m, 1.2); g.add(m); return m;
    };
    const hull = HP(things.hull({ len: 7.8, beam: 2.1, depth: 0.93, full: 0.45, stern: 0.88, sheer: 0.22, col: hullCol, low: '#c8c4b8', strake: '#2b6cb0', deck: '#b8864e' }), hullCol, 0, -0.05, 1.0, 1, 1, 1, '#c8c4b8');
    HP(things.SAIL_CABIN, '#fbf9f3', 0, 0.93, 1.45, 1, 1, 1, '#cfcabd');
    const deck = HP(BOX, '#b8864e', 0, 0.88, -0.2, 1.75, 0.1, 4.8, '#8a6034');
    const mast = HP(CYL, '#d8d4ca', 0, 4.2, 0.4, 0.08, 7.2, 0.08, '#a8a498'), boom = HP(CYL, '#d8d4ca', 0, 1.75, -1.2, 0.06, 3.2, 0.06, '#a8a498'); boom.rotation.x = Math.PI / 2;
    if (orbit.speed > 0) HP(BOX, '#b8864e', -0.56, 1.1, -1.66, 0.52, 0.34, 0.4, '#8a6034');      // (the sailor's bench)
    const mainGeo = new THREE.BufferGeometry();
    mainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 1.85, 0.35,   0.18, 1.85, -2.65,   0, 7.45, 0.35,
      0, 1.85, 0.35,   0, 7.45, 0.35,       0.18, 1.85, -2.65,
    ]), 3));
    mainGeo.computeVertexNormals();
    const main = SP(mainGeo, '#fbf8f0', 0, 0, 0, 1, 1, 1, '#dcd6c6');
    const jibGeo = new THREE.BufferGeometry();
    jibGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      0, 1.7, 0.55,    0.12, 1.6, 3.9,      0, 6.6, 0.55,
      0, 1.7, 0.55,    0, 6.6, 0.55,        0.12, 1.6, 3.9,
    ]), 3));
    jibGeo.computeVertexNormals();
    const jib = SP(jibGeo, '#f4f0e4', 0, 0, 0, 1, 1, 1, '#d2ccbc');
    // solid as drawn: a bird can sit on the deck, under the sails (all of it goes when the boat sails off)
    g.updateMatrixWorld(true);
    const [col, ...rest] = [deck, hull, main, jib, mast, boom].map((m) => b.block(m.geometry, m.matrixWorld, { wall: m !== deck && m !== hull, orb: 'jedrilica' }));
    sailboats.push({ g, home: V(cx, 0.12, cz), ry, orbit, collider: col, active: false }, ...rest.map((collider) => ({ collider, active: false })));
  }
  buildSailboat(-32, 46, 0.65, '#faf8f2', { cx: -24, cz: 54, rx: 14, rz: 10, speed: 0.18 });
  buildSailboat(-10, 72, -0.85, '#f4f2ec', { cx: 4, cz: 74, rx: 18, rz: 11, speed: -0.15 });
  sailboats.push({ collider: blk(-33.2, 1.6, 45.34, 0.9, 1.2, 0.9, { wall: true }), active: false });      // (the sailor on the first one, on his bench at the stern, beside the sail)

  // Tall white-and-red Adriatic stone lighthouse ('svjetionik' — STAGE 2 LAST ORB!)
  let lighthouseBeam = null;
  {
    const lx = -58, lz = 62, ly = 2.45;
    cyl('svjetionik', '#d8d0be', lx, ly + 1.0, lz, 3.4, 2.0, { bleed: '#b4ac9a', solid: true });
    const towerGeo = new THREE.CylinderGeometry(1.7, 2.55, 11.2, 10);
    add(towerGeo, 'svjetionik', '#f8f5ec', mat4(lx, ly + 7.5, lz), { bleed: '#d6d0c2', hull: true, solid: true, wall: true });
    cyl('svjetionik', '#cc3a2e', lx, ly + 13.4, lz, 2.35, 0.52, { bleed: '#98261c', solid: true });
    cyl('svjetionik', '#cc3a2e', lx, ly + 14.35, lz, 2.15, 0.14, { solid: true, wall: false, orb: 'svjetionik' });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      cyl('svjetionik', '#cc3a2e', lx + Math.cos(a) * 2.1, ly + 13.95, lz + Math.sin(a) * 2.1, 0.06, 0.9, { solid: true });
    }
    cyl('svjetionik', '#fff2b0', lx, ly + 14.95, lz, 1.38, 1.95, { bleed: '#e8c858', solid: true });
    cone('svjetionik', '#cc3a2e', lx, ly + 16.75, lz, 1.65, 1.75, { bleed: '#98261c', solid: true, wall: false, orb: 'svjetionik' });
    sph('svjetionik', '#e8c448', lx, ly + 17.75, lz, 0.25, 0.25, 0.25, { solid: true, wall: false, orb: 'svjetionik' });
    box('svjetionik', '#5c3c24', lx, ly + 3.0, lz - 2.35, 1.1, 2.1, 0.3, { solid: false });
    for (const wy of [6.5, 10.2]) box('svjetionik', '#32404e', lx + 2.1, ly + wy, lz, 0.28, 0.95, 0.62, { solid: false });
    const beamGroup = new THREE.Group();
    beamGroup.position.set(lx, ly + 15.0, lz);
    const beamGeo = new THREE.ConeGeometry(4.2, 26, 10, 1, true);
    beamGeo.translate(0, -13, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe588', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
    const b1 = new THREE.Mesh(beamGeo, beamMat);
    const b2 = new THREE.Mesh(beamGeo, beamMat);
    b2.rotation.y = Math.PI;
    beamGroup.add(b1, b2);
    beamGroup.visible = false;
    scene.add(beamGroup);
    lighthouseBeam = beamGroup;
  }

  // ==================== 8. PROMENADE, HOTEL, POOL, BALCONIES & KONOBA ====================
  box('setaliste', '#eae2d0', -14, PROM_Y - 1.32, -3.0, 122, 2.7, 14.0, { bleed: '#c8bfa8', pat: PAT.cobble, wall: false, orb: 'setaliste' });
  box('setaliste', '#dcd4c0', -6, PROM_Y + 0.31, 3.7, 82, 0.64, 0.5, { bleed: '#b8b09a', pat: PAT.blocks, ps: 1.1, wall: false, orb: 'setaliste' });
  box('setaliste', '#efe8d8', -6, PROM_Y + 0.67, 3.7, 82.2, 0.09, 0.66, { bleed: '#c8bea6', wall: false, orb: 'setaliste' });      // (its coping)
  for (const lx of [-42, -20, 2, 24, 44]) {
    cyl('props', '#34424e', lx, PROM_Y + 1.85, -0.5, 0.08, 3.7, { solid: true });
    sph('props', '#fff2c2', lx, PROM_Y + 3.85, -0.5, 0.24, 0.28, 0.24);
  }

  // Hotel, balconies & terrace swimming pool
  {
    const hx = 6, hz = -21, hy = 5.2;
    box('props', '#e4dcc8', hx, 3.93, -18, 44, 2.6, 20, { bleed: '#c0b8a2', wall: false });
    box('hotel', '#f8f4ea', hx, hy + 4.4, hz, 34, 8.8, 12, { bleed: '#dad2c0' });
    box('hotel', '#f4efe4', hx - 12, hy + 6.4, hz - 1.5, 11, 12.8, 9.5, { bleed: '#d4ccb8' });
    box('hotel', '#f4efe4', hx + 12, hy + 5.8, hz - 1.5, 11, 11.6, 9.5, { bleed: '#d4ccb8' });
    add(gableRoof(35.2, 13.0, 2.2), 'hotel', '#c8663e', mat4(hx, hy + 8.8, hz), { bleed: '#964628', pat: PAT.roof, ps: 1.2, solid: true, orb: 'hotel' });
    add(gableRoof(12.2, 10.4, 2.0), 'hotel', '#c8663e', mat4(hx - 12, hy + 12.8, hz - 1.5), { bleed: '#964628', pat: PAT.roof, ps: 1.2, solid: true, orb: 'hotel' });
    add(gableRoof(12.2, 10.4, 2.0), 'hotel', '#c8663e', mat4(hx + 12, hy + 11.6, hz - 1.5), { bleed: '#964628', pat: PAT.roof, ps: 1.2, solid: true, orb: 'hotel' });
    for (const wx of [-12, -6, 0, 6, 12]) for (const wy of [2.4, 5.6]) {
      box('hotel', '#4a7ea4', hx + wx, hy + wy, hz + 6.06, 2.4, 1.8, 0.12);
    }
    for (const bx of [-12, -6, 0, 6, 12]) for (const by of [1.4, 4.6, 7.6]) {
      if (by > 7 && Math.abs(bx) < 9) continue;
      box('balkon', '#f2ece0', hx + bx, hy + by, hz + 6.85, 3.8, 0.22, 1.65, { bleed: '#ccc4b0', wall: false, orb: 'balkon' });
      blk(hx + bx, hy + by + 0.57, hz + 7.62, 3.8, 0.92, 0.24, { wall: true });      // its rail with the flowers
      box('balkon', '#2e3e4c', hx + bx, hy + by + 0.55, hz + 7.62, 3.7, 0.10, 0.08, { solid: false });
      for (let p = -1.6; p <= 1.65; p += 0.8) box('balkon', '#2e3e4c', hx + bx + p, hy + by + 0.3, hz + 7.62, 0.055, 0.52, 0.055, { solid: false, noOutline: true });
      box('balkon', '#c8663e', hx + bx, hy + by + 0.68, hz + 7.62, 1.1, 0.22, 0.24, { solid: false });
      sph('balkon', '#d84a78', hx + bx, hy + by + 0.86, hz + 7.62, 0.45, 0.16, 0.18, { noOutline: true });
    }
    const px = 6, pz = -11.4, py = 5.22;
    box('bazen', '#f2ece0', px, py + 0.14, pz, 12.6, 0.28, 5.8, { bleed: '#ccc4b2', wall: false, orb: 'bazen' });
    box('bazen', '#32c6d8', px, py + 0.24, pz, 11.4, 0.14, 4.6, { bleed: '#1c9ab0', pat: PAT.water, noOutline: true, wall: false, water: true });      // (real water: the bird floats in it)
    for (const dx of [-0.35, 0.35]) cyl('bazen', '#d8e0e6', px + 4.8 + dx, py + 0.58, pz + 2.3, 0.04, 0.72, { solid: true });
  }

  // Seaside konoba ('restoran') + food props
  {
    const rx = -34, rz = -2.2, ry = PROM_Y;
    for (const dx of [-5.8, 0, 5.8]) for (const dz of [-4.2, 4.2]) box('restoran', '#d8d0bc', rx + dx, ry - 1.35, rz + dz, 0.85, 2.7, 0.85, { bleed: '#b4ac98' });
    box('restoran', '#a87d4c', rx, ry + 0.08, rz, 13.4, 0.22, 9.6, { bleed: '#7e5c34', pat: PAT.planks, ps: 2.5, wall: false, orb: 'restoran' });
    box('restoran', '#f2ead8', rx, ry + 2.1, rz - 4.4, 13.2, 4.0, 0.85, { bleed: '#cfc6b0' });
    box('restoran', '#c8643c', rx, ry + 4.4, rz - 4.4, 13.8, 0.55, 2.2, { rx: 0.15, bleed: '#984426', wall: false, orb: 'restoran' });
    for (const dx of [-5.8, -1.8, 2.2, 5.8]) cyl('restoran', '#7c5634', rx + dx, ry + 2.1, rz + 4.2, 0.14, 4.0, { solid: true });
    for (const dx of [-5.8, -1.8, 2.2, 5.8]) box('restoran', '#7c5634', rx + dx, ry + 4.19, rz + 0.5, 0.2, 0.2, 8.2, { bleed: '#563818' });      // (beams from the wall to the posts, and the laths across them)
    for (let z = -2.6; z <= 4.4; z += 1.15) box('restoran', '#8e643c', rx, ry + 4.35, rz + z, 13, 0.13, 0.17, { bleed: '#64421f' });

    const TABLES = [[-36.5, -1.6], [-33.2, -1.6], [-29.8, -1.6], [-34.2, -4.4], [-30.5, -4.4]];
    for (const [tx, tz] of TABLES) {
      cyl('sto', '#6e4a2c', tx, ry + 0.45, tz, 0.09, 0.78);
      box('sto', '#faf6ec', tx, ry + 0.86, tz, 1.55, 0.14, 1.15, { bleed: '#d6d0c0', wall: false, orb: 'sto' });
      box('sto', '#2b6cb0', tx, ry + 0.89, tz, 0.45, 0.14, 1.21, { noOutline: true, wall: false, orb: 'sto' });
      for (const dz of [-0.85, 0.85]) {
        box('props', '#7e5634', tx, ry + 0.5, tz + dz, 0.46, 0.08, 0.46, { solid: false });
        box('props', '#7e5634', tx, ry + 0.78, tz + dz + Math.sign(dz) * 0.2, 0.46, 0.52, 0.07);
        for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('props', '#6a4626', tx + lx * 0.19, ry + 0.325, tz + dz + lz * 0.19, 0.06, 0.29, 0.06, { solid: false, noOutline: true });
      }
      blk(tx, ry + 0.49, tz, 1.5, 0.6, 1.1, { wall: true }); b.block(CYL, mat4(tx, ry + 0.34, tz, 0, 0, 0, [0.8, 0.4, 1.18]), { wall: true });      // (no way in under the table and its two chairs; round, so that there is no corner to get caught in)
    }
    const ty = ry + 0.96;
    for (const [tx, tz, sx, sz] of [[-33.5, -1.5, 1, 1], [-32.98, -1.86, 1, 1], [-36.5, -1.6, 1.5, 1.25], [-29.8, -1.6, 1, 1]]) {      // (the squid lie on a serving dish)
      add(things.PLATE, 'tanjir', '#ffffff', mat4(tx, ty + 0.002, tz, 0, 0, 0, [sx, 1, sz]), { edge: 40, jitter: 0.004 }); skip(1);
      b.block(CYL, mat4(tx, ty + 0.025, tz, 0, 0, 0, [0.21 * sx, 0.05, 0.21 * sz]), { wall: false, orb: 'tanjir', tag: 'tanjir' });
    }
    for (const [dx, dz] of [[0, 0], [0.13, -0.27], [-0.17, -0.2]]) {      // (on the corner of the table, with water in them)
      add(GLASS, 'casa', '#e2f5fa', mat4(-32.62 + dx, ty - 0.03, -1.2 + dz), { bleed: '#8cc6dc', hull: true, noOutline: true, solid: true }); cyl('casa', '#7cc4e0', -32.62 + dx, ty + 0.07, -1.2 + dz, 0.062, 0.13, { bleed: '#3f94bc', noOutline: true });
    }
    add(things.JUG, 'limunada', '#ffffff', mat4(-34.2, ty + 0.004, -4.2, 0.25), { edge: 40, jitter: 0.005 });
    b.block(CYL, mat4(-34.2, ty + 0.2, -4.2, 0, 0, 0, [0.15, 0.41, 0.15]), { wall: false, orb: 'limunada', tag: 'limunada' });
    for (const [gx, gz, ry] of [[-33.82, -4.05, 0.5], [-34.55, -4.3, 2.4]]) { add(things.LEMONADE, 'limunada', '#ffffff', mat4(gx, ty + 0.004, gz, ry), { edge: 40, jitter: 0.004 }); b.block(CYL, mat4(gx, ty + 0.12, gz, 0, 0, 0, [0.07, 0.24, 0.07]), { wall: true }); }
    blk(-34.19, ty + 0.12, -4.17, 0.73, 0.22, 0.13, { wall: true, ry: -0.33 });      // (no squeezing in between the pitcher and its glasses)
    for (const [dx, dz, a, x2, z2, a2] of [[-0.2, 0.02, 0.35, -0.34, 0.36, 0.2], [0.14, -0.06, 0.95, 0.02, 0.4, 1.3], [-0.06, -0.27, 0.62, 0.36, 0.3, 2.3]]) {      // (three slices that stand, three small ones that lie before them)
      add(SLICE, 'lubenica', '#ffffff', mat4(-29.8 + dx, ty + 0.02, -1.6 + dz, a, -0.14, 0, [0.36, 0.36, 0.36]), { ink: false, hull: true, solid: true, wall: false, orb: 'lubenica' });
      add(SLICE, 'lubenica', '#ffffff', mat4(-29.8 + x2, ty + 0.05, -1.6 + z2, a2, -Math.PI / 2, 0, [0.2, 0.2, 0.2]).multiply(mat4(0, -0.5, 0)), { ink: false, hull: true });
    }
    add(things.CALAMARI, 'lignje', '#ffffff', mat4(-36.5, ty + 0.018, -1.6, 0.3, 0, 0, [1.15, 1.15, 1.15]), { ink: false, hull: true }); skip(5);
    blk(-36.5, ty + 0.06, -1.6, 0.56, 0.18, 0.5, { wall: true });
    blk(-30.5, ty + 0.11, -3.96, 0.8, 0.26, 0.36, { wall: true }); blk(-33.2, ty + 0.11, -1.16, 0.8, 0.26, 0.36, { wall: true });      // squid and the diners' arms: not for sitting on
    add(things.SALAD, 'salata', '#ffffff', mat4(-30.5, ty + 0.004, -4.4, 0, 0, 0, [1.15, 1.15, 1.15]), { ink: false, hull: true }); skip(4);
    b.block(CYL, mat4(-30.5, ty + 0.13, -4.4, 0, 0, 0, [0.3, 0.26, 0.3]), { wall: false, orb: 'salata', tag: 'salata' });
  }

  // Postcard rack ('razglednica')
  {
    const px = -16, pz = -1.5, py = PROM_Y;
    cyl('razglednica', '#465058', px, py + 0.9, pz, 0.06, 1.8, { solid: true, wall: false, orb: 'razglednica' });
    box('razglednica', '#e8e4da', px, py + 1.25, pz, 0.62, 0.92, 0.62, { bleed: '#c4bfb2', wall: false, orb: 'razglednica' });
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      for (let r = 0; r < 2; r++) {
        add(CARDS[[[0, 2], [1, 3], [2, 1], [3, 0]][k][r]], 'razglednica', '#ffffff', mat4(px + Math.sin(a) * 0.34, py + 1.03 + r * 0.43, pz + Math.cos(a) * 0.34, a), { ink: false, hull: true });
      }
    }
  }

  // ==================== 9. SIX PALMS ('palma') & SIX PLANTERS ('sest') ====================
  const PALM_XS = [-24, -14, -4, 6, 16, 26];
  for (let i = 0; i < PALM_XS.length; i++) {
    const px = PALM_XS[i], pz = 2.4, py = PROM_Y;
    box('sest', '#c86842', px, py + 0.38, pz, 1.35, 0.76, 1.35, { bleed: '#98482a', solid: true });
    box('sest', '#f4ede0', px, py + 0.76, pz, 1.48, 0.14, 1.48, { solid: false });
    const h = 5.2 + (i % 2) * 0.6;
    const lean = (i % 2 ? 1 : -1) * 0.05, cx = px - Math.sin(lean) * h * 0.5, topY = py + 0.76 + h;
    cyl('palma', '#9c7852', px, py + 0.76 + h * 0.5, pz, 0.22, h, { rz: lean, bleed: '#745638', solid: true });
    for (let k = 1; k < 5; k++) cyl('palma', '#86653f', px - Math.sin(lean) * h * (k / 5 - 0.5), py + 0.76 + h * k / 5, pz, 0.255, 0.1, { rz: lean, bleed: '#5e4326', noOutline: true, hex: true });      // (the rings of the old leaves)
    for (let f = 0; f < 13; f++) {      // (eight leaves arching out and down, five still standing up in the middle)
      const up = f > 7, ang = (up ? f / 5 : f / 8) * Math.PI * 2 + i * 0.4 + (up ? 0.3 : 0), s = up ? 0.78 : 1 + (f % 3) * 0.08;
      add(FROND, 'palma', up ? '#6aa84c' : f % 2 ? '#4c8e42' : '#5a9c46', mat4(cx, topY - 0.06, pz, ang, 0, up ? 0.35 : f % 2 ? 0.04 : -0.12, [s, up ? 1.35 : 1.1, s]), { bleed: '#32682c', edge: 75, ink: f % 5 === 1, solid: true, wall: false, orb: 'palma' });
    }
    for (let k = 0; k < 3; k++) add(ICO0, 'palma', '#8a5a2c', mat4(cx + Math.cos(k * 2.1 + i) * 0.26, topY - 0.16, pz + Math.sin(k * 2.1 + i) * 0.26, k, 0, 0, [0.16, 0.18, 0.16]), { bleed: '#5a3614', hull: true, noOutline: true });
    for (let k = 0; k < 9; k++) {      // (geraniums round its foot: the six pots are to be seen from afar)
      const a = k / 9 * Math.PI * 2 + i, r = 0.5 + (k % 2) * 0.06, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      add(BUSH, 'sest', '#5a9444', mat4(x, py + 0.8, z, a, 0, 0, [0.24, 0.24, 0.24]), { bleed: '#386828', noOutline: true }); add(ICO0, 'sest', ['#e8486a', '#f07a90', '#d8304c'][k % 3], mat4(x + Math.cos(a) * 0.05, py + 1.06, z + Math.sin(a) * 0.05, a, 0, 0, [0.14, 0.11, 0.14]), { bleed: '#a81e3a', hull: k % 2 === 0, noOutline: true });
    }
  }

  // ==================== 10. HILLSIDE VILLAS, OLIVES, FIGS, CYPRESSES & NATURE ====================
  for (let step = 0; step < 11; step++) {
    const uz = -13 - step * 2.8, uy = neumGroundY(-18, uz);
    box('ulica', '#ece4d2', -18, uy + 0.12, uz, 4.2, 0.32, 3.0, { bleed: '#c8bfa8', pat: PAT.cobble, wall: false, orb: 'ulica' });
    box('ulica', '#f6f2e8', -20.4, uy + 0.65, uz, 0.42, 1.1, 2.9, { bleed: '#d6d0c0' });
    box('ulica', '#f6f2e8', -15.6, uy + 0.65, uz, 0.42, 1.1, 2.9, { bleed: '#d6d0c0' });
  }

  const VILLAS = [
    [-44, -26, 9.5, 6.2, 7.6, 0.15], [-32, -46, 10.2, 6.6, 8.0, -0.1],
    [-8, -48, 11.0, 6.8, 8.4, 0.08], [18, -46, 10.4, 6.4, 7.8, -0.14],
    [42, -38, 9.6, 6.0, 7.4, 0.2], [-16, -68, 11.4, 7.2, 8.6, 0.05],
    [24, -66, 10.8, 6.8, 8.2, -0.08],
  ];
  for (const [vx, vz, w, h, d, ry] of VILLAS) {
    const vy = neumGroundY(vx, vz) - 1.2;
    box('vila', '#f8f4ea', vx, vy + h / 2, vz, w, h, d, { ry, bleed: '#dad2be' });
    add(gableRoof(w + 0.9, d + 0.9, 2.1), 'vila', '#c6623a', mat4(vx, vy + h, vz, ry), { bleed: '#944424', pat: PAT.roof, ps: 1.2, solid: true, orb: 'vila' });
    for (const sx of [-w * 0.26, w * 0.26]) {
      const wx = vx + Math.cos(ry) * sx + Math.sin(ry) * (d / 2 + 0.08);
      const wz = vz - Math.sin(ry) * sx + Math.cos(ry) * (d / 2 + 0.08);
      box('vila', '#3c7a52', wx, vy + h * 0.65, wz, 1.45, 1.35, 0.14, { ry, solid: false });
      box('vila', '#4a7896', wx, vy + h * 0.65, wz + 0.04, 0.85, 1.15, 0.14, { ry, solid: false });
    }
  }

  for (const [ox, oz] of [[-48, -16], [-36, -34], [-54, -38], [-28, -28], [-44, -54], [-58, -24], [34, -48], [52, -34]]) {
    const oy = neumGroundY(ox, oz);
    cyl('maslina', '#786652', ox, oy + 1.35, oz, 0.34, 2.7, { rz: 0.14, bleed: '#544636', solid: true });
    sph('maslina', '#8fa684', ox, oy + 3.4, oz, 2.35, 1.65, 2.15, { bleed: '#6a8262', solid: true, wall: false, orb: 'maslina' });
    sph('maslina', '#a2b896', ox + 0.9, oy + 3.8, oz - 0.5, 1.45, 1.15, 1.4, { bleed: '#7c9472', noOutline: true, solid: true, wall: false, orb: 'maslina' });
  }

  {      // rocks and scrub, as they are on the bare hills over the sea
    const Q = makeRng(4711), taken = [...VILLAS.map(([x, z]) => [x, z, 9]), [6, -20, 27], [-18, -28, 5], [-18, -40, 5], [-18, -12, 6], [14, -35, 9], [34, -26, 5], [-25, -34, 4.5], [52, -16, 6], [44, -8, 6], [47.9, -26.2, 5], [-34, -3, 13], [-36, -34, 5], [-28, -28, 4], [-64, 2, 10]];
    for (let i = 0; i < 210; i++) {
      const x = (Q() - 0.5) * 224, z = i % 6 === 5 ? -10 + Q() * 26 : -12 - Q() * 82, s = 0.55 + Q() * 0.9;
      if (z > -12 && (Math.abs(x) < 62 || (x > 0 && z > 10 && x < 80) || x < -84 && z > 4) || taken.some(([a, c, r]) => Math.hypot(x - a, z - c) < r)) continue;
      const y = neumGroundY(x, z);
      if (i % 5 < 2) add(ROCK[i % 3], 'hills', i % 2 ? '#e2dccb' : '#d4cdb8', mat4(x, y + s * 0.2, z, i, 0, 0, [s * 1.3, s * 0.85, s]), { bleed: '#aaa28e', hull: true, solid: true, wall: false });
      else add(BUSH, 'hills', ['#7f9a5c', '#6c8a50', '#93a566'][i % 3], mat4(x, y - 0.15, z, i, 0, 0, [s * 1.5, s * 1.25, s * 1.35]), { bleed: '#52703a', hull: true, noOutline: true, solid: true, wall: false });
    }
  }

  // Fig tree ('smokva')
  {
    const fx = 34, fz = -26, fy = neumGroundY(fx, fz);
    cyl('smokva', '#8a7e72', fx, fy + 1.4, fz, 0.36, 2.8, { bleed: '#645a50', solid: true });
    sph('smokva', '#4a883c', fx, fy + 3.6, fz, 2.8, 2.0, 2.6, { bleed: '#306226', solid: true, wall: false, orb: 'smokva' });
    sph('smokva', '#5a9a48', fx - 1.1, fy + 3.2, fz + 0.9, 1.7, 1.3, 1.6, { noOutline: true, solid: true, wall: false, orb: 'smokva' });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      add(things.FIG, 'smokva', '#ffffff', mat4(fx + Math.cos(a) * 2.7, fy + 2.4 + (k % 2) * 0.75, fz + Math.sin(a) * 2.52, a, 0, 0, [0.56, 0.56, 0.56]), { edge: 40 });
    }
  }

  for (const [cx, cz, h] of [
    [-58, -16, 7.5], [-40, -22, 8.2], [-24, -40, 8.8], [-22, -44, 7.6],
    [10, -40, 8.6], [28, -42, 8.2], [46, -26, 7.8], [56, -24, 8.4],
    [-36, -64, 9.0], [4, -66, 9.2], [38, -58, 8.5],
  ]) {
    const cy = neumGroundY(cx, cz);
    cyl('cempres', '#624830', cx, cy + 0.8, cz, 0.22, 1.6, { solid: true });
    cone('cempres', '#2e5c36', cx, cy + 1.4 + h * 0.5, cz, 1.05, h, { bleed: '#1d4024', solid: true });
  }

  for (let i = 0; i < 8; i++) {
    const lx = 8 + i * 1.85, lz = -35.5 + (i % 2) * 1.4, ly = neumGroundY(lx, lz);
    add(things.LAVENDER, 'lavanda', '#ffffff', mat4(lx, ly + 0.02, lz, i * 1.7, 0, 0, [1.12, 1.05, 1.12]), { ink: false, hull: true, inkFade: true }); skip(5);
    b.block(SPH, mat4(lx, ly + 0.35, lz, 0, 0, 0, [0.72, 0.42, 0.68]), { wall: true, tag: 'lavanda' }); b.block(CYL, mat4(lx, ly + 0.7, lz, 0, 0, 0, [0.6, 0.6, 0.6]), { wall: true, tag: 'lavanda' });
  }

  {
    const nx = -25, nz = -34, ny = neumGroundY(nx, nz);
    cyl('nar', '#6c5036', nx, ny + 0.9, nz, 0.18, 1.8, { solid: true });
    sph('nar', '#4c8840', nx, ny + 2.2, nz, 1.9, 1.45, 1.8, { bleed: '#326028', solid: true, wall: false, orb: 'nar' });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      add(POME, 'nar', '#ffffff', mat4(nx + Math.cos(a) * 1.84, ny + 1.95 + (k % 3) * 0.3, nz + Math.sin(a) * 1.74, Math.PI / 2 - a, 2.2, 0, [0.25, 0.25, 0.25]), { ink: false, hull: true, wall: true });      // (the crown hangs down and outwards)
    }
  }

  {
    const kx = 52, kz = -16, ky = neumGroundY(kx, kz);
    sph('props', '#dcd4c2', kx, ky + 0.2, kz, 2.2, 0.65, 1.9, { bleed: '#b4ac98', noOutline: true, solid: true, wall: false, orb: 'kaktus' });
    for (const [dx, dy, dz, rx, rz, sc] of [
      [0, 1.0, 0, 0, 0.08, 1.0], [0.62, 1.65, 0.1, 0.1, -0.32, 0.82],
      [-0.58, 1.55, -0.1, -0.1, 0.35, 0.78], [0.08, 2.15, 0.12, 0.15, 0.1, 0.68],
      [-0.72, 1.12, 0.2, 0.2, 0.25, 0.72],
    ]) {
      sph('kaktus', '#548c44', kx + dx, ky + dy, kz + dz, 0.48 * sc, 0.62 * sc, 0.18 * sc, { rx, rz, bleed: '#38662c', solid: true });
    }
    sph('kaktus', '#f4d034', kx + 0.08, ky + 2.62, kz + 0.12, 0.16, 0.14, 0.16);
    sph('kaktus', '#f4d034', kx + 0.68, ky + 2.16, kz + 0.1, 0.14, 0.12, 0.14);
  }

  box('props', '#e4dcc8', 44, PROM_Y + 0.65, -8, 6.4, 1.3, 0.9, { bleed: '#bfb7a2', wall: false, orb: 'guster' });
  blk(44.05, PROM_Y + 1.46, -7.95, 0.7, 0.34, 1.1, { wall: true });      // (the lizard on it)

  // ==================== 11. PEOPLE & ADRIATIC WILDLIFE ====================
  const people = [
    { kind: 'neuSunbathe', tag: 'suncati', x: -24, y: neumGroundY(-24, 9.8) + 0.38, z: 9.8, ry: 0, woman: true, scarfChoice: 'no', top: '#e05844', bottom: '#e05844', sport: true },
    { kind: 'neuSunbathe', tag: 'suncati', x: -20, y: neumGroundY(-20, 9.8) + 0.38, z: 9.8, ry: 0, trunks: true, top: '#e4b898', bottom: '#2864a8', sport: true },
    { kind: 'neuNap', tag: 'spavati', x: 8.5, y: neumGroundY(8.5, 13.6) + 0.18, z: 13.6, ry: 0.15, trunks: true, top: '#e2b290', bottom: '#2b8a78', sport: true },
    { kind: 'neuRead', tag: 'citati', x: -11.0, y: neumGroundY(-11, 12.6) + 0.12, z: 12.6, ry: 0.2, woman: true, scarfChoice: 'no', top: '#f2c248', bottom: '#2e689c', sport: true, bookTag: 'knjiga', sunHatTag: 'sesir' },
    { kind: 'neuFan', tag: 'vruce', x: 16.2, y: neumGroundY(16.2, 11.4) + 0.08, z: 11.4, ry: 0.3, top: '#faf6ec', bottom: '#4a7ca8', sport: true },
    { kind: 'neuSnorkel', tag: 'roniti', x: 42, y: -0.08, z: 29, ry: 0.8, trunks: true, top: '#d8a482', bottom: '#2460a2', sport: true, maskTag: 'maska', finTag: 'peraje', fin: things.FLIPPER, orbit: { cx: 43, cz: 30, rx: 3.2, rz: 2.2, speed: 0.24 } },
    { kind: 'neuLifeguard', tag: 'spasilac', x: 28, y: neumGroundY(28, 9.5) + 2.82, z: 9.5, ry: 0.1, top: '#e24034', bottom: '#1e3c68', sport: true },
    { kind: 'neuVolley', tag: 'skakati', x: 22.2, y: neumGroundY(22.2, 16) + 0.08, z: 16, ry: Math.PI / 2, jump: true, top: '#f2b828', bottom: '#264a78', sport: true },
    { kind: 'neuVolley', tag: 'odbojka', x: 25.8, y: neumGroundY(25.8, 16) + 0.08, z: 16, ry: -Math.PI / 2, woman: true, scarfChoice: 'no', top: '#2ca49c', bottom: '#264a78', sport: true },
    { kind: 'neuSailor', tag: 'jedriti', x: -33.38, y: 1.05, z: 45.1, ry: 0.65, top: '#faf8f2', bottom: '#224472', sport: true },
    { kind: 'neuCaptain', tag: 'kapetan', x: -71.2, y: 1.42, z: 19.6, ry: 0.4, top: '#faf8f2', bottom: '#1e3554', capCap: true },
    { kind: 'neuDine', tag: 'passerby', x: -33.2, y: PROM_Y + 0.08, z: -0.75, ry: Math.PI, woman: true, scarfChoice: 'no', top: '#e26a5a', bottom: '#2e5478' },
    { kind: 'neuDine', tag: 'passerby', x: -30.5, y: PROM_Y + 0.08, z: -3.55, ry: Math.PI, top: '#3a78a8', bottom: '#d8cfb8' },
    { kind: 'walk', tag: 'passerby', x: -24, y: PROM_Y, z: -2.2, to: [12, -2.2], speed: 1.15, woman: true, scarfChoice: 'no', sunHat: true },
    { kind: 'walk', tag: 'passerby', x: 18, y: PROM_Y, z: -4.2, to: [-12, -4.2], speed: 1.1, sport: true },
    { kind: 'walk', tag: 'passerby', x: -58, y: 2.6, z: 12, to: [-58, 46], speed: 1.05, sport: true },
  ];

  const neuAnimals = [
    { kind: 'gull', tag: 'galeb', x: -54.0, y: 3.45, z: 26, ry: 0.8 },
    { kind: 'gull', tag: 'galeb', x: -54.0, y: 3.45, z: 40, ry: -0.6 },
    { kind: 'gull', tag: 'galeb', x: -36, y: 14, z: 36, fly: true, r: 16, speed: 0.34 },
    { kind: 'gull', tag: 'galeb', x: -12, y: 16, z: 48, fly: true, r: 19, speed: -0.30 },
    { kind: 'gull', tag: 'galeb', x: 22, y: 15, z: 42, fly: true, r: 15, speed: 0.36 },
    { kind: 'dolphin', tag: 'delfin', x: -8, y: 0.25, z: 58, ry: 0.5, r: 4.6 },
    { kind: 'dolphin', tag: 'delfin', x: -11.5, y: 0.25, z: 62.5, ry: 0.5, r: 5.0 },
    { kind: 'crab', tag: 'rak', x: 54, y: 0.58, z: 22, ry: 0.4 },
    { kind: 'octopus', tag: 'hobotnica', x: 64, y: 0.4, z: 32, ry: -0.6 },
    { kind: 'jellyfish', tag: 'meduza', x: 46, y: 0.28, z: 34, ry: 0 },
    { kind: 'lizard', tag: 'guster', x: 44, y: PROM_Y + 1.32, z: -8, ry: 1.2 },
  ];

  // ==================== 12. ALL 75 ORBS (CLEAR CAMERAS & REACHABLE LANDINGS) ====================
  const orbs = [];
  const O = (id, x, y, z, cam, look, extra = {}) => {
    const f = V(x, y, z);
    const lk = look || [x, Math.max(0.4, y - 1.2), z];
    // Gentle lateral camera pan clear of geometry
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
      shot: extra.wideView ? 'combo' : 'close',
      at: f,
      stage: extra.stage ?? 1,
      near: { p: extra.p || [x, Math.max(0.2, y - 1.8), z], r: extra.r ?? 4.8 },      // p: where the word opens, if that is not right under the orb
      view: { from, to, look: lk },
      ...(extra.wideView ? { wideView: extra.wideView } : {}),
    });
  };

  // Zone 1: Adriatic Sea, Bay & Marine Life (13)
  O('more',      0, 3.0, 30,     [0, 9.5, 14],       [0, 0.5, 40],   { stage: 0, size: 16, r: 6.0, pan: 5, wideView: { from: [26, 13, 20], to: [4, 17, 16], look: [-26, 0, 40], lookTo: [-24, 0, 44] } });
  O('talas',   -12, 2.2, 21.4,   [-7.4, 1.9, 21.2],   [-12.4, 0.35, 24.6], { size: 4, pan: 1.6, p: [-14.6, 0.3, 21.6] });
  O('zaljev',   14, 3.2, 72,     [0, 26.0, 36],      [4, 5.0, 96],   { size: 22, pan: 8, p: [14, 0.2, 72], wideView: { from: [-34, 34, 42], to: [34, 34, 42], look: [0, 5, 92], lookTo: [0, 5, 92] } });
  O('ostrvo',   58, 9.2, 58,     [36, 13.5, 42],     [58, 3.2, 58],  { size: 10, pan: 4 });
  O('hrid',     72, 10.8, 26,    [54, 9.0, 38],      [72, 3.2, 26],  { size: 8, pan: 3.5, p: [72, 9.05, 26] });
  O('galeb',   -54, 5.2, 26,     [-48, 5.4, 24],     [-54, 3.8, 26], { size: 2.2, p: [-55.2, 2.7, 26] });
  O('delfin',   -8, 3.4, 58,     [-10.8, 5.2, 51.6], [-8.8, 0.5, 58.4], { size: 5, pan: 1.5, p: [-2.2, 0.2, 56.5] });      // (from above: they circle, and head on they were no dolphins)
  O('rak',      54, 2.4, 22,     [52.1, 2.0, 24.5],  [54, 0.65, 22], { size: 1.5, pan: 0.9, p: [55.2, 0.5, 22.9] });
  O('skoljka',  38, 2.1, 21.5,   [37.0, 1.9, 23.8],  [38, 0.3, 21.5], { size: 1.5, pan: 0.9, p: [39.7, 0.3, 21.9] });
  O('hobotnica',64, 2.4, 32,     [61.8, 2.3, 34.6],  [64, 0.45, 32], { size: 2.0, pan: 1.0, p: [65.2, 0.4, 33.1] });
  O('jezic',    58, 2.1, 26,     [56.4, 2.0, 28.3],  [58, 0.25, 26], { size: 1.5, pan: 0.9, p: [59.8, 0.3, 26.5] });
  O('plava',    14, 3.4, 50,     [14, 11.5, 30],     [14, 0.2, 56],  { size: 14, pan: 5 });
  O('meduza',   46, 2.4, 34,     [44.4, 1.5, 36.2],  [46, 0.35, 34], { size: 1.8, pan: 0.9, p: [47.4, 0.2, 34.0] });

  // Zone 2: Neum Beach, Sun & Relaxation (16)
  O('plaza',     2, 4.8, 14,     [18, 11.0, 30],     [-4, 1.5, 13],  { size: 14, pan: 5, wideView: { from: [36, 18, 36], to: [-28, 18, 36], look: [0, 2, 13], lookTo: [0, 2, 13] } });
  O('pijesak',  -6, 2.8, 17,     [-11, 5.8, 24],     [-4, 0.6, 17],  { size: 6 });
  O('sljunak',  22, 3.2, 14.5,   [22, 6.2, 22],      [22, 1.0, 14.5], { size: 5 });
  O('suncobran',-22, 5.4, 10.2,  [-22, 6.4, 18.5],   [-22, 3.4, 10.2], { size: 4, p: [-22, 4.4, 10.6] });
  O('peskir',  -28, 3.0, 16.5,   [-27.4, 4.4, 20.4], [-28, 0.9, 16.4], { size: 2.5, pan: 1.6, p: [-29.4, 1.0, 16.7] });      // (the bird beside it)
  O('lezaljka', -3.5, 3.6, 10.2, [-1.5, 4.8, 16.2],  [-1.8, 1.9, 10.2], { size: 2.8 });
  O('dvorac',   -4, 2.8, 17.5,   [-5.8, 3.2, 21.5],  [-4, 1.0, 17.5], { size: 2.0, pan: 1.5 });
  O('lopatica', -1.8, 2.4, 17.8, [-0.2, 2.8, 20.8],  [-1.8, 0.8, 17.8], { size: 1.4, pan: 1.2, p: [-0.2, neumGroundY(-0.2, 16.8) + 0.1, 16.8] });
  O('dusek',   -16, 2.2, 26,     [-16, 4.4, 31],     [-16, 0.2, 26], { size: 2.5 });
  O('kolut',    -6, 2.2, 25,     [-5.5, 3.8, 29.5],  [-5.5, 0.2, 25.4], { size: 2.0 });
  O('papuce',    7.4, 2.8, 12.2, [7.7, 3.0, 14.4],   [7.4, 1.4, 12.2], { size: 1.4, pan: 1.2, p: [6.3, 1.6, 11.8] });
  O('sesir',   -18.2, 3.6, 10.4, [-16.7, 3.6, 13.2], [-18.2, 2.1, 10.4], { size: 1.5, pan: 1.0, p: [-17.0, neumGroundY(-17.0, 9.8) + 0.1, 9.8] });
  O('suncati', -22, 3.8, 9.8,    [-22, 4.8, 15.4],   [-22, 2.2, 9.8], { size: 3.0 });
  O('spavati',   6.5, 3.0, 14.9, [11.5, 4.2, 17.2],  [8.5, 1.4, 13.6], { size: 2.2, pan: 1.4, p: [6.5, 1.2, 14.9] });      // (these two orbs: beside the parasol, not in it)
  O('citati',  -11, 4.4, 12.6,   [-11, 4.4, 17.6],   [-11, 2.0, 12.6], { size: 2.2, pan: 1.6 });
  O('knjiga',   -9.6, 3.0, 12.0, [-8.5, 3.0, 14.4],  [-9.6, 1.45, 12.0], { size: 1.5, pan: 0.9, p: [-8.4, neumGroundY(-8.4, 11.6) + 0.1, 11.6] });

  // Zone 3: Water Sports, Snorkelling & Lifeguard (10)
  O('roniti',   42, 2.6, 29,     [39.5, 2.5, 34.6],  [43, 0.25, 30], { size: 2.8, pan: 1.4, p: [45.7, 0.3, 26.9] });
  O('maska',    46, 2.6, 22,     [45.6, 2.3, 24.4],  [46, 0.95, 22], { size: 1.4, pan: 0.8, p: [44.9, 0.5, 21.6] });
  O('peraje',   48, 2.6, 22,     [48.3, 2.3, 24.5],  [48, 0.9, 22],  { size: 1.4, pan: 0.8, p: [49.3, 0.5, 21.6] });
  O('spasilac', 28, 7.8, 9.5,    [34, 8.2, 16.5],    [28, 4.6, 9.5], { size: 4.5, p: [28, 6.2, 9.5] });
  O('pojas',    28.9, 5.2, 11.4, [31.2, 5.4, 15.4],  [28.9, 4.2, 10.8], { size: 1.8, pan: 1.4 });
  O('tus',      22, 5.6, 4.5,    [24.5, 5.6, 9.5],   [22, 3.9, 4.5], { size: 2.5, pan: 1.5 });
  O('odbojka',  24, 5.4, 16,     [24, 7.2, 26],      [24, 2.2, 16],  { size: 6, pan: 3.5, p: [24.3, 1.5, 16.6] });      // (beside the net, not under it)
  O('skakati',  22.2, 4.8, 16,   [18.5, 5.2, 21.8],  [22.21, 2.77, 16], { size: 2.5, p: [21.1, 1.5, 16.7], from: [24.3, 4.64, 18.85], to: [24.95, 4.64, 17.95] });
  O('pedolina', 26, 3.2, 32,     [31, 4.8, 37.5],    [26, 0.8, 32],  { size: 3.5 });
  O('vruce',    14.4, 3.6, 12.9, [18.5, 4.4, 16.2],  [16.2, 2.4, 11.4], { size: 2.2, pan: 1.5, p: [14.4, 1.4, 12.9] });

  // Zone 4: Harbour, Pier & Lighthouse (12)
  O('luka',    -68, 6.2, 6,      [-48, 14.0, 28],    [-68, 2.2, 12], { size: 14, pan: 5, wideView: { from: [-34, 22, 36], to: [-66, 22, 42], look: [-68, 2, 12], lookTo: [-68, 2, 12] } });
  O('mol',     -58, 5.6, 36,     [-40, 11.0, 44],    [-58, 2.6, 36], { size: 10, pan: 4, p: [-59.3, 2.6, 36] });      // (off the line people walk along)
  O('jedrilica',-32, 6.8, 46,    [-20, 8.5, 56],     [-32, 3.9, 46], { size: 6, p: [-29.9, 0.3, 45.5], from: [-21.6, 8.6, 36.4], to: [-25.2, 9, 33.4] });       // these three: floating on its left, on its right and behind it, or on its deck
  O('jedro',   -32, 8.8, 46.5,   [-21, 9.2, 53],     [-32, 5.0, 46.5], { size: 5, p: [-32.8, 0.3, 48.7], from: [-23.8, 8.2, 37.7], to: [-26.6, 8.4, 35.7] });      // (from the side where the sail is broad)
  O('jedriti', -33.5, 4.0, 45.1, [-35.6, 3.2, 49.8], [-32.9, 2.1, 45.4], { size: 2.5, p: [-34.4, 0.3, 42.8] });
  O('jahta',   -47, 4.8, 24,     [-36, 6.6, 32],     [-47, 1.4, 24], { size: 6, pan: 3 });
  O('sidro',   -55.4, 5.0, 22,   [-51, 5.2, 24.5],   [-55.4, 3.4, 22], { size: 2.2, pan: 1.4, p: [-56.7, 2.7, 22] });
  O('konopac', -55.2, 4.5, 14,   [-51.2, 4.8, 16.5], [-55.2, 2.9, 14], { size: 1.8, pan: 1.4, p: [-56.75, 2.7, 16] });
  O('bova',    -11, 2.5, 37.6,   [-11, 2.3, 42.2],   [-11, 0.4, 37.6], { size: 3.5, pan: 1.6, p: [-9.2, 0.3, 37.0] });
  O('brod',    -72, 5.8, 18,     [-62, 7.6, 28],     [-72, 1.8, 18], { size: 6, pan: 3, p: [-72, 4, 16.6] });       // on the canopy
  O('kapetan', -71.2, 4.8, 19.6, [-67.4, 2.9, 24.4],   [-71.2, 2.4, 19.6], { size: 2.2, pan: 1.4, p: [-71.8, 1.5, 21.5] });   // on deck, before the captain
  O('svjetionik',-58, 21.4, 62,  [-34, 18.0, 74],    [-58, 11.0, 62], { stage: 2, size: 12, r: 6.5, p: [-58, 17.8, 60.25], pan: 5, wideView: { from: [-24, 24, 86], to: [-76, 22, 86], look: [-58, 10, 62], lookTo: [-40, 6, 30] } });

  // Zone 5: Promenade, Hotel & Seaside Konoba (13)
  O('setaliste', 0, 5.4, -2.5,   [-24, 6.6, -6.4],   [8, 2.8, -1.2], { size: 14, pan: 2, p: [0, 2.7, -0.6] });
  O('hotel',     6, 18.2, -21,   [6, 17.5, 6],       [6, 11.0, -21], { size: 16, pan: 6, wideView: { from: [26, 22, 12], to: [-14, 22, 12], look: [6, 10, -21], lookTo: [6, 10, -21] } });
  O('bazen',     6, 8.4, -11.4,  [16, 11.2, -3.5],   [6, 5.6, -11.4], { size: 7, pan: 3 });
  O('balkon',    6, 12.2, -13.5, [15, 13.0, -4.2],   [6, 10.6, -14.2], { size: 6, pan: 3 });
  O('restoran',-34, 9.6, -6.4,   [-42, 9.6, 10.6],   [-33.6, 4.4, -1.6], { size: 8, pan: 3, p: [-34, 7.3, -6.6] });      // on its tiled roof
  O('sto',     -32.35, 4.9, -4.3,[-37.6, 5.4, -3.6], [-34.1, 3.7, -4.2], { size: 2.5, pan: 0.9, p: [-32.35, 3.2, -4.4] });     // on the floor, between two tables (seen: the free one, no diner and no post before it)
  O('tanjir',  -33.5, 4.9, -1.5, [-34.5, 4.9, -3.4], [-33.25, 3.6, -1.68], { size: 1.5, pan: 0.6, p: [-31.6, 3.2, -1.9] });     // these six: on their own table, or on the floor beside it
  O('casa',    -32.2, 4.9, -1.3, [-31.2, 4.5, 0.6],  [-32.62, 3.66, -1.34], { size: 1.4, pan: 1.0, p: [-32, 3.2, -1.1] });
  O('limunada',-34.2, 5.0, -4.2, [-34.2, 5.4, -0.6], [-34.2, 3.7, -4.2], { size: 1.5, pan: 1.0, p: [-34.7, 3.2, -4.7] });
  O('lubenica',-29.8, 4.9, -1.6, [-27.6, 5.2, 1.4],  [-29.8, 3.65, -1.6], { size: 1.5, pan: 1.0, p: [-29.25, 3.2, -1.95] });
  O('lignje',  -36.5, 4.9, -1.6, [-36.5, 5.3, 1.8],  [-36.5, 3.6, -1.6], { size: 1.5, pan: 1.0, p: [-36.8, 3.2, -1.6] });
  O('salata',  -30.5, 5.0, -4.4, [-28.4, 5.3, -1.2], [-30.5, 3.7, -4.4], { size: 1.5, pan: 1.0, p: [-29.95, 3.2, -4.6] });
  O('razglednica',-16, 5.4, -1.5,[-12.5, 5.4, 2.2],  [-16, 3.9, -1.5], { size: 2.0, p: [-16, 2.8, -0.4], from: [-12.8, 5.4, 2.4], to: [-11.5, 5.4, 0.9] });      // (past the palm)

  // Zone 6: Herzegovinian Hillside & Mediterranean Nature (11)
  O('vila',     -8, 22.8, -48,   [-8, 24.0, -28],    [-8, 15.5, -48], { size: 10, pan: 4 });
  O('palma',    16, 10.6, 2.4,   [24, 10.0, 12.5],   [16, 6.8, 2.4], { size: 5, pan: 2.5, p: [14.2, 2.7, 1.1], r: 7 });      // on the ground beside it, and in its crown
  O('maslina', -36, 15.6, -34,   [-28, 16.0, -22],   [-36, 12.0, -34], { size: 5, pan: 2.5, p: [-36, 11.4, -34] });
  O('smokva',   34, 12.0, -26,   [38.5, 9.4, -14.1], [34, 7.5, -26], { size: 4.5, pan: 2.2, p: [34, 9.6, -26], r: 4 });
  O('cempres',  47.9, 7.5, -26.2, [54, 16.5, -14],   [46, 12.0, -26], { size: 6, pan: 2.5, p: [47.9, 4.9, -26.2] });      // the grass beside it: no bird can sit on its tip
  O('lavanda',  14, 13.8, -35.5, [14, 11.6, -29.4],  [14, 8.7, -35.5], { size: 4, pan: 2.2, p: [13.75, 7.9, -35.66] });
  O('nar',     -25, 14.5, -34,   [-21.8, 10.4, -27], [-25, 8.2, -34], { size: 4, pan: 2.0, p: [-25, 10, -33.6], r: 3.8 });
  O('kaktus',   52, 8.6, -16,    [54.6, 6.4, -10.8], [52, 4.8, -16], { size: 3.5, pan: 1.6, p: [54.5, neumGroundY(54.5, -15.6) + 0.1, -15.6] });
  O('guster',   44, 5.6, -8,     [44, 5.8, -5.0],    [44.2, 4.0, -8],  { size: 1.8, pan: 1.2, p: [45.7, PROM_Y + 1.3, -8] });
  O('ulica',   -18, 8.0, -26,    [-18, 14.5, -10],   [-18, 8.5, -28], { size: 7, pan: 3, p: [-18, 5.4, -26.4] });
  O('sest',      1, 6.8, 2.4,    [-39, 9.2, 13],     [0, 4.4, 2.4],  { size: 10, pan: 2, p: [1, 2.7, 1.9] });

  // ==================== 13. MORE FOR THE WORDS' PICTURES (last of all, so that everything else keeps its place) ====================
  const flat = { noOutline: true, hatch: 0 }, line = { ink: false, hull: true };

  // sljunak: a bed of small round stones, one beside the other (the big ones lie far apart)
  {
    const cx = 15.3, cz = 17.3, bed = (x, z) => neumGroundY(x, z) + 0.12, cols = [['#f1ede3', '#c6bfb0'], ['#b9c0c4', '#8b959b'], ['#d6bd9c', '#a98c67'], ['#fbf8f0', '#cfc8ba'], ['#8f9ba3', '#66727a'], ['#e2d8c4', '#b3a88f'], ['#a48f7a', '#76634f']];
    add(patch(cx, cz, 2.75, 2.2, bed, 3, 24), 'sljunak', '#b9ae9a', new THREE.Matrix4(), { bleed: '#8f8573', noOutline: true, hatch: 0.3, solid: true });
    add(tinted(Array.from({ length: 210 }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 210), x = cx + Math.cos(a) * r * 2.65, z = cz + Math.sin(a) * r * 2.1, k = 0.13 + ((i * 7) % 11) * 0.008; return [placed(PEBBLE, x, bed(x, z) + 0.05, z, [k * 1.25, k * 0.62, k * 0.95], i * 1.3), ...cols[(i * 5 + (i >> 3)) % 7]]; })), 'sljunak', '#ffffff', new THREE.Matrix4(), line);
  }

  // spavati: the sleeper's z z z
  {
    const Z = (x, y, k) => [[0, 0.42, 1, 0], [0, -0.42, 1, 0], [0, 0, 1.16, 0.84]].map(([dx, dy, w, rz]) => [placed(CUBE, x + dx * k, y + dy * k, 0, [w * k * 0.8, 0.17 * k, 0.06], 0, 0, rz), '#3c78b8', '#23507f']);
    add(tinted([...Z(0, 0, 0.2), ...Z(0.27, 0.28, 0.27), ...Z(0.6, 0.66, 0.35)]), 'spavati', '#ffffff', mat4(8.72, 1.82, 12.35, 0.69), line);
  }

  // maslina: olives and slender silvery leaves, all over the crown towards the one who looks
  {
    const l = [], y0 = neumGroundY(-36, -34) + 3.4, n = new THREE.Vector3(), up = V(0, 1, 0), q = new THREE.Quaternion(), look = V(4.6, 2, 8.6).normalize();
    for (let i = 0; i < 150; i++) {
      const h = 1 - (i + 0.5) / 75, a = i * 2.39996, r = Math.sqrt(1 - h * h); n.set(Math.cos(a) * r, h, Math.sin(a) * r); if (n.dot(look) < 0.1) continue;
      const m = new THREE.Matrix4().compose(V(-36 + n.x * 2.38, y0 + n.y * 1.68, -34 + n.z * 2.18), q.setFromUnitVectors(up, n), V(1, 1, 1)), on = (g, x, y, z, s, ry, rx, col, low) => l.push([placed(g, x, y, z, s, ry, rx).applyMatrix4(m), col, low]);
      on(small.LEAF, 0.16, 0.07, 0.05, [0.13, 0.03, 0.46], 1.9 + i, 0.2, '#c3d2b4', '#8fa580'); on(small.LEAF, -0.12, 0.07, -0.08, [0.13, 0.03, 0.44], i - 0.9, 0.15, '#a9bd98', '#758c68');
      if (i % 2) on(BEAD, 0, 0.12, 0.05, [0.12, 0.13, 0.17], i, 0, ...(i % 4 === 1 ? ['#4a3a5c', '#2c2138'] : ['#6f8a34', '#4a611d']));
    }
    add(tinted(l), 'maslina', '#ffffff', new THREE.Matrix4(), line);
  }

  // nar: one of them has burst open and shows its seeds
  {
    const l = [[placed(ROUND, 0, 0, 0.02, [0.86, 0.04, 0.86], 0, Math.PI / 2), '#f6e3b4', '#dcb878']]; for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = 0.74 * Math.sqrt((i + 0.4) / 26); l.push([placed(BEAD, Math.cos(a) * r, Math.sin(a) * r, 0.07, [0.13, 0.12, 0.1]), i % 3 ? '#c2183a' : '#e04a62', '#8a0f26']); }
    const y = neumGroundY(-25, -34) + 2.0, m = mat4(-24.05, y, -32.28, 0.5, -0.25, 0, [0.42, 0.42, 0.42]);
    add(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), 'nar', '#d2343a', m, { bleed: '#961c26', ...line, wall: true }); add(tinted(l), 'nar', '#ffffff', m, flat);
  }

  // tanjir: the fork and the knife beside each plate stay a drawing; limunada: a lemon and half a lemon before the jug
  {
    const ty = PROM_Y + 0.96;
    for (const [tx, tz] of [[-33.5, -1.5], [-32.98, -1.86]]) { add(small.FORK, 'props', '#dfe3e6', mat4(tx - 0.2, ty + 0.007, tz + 0.21, 0.75, 0, 0, [0.045, 0.008, 0.2]), { jitter: 0.003 }); add(small.KNIFE, 'props', '#dfe3e6', mat4(tx + 0.2, ty + 0.007, tz - 0.21, 0.75, 0, 0, [0.035, 0.008, 0.21]), { jitter: 0.003 }); }
    add(things.LEMONS, 'limunada', '#ffffff', mat4(-34.12, ty + 0.004, -3.86, 0.2, 0, 0, [1.15, 1.15, 1.15]), { edge: 40, jitter: 0.004 }); blk(-34.12, ty + 0.06, -3.86, 0.34, 0.12, 0.16, { wall: true });
  }

  // smokva: broad lobed leaves all over the crown towards the one who looks, and one fig cut open
  {
    const l = [], fx = 34, fz = -26, y0 = neumGroundY(fx, fz) + 3.6, n = new THREE.Vector3(), t = new THREE.Vector3(), x = new THREE.Vector3(), look = V(4.5, 1.9, 11.9).normalize();
    for (let i = 0; i < 90; i++) {
      const h = 1 - (i + 0.5) / 45, a = i * 2.39996, r = Math.sqrt(1 - h * h); n.set(Math.cos(a) * r, h, Math.sin(a) * r); if (n.dot(look) < 0.05 || i % 3 === 2) continue;
      t.set(0, -1, 0).addScaledVector(n, n.y).normalize(); if (!(t.lengthSq() > 0.5)) t.set(1, 0, 0); x.crossVectors(n, t);      // (the leaf lies on the crown, its tip hanging down)
      const m = new THREE.Matrix4().makeBasis(x, n, t).setPosition(fx + n.x * 2.84, y0 + n.y * 2.04, fz + n.z * 2.64).multiply(mat4(0, 0, 0, (i % 5 - 2) * 0.25, 0, 0, [0.95, 0.95, 0.95]));
      l.push([things.FIGLEAF.clone().applyMatrix4(m)]);
    }
    add(mergeGeometries(l.map(([g]) => g)), 'smokva', '#ffffff', new THREE.Matrix4(), { edge: 40, jitter: 0.012, inkFade: true });
    add(things.FIGHALF, 'smokva', '#ffffff', mat4(fx + 1.15, y0 - 1.05, fz + 2.72, 0.36, -0.12, 0, [1.05, 1.05, 1.05]), line);
  }

  // ulica: the houses along the lane, each a little higher than the one before
  [['#f3cf8d', '#c99b52', '#3f7f86'], ['#eeb29c', '#c07a62', '#4d7d4a'], ['#b5d2e2', '#7ea3b8', '#a5583a']].forEach(([col, low, shut], i) => {
    const x = -22.85, z = -14.9 - i * 4.15, y = neumGroundY(-18, z) + 0.2, top = y + 4.1 + (i % 2) * 0.7, on = (c, dy, dz, h, w, d = 0.1, bl) => box('ulica', c, x + 2 + d / 2 - 0.03, y + dy, z + dz, d, h, w, { bleed: bl, solid: false });
    box('ulica', col, x, (top + 1.6) / 2, z, 4, top - 1.6, 4.05, { bleed: low });
    add(gableRoof(4.9, 4.5, 1.25), 'ulica', '#c8663e', mat4(x, top, z), { bleed: '#944424', pat: PAT.roof, ps: 1.2, solid: true, wall: false });
    on('#8a5a36', 1.15, -1.05, 2.3, 1.0, 0.12, '#5c3a20'); on('#f6f2e8', 1.5, 0.95, 1.15, 0.95, 0.1, '#cfc8b6'); on('#4f7f9e', 1.5, 0.95, 0.95, 0.72, 0.16, '#2f566f');
    for (const dz of [-1.05, 0.95]) { on('#f6f2e8', 3.05, dz, 1.2, 0.95, 0.1, '#cfc8b6'); on('#4f7f9e', 3.05, dz, 1.0, 0.72, 0.16, '#2f566f'); for (const e of [-1, 1]) on(shut, 3.05, dz + e * 0.68, 1.2, 0.36, 0.14); }
    on('#b8653c', 0.75, 0.95, 0.24, 1.0, 0.34, '#84421f'); for (const dz of [0.65, 0.95, 1.25]) sph('ulica', dz > 0.9 && dz < 1 ? '#f07a90' : '#e04a5c', x + 2.18, y + 1.0, z + dz, 0.17, 0.16, 0.18, { bleed: '#a8283c', noOutline: true });      // (a box of flowers under the window)
  });

  // delfin: a third one in the middle of its leap, and the water that splashes up. src/maps/neum.js moves it
  const leaper = (() => {
    const g = new THREE.Group(), geo = beast('dolphin').clone(), p = geo.attributes.position = geo.attributes.position.clone(); for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + 0.15; p.setY(i, p.getY(i) - 0.17 * z * z); }      // (its back bent)
    const o = { seed: [-9.9, 1.2, 56.6], radius: 5, dur: 2.4, hatch: 0.35 }, m = new THREE.Mesh(paintGeo(geo, o), washMat('delfin')); addHull(m, 1.2); g.add(m); g.rotation.order = 'YXZ'; g.scale.setScalar(1.15); scene.add(g);
    const drops = [[0, 0.02, 0, 0.75, 0.07, 0.5], [0.55, 0.03, 0.2, 0.45, 0.06, 0.3], [-0.6, 0.03, -0.1, 0.5, 0.06, 0.32], ...Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.5, r = 0.55 + (i % 3) * 0.3; return [Math.sin(a) * r, Math.cos(a) * r * 1.15, ((i * 5) % 7 - 3) * 0.08, 0.05 + (i % 4) * 0.018, 0.075 + (i % 4) * 0.02, 0.05]; })];
    const f = new THREE.Mesh(paintGeo(tinted(drops.map(([x, y, z, a, h, d]) => [placed(BEAD, x, y, z, [a, h, d]), '#fbfeff', '#a9d8ea'])), o), washMat('delfin')); addHull(f, 1); scene.add(f);
    const at = (u) => { const k = 2 * u - 1; g.position.set(-8.7 + k * 3.1, -1.15 + 2.75 * (1 - k * k), 56.6); g.rotation.set(k * 0.95, Math.PI / 2, 0); const e = Math.abs(k); f.position.set(-8.7 + Math.sign(k || 1) * 2.75, 0.04, 56.6); f.scale.setScalar(Math.max(0.001, 1.15 * Math.sqrt(e))); };
    at(0.3); return { g, f, at };
  })();

  // the pictures of some words: what else takes its colour along, and from where they are seen
  const set = (id, o) => Object.assign(orbs.find((q) => q.id === id), o), seen = (from, to, look, lookTo) => ({ from, to, look, ...(lookTo && { lookTo }) });
  for (const [id, ...also] of [['plaza', 'pijesak', 'suncobran', 'peskir', 'lezaljka'], ['citati', 'knjiga', 'sesir', 'peskir', 'suncobran'], ['spavati', 'peskir', 'suncobran'], ['suncati', 'lezaljka', 'suncobran'], ['roniti', 'maska', 'peraje'], ['spasilac', 'pojas'], ['odbojka', 'skakati'], ['jedriti', 'jedrilica', 'jedro'], ['restoran', 'sto', 'tanjir', 'casa', 'limunada', 'salata'], ['hotel', 'balkon', 'bazen'], ['sest', 'palma'], ['luka', 'mol', 'jahta', 'brod'], ['mol', 'luka']]) set(id, { also });
  set('luka', { shot: 'wide', wideView: seen([-64, 28, 64], [-68, 26, 60], [-70, 1, 13]) });      // (the basin with its boats, between quay and pier)
  set('mol', { shot: 'wide', wideView: seen([-82, 24, -10], [-80, 22, -6], [-58, 0, 38]) });      // (from the shore out to its end in the sea: a bridge would go on)
  set('jedriti', { shot: 'wide', wideView: seen([-45.5, 6.6, 55.5], [-43.4, 5.6, 54.2], [-32, 3.5, 46]) });
  set('hotel', { shot: 'wide', wideView: seen([36, 24, 20], [32, 23, 22], [6, 8, -20]) });
  set('sest', { shot: 'wide', wideView: seen([-38, 15.5, 39], [-35, 14.5, 40], [2, 3.4, 2.4]) });
  set('cempres', { shot: 'wide', wideView: seen([62, 14, 2], [60, 13.4, 1], [50, 8.8, -25]) });
  set('ulica', { shot: 'wide', wideView: seen([-13.4, 11.4, 0.5], [-14.4, 10.9, -1.5], [-20.2, 6.4, -22]) });      // (over the palms)
  set('svjetionik', { view: seen([-2.8, 24.3, 98.8], [-7.4, 22.5, 96.5], [-58, 10.8, 62]) });
  set('odbojka', { view: seen([20, 7.4, 27.8], [21.5, 6.8, 26.8], [24, 2.0, 16]) });
  set('suncati', { shot: 'wide', wideView: seen([-22.4, 4.2, 18.9], [-22.4, 4.2, 18.4], [-22.2, 2.3, 9.6]) });      // (from the shore: the two on their loungers, the parasol between them)
  set('lezaljka', { view: seen([0.7, 4.3, 13.8], [-0.2, 3.8, 13.1], [-3.4, 1.75, 10.3]) });      // (one of them, whole)
  set('bova', { view: seen([-15.8, 2.6, 41.6], [-15, 2.4, 41], [-8.4, 0.4, 37.2]) });      // (along their line)
  set('delfin', { view: seen([-12, 3.9, 45.8], [-10.8, 3.5, 47.2], [-9.8, 1.1, 57]) });
  set('sljunak', { at: V(15.3, 3.4, 17.3), near: { p: [15.3, 1.3, 17.3], r: 4.8 }, view: seen([14.2, 4.6, 22.6], [15, 3.6, 21.2], [15.3, 0.8, 17.4]) });
  set('maslina', { view: seen([-29.6, 13.8, -23], [-30.6, 12.8, -24.8], [-36, 9.8, -34]) });
  set('razglednica', { view: seen([-13.6, 5.0, 1.5], [-13.2, 4.8, 0.7], [-16, 3.85, -1.5]) });
  set('nar', { view: seen([-20.8, 11.4, -25.8], [-21.6, 10.8, -27], [-25, 8.9, -34]) });
  set('dusek', { view: seen([-16.7, 3.0, 29.3], [-15.7, 2.9, 29.4], [-16, 0.2, 26]) });      // (these two are small: from nearer by)
  set('skoljka', { view: seen([37.0, 1.5, 23.1], [37.7, 1.45, 23.3], [38, 0.28, 21.55]) });
  set('vruce', { view: seen([18.3, 3.5, 14.5], [17.5, 3.4, 15.0], [16.2, 2.55, 11.4]) });
  set('roniti', { view: seen([39.4, 2.5, 33.0], [40.6, 2.4, 33.8], [42.3, 0.1, 29.7]) });
  set('spasilac', { view: seen([31.9, 6.9, 13.6], [31.0, 6.8, 14.2], [28, 5.75, 9.6]) });      // (the man himself, from before him; the tower round him)
  set('limunada', { view: seen([-34.75, 4.5, -2.45], [-34.0, 4.4, -2.4], [-34.18, 3.74, -4.12]) });      // (these three stand on a table: seen from as near as a guest sits)
  set('lignje', { view: seen([-36.95, 4.45, -0.05], [-36.3, 4.35, 0.0], [-36.5, 3.62, -1.6]) });
  set('salata', { view: seen([-29.75, 4.45, -2.75], [-29.2, 4.35, -3.1], [-30.5, 3.7, -4.4]) });
  set('lubenica', { at: V(-30.35, 4.9, -2.0), view: seen([-27.9, 4.7, 0.9], [-28.3, 4.35, 0.2], [-29.75, 3.72, -1.6]) });      // (the bird behind the slices, not on them)

  // Register paint sources for every orb tag & sky/sun
  for (const o of orbs) for (const t of o.tags) tag(t).source = o.focus.clone();
  tag('sky').source = sunPos.clone();
  tag('sun').source = sunPos.clone();

  b.finish(scene);

  return {
    colliders: b.colliders,
    orbs,
    people,
    animals: [],
    neuAnimals,
    leaper,
    clouds,
    smoke: [],
    start: V(0, PROM_Y + 0.85, 3.7),
    fleur: V(-58, 24.8, 62),
    sunPos,
    water: { y: SEA_Y, driftX: 0.12, driftZ: 0.08, clamp: (p) => { p.x = clamp(p.x, -95, 95); p.z = clamp(p.z, 18, 104); } },
    movers: [],
    sailboats,
    lighthouseBeam,
  };
}
