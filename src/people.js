// The people of Mostar, the cat, the dog. All of them stand frozen in the sketch until the
// finale brings the town to life; then they walk, talk, sell, play, ride, paddle, applaud and wave.
import * as THREE from 'three';
import { paintGeo, washMat, addHull, tag, inkMaterial } from './paper.js';
import * as small from './maps/small.js';
import { BEASTS, part } from './beasts.js';
import { nearest } from './rays.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

const TOPS = ['#b8452c', '#3f6f9a', '#4f8068', '#c69a3a', '#8a5a8a', '#e6dccb', '#5d7b8a', '#c9744a'];
const BOTTOMS = ['#4a4a52', '#6a5a44', '#3d5066', '#7a6a58', '#5a4a40'];
const SKINS = ['#e0a37a', '#d99a72', '#e8b48c'], HAIRS = ['#3a2a20', '#5a3a22', '#2a2420', '#8a6a3a'];
// A run cycle in key poses, one leg, u = 0..1 (the other leg is half a cycle behind). Hip: negative swings the
// leg forward; knee: positive folds the heel up. Contact (foot out in front) → down (knee gives) → push-off
// (leg behind) → toe-off, heel kicks up → passing (foot tucked high under) → knee drive → reach for the ground.
// While the foot is on the ground (u 0..STANCE) the leg is solved so the foot stays pinned where it landed;
// in the air it follows the key poses, which start and end exactly on the solved poses.
const STANCE = 0.35, ANKLE = 0.05, Z_LAND = 0.3, Z_OFF = -0.37;
function legIK(z, d) {        // foot z ahead of the hip and d below it → [hip, knee] (thigh and shin 0.42 each)
  const D = Math.min(0.839, Math.hypot(z, d)), A = 0.42;
  return [-(Math.atan2(z, d) + Math.acos(D / (2 * A))), Math.PI - Math.acos(1 - (D * D) / (2 * A * A))];
}
const runHipY = (w) => w < 0.7 ? 0.84 - 0.05 * Math.sin(Math.PI * w / 0.7) : 0.84 + 0.05 * Math.sin(Math.PI * (w - 0.7) / 0.3);      // w: half-cycle; dips as the knee gives, lifts in the air
function plant(z, hipY) {      // the foot hangs 0.06 ahead of the ankle along the shin, so solve again with that offset where the shin ended up
  const d = hipY - ANKLE; let r = legIK(z, d);
  for (let n = 0; n < 2; n++) { const th = r[0] + r[1]; r = legIK(z - 0.06 * Math.cos(th), d - 0.06 * Math.sin(th)); }
  return r;
}
const OFF = plant(Z_OFF, runHipY(0.7)), LAND = plant(Z_LAND, runHipY(0));
// toe-off → heel kicks up → passing (foot tucked high under) → knee drive → reach → land
const SWING = [[STANCE, ...OFF], [0.43, 0.42, 0.5], [0.52, 0.22, 1.15], [0.63, -0.2, 1.6], [0.76, -0.7, 1.4], [0.89, -0.82, 0.75], [1, ...LAND]];      // (the foot lifts and comes through in one arc, with no flick back after toe-off)
function runLeg(u, hipY) {
  if (u < STANCE) return plant(Z_LAND + (Z_OFF - Z_LAND) * (u / STANCE), hipY);
  let i = 0; while (SWING[i + 1][0] < u) i++;
  const s = (u - SWING[i][0]) / (SWING[i + 1][0] - SWING[i][0]), K = (j) => SWING[Math.max(0, Math.min(SWING.length - 1, j))];
  return [1, 2].map((c) => { const p0 = K(i - 1)[c], p1 = K(i)[c], p2 = K(i + 1)[c], p3 = K(i + 2)[c];       // Catmull-Rom: smooth through the keys
    return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s); });
}
// A walker with a dog goes round a long loop: out along his line, a half circle (radius TURN_R) round the
// far end, back along the other side, a half circle round the near end. The dog walks on his left, so he turns right.
const TURN_R = 0.6;
const loopLen = (p) => 2 * p.from.distanceTo(p.to) + 2 * Math.PI * TURN_R;
function loopAt(p, d) {
  const len = p.from.distanceTo(p.to), ux = (p.to.x - p.from.x) / len, uz = (p.to.z - p.from.z) / len, lx = uz, lz = -ux;      // u: along the line; l: his left going out
  // (the loop is shifted to his right, so he goes out along his own line, from where he stands in the sketch, and comes back beside it)
  const A = { x: p.from.x - lx * TURN_R, z: p.from.z - lz * TURN_R }, B = { x: p.to.x - lx * TURN_R, z: p.to.z - lz * TURN_R };
  let x, z, hx, hz;
  if (d < len) { x = A.x + ux * d + lx * TURN_R; z = A.z + uz * d + lz * TURN_R; hx = ux; hz = uz; }
  else if (d < len + Math.PI * TURN_R) { const a = (d - len) / TURN_R; x = B.x + (lx * Math.cos(a) + ux * Math.sin(a)) * TURN_R; z = B.z + (lz * Math.cos(a) + uz * Math.sin(a)) * TURN_R; hx = ux * Math.cos(a) - lx * Math.sin(a); hz = uz * Math.cos(a) - lz * Math.sin(a); }
  else if (d < 2 * len + Math.PI * TURN_R) { const e = d - len - Math.PI * TURN_R; x = B.x - ux * e - lx * TURN_R; z = B.z - uz * e - lz * TURN_R; hx = -ux; hz = -uz; }
  else { const a = (d - 2 * len - Math.PI * TURN_R) / TURN_R; x = A.x + (-lx * Math.cos(a) - ux * Math.sin(a)) * TURN_R; z = A.z + (-lz * Math.cos(a) - uz * Math.sin(a)) * TURN_R; hx = -ux * Math.cos(a) + lx * Math.sin(a); hz = -uz * Math.cos(a) + lz * Math.sin(a); }
  p.root.position.set(x, p.root.position.y, z); p.root.rotation.y = Math.atan2(hx, hz);
}
// The goalkeeper's side-shuffle, in his own frame (x: to his side). Over one step cycle (STEP of travel) the leading foot
// steps out while the other stays planted, then the trailing foot closes in while the leading one stays planted; so a
// planted foot never slides. The cycle runs on the distance travelled, so he steps quicker when he moves quicker and
// stops stepping at each turn; a change of direction blends to the mirrored stance. Leg: 0.77 from hip to ankle (crouched).
const K_STEP = 0.45, K_NARROW = 0.14, K_LEG = 0.772, K_HIP = 0.09;
function keeperShuffle(p, dt) {
  const z = p.root.position.z, dz = z - (p.kPrev ?? z); p.kPrev = z;
  const ry = p.root.rotation.y, dl = (-dz * Math.sin(ry)) / p.root.scale.x;      // the move along his own x (sideways), in his own size
  p.kD = (p.kD || 0) + Math.abs(dl);
  const dir = dl > 1e-5 ? 1 : dl < -1e-5 ? -1 : (p.kDir || 1);
  const e = (x) => x * x * (3 - 2 * x), u = (p.kD / K_STEP) % 1, S = K_STEP, n = K_NARROW;
  let lead, trail, liftL = 0, liftT = 0;
  if (u < 0.5) { trail = n + u * S; lead = n + (S / 2) * e(u / 0.5); liftL = Math.sin(Math.PI * u / 0.5); }
  else { lead = n + S / 2 - (u - 0.5) * S; trail = n + S / 2 - (S / 2) * e((u - 0.5) / 0.5); liftT = Math.sin(Math.PI * (u - 0.5) / 0.5); }
  let feet = [-1, 1].map((sd) => sd === dir ? [sd * lead, liftL] : [sd * trail, liftT]);
  if (dir !== p.kDir) { p.kFrom = p.kFeet; p.kBlend = 0; p.kDir = dir; }
  if (p.kFrom && p.kBlend < 1) { p.kBlend = Math.min(1, p.kBlend + dt / 0.3); const w = e(p.kBlend); feet = feet.map(([x, l], i) => [p.kFrom[i][0] + (x - p.kFrom[i][0]) * w, p.kFrom[i][1] * (1 - w) + l * w]); }
  p.kFeet = feet;
  let planted = 1, low = 9;
  p.legs.forEach((l, i) => {
    const sd = i ? 1 : -1, [fx, lift] = feet[i], th = Math.asin(Math.max(-0.9, Math.min(0.9, (fx - sd * K_HIP) / K_LEG)));
    l.hip.rotation.set(-0.45 - 0.3 * lift, 0, th); l.knee.rotation.x = 0.8 + 0.6 * lift;      // a lifted foot: the knee bends a little more
    if (lift < low) { low = lift; planted = Math.cos(th); }      // (the foot on the ground: the one lifted least)
  });
  p.hips.position.y = 0.068 + K_LEG * planted;      // the hips sit as high as the planted leg reaches
}
const cap = (r, l) =>new THREE.CapsuleGeometry(r, l, 4, 8);
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 12);
// a hijab: close round the head, with a round opening for the whole face (the face points along +z), then falling
// from under the chin onto the top's high collar. Built row by row from the crown down; on the rows that cross the face
// each row stops at the edge of the opening, so the opening is a smooth oval
function hijab() {
  const R = 0.137, M = 56, N = 30, t1 = 2.1, r1 = R * Math.sin(t1), y1 = R * Math.cos(t1);
  const tc = 1.56, tb = 0.7, half = 0.86;      // the opening: centre and half height (angles from the crown), half width
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= M; i++) {
    const t = (i / M) * Math.PI, u = Math.max(0, (t - t1) / (Math.PI - t1)), v = 1 - u;
    // below the head: a soft curve from the sphere in under the jaw (0.09) and out onto the collar (0.11)
    const r = t <= t1 ? R * Math.sin(t) : v * v * r1 + 2 * u * v * 0.09 + u * u * 0.11, y = t <= t1 ? R * Math.cos(t) : v * v * y1 + 2 * u * v * -0.13 + u * u * -0.195;
    // the opening: round over the brow, then open all the way down the front (the chin and the throat stay bare; the turtleneck covers the neck),
    // narrowing a little from the cheeks to the jaw so the sides and back come down to the collar
    const k = (t - tc) / tb, wide = half * R;
    const lw = t < tc ? (k > -1 ? wide * Math.sqrt(1 - k * k) : 0) : wide - (wide - 0.1) * Math.min(1, (t - tc) / (Math.PI - tc)) ** 1.5;
    const w = lw > 0 ? Math.min(Math.PI - 0.05, lw / Math.max(0.05, r)) : 0;
    for (let j = 0; j <= N; j++) {
      const ph = Math.PI / 2 + w + (j / N) * (Math.PI * 2 - 2 * w);
      pos.push(-Math.cos(ph) * r, y, Math.sin(ph) * r); uv.push(j / N, 1 - i / M);
    }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const G = {
  thigh: cap(0.085, 0.26), calf: cap(0.068, 0.26), foot: cap(0.05, 0.12), arm: cap(0.052, 0.5), hand: new THREE.SphereGeometry(0.058, 8, 6),
  head: new THREE.SphereGeometry(0.13, 12, 10), hair: new THREE.SphereGeometry(0.139, 12, 7, 0, Math.PI * 2, 0, 1.75), scarf: hijab(),
  torso: lathe([[0.001, 0], [0.15, 0], [0.155, 0.14], [0.145, 0.28], [0.19, 0.5], [0.2, 0.57], [0.15, 0.64], [0.07, 0.68], [0.06, 0.74], [0.001, 0.74]]),
  skirt: lathe([[0.001, -0.89], [0.31, -0.89], [0.17, 0.02], [0.001, 0.02]]), robe: lathe([[0.001, -0.88], [0.27, -0.88], [0.18, 0.02], [0.001, 0.02]]),   // listed bottom to top, so the surface faces outwards
  coat: lathe([[0.001, -0.68], [0.27, -0.68], [0.22, -0.2], [0.17, 0.04], [0.175, 0.28], [0.215, 0.52], [0.22, 0.59], [0.16, 0.66], [0.08, 0.72], [0.001, 0.72]]),
  neckScarf: new THREE.TorusGeometry(0.115, 0.042, 7, 14).rotateX(Math.PI / 2),
  uarm: cap(0.052, 0.2), farm: cap(0.048, 0.2),
  fes: new THREE.CylinderGeometry(0.085, 0.1, 0.13, 10), cap: new THREE.SphereGeometry(0.137, 10, 5, 0, Math.PI * 2, 0, 1.1), bloom: new THREE.IcosahedronGeometry(0.07, 0),
  catBody: new THREE.SphereGeometry(1, 12, 10),
  box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2), rod: new THREE.CylinderGeometry(1, 1, 1, 6), seat: new THREE.CylinderGeometry(1, 0.95, 1, 12), ball: new THREE.IcosahedronGeometry(1, 1),
  wheel: new THREE.TorusGeometry(0.34, 0.03, 6, 20).rotateY(Math.PI / 2), cone: new THREE.ConeGeometry(0.05, 0.17, 8), tube: cap(0.2, 2.5).rotateX(Math.PI / 2), tubeX: cap(0.2, 0.8).rotateZ(Math.PI / 2),
};
// a coffee cup standing on y = 0, open, a handle on its right side (-x): he holds it from the other side, so that nothing hides it
const CUP = lathe([[0.001, 0], [0.036, 0], [0.04, 0.008], [0.056, 0.05], [0.064, 0.106], [0.067, 0.116], [0.06, 0.116], [0.056, 0.1], [0.05, 0.088], [0.001, 0.088]]), CUPEAR = new THREE.TorusGeometry(0.031, 0.0095, 6, 12, 4.0).rotateZ(Math.PI - 2.0);
const CANGRIP = new THREE.TorusGeometry(0.095, 0.013, 5, 12, Math.PI).rotateY(Math.PI / 2), BASKET = lathe([[0.001, -0.5], [0.55, -0.5], [0.85, -0.2], [1, 0.3], [1.02, 0.5], [0.95, 0.5], [0.001, 0.3]]), RIM = new THREE.TorusGeometry(1, 0.05, 5, 16).rotateX(Math.PI / 2), POT = lathe([[0.001, 0], [0.075, 0], [0.112, 0.07], [0.105, 0.13], [0.07, 0.185], [0.085, 0.22], [0.07, 0.22], [0.055, 0.18], [0.001, 0.1]]);
const SACK = small.hose([[0, 0, -0.27, 0.1], [0, 0.015, -0.14, 0.145], [0, 0, 0.06, 0.15], [0, -0.02, 0.2, 0.1], [0, -0.03, 0.27, 0.035], [0, -0.03, 0.33, 0.065]], { n: 10, m: 2, high: 0.86 });
// a stick between two points, as a part to be welded
const bar = (a, b, r, col, bleed) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return { geo: G.rod, col, bleed, m: new THREE.Matrix4().compose(A.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l)), new THREE.Vector3(r, l, r)) }; };
// who sits needs something to sit on: a stool where the town has no chair for them, or the ground (a blanket, the grass, the rim of a wall)
const STOOL = ['blDraw', 'blDrum', 'bihPotter', 'jajFish', 'neuLifeguard', 'trvTailor', 'trvWriter', 'tuzAccordion', 'visAuthor'], GROUND = ['neuRead', 'jajGuitar', 'jajSing', 'sarRimSit'];
const BLOCK = new THREE.MeshBasicMaterial();
const UPY = new THREE.Vector3(0, 1, 0);
const k = (rate, dt) => 1 - Math.exp(-rate * dt);
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// ---- hands that hold what they hold ----
const rP = new THREE.Vector3(), rD = new THREE.Vector3(), rW = new THREE.Vector3(), rN = new THREE.Vector3(), rH = new THREE.Vector3(), rU = new THREE.Vector3(), rX = new THREE.Vector3(1, 0, 0), rM = new THREE.Matrix4(), rO = new THREE.Matrix4(), rQ = new THREE.Quaternion();
// an arm bends so that its hand comes to a point of the chest's own space (as far as it reaches, 0.56 m from the shoulder); out: how far its elbow is held off the body (0: it hangs straight down)
function reach(a, x, y, z, out = 0.5) {
  rD.set(x - a.s * 0.2, y - 0.56, z); const l = Math.min(Math.max(rD.length(), 0.08), 0.565), bend = Math.PI - Math.acos((0.27 * 0.27 + 0.3 * 0.3 - l * l) / (2 * 0.27 * 0.3)); rD.normalize();
  rH.set(0, -0.27 - 0.3 * Math.cos(bend), 0.3 * Math.sin(bend)).normalize();      // where the hand is when only the elbow bends; that plane is laid on the one through the shoulder, the point and the elbow's side
  rW.set(a.s * out, -1, -0.25); rW.addScaledVector(rD, -rW.dot(rD)).normalize(); rN.crossVectors(rD, rW);
  a.sh.quaternion.setFromRotationMatrix(rM.makeBasis(rN, rD, rW).multiply(rO.makeBasis(rX, rH, rU.set(0, -rH.z, rH.y)).transpose())); a.el.rotation.x = -bend;
}
// the same for a point of a thing (a group that belongs to the chest, the head or the whole figure), wherever it has got to
function hold(p, i, thing, x, y, z, out) {
  let g = thing; for (rP.set(x, y, z); g !== p.torso && g !== p.root; g = g.parent) rP.multiply(g.scale).applyQuaternion(g.quaternion).add(g.position);
  if (g === p.root) rP.sub(p.hips.position).applyQuaternion(rQ.copy(p.torso.quaternion).invert());
  reach(p.arms[i], rP.x, rP.y, rP.z, out);
}
const aim = (g, x, y, z) => g.quaternion.setFromUnitVectors(UPY, rD.set(x, y, z).normalize());      // a long thing, made along its own y, points that way

export function createPeople(scene, world, R) {
  const pick = (a) => a[Math.floor(R() * a.length)], list = [], mats = {};
  const matOf = (t) => mats[t] ||= washMat(t);
  const timing = (tagName, pos, first, paintAt) => {      // first: coloured at once with the ones at the orb, wherever it is; paintAt: at that moment
    const src = tag(tagName).source, d = first ? 0 : src ? pos.distanceTo(src) : 0;
    tag(tagName).subs.push({ box: new THREE.Box3().setFromCenterAndSize(pos.clone().setY(pos.y + 1), new THREE.Vector3(1, 2, 1)), ranges: [], hranges: [] });
    const tm = paintAt !== undefined ? { delay: paintAt, dur: 2.2 } : d < 5 ? { delay: 0, dur: 3.2 } : { delay: 2.6 + Math.min(d, 150) / 150 * 2.5, dur: 2.2 };
    const T = tag(tagName); T.end = Math.max(T.end || 0, tm.delay + tm.dur); return tm;
  };
  const block = (x, y, z, w, h, d, data) => {
    const c = new THREE.Mesh(G.box, BLOCK); c.matrixAutoUpdate = false; c.matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
    c.matrixWorld.copy(c.matrix); c.userData = data; world.colliders.push(c); return c;
  };
  // a painter for one figure: every part shares the figure's place and moment in the colouring wave
  const painter = (tagName, pos, radius = 2.6, first, paintAt) => {
    const tm = timing(tagName, pos, first, paintAt), seed = [pos.x, pos.y + Math.min(1.2, radius / 2), pos.z], bake = (geo, col, bleed) => paintGeo(geo, { col, bleed: bleed ?? col, seed, radius, delay: tm.delay, dur: tm.dur, hatch: 0.5 });
    const P = (geo, col, parent, x, y, z, bleed, otherTag) => {
      const m = new THREE.Mesh(bake(geo, col, bleed), matOf(otherTag || tagName));
      m.position.set(x, y, z); addHull(m, 1.3); parent.add(m); return m;
    };
    // many parts that do not move against each other, as one piece: { geo, col, bleed, m: where it is and how it is turned } (src/beasts.js)
    P.weld = (parent, ...parts) => P.weldAs(tagName, parent, ...parts);
    P.weldAs = (t, parent, ...parts) => {
      const m = new THREE.Mesh(mergeGeometries(parts.flat(9).filter(Boolean).map((q) => { const g = bake(q.geo, q.col, q.bleed); return q.m ? g.applyMatrix4(q.m) : g; })), matOf(t));
      addHull(m, 1.3); parent.add(m); return m;
    };
    return P;
  };
  // the ground below a spot (what one stands on: no person, no animal), and whether the way there is free at the height of the knees
  const ray = new THREE.Raycaster(), rayD = new THREE.Vector3(), rayO = new THREE.Vector3(), thing = (c) => !c.userData.person;
  const groundAt = (x, y, z, up = 1.2, deep = 2.4) => { ray.set(rayO.set(x, y + up, z), rayD.set(0, -1, 0)); ray.far = up + deep; const h = nearest(ray, world.colliders, thing); return h ? h.point.y : null; };
  const freeWay = (a, b, h) => { rayD.subVectors(b, a); const len = rayD.length(); if (len < 0.01) return true; ray.set(rayO.copy(a).setY(a.y + h), rayD.divideScalar(len)); ray.far = len; return !nearest(ray, world.colliders, thing); };
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // a thin rod between two points
  const rod = (P, parent, a, b, r, col) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = P(G.rod, col, parent, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    m.scale.set(r, d.length(), r); m.quaternion.setFromUnitVectors(UPY, d.normalize()); return m;
  };

  function person(o) {
    const pos = new THREE.Vector3(o.x, o.y, o.z), sc = o.sc || 1, P = painter(o.tag, pos, undefined, o.first, o.paintAt);
    const root = new THREE.Group(); root.position.copy(pos); root.rotation.y = o.ry || 0; root.scale.setScalar(1.05 * sc); scene.add(root);
    const skin = pick(SKINS), top0 = o.robe ? '#e9e2d0' : pick(TOPS), top = o.trunks ? skin : o.top || (o.kind === 'girl' ? '#e0567f' : top0), bottom0 = pick(BOTTOMS), bottom = o.trunks ? skin : (o.bottom || bottom0), gown = (o.robe || o.woman) && !o.sport;      // sport: dressed to run and kick (no skirt)
    const hips = grp(root, 0, 0.92, 0), legs = [];
    if (o.robe) P(G.robe, '#6a5a4a', hips, 0, 0, 0, '#4f4236');
    const seated = ['sit', 'swing', 'drink', 'argue', 'read', 'sled', 'sarHammer', 'sarTalk', 'sarDriver', 'sarReadBench', 'sarRimSit', 'jahSledRide', 'jajFish', 'jajGuitar', 'jajSing', 'jajWarmSit', 'trvTailor', 'trvWriter', 'neuRead', 'neuLifeguard', 'neuSailor', 'neuDine', 'blDrum', 'blListen', 'blDraw', 'tuzPiano', 'tuzAccordion', 'bihPotter', 'bihTambura', 'visAuthor', 'visRower'].includes(o.kind), winterTrousers = o.kind?.startsWith('jah') || o.kind?.startsWith('neu') || o.kind?.startsWith('bl') || o.kind?.startsWith('tuz') || o.kind?.startsWith('vis') || o.kind?.startsWith('tre') || o.kind?.startsWith('liv'), skirtC = o.woman && !o.robe && !o.sport && !winterTrousers && o.kind !== 'girl' && !o.coatTag && !o.topTag ? pick(TOPS) : null;
    if (skirtC && !seated) { const sk = P(G.skirt, skirtC, hips, 0, 0, 0); if (sc < 1) sk.scale.y = 0.45; }       // a child's skirt is short, so her legs show
    const legC = skirtC && seated ? skirtC : bottom;                                                                  // a seated woman's skirt lies over her legs
    if ((!gown || seated || winterTrousers || (skirtC && sc < 1) || o.coatTag || o.topTag) && o.kind !== 'girl' && o.kind !== 'raft' && o.kind !== 'sarNana') for (const s of [-1, 1]) {
      const hip = grp(hips, s * 0.09, 0, 0); P(G.thigh, legC, hip, 0, -0.2, 0);
      const knee = grp(hip, 0, -0.42, 0); P(G.calf, (skirtC && seated) || o.sport ? skin : bottom, knee, 0, -0.2, 0);      // (shorts: bare calves)
      const f = P(G.foot, o.trunks ? skin : '#3a322c', knee, 0, -0.42, 0.06); f.rotation.x = Math.PI / 2; f.visible = o.kind !== 'jahSkater';      // (his skates are drawn further down)
      legs.push({ hip, knee, foot: f });
    }
    const torso = grp(hips, 0, 0, 0);
    const coatP = o.coatTag ? painter(o.coatTag, pos, undefined, o.coatFirst, o.coatAt) : null;
    const topP = o.topTag ? painter(o.topTag, pos, undefined, o.topFirst, o.topAt) : null;
    if (coatP) { const ct = coatP(G.coat, o.coatCol || '#7a3c34', torso, 0, 0, 0, o.coatBleed || '#592922'); ct.scale.z = 0.78; }
    else if (topP) { const body = topP(G.torso, o.topCol || top, torso, 0, 0, 0, o.topBleed || o.topCol || top); body.scale.set(o.padded ? 1.14 : 1.04, 1, o.padded ? 0.92 : 0.76); }
    else { const body = P(G.torso, top, torso, 0, 0, 0); body.scale.z = 0.72; }
    if (o.neckScarfTag) {
      const SP = painter(o.neckScarfTag, pos, undefined, o.neckScarfFirst, o.neckScarfAt);
      const scC = o.neckScarfCol || '#b8452c', scB = o.neckScarfBleed || '#8a3020';
      SP(G.neckScarf, scC, torso, 0, 0.69, 0.01, scB);
      const tail = SP(G.box, scC, torso, 0.05, 0.48, 0.145, scB); tail.scale.set(0.09, 0.34, 0.035); tail.rotation.z = -0.08;
    }
    if (o.trunks) { const tr = P(G.catBody, '#c0392b', hips, 0, -0.06, 0, '#8f2a20'); tr.scale.set(0.19, 0.17, 0.15); }      // swimming trunks
    const head = grp(torso, 0, 0.85, 0.01); P(G.head, skin, head, 0, 0, 0);
    if (sc < 1) head.scale.setScalar(1.25);                       // children: a bigger head
    const useScarf = o.scarfChoice !== undefined ? o.scarfChoice === 'yes' : (o.woman && (o.scarf || R() < 0.5) && o.kind !== 'girl' && sc >= 1);
    if (o.fes) {      // (a fes is known by its black tassel: from the middle of its top over the edge and down the side, where the one who looks at his face sees it)
      const FP = painter('fes', pos, undefined, false, o.fesAt); FP(G.fes, '#b3312c', head, 0, 0.15, 0, '#8f2420');
      FP.weld(head, part(G.ball, '#26211e', 0, 0.227, 0, 0.013), bar([0, 0.221, 0], [0.066, 0.221, 0.066], 0.0045, '#26211e'), bar([0.066, 0.221, 0.066], [0.086, 0.158, 0.086], 0.0045, '#26211e'), part(G.cone, '#26211e', 0.086, 0.1275, 0.086, 0.38));
    } else if (o.robe) P(G.cap, '#f3efe6', head, 0, 0.02, 0);
    else if (o.helmetTag) {
      const HP = painter(o.helmetTag, pos, undefined, false, o.helmetAt);
      const hm = HP(G.cap, o.helmetCol || '#2b5ea8', head, 0, 0.025, -0.005, o.helmetBleed || '#1d4078'); hm.scale.set(1.16, 1.15, 1.16);
    } else if (o.hatTag || o.beanie) {
      const BP = o.hatTag ? painter(o.hatTag, pos, undefined, false, o.hatAt) : P;
      const hc = o.hatCol || '#b84434', hb = o.hatBleed || '#8c2e22';
      const bn = BP(G.cap, hc, head, 0, 0.04, 0, hb); bn.scale.set(1.08, 1.25, 1.08);
      BP(G.ball, '#f3efe6', head, 0, 0.18, 0, '#d8d2c4').scale.setScalar(0.05);
    } else if (o.sunHatTag || o.sunHat) {
      const SHP = o.sunHatTag ? painter(o.sunHatTag, pos, undefined, false, o.sunHatAt) : P;
      const brim = SHP(G.disc, o.sunHatCol || '#e4c788', head, 0, 0.09, 0, '#c2a264'); brim.scale.set(0.32, 0.32, 0.025); brim.rotation.x = Math.PI / 2;
      const crown = SHP(G.fes, o.sunHatCol || '#e4c788', head, 0, 0.16, 0, '#c2a264'); crown.scale.set(1.25, 0.72, 1.25);
      const band = SHP(G.disc, '#c84238', head, 0, 0.115, 0, '#962c24'); band.scale.set(0.165, 0.165, 0.032); band.rotation.x = Math.PI / 2;
    } else if (o.capCap) {
      const CP = painter(o.capTag || o.tag, pos);
      const topC = CP(G.disc, '#f8f6f0', head, 0, 0.14, 0.01, '#d8d2c6'); topC.scale.set(0.17, 0.17, 0.055); topC.rotation.x = Math.PI / 2;
      CP(G.cap, '#1e3554', head, 0, 0.04, 0, '#13243b').scale.set(1.04, 0.85, 1.04);
      const vis = CP(G.box, '#162436', head, 0, 0.06, 0.14); vis.scale.set(0.22, 0.024, 0.12);
      const badge = CP(G.ball, '#e0b83a', head, 0, 0.10, 0.13); badge.scale.setScalar(0.028);
    } else if (o.kind === 'post') { P(G.cap, '#23405e', head, 0, 0.03, 0, '#1a2f45'); const v = P(G.box, '#1a2f45', head, 0, 0.05, 0.13); v.scale.set(0.2, 0.025, 0.11); }
    else if (useScarf) P(G.scarf, o.scarfCol || pick(TOPS), head, 0, 0, 0);
    else {      // (a girl who drew a hijab gets hair instead. One draw either way, so nobody else changes)
      const hc = o.hairCol || pick(HAIRS), h = P(G.hair, hc, head, 0, 0.012, -0.012); h.rotation.x = -0.3;
      if (o.woman) { const long = P(G.head, hc, head, 0, -0.13, -0.075); long.scale.set(1.02, 1.75, 0.62); }      // long hair down the back
      if (o.kind === 'girl') { const fl = P(G.bloom, '#f2c230', head, 0.1, 0.09, 0.06); fl.scale.setScalar(0.7); }
    }
    if (o.gogglesTag) {
      const GP = painter(o.gogglesTag, pos, undefined, false, o.gogglesAt);
      const gg = GP(G.box, o.gogglesCol || '#e07a24', head, 0, 0.03, 0.125, '#a85214'); gg.scale.set(0.18, 0.075, 0.045);
      const st = GP(G.box, '#262a30', head, 0, 0.03, 0.0, '#181a1f'); st.scale.set(0.27, 0.04, 0.25);
    }
    const sleeveP = coatP || topP || P, sleeveC = coatP ? (o.coatCol || '#7a3c34') : topP ? (o.topCol || top) : top;
    const mitP = o.mittensTag ? painter(o.mittensTag, pos, undefined, false, o.mittensAt) : null;
    const arms = [-1, 1].map((s) => { const sh = grp(torso, s * 0.2, 0.56, 0); sleeveP(G.uarm, sleeveC, sh, 0, -0.135, 0); const el = grp(sh, 0, -0.27, 0); sleeveP(G.farm, sleeveC, el, 0, -0.14, 0); const hand = (mitP || P)(G.hand, mitP ? (o.mittensCol || '#c24834') : skin, el, 0, -0.3, 0); if (mitP) hand.scale.setScalar(1.35); return { sh, el, hand, s }; });
    const p = { o, root, hips, torso, head, legs, arms, phase: R() * 6, clap: 0, s: 0, dir: 1, P, sc, y0: o.y };
    const moving = o.kind === 'walk' || o.kind === 'bike' || o.kind === 'keeper' || o.kind === 'swimmer' || o.kind === 'skate' || o.kind === 'sarCarry';
    if (o.kind === 'swimmer') p.block = block(o.x, 0.3, o.z, 1.0, 1.1, 2.3, { wall: true, person: true });
    else if (o.kind !== 'girl' && o.kind !== 'swing' && o.kind !== 'sarNana' && o.kind !== 'sarDriver') p.block = block(o.x, o.y + sc, o.z, 0.8 * sc + (o.kind === 'bike' ? 0.5 : 0), 2 * sc, 0.8 * sc + (o.kind === 'bike' ? 0.5 : 0), { wall: true, person: true });
    if (moving && o.to) { p.from = pos.clone(); p.to = new THREE.Vector3(o.to[0], o.y, o.to[1]); root.rotation.y = Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z); }
    if (moving && o.to && o.dog) { p.loopS = 0; loopAt(p, 0); }
    if (seated || o.kind === 'raft') { hips.position.y = 0.5; for (const l of legs) { l.hip.rotation.x = -1.5; l.knee.rotation.x = o.kind === 'raft' ? 0.55 : 1.45; } }
    if (STOOL.includes(o.kind)) P.weldAs('props', root, part(G.seat, '#9a6c42', 0, 0.385, -0.05, [0.19, 0.05, 0.17], undefined, '#5f3e24'), [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(G.rod, '#7d5633', x * 0.125, 0.18, -0.05 + z * 0.105, [0.018, 0.37, 0.018], [-z * 0.09, 0, x * 0.1], '#4d3320')));
    if (GROUND.includes(o.kind)) { hips.position.y = 0.11; for (const l of legs) { l.hip.rotation.x = -1.45; l.knee.rotation.x = 0.1; } }
    if (o.kind === 'girl') torso.rotation.x = 0.5;
    if (o.kind === 'boy' && !o.kite) for (const [dx, dy, c] of [[0, 0.1, '#e0453a'], [0.07, 0.03, '#f2c230'], [-0.07, 0.04, '#f08fb0'], [0, -0.02, '#5a9148']]) P(G.bloom, c, arms[1].el, dx, -0.41 - dy, 0.02);

    if (o.dog) {       // the dog trots beside him on a leash
      const d = p.dog = grp(root, 0.55, 0, 0.75), P = painter('dog', pos);
      const hd = p.dogHead = grp(d, 0, 0.58, 0.36), jaw = p.dogJaw = grp(hd, 0, -0.07, 0.08), tl = p.dogTail = grp(d, 0, 0.5, -0.33); tl.rotation.x = -0.9; p.barkT = 9;
      p.dogLegs = [[0.09, 0.22], [-0.09, 0.22], [0.09, -0.22], [-0.09, -0.22]].map(([x, z]) => grp(d, x, 0.3, z));
      BEASTS.dog({ body: d, hd, jaw, tl, legs: p.dogLegs, weld: P.weld });
      rod(P, torso, [0.2, 0.08, 0.27], [0.55, -0.34, 1.0], 0.012, '#5a3a22');
      arms[1].sh.rotation.x = -0.5;
    }
    if (o.kind === 'eat') {       // an ice cream cone held up to the mouth
      const P = painter('icecream', pos), e = arms[1].el;
      const w = grp(e, 0, -0.3, 0); w.rotation.set(-1.2, 0, 0.6);      // her wrist, keeping the cone nearly upright, tipped a little towards her mouth
      P(G.cone, '#d9a25a', w, 0, -0.03, 0.02, '#b97f3a').scale.setScalar(1.1);      // (gripped low in her fist, the scoops just above it)
      P(G.ball, '#f08fb0', w, 0, -0.14, 0.02).scale.setScalar(0.075); P(G.ball, '#f6e3b0', w, 0.01, -0.23, 0.02).scale.setScalar(0.062);
    }
    if (o.kind === 'photo' || o.kind === 'blPhoto') {     // a camera held in both hands, lifted to the eye
      p.camera = grp(torso, 0, 0.87, 0.21);
      P.weld(p.camera, part(G.box, '#3a3632', 0, 0, 0, [0.22, 0.14, 0.09], undefined, '#22201e'), part(G.box, '#5d5850', 0.01, 0.082, 0, [0.08, 0.03, 0.06]), part(G.seat, '#6a6a68', 0, 0, 0.075, [0.05, 0.07, 0.05], [Math.PI / 2, 0, 0], '#3d3c3a'), part(G.seat, '#2a2c30', 0, 0, 0.115, [0.04, 0.012, 0.04], [Math.PI / 2, 0, 0]));
    }
    if (o.kind === 'bike') {
      const F = '#b8452c', D = '#3a3632', P = painter('bike', pos);
      p.wheels = [-0.55, 0.55].map((z) => { const w = grp(root, 0, 0.37, z); P(G.wheel, D, w, 0, 0, 0); for (const a of [0, Math.PI / 2]) { const sp = P(G.box, '#8a8a88', w, 0, 0, 0); sp.scale.set(0.012, 0.66, 0.012); sp.rotation.x = a; } return w; });
      for (const [a, b] of [[[0, 0.37, -0.55], [0, 0.9, -0.2]], [[0, 0.9, -0.2], [0, 0.38, 0.02]], [[0, 0.38, 0.02], [0, 0.37, -0.55]], [[0, 0.88, -0.2], [0, 0.95, 0.38]], [[0, 0.38, 0.02], [0, 0.95, 0.38]], [[0, 1.06, 0.36], [0, 0.37, 0.55]]]) rod(P, root, a, b, 0.022, F);
      rod(P, root, [-0.24, 1.07, 0.36], [0.24, 1.07, 0.36], 0.018, D);
      const seat = P(G.box, D, root, 0, 0.95, -0.24); seat.scale.set(0.16, 0.05, 0.3);
      hips.position.set(0, 1.03, -0.24); torso.rotation.x = 0.5; head.rotation.x = -0.4;
      for (const a of arms) { a.sh.rotation.x = -1.05; a.sh.rotation.z = a.s * -0.1; }
    }
    if (o.kind === 'raft') {       // sitting in the kayak (built in world.js) with a double paddle
      const pd = p.paddle = grp(torso, 0, 0.36, 0.38);       // the paddle is coloured with the paddler
      rod(P, pd, [-1.05, 0, 0], [1.05, 0, 0], 0.018, '#3a3632');
      for (const s of [-1, 1]) { const bl = P(G.box, '#e8792e', pd, s * 1.15, 0, 0, '#c85a1e'); bl.scale.set(0.34, 0.2, 0.03); }
    }
    if (o.kind === 'swing') {      // the child's seat hangs from the bar and swings with her
      const pv = p.pivot = new THREE.Group(); pv.position.copy(pos); scene.add(pv); scene.remove(root); pv.add(root); root.position.set(0, -1.88 - 0.36 * sc, 0);
      const P = painter('swing', pos);
      for (const s of [-1, 1]) rod(P, pv, [s * 0.22, 0, 0], [s * 0.22, -1.9, 0], 0.012, '#5a4a40');
      const seat = P(G.box, '#d9453a', pv, 0, -1.9, 0, '#b3352d'); seat.scale.set(0.55, 0.06, 0.24);
      hips.position.y = 0.5; for (const l of legs) { l.hip.rotation.x = -1.5; l.knee.rotation.x = 1.1; }
      for (const a of arms) { a.sh.rotation.set(-2.5, 0, a.s * 0.35); a.el.rotation.x = -0.35; }
    }
    if (o.kind === 'swimmer') { root.rotation.order = 'YXZ'; root.rotation.x = 1.42; a0pose(arms, -2.9, 0.4); }
    if (o.kind === 'fisher') {     // a rod out over the water, a line and a float
      const rodG = p.rod = grp(root, 0, 1.2, 0.3);
      rod(P, rodG, [0, 0, 0], [0, 1.25, 2.3], 0.014, '#6a4a30'); rod(P, rodG, [0, 1.25, 2.3], [0, -1.62, 2.75], 0.004, '#3a3632');
      p.float = P(G.ball, '#d2302c', rodG, 0, -1.62, 2.75); p.float.scale.setScalar(0.06);
      for (const a of arms) { a.sh.rotation.set(-0.8, 0, a.s * -0.25); a.el.rotation.x = -0.75; }
      const hat = P(G.fes, '#c9b48a', head, 0, 0.13, 0, '#a8905a'); hat.scale.set(1.9, 0.5, 1.9);
    }
    if (o.kind === 'drink') {      // a red cup with a pale rim and dark coffee in it. Put down, it stands on the table before him, on its saucer if there is one: as near to him as there is a table under all of it
      const c = p.cup = grp(root, 0, 0, 0), ry = o.ry || 0, top = (x, z) => ((groundAt(o.x + (x * Math.cos(ry) + z * Math.sin(ry)) * 1.05 * sc, o.y, o.z + (z * Math.cos(ry) - x * Math.sin(ry)) * 1.05 * sc) ?? -9) - o.y) / (1.05 * sc);
      painter('coffee', pos).weld(c, part(CUP, '#d23a2a', 0, 0, 0, 1, undefined, '#96241a'), part(CUPEAR, '#d23a2a', -0.066, 0.06, 0, 1, undefined, '#96241a'), part(G.disc, '#fbf6ea', 0, 0.112, 0, [0.0685, 0.0685, 0.012], [Math.PI / 2, 0, 0], '#d9d0bd'), part(G.disc, '#3a2114', 0, 0.114, 0, [0.057, 0.057, 0.012], [Math.PI / 2, 0, 0], '#23130b'));
      const z = [0.44, 0.47, 0.5, 0.53, 0.56, 0.59, 0.62].find((z) => [0, -0.045, 0.045].every((e) => Math.abs(top(0.12, z + e) - 0.72) < 0.25)); p.rest = z ? [0.12, top(0.12, z) + 0.004, z] : [0.12, 0.63, 0.47];
    }
    if (o.kind === 'post') {      // a satchel on a strap, and a letter in the other hand
      const bag = P(G.box, '#7a4a26', hips, -0.25, 0.02, 0.02, '#5a3418'); bag.scale.set(0.1, 0.3, 0.32);
      rod(P, torso, [-0.2, 0.0, 0.05], [0.17, 0.64, 0.06], 0.014, '#5a3418');
      const letter = P(G.box, '#f8f4ea', arms[0].el, 0, -0.34, 0.06, '#e6dfd0'); letter.scale.set(0.02, 0.14, 0.2);
      p.raise = 1; p.lastK = -1;
    }
    // held things that have a word of their own (the hammer, the newspaper, the umbrella...) are coloured by it (toolTag)
    const TP = o.toolTag ? painter(o.toolTag, pos, undefined, false, o.toolAt) : P;
    if (o.kind === 'hammer') {      // a coppersmith: a hammer in his right hand, beating a copper pot on a low anvil
      rod(TP, arms[1].el, [0, -0.3, 0], [0, -0.3, 0.3], 0.016, '#6a4a30');
      const hd = TP(G.box, '#5d6066', arms[1].el, 0, -0.3, 0.32, '#3d4046'); hd.scale.set(0.13, 0.07, 0.08);
      a0pose(arms, -0.7, -1.1); arms[0].el.rotation.x = -0.9;
    }
    if (o.kind === 'sweep' || o.kind === 'rake') {      // a long handle held in both hands, its broom or rake on the ground ahead
      const g = p.tool = grp(root, 0, 0, 0.52);
      rod(TP, g, [0, 1.05, -0.2], [0, 0.04, 0.12], 0.02, '#8a6a44');
      if (o.kind === 'sweep') { const br = TP(G.box, '#c9a35a', g, 0, 0.05, 0.14, '#a07f3a'); br.scale.set(0.42, 0.1, 0.12); }
      else { const hd = TP(G.box, '#6a6e72', g, 0, 0.04, 0.13, '#4a4e52'); hd.scale.set(0.5, 0.03, 0.05); for (let i = -4; i <= 4; i++) rod(TP, g, [i * 0.055, 0.04, 0.13], [i * 0.055, 0.0, 0.2], 0.006, '#6a6e72'); }
      for (const a of arms) { a.sh.rotation.set(-0.85, 0, a.s * -0.12); a.el.rotation.x = -0.5; }
    }
    if (o.kind === 'read') {      // a newspaper held open in front of him
      const np = p.paper = TP(G.box, '#f2eee4', torso, 0, 0.5, 0.38, '#d9d2c2'); np.scale.set(0.5, 0.34, 0.012); np.rotation.x = -0.25;
      for (const a of arms) { a.sh.rotation.set(-1.0, 0, a.s * -0.32); a.el.rotation.x = -0.75; }
    }
    // Jahorina's people: a sledding child, a skier, a woodcutter, someone shovelling snow, a skater
    if (o.kind === 'lie') {      // lying on her back on a sun lounger, hands behind her head (Neum)
      root.rotation.order = 'YXZ'; root.rotation.x = -Math.PI / 2; hips.position.y = 0.92;
      for (const a of arms) { a.sh.rotation.set(-2.7, 0, a.s * 0.5); a.el.rotation.x = -1.9; }
      for (const l of legs) { l.hip.rotation.x = 0; l.knee.rotation.x = 0.05; }
    }
    if (o.kind === 'sled') { const sl = TP(G.box, o.toolCol || '#b8452c', root, 0, 0.3, 0.15, '#8a3020'); sl.scale.set(0.5, 0.08, 1.2); for (const a of arms) { a.sh.rotation.set(-0.5, 0, a.s * -0.2); a.el.rotation.x = -0.4; } }
    if (o.kind === 'ski') {
      for (const s of [-1, 1]) { const sk = TP(G.box, o.toolCol || '#d9453a', root, s * 0.12, 0.03, 0.15, '#a8302a'); sk.scale.set(0.08, 0.03, 1.75); rod(TP, arms[s > 0 ? 1 : 0].el, [0, -0.3, 0], [0, -1.15, -0.25], 0.012, '#3a3e42'); }
      for (const l of legs) { l.hip.rotation.x = -0.35; l.knee.rotation.x = 0.6; } hips.position.y = 0.82; torso.rotation.x = 0.28;
      for (const a of arms) { a.sh.rotation.set(-0.45, 0, a.s * -0.25); a.el.rotation.x = -0.5; }
    }
    if (o.kind === 'chop') {      // an axe held in both hands
      rod(TP, arms[1].el, [0, -0.3, 0], [0, -0.3, 0.6], 0.02, '#8a6a44');
      const hd = TP(G.box, '#6a6e72', arms[1].el, 0, -0.27, 0.62, '#4a4e52'); hd.scale.set(0.04, 0.2, 0.12);
    }
    if (o.kind === 'shovel') {
      const g = p.tool = grp(root, 0, 0, 0.52);
      rod(TP, g, [0, 1.05, -0.2], [0, 0.1, 0.12], 0.02, '#8a6a44');
      const bl = TP(G.box, '#5d7b8a', g, 0, 0.06, 0.2, '#3f5a68'); bl.scale.set(0.32, 0.04, 0.34);
      for (const a of arms) { a.sh.rotation.set(-0.85, 0, a.s * -0.12); a.el.rotation.x = -0.5; }
    }
    if (o.kind === 'umbrella') {      // standing under an open umbrella
      const g = p.tool = grp(root, 0.17, 0, 0.22);
      rod(TP, g, [0, 0.95, 0], [0, 2.12, 0], 0.016, '#3a3632');
      const cn = TP(G.cone, o.toolCol || '#b8452c', g, 0, 2.2, 0, '#8a3020'); cn.scale.set(14, 1.8, 14);      // (G.cone is 0.05 wide, 0.17 tall)
      a0pose(arms, 0, -0.75); arms[1].el.rotation.x = -1.3; arms[1].sh.rotation.z = -0.18;
    }
    if (o.dog) p.dogBlock = block(o.x, o.y + 0.4, o.z, 0.5, 0.8, 0.9, { wall: true, person: true });
    if (o.kind === 'keeper') { for (const l of legs) { l.hip.rotation.x = -0.45; l.knee.rotation.x = 0.8; l.hip.rotation.z = 0; } hips.position.y = 0.84; for (const a of arms) a.sh.rotation.z = a.s * 0.95; }
    if (o.kind === 'cheer') { arms[1].sh.rotation.z = 2.5; }

    // ---- Sarajevo activities (built fresh to Mostar's hand-contact standard) ----
    if (o.kind === 'sarCornSell') {
      const cup = P(G.fes, '#e8e0cf', arms[0].el, 0, -0.31, 0.03, '#cfc6b0'); cup.scale.set(0.45, 0.65, 0.45); cup.rotation.x = Math.PI;
      const KP = painter('kukuruz', pos);
      const corn = KP(G.ball, '#f0be2d', arms[0].el, 0, -0.34, 0.03, '#d49a1a'); corn.scale.set(0.042, 0.025, 0.042);
    }
    if (o.kind === 'sarFeed') {      // what she feeds them with: a cup of corn in one hand, a few kernels on the palm of the other (the corn is coloured by its own word, as the seller's is)
      const KP = painter('kukuruz', pos, undefined, true);
      P.weld(arms[1].el, part(G.fes, '#f2ece0', 0, -0.35, 0.05, [0.62, 0.85, 0.62], [1.05 + Math.PI, 0, 0], '#cfc6b0'));
      KP.weld(arms[1].el, part(G.ball, '#f4c634', 0, -0.325, 0.096, [0.05, 0.026, 0.05], [1.05, 0, 0], '#c8900f'));
      KP.weld(arms[0].el, [[0, 0], [0.03, 0.02], [-0.03, 0.015], [0.005, -0.03]].map(([x, y]) => part(G.bloom, '#f4c634', x, -0.345 + y, 0.045, 0.28, undefined, '#c8900f')));
    }
    if (o.kind === 'sarSweep') {      // a broom in both hands: it swings from its upper end
      const br = p.broom = grp(root, 0, 1.3, 0.2);
      P.weld(br, bar([0, 0.05, 0], [0, -1.2, 0], 0.017, '#8c6a42', '#5d4529'), part(G.seat, '#8c4a2c', 0, -1.17, 0, [0.045, 0.07, 0.045]), part(small.BRISTLES, '#c9a252', 0, -1.3, 0, [0.42, 0.07, 0.24], [Math.PI / 2, 0, 0], '#9c7834'));
    }
    if (o.kind === 'sarHammer') {
      const h = grp(arms[0].el, 0, -0.3, 0);
      rod(P, h, [0, 0, -0.04], [0, 0, 0.24], 0.015, '#7a5432');
      const hd = P(G.box, '#52565c', h, 0, 0, 0.25, '#383b40'); hd.scale.set(0.11, 0.055, 0.065);
    }
    if (o.kind === 'sarCarry') {
      const SP = painter('somun', pos);
      const st = p.somunStack = grp(torso, 0, 0.32, 0.26);
      for (let i = 0; i < 3; i++) {
        const loaf = SP(G.catBody, '#d9a45a', st, (i - 1) * 0.02, i * 0.075, 0, '#b57e38');
        loaf.scale.set(0.15, 0.038, 0.15);
      }
    }
    if (o.kind === 'sarWaiter') {      // the tray on his open hand, level, the pot and a cup on it
      const tr = p.tray = grp(torso, -0.32, 0.62, 0.24);
      P.weld(tr, part(G.seat, '#c48d56', 0, 0, 0, [0.15, 0.016, 0.15], undefined, '#9a6838'), part(G.seat, '#f8f4ea', -0.07, 0.03, 0.04, [0.03, 0.045, 0.03], [Math.PI, 0, 0], '#d2cbb8'));
      if (o.pot) painter('dzezva', pos)(o.pot, '#c97848', tr, 0.03, 0.008, -0.02, '#99522c').scale.setScalar(0.62);      // (the town's own drawing of the pot)
      else painter('dzezva', pos).weld(tr, part(G.fes, '#c97848', 0.02, 0.05, -0.01, [0.45, 0.62, 0.45], undefined, '#99522c'), bar([0.05, 0.07, -0.01], [0.18, 0.1, -0.01], 0.008, '#99522c'));
      P.weld(torso, part(G.torso, '#2b2b31', 0, 0, 0, [1.07, 0.84, 0.79], undefined, '#151518'), part(G.cone, '#f6f1e6', 0, 0.475, 0.145, [1.3, 1.35, 0.12], [0, 0, Math.PI], '#d6cfbf'), [-1, 1].map((s) => part(G.box, '#1b1b1f', s * 0.03, 0.602, 0.13, [0.055, 0.04, 0.022], [0, 0, s * 0.4], '#0c0c0e')));      // (a waiter's black waistcoat over his white shirt, and his bow tie)
      if (o.loop) p.loopPts = o.loop.map(([x, z]) => new THREE.Vector3(x, o.y, z));
    }
    if (o.kind === 'sarChestnutSell') {
      const sp = grp(arms[0].el, 0, -0.3, 0);
      rod(P, sp, [0, 0, -0.02], [0, 0, 0.32], 0.014, '#7a5634');
      const cn = P(G.cone, '#d9c8a6', arms[1].el, 0, -0.32, 0.02, '#b8a580'); cn.scale.setScalar(0.9); cn.rotation.x = Math.PI;
      const KP = painter('kesteni', pos);
      const nuts = KP(G.ball, '#5c3422', arms[1].el, 0, -0.37, 0.02, '#3d2014'); nuts.scale.set(0.045, 0.032, 0.045);
    }
    if (o.kind === 'sarBuy') {
      const cn = P(G.cone, '#d9c8a6', arms[1].el, 0, -0.32, 0.02, '#b8a580'); cn.scale.setScalar(0.85); cn.rotation.x = Math.PI;
      const KP = painter('kesteni', pos);
      const nuts = KP(G.ball, '#5c3422', arms[1].el, 0, -0.37, 0.02, '#3d2014'); nuts.scale.set(0.04, 0.028, 0.04);
      const coin = P(G.disc, '#e0b84a', arms[0].el, 0, -0.31, 0.03, '#b58d28'); coin.scale.set(0.034, 0.034, 0.008);
    }
    if (o.kind === 'sarUmbrellaWait') {
      // closed umbrella hanging cleanly from her bent right hand/wrist; coloured ONLY by 'kisobran'
      const UP = painter('kisobran', pos);
      const ug = p.umb = grp(arms[0].el, 0, -0.3, 0.01); ug.rotation.set(1.55, 0, 0);
      if (o.umbrella) UP(o.umbrella, '#2f5878', ug, 0, 0, 0, '#1f3e58');      // (the town's own drawing of one: its crook, its folds, its strap)
      else {
        rod(UP, ug, [0, 0.02, 0], [0, -0.78, 0], 0.013, '#4a382c');
        const furled = UP(G.cone, '#2f5878', ug, 0, -0.44, 0, '#1f3e58'); furled.scale.set(0.95, 3.6, 0.95); furled.rotation.x = Math.PI;
        const hook = UP(G.box, '#4a382c', ug, 0, 0.04, -0.03, '#33261d'); hook.scale.set(0.022, 0.055, 0.075);
      }
    }
    if (o.kind === 'sarReadBench') {
      const NP = painter('novine', pos);
      const pg = p.paper = grp(torso, 0, 0.42, 0.43); pg.rotation.x = -0.32;
      const leftP = NP(G.box, '#f2ece0', pg, -0.11, 0, 0, '#d8d0be'); leftP.scale.set(0.22, 0.30, 0.01); leftP.rotation.y = 0.14;
      const rightP = NP(G.box, '#f2ece0', pg, 0.11, 0, 0, '#d8d0be'); rightP.scale.set(0.22, 0.30, 0.01); rightP.rotation.y = -0.14;
      // a grandfather: his flat cap over the grey hair, a white moustache, his glasses, and his stick leaning on the bench beside him
      P.weld(head, part(G.cap, '#4a5360', 0, 0.036, 0.004, [1.1, 0.8, 1.13], undefined, '#2c333d'), part(G.box, '#3c444f', 0, 0.078, 0.135, [0.17, 0.022, 0.09], [0.25, 0, 0], '#252b33'), part(G.ball, '#ece8e0', 0, -0.052, 0.118, [0.056, 0.018, 0.022], undefined, '#bdb8ae'),
        [-1, 1].map((s) => part(G.disc, '#dfeaf0', s * 0.05, 0.014, 0.121, [0.032, 0.032, 0.006], [0, s * 0.3, 0], '#5d6f7c')), part(G.box, '#2b2b30', 0, 0.02, 0.127, [0.04, 0.01, 0.008]));
      P.weld(root, bar([-0.36, 0, 0.32], [-0.35, 0.88, 0.14], 0.016, '#7a5230', '#4a3018'), bar([-0.35, 0.87, 0.142], [-0.35, 0.94, 0.08], 0.017, '#7a5230', '#4a3018'), bar([-0.35, 0.94, 0.085], [-0.35, 0.9, 0.025], 0.017, '#7a5230', '#4a3018'));
    }
    if (o.kind === 'sarRoast') {
      const tg = grp(arms[0].el, 0, -0.3, 0);
      rod(P, tg, [0, 0, -0.02], [0, 0, 0.28], 0.01, '#585c62');
      const PP = painter('paprike', pos);
      const pep = PP(o.pepper || G.catBody, '#c93828', tg, 0, 0, 0.30, '#962218'); if (o.pepper) pep.rotation.y = Math.PI / 2; else pep.scale.set(0.04, 0.035, 0.09);      // (the town's own drawing of a pepper lies across the tongs)
    }
    if (o.kind === 'sarPick') {
      const AP = painter('jabuka', pos);
      const ap = AP(o.apple || G.ball, '#cf3e2e', arms[0].el, 0, -0.33, 0.01, '#a02b1f'); ap.scale.setScalar(o.apple ? 0.13 : 0.045); if (o.apple) ap.rotation.x = Math.PI;      // (the town's own drawing of an apple, its stalk upwards in her raised hand)
    }
    if (o.kind === 'sarNana') {
      hips.position.y = 0.74; torso.rotation.x = 0.14;
      for (const l of legs) l.hip.visible = false;
      for (const ch of hips.children) if (ch !== torso && !legs.some((l) => l.hip === ch)) ch.visible = false;
    }
    if (o.kind === 'sarPaint') {
      const br = grp(arms[0].el, 0, -0.3, 0); if (o.atEasel) br.rotation.x = 1.35;      // (atEasel, Sarajevo's painter: the brush goes on from her hand to the canvas that stands before her)
      rod(P, br, [0, 0, -0.02], [0, 0, 0.22], 0.008, '#7a5432');
      const tip = P(G.cone, '#d97832', br, 0, 0, 0.24, '#a64d1e'); tip.scale.set(0.25, 0.28, 0.25); tip.rotation.x = Math.PI / 2;
      const pal = P(G.disc, '#c99f6b', arms[1].el, 0, -0.3, 0.02, '#a37b4b');
      if (o.atEasel) {      // (and the palette lies on her hand, its dabs of paint upwards)
        pal.scale.set(0.14, 0.105, 0.012);
        P.weld(arms[1].el, [['#d8382c', -0.085, -0.3], ['#f2c230', -0.05, -0.36], ['#3f86c8', 0.01, -0.375], ['#4f9a42', 0.065, -0.35], ['#fbf7ee', 0.09, -0.29]].map(([c, x, y]) => part(G.ball, c, x, y, 0.03, [0.024, 0.024, 0.011])));
      } else { pal.scale.set(0.11, 0.085, 0.014); pal.rotation.x = Math.PI / 2; }
    }
    if (o.kind === 'sarDriver') {
      p.isTramDriver = true;
    }
    // ---- Jajce spring activities ----
    if (o.kind === 'jajBinoc') {      // the glasses at her eyes, a hand on either side
      p.glasses = grp(head, 0, 0.02, 0.135);
      if (o.glass) painter('dvogled', pos).weld(p.glasses, { geo: o.glass, col: '#ffffff' });      // (the town's own drawing of field glasses)
      else painter('dvogled', pos).weld(p.glasses, [-0.045, 0.045].flatMap((x) => [part(G.seat, '#33363b', x, 0, 0.05, [0.03, 0.1, 0.03], [Math.PI / 2, 0, 0], '#222428'), part(G.seat, '#3f434a', x * 1.1, 0, 0.125, [0.04, 0.07, 0.04], [Math.PI / 2, 0, 0], '#222428')]), part(G.box, '#4a4e54', 0, 0, 0.06, [0.07, 0.028, 0.045], undefined, '#2f3236'));
    }
    if (o.kind === 'jajHiker') {
      const RP = painter('ruksak', pos);
      if (o.pack) RP.weld(torso, { geo: o.pack, col: '#ffffff' });      // (the town's own drawing of a rucksack)
      else {
        const pack = RP(G.box, '#c95b32', torso, 0, 0.30, -0.22, '#994020');
        pack.scale.set(0.32, 0.44, 0.20);
        const flap = RP(G.box, '#e07a42', torso, 0, 0.49, -0.22, '#b05526');
        flap.scale.set(0.34, 0.10, 0.22);
        const pocket = RP(G.box, '#a84422', torso, 0, 0.20, -0.33, '#7d2f16');
        pocket.scale.set(0.22, 0.18, 0.06);
      }
    }
    if (o.kind === 'jajMiller') {      // a white cap and a white apron, dusty with flour, and a full sack on his shoulder, tied at the neck
      const W = '#f7f3e8', D = '#cfc6b2'; P.weld(head, part(G.cap, W, 0, 0.045, 0, [1.1, 0.95, 1.1], undefined, D), part(G.seat, W, 0, 0.165, 0, [0.155, 0.075, 0.155], undefined, D));
      P.weld(torso, part(G.box, W, 0, 0.33, 0.15, [0.22, 0.3, 0.02], [0.03, 0, 0], D), part(G.box, W, 0, 0.17, 0.125, [0.34, 0.05, 0.03], undefined, D), [-1, 1].map((s) => bar([s * 0.1, 0.47, 0.15], [s * 0.1, 0.64, 0.07], 0.012, W, D)));
      P.weld(hips, part(G.box, W, 0, -0.1, 0.125, [0.34, 0.5, 0.022], [-0.05, 0, 0], D));
      p.sack = grp(torso, -0.27, 0.745, -0.05); painter('vreca', pos).weld(p.sack, { geo: SACK, col: '#cfab72', bleed: '#97733f' }, part(RIM, '#8c5a32', 0, -0.03, 0.265, 0.045, [Math.PI / 2, 0, 0]));
    }
    if (o.kind === 'jajFish') {      // a rod held in both hands, out over the water, a line and a float on it
      const UP = painter('udica', pos), rodG = p.rodG = grp(torso, -0.04, 0.38, 0.5);
      UP.weld(rodG, bar([0, -0.17, -0.34], [0, 0.95, 1.9], 0.016, '#7d5a34', '#4f361c'), bar([0, 0.95, 1.9], [0, -1.28, 2.02], 0.007, '#5d6b72'), part(G.ball, '#d94232', 0, -1.24, 2.02, [0.055, 0.09, 0.055], undefined, '#a82c20'));
    }
    if (o.kind === 'jajGarden') {      // a watering can, held by the handle on top; out of its rose the water falls
      const WP = painter('zalijevati', pos), cn = p.can = grp(torso, -0.17, 0.3, 0.4), up = new THREE.Vector3(0, 0.21, 0.26).normalize();
      WP.weld(cn, part(G.seat, '#4f8a68', 0, -0.19, 0.02, [0.11, 0.2, 0.11], [Math.PI, 0, 0], '#38694c'), [-0.095, -0.28].map((y) => part(RIM, '#3b6e52', 0, y, 0.02, 0.11, undefined, '#274c38')), part(CANGRIP, '#3b6e52', 0, -0.1, 0.02, 1, undefined, '#274c38'), bar([0, -0.24, 0.1], [0, -0.03, 0.36], 0.019, '#4f8a68', '#38694c'), { geo: G.cone, col: '#c9a648', bleed: '#9c7c2c', m: new THREE.Matrix4().compose(new THREE.Vector3(0, -0.015, 0.378), new THREE.Quaternion().setFromUnitVectors(UPY, up.negate()), new THREE.Vector3(1.1, 0.5, 1.1)) });
      for (let i = 0; i < 3; i++) R();      // (as many throws of the dice as the woman took who used to stand here: whoever comes after him keeps his clothes)
      p.drops = Array.from({ length: 7 }, (_, i) => { const d = WP(G.ball, i % 2 ? '#8fd0ee' : '#5fb4e4', root, 0, 0, 0, '#3f8fc4'); d.scale.set(0.014, 0.026, 0.014); return d; });
    }
    if (o.kind === 'jajGuitar') {
      const GP = painter('gitara', pos);
      const gg = p.guitar = grp(torso, 0.08, 0.25, 0.15);
      gg.rotation.set(0.08, 0.15, -0.32);
      const gi = grp(gg, -0.02, 0.015, 0), on = (geo, col, x, y, z, w, h, d, bleed) => GP(geo, col, gi, x, y, z, bleed).scale.set(w, h, d); gi.rotation.z = -1.33;      // (its neck goes up in here, and lies across him)
      on(small.GUITAR, '#cf8840', 0, 0, 0, 0.36, 0.46, 0.075, '#965820'); on(G.disc, '#3a2416', 0, 0.05, 0.036, 0.05, 0.05, 0.008, '#22140c'); on(G.box, '#5e3a20', 0, -0.11, 0.042, 0.13, 0.024, 0.014, '#3c2412');
      on(G.box, '#5e3a20', 0, 0.38, 0.034, 0.044, 0.42, 0.022, '#3c2412'); on(G.box, '#5e3a20', 0, 0.635, 0.028, 0.064, 0.1, 0.02, '#3c2412'); for (const x of [-0.012, 0, 0.012]) on(G.box, '#f3ead6', x, 0.24, 0.05, 0.003, 0.7, 0.003, '#cbbd9c');
    }
    // ---- Jahorina winter figures (all brand-new jah* kinds) ----
    if (o.kind === 'jahThrow') {
      const GP = painter('grudva', pos);
      const sb = p.snowball = GP(G.ball, '#f4f8fc', arms[0].el, 0, -0.32, 0.03, '#c8d6e6'); sb.scale.setScalar(0.068);
    }
    if (o.kind === 'jahChop') {
      const ax = p.axe = grp(torso, 0, 0.2, 0.25);
      painter('sjekira', pos).weld(ax, bar([0, 0, -0.06], [0, 0, 0.56], 0.018, '#7a5434', '#4e351f'), { geo: small.AXE, col: '#6b7680', bleed: '#363c42', m: new THREE.Matrix4().compose(new THREE.Vector3(0, -0.065, 0.5), new THREE.Quaternion(0.5, 0.5, 0.5, 0.5), new THREE.Vector3(0.2, 0.17, 0.035)) });      // (its edge goes ahead when he strikes)
    }
    if (o.kind === 'jahShovel') {      // both hands on the shaft: one at its end, one further down
      p.shovel = grp(root, 0, 0, 0);
      painter('lopata', pos).weld(p.shovel, bar([0, 1.28, 0.2], [0, 0.08, 0.84], 0.018, '#7a5434', '#4e351f'), bar([-0.07, 1.29, 0.195], [0.07, 1.29, 0.195], 0.018, '#7a5434'), part(G.box, '#b84834', 0, 0.075, 0.95, [0.38, 0.03, 0.3], [0.2, 0, 0], '#8a3222'), part(G.box, '#b84834', 0, 0.115, 0.81, [0.38, 0.1, 0.03], [0.2, 0, 0], '#8a3222'));
    }
    if (o.kind === 'jahSledRide') {
      const KP = painter(o.sledTag || 'sanke', pos);
      const sl = grp(root, 0, 0.05, 0.05);
      for (const s of [-0.19, 0.19]) {
        const run = KP(G.box, '#7a5230', sl, s, 0.05, 0, '#54361e'); run.scale.set(0.035, 0.06, 1.15);
        rod(KP, sl, [s, 0.05, 0.56], [s, 0.2, 0.68], 0.02, '#7a5230');
      }
      const seat = KP(G.box, '#9c6b3e', sl, 0, 0.20, -0.04, '#754e2b'); seat.scale.set(0.46, 0.05, 0.95);
      p.sled = sl;
      if (o.path) p.pathPts = o.path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    }
    if (o.kind === 'jahSledPull') {
      const KP = painter('sanke', pos);
      const sl = p.pullSled = grp(root, 0, 0.05, -1.25);
      for (const s of [-0.19, 0.19]) {
        const run = KP(G.box, '#7a5230', sl, s, 0.05, 0, '#54361e'); run.scale.set(0.035, 0.06, 1.05);
      }
      const seat = KP(G.box, '#9c6b3e', sl, 0, 0.20, 0, '#754e2b'); seat.scale.set(0.44, 0.05, 0.88);
      rod(P, torso, [-0.18, 0.08, -0.15], [0, -0.68, -0.78], 0.012, '#c8b490');
    }
    if (o.kind === 'jahSkater') {
      const BP = painter('klizaljke', pos);
      for (const l of legs) {
        BP(small.hose([[0, -0.27, 0, 0.088], [0, -0.37, 0, 0.082], [0, -0.42, 0.05, 0.068], [0, -0.435, 0.15, 0.048]], { n: 8 }), '#b5503a', l.knee, 0, 0, 0, '#74281c');      // (not white: they stand on snow and ice)
        const blade = BP(G.box, '#788490', l.knee, 0, -0.505, 0.05, '#48525c'); blade.scale.set(0.022, 0.045, 0.3);
      }
      if (o.orbit) p.orbit = o.orbit;
    }
    if (o.kind === 'jahSkier' || o.kind === 'jahTumble') {
      const KP = painter('skije', pos);
      const PP = painter('stapovi', pos);
      if (o.kind === 'jahSkier') {
        for (const s of [-0.13, 0.13]) {
          const sk = KP(G.box, o.skiCol || '#cc3c2c', root, s, 0.025, 0.14, '#96281c'); sk.scale.set(0.09, 0.03, 1.65);
          const tip = KP(G.box, o.skiCol || '#cc3c2c', root, s, 0.08, 0.99, '#96281c'); tip.scale.set(0.09, 0.03, 0.2); tip.rotation.x = -0.5;
        }
        for (const a of arms) {
          rod(PP, a.el, [0, -0.3, 0], [0, -0.3, -1.02], 0.012, '#3a4048');
          const bsk = PP(G.disc, '#262b30', a.el, 0, -0.3, -0.94); bsk.scale.set(0.045, 0.045, 0.01);
        }
        if (o.path) p.pathPts = o.path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      } else {
        // playful beginner tumbled in soft powder snow, skis tilted up cleanly
        root.rotation.order = 'YXZ';
        hips.position.set(0, 0.36, 0); torso.rotation.x = -0.82;
        legs[0].hip.rotation.set(-1.75, 0, -0.25); legs[0].knee.rotation.x = 0.45;
        legs[1].hip.rotation.set(-1.35, 0, 0.35); legs[1].knee.rotation.x = 0.6;
        for (const [i, l] of legs.entries()) {
          const sk = KP(G.box, '#2c6eb8', l.knee, 0, -0.45, 0.06, '#1c4d85'); sk.scale.set(0.09, 0.03, 1.45); sk.rotation.x = Math.PI / 2 + (i ? 0.15 : -0.15);
        }
        for (const a of arms) { a.sh.rotation.set(-0.9, 0, a.s * 0.65); a.el.rotation.x = -0.4; }
      }
    }
    // ---- Travnik summer activities ----
    if (o.kind === 'trvWaitress') {
      p.tray = grp(torso, -0.32, 0.62, 0.24);
      P.weld(p.tray, part(G.seat, '#c99358', 0, 0, 0, [0.16, 0.016, 0.16], undefined, '#996a38'), [[-0.05, 0.05, '#f5db4c'], [0.06, -0.03, '#e8663c']].map(([x, z, c]) => part(G.seat, c, x, 0.058, z, [0.035, 0.1, 0.035], [Math.PI, 0, 0])));
    }
    if (o.kind === 'trvChef') {
      const hat = P(G.rod, '#faf8f2', head, 0, 0.24, 0, '#dcd8ce'); hat.scale.set(0.13, 0.22, 0.13);
      const puff = P(G.ball, '#ffffff', head, 0, 0.35, 0, '#e3e0d8'); puff.scale.set(0.17, 0.12, 0.17);
      const sp = grp(arms[0].el, 0, -0.30, 0);
      rod(P, sp, [0, 0, -0.02], [0, 0, 0.34], 0.012, '#7d5634');
    }
    if (o.kind === 'trvTailor') {      // a piece of cloth on his knees, a needle and a thread
      P.weld(torso, part(G.box, '#3f78b0', 0, 0.1, 0.3, [0.37, 0.03, 0.42], undefined, '#2a527a'), part(G.box, '#3f78b0', 0, -0.06, 0.515, [0.37, 0.33, 0.028], [-0.05, 0, 0], '#2a527a'), part(G.box, '#f2d27a', 0, -0.2, 0.533, [0.37, 0.03, 0.01]));
      p.thread = grp(torso, 0.02, 0.115, 0.34); P(G.rod, '#f6efdf', p.thread, 0, 0.5, 0, '#cbbd9c').scale.set(0.005, 1, 0.005);
      p.needle = grp(torso, 0, 0, 0); rod(P, p.needle, [0, -0.02, 0], [0, 0.1, 0], 0.006, '#aeb8c2');
    }
    if (o.kind === 'trvWriter') {
      const PP = painter('pero', pos);
      const q = grp(arms[0].el, 0, -0.30, 0.02);
      const fl = PP(small.QUILL, '#f4f7fc', q, 0.035, 0.0, 0.13, '#9db4d6'); fl.scale.set(0.11, 0.01, 0.36); fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.25, 0.08, 0.94).normalize());      // (upright: his arm lies along the table)
    }
    if (o.kind === 'trvShepherd') {
      const SP = painter('stap', pos);
      const st = grp(arms[0].el, 0, -0.28, 0.03); st.rotation.set(1.23, 0, 0.16);      // (upright beside him, whatever his arm does)
      SP(small.hose([[0, -1.08, 0, 0.022], [0, -0.2, 0, 0.026], [0, 0.6, 0, 0.026], [0, 0.76, 0.03, 0.026], [0, 0.83, 0.12, 0.025], [0, 0.79, 0.21, 0.023], [0, 0.7, 0.24, 0.02]], { n: 7 }), '#b0713a', st, 0, 0, 0, '#6f4120');
    }
    if (o.kind === 'trvVizier') {
      const turb = P(G.ball, '#f5efe2', head, 0, 0.18, 0, '#d9d0be'); turb.scale.set(0.21, 0.14, 0.21);
      const crest = P(G.ball, '#d94c38', head, 0, 0.22, 0.16, '#a63322'); crest.scale.set(0.045, 0.07, 0.045);
      // (a governor is known by his dress: a long crimson kaftan edged with gold, a golden sash, a white beard, a golden plume on the turban)
      P.weld(torso, part(G.coat, '#8c2433', 0, 0, 0, [1.12, 1, 1.1], undefined, '#5a1420'), part(G.neckScarf, '#e6b93e', 0, 0.21, 0, [1.62, 0.9, 1.65], undefined, '#a87e1c'), bar([0, 0.6, 0.246], [0, 0.3, 0.202], 0.013, '#e6b93e', '#a87e1c'), bar([0, 0.13, 0.196], [0, -0.2, 0.249], 0.013, '#e6b93e', '#a87e1c'), bar([0, -0.2, 0.249], [0, -0.67, 0.302], 0.013, '#e6b93e', '#a87e1c'));
      P.weld(head, part(G.ball, '#f3efe6', 0, -0.085, 0.082, [0.078, 0.09, 0.05], undefined, '#cfc8b8'), part(G.cone, '#e6b93e', 0, 0.335, 0.15, [0.7, 0.9, 0.7], undefined, '#a87e1c'));
    }
    // ---- Neum Adriatic summer figures (all brand-new neu* kinds) ----
    if (o.kind === 'neuSunbathe') {
      root.rotation.order = 'YXZ';
      root.rotation.x = -1.24;
      hips.position.set(0, 0.54, 0);
      legs[0].hip.rotation.x = -0.22; legs[0].knee.rotation.x = 0.25;
      legs[1].hip.rotation.x = -0.18; legs[1].knee.rotation.x = 0.20;
      for (const a of arms) { a.sh.rotation.set(-2.45, 0, a.s * 0.42); a.el.rotation.x = -1.65; }
    }
    if (o.kind === 'neuNap') {
      root.rotation.order = 'YXZ';
      root.rotation.x = -Math.PI / 2;
      hips.position.set(0, 0.16, 0);
      legs[0].hip.rotation.x = -0.05; legs[0].knee.rotation.x = 0.08;
      legs[1].hip.rotation.x = -0.12; legs[1].knee.rotation.x = 0.16;
      arms[0].sh.rotation.set(-0.2, 0, -0.35); arms[0].el.rotation.x = -1.1;
      arms[1].sh.rotation.set(-2.3, 0, 0.35); arms[1].el.rotation.x = -1.2;
      head.rotation.y = 0.35;
    }
    if (o.kind === 'neuRead') {
      const BP = o.bookTag ? painter(o.bookTag, pos, undefined, false, o.bookAt) : P;
      const bk = p.book = grp(torso, 0, 0.42, 0.38); bk.rotation.x = -0.48;
      BP.weld(bk, part(G.box, '#f6f1e4', -0.11, 0, 0, [0.2, 0.26, 0.02], [0, 0.22, 0], '#dcd4c0'), part(G.box, '#f6f1e4', 0.11, 0, 0, [0.2, 0.26, 0.02], [0, -0.22, 0], '#dcd4c0'), part(G.box, o.bookCol || '#2b78a8', 0, 0, -0.014, [0.42, 0.28, 0.012], undefined, '#1b5478'));
    }
    if (o.kind === 'neuFan') {
      const fn = p.fan = grp(arms[1].el, 0, -0.32, 0.06); fn.rotation.x = 1.8;      // (upright before his face, however the forearm lies) an open folding fan, its sticks showing on both sides of the paper; and the sweat runs off him
      P.weld(fn, part(small.FAN, '#e8684a', 0, 0.13, 0, [0.4, 0.012, 0.26], [Math.PI / 2, 0, 0], '#b84830'), [-2, -1, 0, 1, 2].map((i) => part(G.box, '#fbe9c8', Math.sin(i * 0.4) * 0.125, 0.005 + Math.cos(i * 0.4) * 0.125, 0, [0.012, 0.25, 0.022], [0, 0, -i * 0.4], '#c9a66c')), part(G.rod, '#7a5430', 0, -0.03, 0, [0.014, 0.1, 0.014]));
      P.weld(head, [[0.17, 0.08, 0.06], [0.21, -0.03, 0.0], [-0.17, 0.04, 0.07], [-0.2, -0.08, 0.02], [0.09, 0.19, 0.04]].map(([x, y, z]) => part(G.ball, '#6fc3ee', x, y, z, [0.024, 0.042, 0.024], undefined, '#2f8fc4')));
    }
    if (o.kind === 'neuSnorkel') {
      root.rotation.order = 'YXZ';
      root.rotation.x = 1.48;
      hips.position.set(0, 0.45, 0);
      const MP = o.maskTag ? painter(o.maskTag, pos, undefined, false, o.maskAt) : P;
      const mk = MP(G.box, '#2b86c4', head, 0, 0.02, 0.135, '#1c5e8c'); mk.scale.set(0.19, 0.095, 0.05);
      rod(MP, head, [0.04, -0.07, 0.13], [0.12, -0.03, 0.09], 0.016, '#f2b82a'); rod(MP, head, [0.12, -0.03, 0.09], [0.135, 0.05, -0.33], 0.016, '#f2b82a');      // (the snorkel: from the mouth round the cheek and up out of the water)
      const FP = o.finTag ? painter(o.finTag, pos, undefined, false, o.finAt) : P;
      for (const l of legs) {
        if (o.fin) { const fin = FP(o.fin, '#f2b82a', l.knee, 0, -0.63, -0.06, '#c48d18'); fin.rotation.x = Math.PI / 2 + 0.4; fin.scale.setScalar(0.8); }      // (the town's own drawing of a fin: its blade trails behind the foot and breaks the water)
        else { const fin = FP(G.box, '#f2b82a', l.knee, 0, -0.50, 0.14, '#c48d18'); fin.scale.set(0.15, 0.03, 0.44); }
      }
      if (o.orbit) p.orbit = o.orbit;
    }
    if (o.kind === 'neuLifeguard') {      // the rescue tube on his lap, a hand over his eyes against the sun
      P(G.tubeX, '#f0862e', torso, 0, 0.15, 0.3, '#b85a16').scale.set(0.42, 0.3, 0.3);
    }
    if (o.kind === 'neuSailor') {
      rod(P, arms[0].el, [0, -0.3, 0], [0, -0.3, -0.55], 0.018, '#7a5230');
    }
    if (o.kind === 'neuDine') {
      const gl = P(G.rod, '#f2da5e', arms[1].el, 0, -0.32, 0.06, '#d4b838'); gl.scale.set(0.038, 0.11, 0.038);
    }
    // ---- Banja Luka figures (all brand-new bl* kinds) ----
    if (o.kind === 'blDajak') {      // his pole goes down into the water past the side of the boat
      const MP = o.poleTag ? painter(o.poleTag, pos, undefined, false, o.poleAt) : P;
      p.pole = grp(torso, 0.3, 0.36, 0.22); MP.weld(p.pole, bar([0, -2.6, 0], [0, 0.85, 0], 0.036, '#a67b48', '#6f4d28'), part(G.cone, '#5a6066', 0, -2.66, 0, [0.8, 1.2, 0.8], [Math.PI, 0, 0], '#363b40'));
    }
    if (o.kind === 'blViolin') {
      const VP = o.violinTag ? painter(o.violinTag, pos) : P;
      const vl = grp(torso, -0.204, 0.687, 0.269); vl.rotation.set(-1.068, 0.33, 2.233);      // (under her chin)
      VP(small.VIOLIN, '#a9562a', vl, 0, 0, 0, '#6e3214').scale.set(0.22, 0.36, 0.05); rod(VP, vl, [0, 0.14, 0.012], [0, 0.41, 0.012], 0.014, '#3b2014');      // the body and the neck, its scroll, what the strings lie on, the strings and the two holes
      VP(G.ball, '#3b2014', vl, 0, 0.425, 0.01, '#24120a').scale.set(0.022, 0.026, 0.026); VP(G.box, '#3b2014', vl, 0, 0.17, 0.032, '#24120a').scale.set(0.03, 0.24, 0.012); VP(G.box, '#3b2014', vl, 0, -0.125, 0.032, '#24120a').scale.set(0.036, 0.09, 0.014);
      VP(G.box, '#e6cfa0', vl, 0, -0.045, 0.036, '#b0925a').scale.set(0.07, 0.012, 0.026); for (const x of [-0.009, 0, 0.009]) VP(G.box, '#f3ead6', vl, x, 0.09, 0.05, '#cbbd9c').scale.set(0.003, 0.5, 0.003);
      for (const x of [-0.055, 0.055]) { const f = VP(G.box, '#2c130a', vl, x, -0.04, 0.026, '#1a0a05'); f.scale.set(0.01, 0.075, 0.006); f.rotation.z = x * 3; }
      p.bow = grp(vl, -0.3, 0, 0.078); rod(VP, p.bow, [-0.03, 0, 0], [0.52, 0, 0.012], 0.008, '#8a5a30'); rod(VP, p.bow, [0, 0, -0.018], [0.51, 0, -0.012], 0.004, '#f3ead6');      // (its end in her other hand)
    }
    if (o.kind === 'blDrum') {      // the drum on its three legs between his knees, a stick in each hand
      const DP = o.drumTag ? painter(o.drumTag, pos) : P; for (const l of legs) l.hip.rotation.z = (l === legs[0] ? -1 : 1) * 0.75;
      DP.weld(root, part(G.seat, '#cc3e32', 0, 0.56, 0.56, [0.32, 0.42, 0.32], [Math.PI, 0, 0], '#96281e'), part(G.seat, '#f4eedc', 0, 0.774, 0.56, [0.31, 0.02, 0.31], undefined, '#d8d0be'), [0.36, 0.765].map((y) => part(RIM, '#e3c36a', 0, y, 0.56, 0.318, undefined, '#a98a3a')), [0.5, 2.6, 4.7].map((a) => bar([Math.sin(a) * 0.26, 0.4, 0.56 + Math.cos(a) * 0.26], [Math.sin(a) * 0.34, 0, 0.56 + Math.cos(a) * 0.34], 0.015, '#8a949e', '#59616a')));
      p.sticks = [-1, 1].map((s) => { const g = grp(torso, s * 0.2, 0.42, 0.3); g.rotation.order = 'YXZ'; DP.weld(g, bar([0, 0, -0.07], [0, 0, 0.32], 0.012, '#d8be8a', '#a08850'), part(G.ball, '#d8be8a', 0, 0, 0.33, 0.02)); return g; });
    }
    if (o.kind === 'blTrumpet') {
      const TP2 = o.trumpetTag ? painter(o.trumpetTag, pos) : P;
      const tr = grp(head, 0, -0.06, 0.14);
      TP2(small.hose([[0, 0, 0, 0.02], [0, 0.005, 0.05, 0.014], [0, 0.03, 0.34, 0.016], [0, 0.035, 0.42, 0.03], [0, 0.04, 0.47, 0.06], [0, 0.042, 0.5, 0.1]], { n: 10, round: 0.1 }), '#e8bc38', tr, 0, 0, 0, '#a87c14');      // the tube with its bell, the loop under it, three valves
      TP2(small.hose([[0, 0.012, 0.1, 0.012], [0, -0.05, 0.09, 0.012], [0, -0.075, 0.13, 0.012], [0, -0.065, 0.3, 0.012], [0, -0.03, 0.34, 0.012], [0, 0.025, 0.32, 0.012]], { n: 7 }), '#e8bc38', tr, 0, 0, 0, '#a87c14');
      for (const z of [0.17, 0.205, 0.24]) rod(TP2, tr, [0, -0.06, z], [0, 0.075, z], 0.012, '#f6dc7c');
    }
    if (o.kind === 'blWaitress') {
      p.tray = grp(torso, 0.32, 0.62, 0.24);
      P.weld(p.tray, part(G.seat, '#c8ced4', 0, 0, 0, [0.2, 0.018, 0.2], undefined, '#969ea6'), [[-0.08, 0.03], [0.07, -0.06], [0.05, 0.08]].map(([x, z]) => part(G.seat, '#f8f4ea', x, 0.045, z, [0.036, 0.07, 0.036], [Math.PI, 0, 0], '#cfc8b6')));
    }
    if (o.kind === 'blScooter') {
      const SP = o.scooterTag ? painter(o.scooterTag, pos) : P; p.scooter = grp(root, -0.06, 0, 0);
      SP.weld(p.scooter, part(G.box, '#e24a38', 0, 0.1, 0.02, [0.19, 0.04, 0.72], undefined, '#aa2e20'), [-0.32, 0.34].map((z) => part(G.seat, '#2e343a', 0, 0.09, z, [0.09, 0.04, 0.09], [0, 0, Math.PI / 2])), bar([0, 0.1, 0.35], [0, 1.1, 0.28], 0.022, '#e24a38', '#aa2e20'), bar([-0.25, 1.1, 0.28], [0.25, 1.1, 0.28], 0.02, '#2e343a'));
    }
    if (o.kind === 'blFrisbee') {
      const FP = o.frisbeeTag ? painter(o.frisbeeTag, pos) : P;
      const fb = p.frisbee = FP(G.disc, '#f25c38', arms[1].el, 0, -0.44, -0.09, '#c03c1e'); fb.scale.set(0.18, 0.18, 0.028); fb.rotation.x = 0.7;      // (held by its rim, its face to the one who catches)
    }
    if (o.kind === 'blTennis') {
      const RP = o.racketTag ? painter(o.racketTag, pos) : P;
      const rk = grp(arms[1].el, 0, -0.30, 0);
      rod(RP, rk, [0, 0, 0], [0, 0, 0.34], 0.016, '#2a3440');
      const hd = RP(small.RACKET, '#2a6cb8', rk, 0, 0, 0.42, '#1c4d86'); hd.scale.set(0.3, 0.66, 0.035); hd.rotation.x = Math.PI / 2;
      const net = RP(small.STRINGS, '#e8d8a8', rk, 0, 0, 0.545, '#b8a064'); net.scale.set(0.23, 0.41, 0.012); net.rotation.x = Math.PI / 2;
    }
    if (o.kind === 'blBasket') {
      const BP = o.ballTag ? painter(o.ballTag, pos) : P;
      const bb = p.bball = BP(G.ball, '#e07228', arms[1].el, -0.06, -0.36, 0.12, '#a84c14'); bb.scale.setScalar(0.13);
    }
    if (o.kind === 'blStroller') {
      const CP = o.strollerTag ? painter(o.strollerTag, pos) : P, st = p.stroller = grp(root, 0, 0, 0.8), w = 0.24;
      CP.weld(st, part(BASKET, '#2b6ea8', 0, 0.6, 0.12, [0.3, 0.26, 0.42], undefined, '#1c4d78'), { geo: G.cap, col: '#245d90', bleed: '#173f61', m: new THREE.Matrix4().compose(new THREE.Vector3(0, 0.6, -0.04), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0)), new THREE.Vector3(2.15, 2.3, 2.15)) }, part(G.ball, '#f6f1e4', 0, 0.6, 0.18, [0.24, 0.07, 0.32], undefined, '#d6ceba'),
        [-w, w].flatMap((x) => [[-0.26, 0.4], [0.4, -0.12]].map(([z, z1]) => bar([x, 0.13, z], [x * 0.95, 0.5, z1 * 0.6], 0.016, '#8a949e', '#59616a')).concat([-0.26, 0.4].map((z) => part(G.wheel, '#2e343a', x * 1.12, 0.13, z, 0.36)), bar([x, 0.5, 0.1], [x, 1.02, -0.5], 0.016, '#8a949e', '#59616a'))), bar([-w, 1.02, -0.5], [w, 1.02, -0.5], 0.021, '#2e343a'));
    }
    
    if (o.kind === 'blDraw') {      // a board on her lap, a sheet on it, and on the sheet what she draws
      const bd = p.board = grp(torso, 0, 0.21, 0.34); bd.rotation.x = -0.42;
      P.weld(bd, part(G.box, '#b98a54', 0, 0, 0, [0.42, 0.016, 0.32], undefined, '#85602f'), part(G.box, '#faf6ea', 0, 0.011, 0, [0.35, 0.008, 0.27], undefined, '#d8d2c2'), [0, 1].map((i) => part(small.BUTTERFLY[i], '#3a7fd0', (i ? 0.055 : -0.055) - 0.05, 0.018, 0.01, [0.11, 0.004, 0.13], undefined, '#2a5fa0')));
      p.pencil = grp(bd, 0.1, 0.018, 0.02); P.weld(p.pencil, bar([0, 0.02, 0], [0, 0.2, 0], 0.01, '#e8a828', '#b07a18'), part(G.cone, '#3a3026', 0, 0.011, 0, [0.2, 0.13, 0.2], [Math.PI, 0, 0]));
    }
    // ---- Bihać figures ----
    if (o.kind === 'bihPotter') {      // at his wheel: a pot grows between his hands
      const w = p.wheel = grp(root, 0, 0, 0.47); for (const l of legs) l.hip.rotation.z = (l === legs[0] ? -1 : 1) * 0.5;
      P.weld(w, part(G.seat, '#9a6c42', 0, 0.655, 0, [0.2, 0.035, 0.2], undefined, '#5f3e24'), bar([0, 0.02, 0], [0, 0.64, 0], 0.028, '#7d5633', '#4d3320'), part(G.seat, '#8a5f3a', 0, 0.15, 0, [0.2, 0.05, 0.2], undefined, '#553821'));
      p.pot = P(POT, '#b86c48', w, 0, 0.672, 0, '#8c4c2e');
    }
    if (o.kind === 'bihGuard') {
      const sp = grp(arms[1].el, 0, -0.32, 0);
      sp.rotation.x = 1.38;
      rod(P, sp, [0, -0.82, 0], [0, 1.38, 0], 0.022, '#6d4c32');
      const tip = P(G.cone, '#c8d0d8', sp, 0, 1.50, 0, '#8d96a0'); tip.scale.set(0.8, 1.8, 0.4);
      const helm = P(G.cap, '#9aa4b0', head, 0, 0.08, 0, '#6d7782'); helm.scale.set(1.06, 1.04, 1.06);
      // what tells a guard of the old tower from a man with a stick: the brim of his iron hat, the blade of a halberd under the point, and a tabard in the colours of the shield
      P.weld(head, part(G.seat, '#9aa4b0', 0, 0.075, 0, [0.2, 0.02, 0.2], undefined, '#6d7782'));
      P.weld(sp, part(small.AXE, '#c8d0d8', 0.07, 1.2, 0, [0.22, 0.3, 0.03], [0, Math.PI, 0], '#8d96a0'));
      P.weld(torso, ...[0.142, -0.142].map((z) => part(G.box, '#2f63b8', 0, 0.26, z, [0.3, 0.72, 0.022], undefined, '#173466')), part(G.box, '#e6ba42', 0, 0.3, 0.157, [0.075, 0.5, 0.012], [0, 0, 0.62], '#96701a'), part(G.box, '#5a3a22', 0, 0.2, 0, [0.36, 0.06, 0.33], undefined, '#2e1c0e'));
    }
    if (o.kind === 'bihTambura') {
      const TP = painter(o.tamburaTag || 'tambura', pos);
      const tb = p.tambura = grp(torso, 0.02, 0.28, 0.17);
      tb.rotation.z = 0.12;
      TP(G.ball, '#c47b3b', tb, -0.14, 0, 0, '#8c501d').scale.set(0.19, 0.14, 0.07);
      TP(G.disc, '#3b2414', tb, -0.14, 0, 0.068).scale.set(0.045, 0.045, 0.015);
      TP(G.box, '#6e421c', tb, 0.18, 0, 0.01, '#4a2a0f').scale.set(0.46, 0.045, 0.03);
      TP(G.box, '#3b2414', tb, 0.42, 0, 0.01).scale.set(0.08, 0.07, 0.035); for (const y of [-0.012, 0, 0.012]) TP(G.box, '#f3ead6', tb, 0.09, y, 0.08, '#cbbd9c').scale.set(0.62, 0.003, 0.003);
    }
    // ---- Tuzla figures (all brand-new tuz* kinds) ----
    if (o.kind === 'tuzFloat') {
      root.rotation.order = 'YXZ';
      root.rotation.x = -Math.PI / 2;
      hips.position.set(0, 0.22, 0);
      for (const l of legs) { l.hip.rotation.x = -0.05; l.knee.rotation.x = 0.08; }
      for (const a of arms) { a.sh.rotation.set(-0.35, 0, a.s * 0.95); a.el.rotation.x = -0.25; }
    }
    if (o.kind === 'tuzSplash') {
      const drops = p.splashes = [];
      for (let i = 0; i < 6; i++) {
        const d = P(G.ball, i % 2 ? '#b8f0f4' : '#ffffff', root, (i - 2.5) * 0.16, 0.72, 0.42, '#5ec8d4');
        d.scale.setScalar(0.055 + (i % 3) * 0.018);
        drops.push(d);
      }
    }
    if (o.kind === 'tuzMiner') {
      const LP = o.lampTag ? painter(o.lampTag, pos, undefined, false, o.lampAt) : P;
      const housing = LP(G.rod, '#2e343c', head, 0, 0.11, 0.15, '#1c2026'); housing.scale.set(0.055, 0.06, 0.055); housing.rotation.x = Math.PI / 2;
      const lens = LP(G.ball, '#fff29c', head, 0, 0.11, 0.185, '#f2c830'); lens.scale.setScalar(0.058);
      const KP = o.pickTag ? painter(o.pickTag, pos, undefined, false, o.pickAt) : P;
      p.tool = grp(torso, -0.15, 0.34, 0.3); aim(p.tool, -0.07, 0.56, -0.55);      // over the shoulder
      KP.weld(p.tool, bar([0, -0.14, 0], [0, 0.86, 0], 0.022, '#8a623c', '#5b3f24'), part(G.box, '#586068', 0, 0.82, 0, [0.16, 0.07, 0.065], undefined, '#383e44'), [-1, 1].map((s) => part(G.cone, '#6b747d', s * 0.2, 0.805, 0, [0.62, 1.7, 0.5], [0, 0, -s * 1.7], '#383e44')));
    }
    if (o.kind === 'tuzStudent') {
      const nb = P(G.box, '#2b6cb8', arms[0].el, 0.06, -0.28, 0.10, '#1c4a82'); nb.scale.set(0.24, 0.30, 0.055);
      const nb2 = P(G.box, '#e89b32', arms[0].el, 0.07, -0.27, 0.15, '#b8721c'); nb2.scale.set(0.22, 0.28, 0.04);
      const bag = P(G.box, '#6e4c30', torso, 0, 0.26, -0.19, '#4a301c'); bag.scale.set(0.32, 0.42, 0.14);
    }
    if (o.kind === 'tuzAccordion') {      // keys on one side, buttons on the other, the folds open and close between them
      const AP = o.accordionTag ? painter(o.accordionTag, pos, undefined, false, o.accordionAt) : P;
      const ac = p.accordion = grp(torso, 0, 0.33, 0.25);
      p.ends = [-1, 1].map((s) => { const g = grp(ac, s * 0.17, 0, 0); AP.weld(g, part(G.box, '#c8342c', 0, 0, 0, [0.1, 0.34, 0.2], undefined, '#8f201a'), s < 0 ? [part(G.box, '#f6f2e8', -0.03, 0, 0.107, [0.055, 0.31, 0.016], undefined, '#cfc8b6'), [-0.12, -0.08, -0.02, 0.02, 0.06, 0.12].map((y) => part(G.box, '#23262b', -0.02, y, 0.117, [0.034, 0.016, 0.012]))] : [-0.1, -0.05, 0, 0.05, 0.1].map((y) => part(G.ball, '#f6f2e8', 0.02, y, 0.103, 0.014))); return g; });
      p.bellows = grp(ac, 0, 0, 0); AP.weld(p.bellows, part(G.box, '#2e3238', 0, 0, 0, [1, 0.29, 0.16], undefined, '#181a1e'), [-0.4, -0.2, 0, 0.2, 0.4].map((x) => part(G.box, '#6b737d', x, 0, 0, [0.07, 0.315, 0.185], undefined, '#3b4148')));
    }
    if (o.kind === 'tuzFlute') {
      const FP = o.fluteTag ? painter(o.fluteTag, pos, undefined, false, o.fluteAt) : P;
      rod(FP, head, [-0.09, -0.047, 0.155], [0.56, -0.088, 0.155], 0.015, '#c3d2df');      // (the tube, the plate at her lips, the rings where it comes apart, the keys)
      const on = (x, r, w, col) => { const m = FP(G.rod, col, head, x, -0.053 - 0.063 * x, 0.155, '#6f87a0'); m.scale.set(r, w, r); m.rotation.z = Math.PI / 2 - 0.063; };
      on(0, 0.021, 0.05, '#e8eef3'); on(0.13, 0.019, 0.02, '#8fa5ba'); on(0.46, 0.019, 0.02, '#8fa5ba');
      for (const x of [0.2, 0.24, 0.28, 0.33, 0.37, 0.41]) FP(G.ball, '#e8eef3', head, x, -0.039 - 0.063 * x, 0.158, '#6f87a0').scale.set(0.013, 0.007, 0.013);
    }
    if (o.kind === 'tuzSing') {
      const NP = o.noteTag ? painter(o.noteTag, pos, undefined, false, o.noteAt) : P;
      p.notes = [];
      for (let i = 0; i < 3; i++) {
        const ng = grp(root, (i - 1) * 0.26, 2.05 + i * 0.18, 0.22);
        NP(G.ball, '#f2c438', ng, 0, 0, 0, '#c8941c').scale.set(0.065, 0.05, 0.05);
        rod(NP, ng, [0.05, 0, 0], [0.05, 0.22, 0], 0.012, '#f2c438');
        NP(G.box, '#f2c438', ng, 0.09, 0.20, 0).scale.set(0.09, 0.035, 0.02);
        p.notes.push(ng);
      }
    }
    if (o.kind === 'tuzRaincoat') {
      const HP = o.coatTag ? painter(o.coatTag, pos, undefined, false, o.coatAt) : P;
      const hood = HP(G.cap, o.coatCol || '#eab824', head, 0, 0.04, -0.03, o.coatBleed || '#be8e12'); hood.scale.set(1.22, 1.24, 1.26);
    }
    // ---- Višegrad figures ----
    if (o.kind === 'visMason') {      // the chisel set on the block, a mallet in the other hand
      p.chisel = grp(root, 0.06, 0.845, 0.52); aim(p.chisel, 0.12, 1, -0.45); P.weld(p.chisel, bar([0, 0, 0], [0, 0.26, 0], 0.014, '#69727d', '#3c434a'), part(G.box, '#69727d', 0, 0.025, 0, [0.045, 0.05, 0.014], undefined, '#3c434a'));
      p.hammer = grp(torso, 0, 0, 0); P.weld(p.hammer, bar([0, 0, -0.04], [0, 0, 0.26], 0.017, '#8f6438', '#5f4122'), part(G.box, '#4a5059', 0, 0, 0.27, [0.08, 0.16, 0.09], undefined, '#2e3338'));
    }
    if (o.kind === 'visAuthor') {
      rod(P, arms[1].el, [0, -0.28, 0], [0, -0.28, 0.24], 0.011, '#2a2a30');
      P(G.cap, '#4a3d33', head, 0, 0.08, 0, '#2e251e').scale.set(1.06, 0.72, 1.06);
    }
    if (o.kind === 'visSmith') {      // a hammer in one hand, in the other the tongs with a glowing iron that lies on the anvil
      P(G.box, '#5c3c28', torso, 0, 0.18, 0.14, '#3d2618').scale.set(0.36, 0.56, 0.05);
      p.hammer = grp(torso, 0, 0, 0); P.weld(p.hammer, bar([0, 0, -0.05], [0, 0, 0.42], 0.018, '#6e4c2e', '#46301c'), part(G.box, '#383d45', 0, 0, 0.42, [0.09, 0.19, 0.1], undefined, '#1f2226'));
      p.tongs = grp(root, 0, 1.06, 1.08); P.weld(p.tongs, part(G.box, '#ff9a3c', 0, 0, 0.03, [0.06, 0.04, 0.26], undefined, '#d4481c'), bar([0.03, 0, -0.06], [0.115, 0.05, -0.62], 0.013, '#4a4f57', '#26292e'), bar([-0.03, 0, -0.06], [0.145, 0.05, -0.62], 0.013, '#4a4f57', '#26292e'));
    }
    if (o.kind === 'visLumber') {      // his axe over the shoulder
      P(G.cap, '#9e3828', head, 0, 0.07, 0, '#6e2216').scale.set(1.06, 0.9, 1.06);
      p.tool = grp(torso, -0.15, 0.34, 0.3); aim(p.tool, -0.07, 0.56, -0.55);
      P.weld(p.tool, bar([0, -0.14, 0], [0, 0.88, 0], 0.02, '#8f6438', '#5f4122'), part(small.AXE, '#79848e', -0.055, 0.8, 0, [0.2, 0.19, 0.04], undefined, '#3d444b'));
    }
    if (o.kind === 'visConductor') {
      P(G.cap, '#222b3d', head, 0, 0.08, 0, '#121824').scale.set(1.10, 0.85, 1.16);
      const WP = painter(o.whistleTag || 'zvizdaljka', pos);
      const wh = grp(torso, 0.02, 0.54, 0.22);
      WP(G.disc, '#e8be3a', wh, 0, 0, 0.01, '#a87c14').scale.set(0.052, 0.052, 0.04); WP(G.box, '#e8be3a', wh, 0.055, 0.032, 0.01, '#a87c14').scale.set(0.105, 0.04, 0.036); WP(G.box, '#4a3a12', wh, 0.022, 0.053, 0.012, '#2c220a').scale.set(0.026, 0.012, 0.03);
      WP(small.hose([[-0.05, 0.01, 0, 0.007], [-0.1, 0.1, -0.04, 0.007], [-0.12, 0.2, -0.12, 0.007], [-0.02, 0.25, -0.3, 0.007], [0.08, 0.2, -0.12, 0.007], [0.05, 0.1, -0.03, 0.007], [-0.04, 0.03, 0.01, 0.007]], { n: 5 }), '#c8402f', wh, 0, 0, 0, '#8e2418');      // (on a cord round his neck)
    }
    if (o.kind === 'visRaftsman') {      // a long pole over the edge of the raft
      p.pole = grp(torso, 0.28, 0.34, 0.3); rod(P, p.pole, [0, -2.9, 0], [0, 0.44, 0], 0.028, '#8f6438');
    }
    if (o.kind === 'visRower') {      // two oars on the edges of the boat (rim: how far out they lie and how high), or one paddle across the tube of a rubber raft (paddle: 1 or -1, the side)
      const oar = (g, a, b, l) => P.weld(g, bar([0, a, 0], [0, b, 0], 0.02, '#8f6438', '#5f4122'), part(G.box, '#a87a48', 0, b + l / 2 - 0.03, 0, [0.15, l, 0.024], undefined, '#6f4a26'));
      if (o.paddle) oar(p.paddle = grp(torso, 0, 0.35, 0.34), -0.3, 1.25, 0.36);
      else { const [rx, ry] = o.rim || [0.84, 0.46]; p.oars = [-1, 1].map((s) => { const g = grp(root, s * rx, ry, 0.38); oar(g, -0.74, 1.24, 0.42); rod(P, root, [s * rx, ry - 0.14, 0.38], [s * rx, ry - 0.015, 0.38], 0.024, '#5a4632'); return g; }); }
    }
    if (o.kind === 'visTraveller') {
      const st = grp(arms[1].el, 0, -0.32, 0);
      st.rotation.x = 1.32;
      rod(P, st, [0, -0.82, 0], [0, 1.05, 0], 0.022, '#6d4c32');
      P(G.box, '#785030', torso, 0, 0.28, -0.19, '#52341c').scale.set(0.32, 0.42, 0.15);
    }
    // ---- Trebinje figures ----
    if (o.kind === 'treBeekeeper') {
      // Wide-brimmed veiled beekeeper hat (coloured with 'pcelar')
      const brim = P(G.disc, '#f4efe0', head, 0, 0.12, 0, '#cfc8b6'); brim.scale.set(0.30, 0.30, 0.024); brim.rotation.x = Math.PI / 2;
      const crown = P(G.fes, '#f4efe0', head, 0, 0.19, 0, '#cfc8b6'); crown.scale.set(1.25, 0.72, 1.25);
      const veil = P(G.rod, '#e6e2d4', head, 0, -0.02, 0.04, '#c4bfb0'); veil.scale.set(0.18, 0.24, 0.18);
      // Tin-and-leather bee smoker held in right hand (coloured ONLY by 'dimilica'!)
      const SP = painter(o.smokerTag || 'dimilica', pos);
      const smk = grp(arms[1].el, 0, -0.32, 0.08);
      const can = SP(G.rod, '#c4ccd4', smk, 0, 0, 0.10, '#8d96a0'); can.scale.set(0.085, 0.22, 0.085);
      const spout = SP(G.cone, '#c4ccd4', smk, 0, 0.16, 0.13, '#8d96a0'); spout.scale.set(1.5, 1.0, 1.5); spout.rotation.x = 0.25;
      const bel = SP(G.box, '#8f4c24', smk, 0, -0.02, -0.02, '#623014'); bel.scale.set(0.11, 0.18, 0.08);
    }
    // ---- Livno winter figures ----
    if (o.kind === 'livShepherd') {
      P(G.cap, '#463830', head, 0, 0.08, 0, '#2a201a').scale.set(1.12, 1.15, 1.12);
      const st = grp(arms[1].el, 0, -0.30, 0.04);
      st.rotation.x = 1.28;
      rod(P, st, [0, -0.88, 0], [0, 1.08, 0], 0.022, '#7d5630');
      const crook = P(G.box, '#7d5630', st, 0, 1.12, 0.06, '#58381c'); crook.scale.set(0.045, 0.055, 0.15);
    }
    if (o.kind === 'livHiker') {
      P(G.cap, '#c84232', head, 0, 0.07, 0, '#8f281c').scale.set(1.08, 1.1, 1.08);
      P(G.box, '#2b66a8', torso, 0, 0.30, -0.22, '#1b4678').scale.set(0.36, 0.50, 0.22);
      P(G.box, '#e8962e', torso, 0, 0.52, -0.22, '#b86c16').scale.set(0.38, 0.12, 0.24);
      for (const a of arms) {
        const pl = grp(a.el, 0, -0.30, 0.02); pl.rotation.x = 1.25;
        rod(P, pl, [0, -0.88, 0], [0, 0.45, 0], 0.014, '#3a424a');
      }
    }
    if (o.kind === 'livHunter') {
      P(G.cap, '#2d5a3e', head, 0, 0.08, 0, '#1b3a26').scale.set(1.10, 0.92, 1.10);
      const bg = grp(arms[0].el, -0.04, -0.30, 0.04);
      for (const sx of [-0.042, 0.042]) {
        const tube = P(G.rod, '#32363c', bg, sx, 0, 0.08, '#1a1e22');
        tube.scale.set(0.032, 0.14, 0.032); tube.rotation.x = Math.PI / 2;
      }
      const st = grp(arms[1].el, 0, -0.30, 0.04); st.rotation.x = 1.30;
      rod(P, st, [0, -0.85, 0], [0, 0.95, 0], 0.020, '#6d4c30');
    }
    p.n = list.length; list.push(p); return p;
  }
  function a0pose(arms, x0, x1) { arms[0].sh.rotation.x = x0; arms[1].sh.rotation.x = x1; }
  // (some towns name their animals among the people: a fox, a heron. Each goes to the list below that knows how to draw it)
  const WILD = { jahAnimals: ['fox', 'hare', 'owl', 'roe', 'wolf', 'crow'], neuAnimals: ['gull', 'dolphin', 'crab', 'octopus', 'jellyfish', 'lizard'], blAnimals: ['heron', 'otter', 'hedgehog', 'sparrow', 'ladybug', 'goose'], tuzAnimals: ['woodpecker', 'mole', 'snail', 'firefly', 'dragonfly'] }, beasts = Object.values(WILD).flat();
  const wild = (k) => [...(world[k] || []), ...world.people.filter((o) => WILD[k].includes(o.kind))];
  // the ones that stand on the ground are as solid as a person is: [how wide, how high]
  const BODY = { fox: [0.7, 0.7], hare: [0.45, 0.6], owl: [0.42, 0.8], roe: [0.85, 1.6], wolf: [0.9, 1.1], crow: [0.35, 0.45], gull: [0.4, 0.5], crab: [0.55, 0.3], lizard: [0.4, 0.2], heron: [0.5, 1.5], otter: [0.7, 0.45], hedgehog: [0.5, 0.42], sparrow: [0.24, 0.3], ladybug: [0.5, 0.35], goose: [0.5, 0.95], mole: [0.45, 0.35], snail: [0.35, 0.35] };
  const solid = (o) => { const [w, h] = (!o.fly && BODY[o.kind]) || []; return w ? Object.assign(block(o.x, o.y + h / 2, o.z, w, h, w, { wall: true, person: true }), { half: h / 2 }) : null; };
  const along = (a) => a.block?.matrixWorld.setPosition(a.g.position.x, a.g.position.y + a.block.half, a.g.position.z);      // (it goes where the animal goes)
  for (const o of world.people) if (!beasts.includes(o.kind)) person(o);

  // ---- animals: a horse and sheep on the outer meadows, pigeons on the square, a fish in the river ----
  const animals = world.animals.map((o) => {
    const pos = new THREE.Vector3(o.x, o.y, o.z), P = painter(o.tag, pos, 2), root = new THREE.Group(), big = o.kind === 'horse' || o.kind === 'deer'; root.position.copy(pos); root.rotation.y = o.ry; scene.add(root);
    const a = { o, root, big, ...(BEASTS[o.kind] || BEASTS.sheep)({ o, root, grp, weld: P.weld }) };
    a.block = o.kind === 'horse' ? block(o.x, o.y + 1, o.z, 1.7, 2, 1.7, { wall: true, person: true }) : big ? block(o.x, o.y + 0.9, o.z, 1.2, 1.8, 1.4, { wall: true, person: true }) : block(o.x, o.y + 0.5, o.z, 1, 1, 1, { wall: true, person: true });
    a.size = o.kind === 'horse' ? 1.1 : o.kind === 'deer' ? 0.8 : 0.55;      // how close another animal may come (about half its length)
    a.phase = R() * 6; a.home = pos.clone(); a.to = pos.clone(); a.rest = 2 + R() * 5; a.walk = 0; return a;
  });
  // (each map has its own set of these features; a map without one simply does not get it)
  const PG = world.pigeons || { x: 0, y: -999, z: 0 }, pcentre = new THREE.Vector3(PG.x, PG.y, PG.z), pigeons = [];
  const pCount = world.pigeons ? (PG.count || 8) : 0, pTag = PG.tag || 'pigeon';
  for (let i = 0; i < pCount; i++) {
    const ang = (i / pCount) * 6.28 + R(), rad = 0.5 + R() * (PG.spread || 1.5), home = new THREE.Vector3(PG.x + Math.cos(ang) * rad, PG.y, PG.z + Math.sin(ang) * rad);
    const P = painter(pTag, home, 1.2), g = new THREE.Group(); g.position.copy(home); g.rotation.y = R() * 6.28; scene.add(g);
    const { hd, wings, rest } = BEASTS.pigeon({ o: { col: ['#8f9aa6', '#a7aeb5', '#7d8794', '#c9c4bc'][i % 4] }, root: g, grp, weld: P.weld });
    pigeons.push({ g, hd, wings, rest, home, mode: 'ground', t: 0, phase: R() * 6, r: 3 + R() * 2.5, h: 3 + R() * 2.5, yaw: g.rotation.y });
  }
  let pigeonsForced = 0;

  // ---- Sarajevo wildlife: ducks on the Miljacka, squirrel on walnut branch, kitten in courtyard ----
  const ducks = (world.ducks || []).map((dk, i) => {
    const dp = new THREE.Vector3(dk.x, dk.y, dk.z), DP = painter(dk.tag || 'patke', dp, 1.4), g = new THREE.Group();
    g.position.copy(dp); g.rotation.y = dk.ry || 0; scene.add(g);
    const { neck } = BEASTS.duck({ o: { drake: i === 0 }, root: g, grp, weld: DP.weld });
    return { g, neck, home: dp.clone(), r: dk.r || 1.6, phase: i * 2.1, speed: 0.38 + i * 0.08 };
  });

  let squirrel = null;
  if (world.squirrel) {
    const SQ = world.squirrel, sp = new THREE.Vector3(SQ.x, SQ.y, SQ.z), SP = painter(SQ.tag || 'vjeverica', sp, 1.2), g = new THREE.Group();
    g.position.copy(sp); g.rotation.y = SQ.ry || 0; scene.add(g);
    const { hd, tl } = BEASTS.squirrel({ root: g, grp, weld: SP.weld });
    squirrel = { g, hd, tl, home: sp.clone(), dir: new THREE.Vector3(Math.sin(SQ.ry || 0), 0, Math.cos(SQ.ry || 0)), span: SQ.span || 1.2 };
  }

  let kitten = null;
  if (world.kitten) {
    const KT = world.kitten, kp = new THREE.Vector3(KT.x, KT.y, KT.z), KP = painter(KT.tag || 'mace', kp, 1.2), g = new THREE.Group();
    g.position.copy(kp); g.rotation.y = KT.ry || 0; g.scale.setScalar(0.62); scene.add(g);
    const body = grp(g, 0, 0, 0), hd = grp(body, 0, 0.56, 0.34), tl = grp(body, 0, 0.38, -0.35), legs = [[0.1, 0.2], [-0.1, 0.2], [0.1, -0.2], [-0.1, -0.2]].map(([x, z]) => grp(body, x, 0.24, z)); tl.rotation.x = -0.5;
    BEASTS.cat({ body, hd, tl, legs, weld: KP.weld });
    kitten = { g, body, hd, tl, legs, home: kp.clone(), ry: KT.ry || 0 };
  }
  // ---- the wild ones of the mountain, the sea, the river and the lake ----
  const drawn = (k, radius) => wild(k).map((o) => {
    const home = new THREE.Vector3(o.x, o.y, o.z), P = painter(o.tag, home, radius), g = new THREE.Group(), body = grp(g, 0, 0, 0); g.position.copy(home); g.rotation.y = o.ry || 0; scene.add(g);
    return { o, g, body, hd: null, neck: null, tl: null, legs: [], wings: [], armsA: [], glow: [], ...BEASTS[o.kind]({ o, root: g, body, grp, weld: P.weld }), home, phase: R() * 6, block: solid(o) };
  });
  const jahAnimals = drawn('jahAnimals', 1.8), neuAnimals = drawn('neuAnimals', 2.2), blAnimals = drawn('blAnimals', 2), tuzAnimals = drawn('tuzAnimals', 2);
  let fishT0 = 0;      // the fish's jumps count from here (the finale sets it so one comes early in the diver's shot)
  // (where one leaps out of the river, in mid-air in the sketch: world.fish in Mostar, world.leap in a town whose world.fish are the trout that swim in circles)
  const FS = world.leap || (world.fish?.x !== undefined ? world.fish : null), fishHome = new THREE.Vector3(FS?.x, (FS?.y ?? 0) + 0.55, FS?.z), fish = new THREE.Group(); fish.position.copy(fishHome); fish.rotation.x = -0.7;
  if (FS) {
    scene.add(fish); BEASTS.fish({ root: fish, weld: painter('fish', fishHome, 1).weld });
  }
  const birdD = new THREE.Vector3();

  // ---- smoke from a chimney: still curls in the sketch, then it rises and drifts ----
  const smokes = (world.smoke || []).map((SM, k) => {
    const SMP = painter('smoke', new THREE.Vector3(SM.x, SM.y + 1.6, SM.z), 3.6);
    return { SM, k, puffs: Array.from({ length: 9 }, (_, i) => {      // (each a little cloud of four balls: one alone looks like a ball, not like smoke)
      const m = SMP.weld(scene, [[0, 0, 0, 0.74], [0.58, -0.16, 0.14, 0.5], [-0.56, -0.1, -0.12, 0.54], [0.12, 0.46, -0.06, 0.5]].map(([x, y, z, r]) => ({ geo: G.ball, col: i % 2 ? '#e2dfd8' : '#d0ccc4', bleed: '#b4b0a8', m: new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, z) })));
      m.rotation.set(0, i * 2.4, (i % 3 - 1) * 0.5); return m;
    }) };
  });
  // ---- the šadrvan: eight thin streams fall from the rim of its upper bowl into the basin (still in the sketch) ----
  const FT = world.fountain || { x: 0, y: 0, z: 0 }, FTP = world.fountain ? painter(world.fountainTag || 'fountain', new THREE.Vector3(FT.x, FT.y + 1.6, FT.z), 2.4) : null;
  const FALL = 0.574, DROPS = 16, R0F = 0.86, R1F = 1.3, Y0F = FT.y + 2.29, VY0 = 0.25;      // seconds to fall; from the rim to the water
  const streams = Array.from({ length: world.fountain ? 8 : 0 }, (_, i) => {
    const a = (i + 0.5) * Math.PI / 4, dx = Math.sin(a), dz = Math.cos(a);
    return { dx, dz, drops: Array.from({ length: DROPS }, () => { const m = FTP(G.ball, '#bfe4ea', scene, 0, 0, 0, '#7fc0cc'); m.clear(); m.scale.set(0.024, 0.075, 0.024); return m; }) };
  });
  const flow = (time) => {
    for (const s of streams) s.drops.forEach((m, k) => {
      const u = ((k / DROPS) + time / FALL) % 1, t = u * FALL, r = R0F + (R1F - R0F) * u;
      m.position.set(FT.x + s.dx * r, Y0F + VY0 * t - 4.9 * t * t, FT.z + s.dz * r);
    });
  };
  flow(0);
  // ---- the traffic light by the road: red until the town wakes, then it cycles ----
  const lamps = [];
  if (world.light) {
  const TL = world.light, tlp = new THREE.Vector3(TL.x, TL.y, TL.z), TLP = painter('light', tlp, 2.6), tlg = new THREE.Group(); tlg.position.copy(tlp); scene.add(tlg);
  rod(TLP, tlg, [0, 0, 0], [0, 3, 0], 0.06, '#3a3e42');
  { const h = TLP(G.box, '#2e3236', tlg, 0, 3.45, 0, '#1e2124'); h.scale.set(0.34, 1.05, 0.3); }
  const DIM = ['#5a2a26', '#5a4a22', '#22482e'], ON = ['#ee3a2a', '#f6c22a', '#3fcf62'];
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y = 3.45 + (1 - i) * 0.32, z = sd * 0.15;
    TLP(G.disc, DIM[i], tlg, 0, y, z).scale.set(0.11, 0.11, 0.02);
    const on = TLP(G.disc, ON[i], tlg, 0, y, z + sd * 0.012); on.scale.set(0.112, 0.112, 0.02); on.visible = i === 0; lamps.push({ on, i });
    TLP(G.box, '#2e3236', tlg, 0, y + 0.13, z + sd * 0.07).scale.set(0.24, 0.02, 0.13);
  }
  block(TL.x, TL.y + 1.5, TL.z, 0.2, 3, 0.2, { wall: true }); block(TL.x, TL.y + 3.45, TL.z, 0.36, 1.07, 0.34, { orb: 'semafor' });
  }
  // ---- the flag in front of the school: hangs still in the sketch, then waves ----
  const cloth = []; let waveFlag = () => {};
  if (world.flag) {
  const FL = world.flag, flp = new THREE.Vector3(FL.x, FL.y, FL.z), FLP = painter('flag', flp.clone().setY(FL.y + FL.h - 0.7), 2.4), flg = new THREE.Group(); flg.position.copy(flp); scene.add(flg);
  rod(FLP, flg, [0, 0, 0], [0, FL.h + 0.1, 0], 0.06, '#d9d6cf');
  FLP(G.ball, '#c9a23a', flg, 0, FL.h + 0.14, 0, '#a07a25').scale.setScalar(0.11);
  const FW = 2.1, FH = 1.05, ftop = FL.h - 0.08;
  // a piece of the cloth: a fine grid bent into shape (u across, v down), so it can ripple with the rest
  const piece = (shape, col, bleed, z, nu = 12, nv = 6) => {
    const geo = new THREE.PlaneGeometry(1, 1, nu, nv), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const [x, y] = shape(pa.getX(i) + 0.5, 0.5 - pa.getY(i)); pa.setXYZ(i, x, ftop - y, z); }
    const back = geo.clone(), ix = back.index.array;     // figures are one-sided: the cloth needs a face on each side
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; }
    for (const g of [geo, back]) {
      g.computeVertexNormals();
      const m = FLP(g, col, flg, 0, 0, 0, bleed); m.clear();     // no outline shell: on a flat cloth it would cover the whole face
      cloth.push({ m, base: Float32Array.from(m.geometry.attributes.position.array), z });
    }
  };
  piece((u, v) => [0.06 + u * FW, v * FH], '#1f3f9a', '#132c73', 0, 16, 8);                                  // blue field
  for (const z of [0.012, -0.012]) {
    piece((u, v) => { const xl = 0.255 + v * 0.46, xr = 0.715; return [0.06 + (xl + u * (xr - xl)) * FW, v * FH]; }, '#f2c230', '#d9a625', z);   // yellow triangle
    for (let k = 0; k < 7; k++) {         // the stars along its long side
      const cx = 0.17 + k * 0.077, cy = (k + 0.4) / 7.4, r = 0.035;
      piece((u, v) => [0.06 + (cx + (u - 0.5) * r * 2) * FW, (cy + (v - 0.5) * r * 2 * FW / FH) * FH], '#fbf7ec', '#e6dfd0', z * 1.6, 2, 2);
    }
  }
  block(FL.x, FL.y + FL.h / 2, FL.z, 0.16, FL.h, 0.16, { wall: true }); block(FL.x + 0.06 + FW / 2, FL.y + ftop - FH / 2 - 0.06, FL.z, FW + 0.1, FH + 0.2, 0.36, { wall: true });     // the cloth (thick enough for its ripple) block(FL.x, FL.y + FL.h + 0.12, FL.z, 0.3, 0.12, 0.3, { orb: 'zastava' });
  // its ink outline, bent with the cloth (a flat cloth gets no outline shell, so it is drawn as a line)
  const rim = [];
  for (let i = 0; i < 16; i++) rim.push([0.06 + (i / 16) * FW, 0]);
  for (let i = 0; i < 8; i++) rim.push([0.06 + FW, (i / 8) * FH]);
  for (let i = 16; i > 0; i--) rim.push([0.06 + (i / 16) * FW, FH]);
  for (let i = 8; i > 0; i--) rim.push([0.06, (i / 8) * FH]);
  const rimGeo = new LineSegmentsGeometry().setPositions(new Float32Array(rim.length * 6)), rimLine = new LineSegments2(rimGeo, inkMaterial);
  rimLine.frustumCulled = false; flg.add(rimLine);
  const bend = (x, y, t, alive) => {      // -> [height, sideways] of a point of the cloth
    const u = Math.max(0, x - 0.06) / FW;
    const ripple = alive ? Math.sin(x * 2.6 - t * 5.2 + y * 0.6) * 0.16 + Math.sin(x * 4.1 - t * 7.9) * 0.05 : Math.sin(x * 2.6 + y * 0.6) * 0.07;
    return [y - (alive ? 0.04 : 0.12) * u * u, ripple * u];
  };
  waveFlag = (t, alive) => {
    for (const { m, base, z } of cloth) {
      const pa = m.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) { const [y, dz] = bend(base[i * 3], base[i * 3 + 1], t, alive); pa.setY(i, y); pa.setZ(i, z + dz); }
      pa.needsUpdate = true;
    }
    const ra = rimGeo.attributes.instanceStart.data, arr = ra.array;
    rim.forEach(([x, v], i) => {
      const [x2, v2] = rim[(i + 1) % rim.length], [ya, za] = bend(x, ftop - v, t, alive), [yb, zb] = bend(x2, ftop - v2, t, alive);
      arr.set([x, ya, za, x2, yb, zb], i * 6);
    });
    ra.needsUpdate = true;
  };
  waveFlag(0, false);
  }

  // ---- the football ----
  const kickers = list.filter((p) => p.o.ball !== undefined).sort((a, b) => a.o.ball - b.o.ball);
  const ballHome = new THREE.Vector3(...(world.ball || [31.2, 12.29, 76.2])), ball = kickers.length ? painter('ball', ballHome, 1)(G.ball, '#f8f4ea', scene, 0, 0, 0, '#cfd6d8') : new THREE.Object3D();
  if (kickers.length) painter('ball', ballHome, 1)(small.PATCHES, '#2f2c2a', ball, 0, 0, 0, '#1c1a18');
  ball.scale.setScalar(0.17); ball.position.copy(ballHome);
  const ballBlock = kickers.length ? block(ballHome.x, ballHome.y, ballHome.z, 0.4, 0.4, 0.4, { wall: true, person: true }) : new THREE.Object3D(), dogP = new THREE.Vector3();
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();

  // ---- the slide: where the sliding child is at each moment of its round ----
  const SLD = world.slide || { x: 0, y: 0, z: 0 }, kidS = 1.05 * 0.66, seatDrop = 0.36 * 0.66;
  const WALK = [[-6.1, 0, 0], [-6.1, 0, 1.7], [2.3, 0, 1.7], [2.0, 0, 0]].map((a) => new THREE.Vector3(...a));
  const TOPSEAT = new THREE.Vector3(-0.45, 1.96 - seatDrop, 0), FOOT = new THREE.Vector3(-5.35, 0.28 - seatDrop, 0), LAND = new THREE.Vector3(0.45, 1.96, 0);
  // the climb: the foot of the ladder, each of its five rungs, then the platform (the rungs are built in world.js)
  const CLIMB = [new THREE.Vector3(1.78, 0, 0), ...[0, 1, 2, 3, 4].map((i) => new THREE.Vector3(1.52 - i * 0.18 + 0.03, 0.3 + i * 0.37 + 0.035, 0)), LAND];
  function slideAt(T, out) {    // returns: sit (0..1), facing, walking (0..1)
    const t = T % 10.5; let sit = 0, ry = -Math.PI / 2, walk = 0;
    if (t < 1.2) { out.lerpVectors(TOPSEAT, FOOT, (t / 1.2) ** 1.6); sit = 1; }
    else if (t < 1.8) { const u = sm((t - 1.2) / 0.6); out.lerpVectors(FOOT, WALK[0], u); sit = 1 - u; }
    else if (t < 7) {
      const u = (t - 1.8) / 5.2 * 11.83; walk = 1;
      if (u < 1.7) { out.lerpVectors(WALK[0], WALK[1], u / 1.7); ry = 0; } else if (u < 10.1) { out.lerpVectors(WALK[1], WALK[2], (u - 1.7) / 8.4); ry = Math.PI / 2; } else { out.lerpVectors(WALK[2], WALK[3], (u - 10.1) / 1.73); ry = Math.PI; }
    } else if (t < 7.3) { out.lerpVectors(WALK[3], CLIMB[0], (t - 7) / 0.3); walk = 1; }
    else if (t < 8.6) {         // one rung at a time: a quick step up, a short pause
      const u = (t - 7.3) / 1.3 * (CLIMB.length - 1), i = Math.min(CLIMB.length - 2, Math.floor(u)), f = u - i;
      out.lerpVectors(CLIMB[i], CLIMB[i + 1], sm(Math.min(1, f / 0.6))); return [0, ry, 0, i % 2 ? f : -f || 0.01];
    }
    else if (t < 9.2) { const u = sm((t - 8.6) / 0.6); out.lerpVectors(LAND, TOPSEAT, u); sit = u; }
    else { out.copy(TOPSEAT); sit = 1; }
    return [sit, ry, walk, 0];
  }

  // ---- the cat ----
  const C = world.cat || { x: 0, y: -999, z: 0, x0: 0, x1: 0 }, cpos = new THREE.Vector3(C.x, C.y, C.z);
  const cat = new THREE.Group(); cat.position.copy(cpos);
  const cbody = new THREE.Group(); cat.add(cbody);
  const chead = new THREE.Group(); chead.position.set(0.38, 0.6, 0); cbody.add(chead);
  const ctail = new THREE.Group(); ctail.position.set(-0.4, 0.4, 0); cbody.add(ctail);
  const clegs = [[0.24, 0.1], [0.24, -0.1], [-0.24, 0.1], [-0.24, -0.1]].map(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0.26, z); cbody.add(g); return g; });
  if (world.cat) {
    scene.add(cat);
    const along = (g) => { const t = grp(g, 0, 0, 0); t.rotation.y = Math.PI / 2; t.scale.setScalar(1.08); return t; };      // (it faces along its wall, +x)
    BEASTS.cat({ body: along(cbody), hd: along(chead), tl: along(ctail), legs: clegs.map(along), weld: painter('cat', cpos, 1.4).weld });
  }
  const catS = { walk: 0, x: C.x, dir: 1, rest: 2 };
  const CAT_SIT = { tilt: 0.5, drop: 0.04, front: 1.17, hind: 0.95, walkY: 0.0 };

  return {
    flagCloth: cloth, animals,
    list, cat, ball, ducks, pigeons, squirrel, kitten, fish, beasts: [...jahAnimals, ...neuAnimals, ...blAnimals, ...tuzAnimals],
    fishJumpAt(t) { fishT0 = t; },
    applaud() { for (const p of list) if (p.o.kind === 'watch') p.cheer = true; },
    launchPigeons(dur = 9) { pigeonsForced = dur; for (const q of pigeons) { q.mode = 'fly'; q.t = 0; q.back = 0; for (const w of q.wings) w.visible = true; q.rest.visible = false; } this.onScatter?.(); },
    update(dt, time, life, bird) {
      const mv = this.movers = [];      // whatever is walking this frame (where, which way, how wide): main.js lifts the bird out of their way
      const go = (pos, ry, r, h, v = 1.2) => mv.push({ x: pos.x, y: pos.y, z: pos.z, fx: Math.sin(ry), fz: Math.cos(ry), r, h, v });      // v: how fast it comes (the faster, the sooner the bird must go)
      const alive = life > 0.5;
      for (const p of list) {
        const t = time * (alive ? 1 : 0) + p.phase, [a0, a1] = p.arms, o = p.o;
        if (o.kind === 'walk' || o.kind === 'bike' || o.kind === 'skate') {
          const speed = o.speed || 1.25;
          if (alive && o.dog) {      // with a dog: a loop with a U-turn at each end (turning away from the dog, so it stays on the outside), never a turn on the spot
            p.loopS = (p.loopS + dt * speed) % loopLen(p); loopAt(p, p.loopS);
          } else if (alive) {
            p.s += p.dir * dt * speed / p.from.distanceTo(p.to); if (p.s > 1 || p.s < 0) { p.dir *= -1; p.s = Math.min(1, Math.max(0, p.s)); }
            p.root.position.lerpVectors(p.from, p.to, p.s);
            const want = Math.atan2((p.to.x - p.from.x) * p.dir, (p.to.z - p.from.z) * p.dir);
            p.root.rotation.y += Math.atan2(Math.sin(want - p.root.rotation.y), Math.cos(want - p.root.rotation.y)) * k(o.kind === 'bike' ? 2.5 : 5, dt);
          }
          if (alive) {
            p.block.matrixWorld.setPosition(p.root.position.x, p.root.position.y + p.sc, p.root.position.z);
            go(p.root.position, p.root.rotation.y, (o.kind === 'bike' ? 0.9 : 0.45) * p.sc, 1.9 * p.sc, speed);
          }
          if (o.kind === 'bike') {
            const ph = alive ? t * 5.2 : 1.1;
            p.legs.forEach((l, i) => { const s = Math.sin(ph + i * Math.PI); l.hip.rotation.x = -1.0 + s * 0.45; l.knee.rotation.x = 1.25 - s * 0.55; });
            if (alive) for (const w of p.wheels) w.rotation.x += dt * speed / 0.37;
            p.hips.position.y = 1.03;
          } else {
            const run = speed > 2, cad = 5.2 * Math.sqrt(speed / 1.25) / Math.sqrt(p.sc), sw = alive ? Math.sin(t * cad) * (run ? 0.85 : 0.5) : run ? 0.85 : 0.42;
            p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s - (run ? 0.15 : 0); l.knee.rotation.x = Math.max(0, -s) * (run ? 1.5 : 0.9) + (run ? 0.35 : 0); });
            a0.sh.rotation.x = sw * (run ? 1 : 0.6); if (!o.dog) a1.sh.rotation.x = -sw * (run ? 1 : 0.6); // the hips sit as high as the lower foot reaches (bent knees: lower), so a foot is always on the ground; then the stride's bounce
            if (o.kind === 'skate') {      // skating: a long push to one side, then the other, arms out for balance
              const g = alive ? Math.sin(t * 2.2) : 0.6;
              p.legs.forEach((l, k) => { const s = k ? 1 : -1, push = Math.max(0, g * s); l.hip.rotation.set(0.25 * push, 0, s * 0.32 * push); l.knee.rotation.x = 0.35 - 0.2 * push; });
              for (const a of p.arms) { a.sh.rotation.set(-0.2, 0, a.s * 0.7); a.el.rotation.x = -0.3; } p.torso.rotation.x = 0.25; p.torso.rotation.y = g * 0.2;
            }
            if (run) {      // a run: push off behind, heel kicks up as the knee folds, the leg swings through and reaches to land;
              // arms pump against the legs, shoulders twist with them, the head stays steady, a slight forward lean
              const cyc = (Z_LAND - Z_OFF) * p.root.scale.x / STANCE;      // metres per cycle (two steps): the planted foot moves back exactly as fast as he runs
              const u0 = alive ? (t * speed / cyc) % 1 : 0.2, hipY = runHipY((u0 * 2) % 1);
              p.legs.forEach((l, k) => {
                const u = (u0 + k * 0.5) % 1; [l.hip.rotation.x, l.knee.rotation.x] = runLeg(u, hipY);
                const flat = u < STANCE ? 1 : Math.max(0, 1 - (u - STANCE) / 0.12, (u - 0.85) / 0.15);      // the planted foot lies flat on the street; in the air it hangs with the shin
                l.foot.rotation.x = Math.PI / 2 - flat * (l.hip.rotation.x + l.knee.rotation.x);
              });
              p.arms.forEach((a, k) => {      // each arm swings against the leg on its own side; the elbow folds more as the arm comes forward
                const fw = -Math.cos(2 * Math.PI * ((u0 + k * 0.5 + 0.08) % 1));
                a.sh.rotation.set(-0.15 - 0.65 * fw, 0, a.s * 0.1); a.el.rotation.x = -1.3 - 0.35 * Math.max(0, fw);
              });
              const tw = Math.cos(2 * Math.PI * (u0 + 0.08));
              p.torso.rotation.x = 0.16; p.torso.rotation.y = -0.12 * tw; p.head.rotation.y = 0.1 * tw; p.head.rotation.x = -0.1;
              p.runHipY = hipY;
            }
            const reach = p.legs.length ? Math.max(...p.legs.map((l) => 0.42 * Math.cos(l.hip.rotation.x) + 0.42 * Math.cos(l.hip.rotation.x + l.knee.rotation.x) + 0.08)) : 0.92;
            p.hips.position.y = run ? p.runHipY : reach;      // (a run sets its own height: the planted foot is solved onto the ground, and he is airborne between steps)
            if (p.legs.length && !run) {      // then exactly: the lowest point of either foot onto the ground
              // (frozen in the sketch the pose is the same in every picture: it is worked out once, as long as he is turned and sized as he was then)
              const q = p.root.quaternion, f = alive ? null : p.frozen;
              if (f && f[0] === q.x && f[1] === q.y && f[2] === q.z && f[3] === q.w && f[4] === p.root.scale.y && f[5] === p.hips.position.y) p.hips.position.y = f[6];
              else {
                p.root.updateMatrixWorld(true); let low = Infinity; const from = p.hips.position.y;
                for (const l of p.legs) { const pa = l.foot.geometry.attributes.position; for (let k = 0; k < pa.count; k++) low = Math.min(low, tmpA.fromBufferAttribute(pa, k).applyMatrix4(l.foot.matrixWorld).y); }
                p.hips.position.y -= (low - p.root.position.y) / p.root.scale.y; p.frozen = alive ? null : [q.x, q.y, q.z, q.w, p.root.scale.y, from, p.hips.position.y];
              }
            }
            if (!run) p.hips.position.y += alive ? Math.abs(Math.cos(t * cad)) * 0.015 : 0;
            // (the run's lean and arms are set above)     // leaning in, elbows bent: running
            if (o.dog) {
              const ds = alive ? Math.sin(t * 11) * 0.5 : 0.3;
              p.dogLegs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? ds : -ds); });
              p.dogTail.rotation.z = alive ? Math.sin(t * 9) * 0.5 : 0.2; p.dogHead.rotation.y = alive ? Math.sin(t * 0.8) * 0.3 : 0.25; p.dog.position.y = alive ? Math.abs(Math.sin(t * 11)) * 0.02 : 0;
              p.dog.getWorldPosition(dogP); p.dogBlock.matrixWorld.setPosition(dogP.x, dogP.y + 0.4, dogP.z);
              if (alive && (p.nextBark = (p.nextBark ?? 3 + R() * 5) - dt) <= 0) { p.nextBark = 10 + R() * 10; p.barkT = 0; this.onBark?.(dogP); }      // a bark every 10 to 20 s: a few on every lap (about 40 s)
              // a bark: two woofs (at 0 and 0.4 s, as in the sound). For each the nose comes up, the jaw drops and the head snaps
              // forward and down; the tail stands up meanwhile
              p.barkT += dt;
              const woof = (t0) => { const u = (p.barkT - t0) / 0.22; return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; }, wf = Math.max(woof(0), woof(0.4)), barking = p.barkT < 0.75;
              p.dogHead.rotation.x = -0.35 * wf + (barking ? 0.06 : 0); p.dogJaw.rotation.x = 0.55 * wf;
              if (barking) { p.dogHead.rotation.y *= 0.3; p.dogTail.rotation.x = -1.3; p.dogTail.rotation.z *= 0.4; } else p.dogTail.rotation.x = -0.9;
              if (alive) go(dogP, p.root.rotation.y, 0.5, 0.7);      // a bark now and then (the sound is played in main.js)
            }
          }
        } else if (o.kind === 'watch') {
          if (p.cheer && alive) {
            const want = Math.atan2(0.5 - o.x, 10.5 - o.z); p.root.rotation.y += (want - p.root.rotation.y) * k(3, dt); p.head.rotation.x = 0.4; p.torso.rotation.x = 0.12;      // looking down at the water where he landed
            const f = p.f ||= 2.2 + R() * 1.5, wave = Math.sin(t * 0.31 * f + p.phase * 2) > 0.2, j = Math.max(0, Math.sin(t * f)) ** 2;
            p.root.position.y = p.y0 + j * (wave ? 0.16 : 0.06);
            for (const a of p.arms) {
              if (wave) { a.sh.rotation.x += (-2.4 + Math.sin(t * 2.3 * f + a.s) * 0.25 - a.sh.rotation.x) * k(8, dt); a.sh.rotation.z = a.s * 0.5; a.el.rotation.x = -0.25; }     // arms up and apart in a V, cheering (hands clear of the head)
              else { a.sh.rotation.x += (-1.15 - a.sh.rotation.x) * k(8, dt); a.sh.rotation.z = -a.s * (0.3 + 0.16 * Math.sin(t * 6.5 * f)); a.el.rotation.x = -0.6; }                    // clapping
            }
          } else { a0.sh.rotation.x += ((o.look === 0 ? -2.2 : 0) - a0.sh.rotation.x) * k(5, dt); a0.sh.rotation.z = o.look === 0 ? 0.5 : -0.08; a1.sh.rotation.x += (0 - a1.sh.rotation.x) * k(5, dt); a1.sh.rotation.z = 0.08; }
          p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.25 : 0; p.torso.rotation.y = alive && !p.cheer ? Math.sin(t * 0.4) * 0.1 : 0;
        } else if (o.kind === 'sit') {
          a0.sh.rotation.x = -0.55 + (alive ? Math.sin(t * 2.6) * 0.4 : 0); a1.sh.rotation.x = -0.3 + (alive ? Math.sin(t * 1.9 + 1) * 0.25 : 0);
          p.head.rotation.y = alive ? Math.sin(t * 0.9) * 0.4 : 0.2; p.head.rotation.x = alive ? Math.sin(t * 2.1) * 0.08 : 0;
        } else if (o.kind === 'sell') {
          a1.sh.rotation.x = -1.7 + (alive ? Math.sin(t * 4.5) * 0.35 : 0); a1.sh.rotation.z = -0.25; a0.sh.rotation.z = -0.35; a0.sh.rotation.x = -0.2;
          p.torso.rotation.y = alive ? Math.sin(t * 0.8) * 0.3 : 0;
        } else if (o.kind === 'muezzin') {
          if (o.robe) { reach(a0, -0.205, 0.83, 0.06, 1.1); reach(a1, 0.205, 0.83, 0.06, 1.1); }      // (Mostar's: he calls to prayer with his hands at his ears, elbows out; the guide of Visoko keeps the raised arm)
          else { a1.sh.rotation.x = -2.25; a1.sh.rotation.z = 0.75; }
          p.root.rotation.y = (o.ry || 0) + (alive ? Math.sin(t * 0.45) * 0.7 : 0);
        } else if (o.kind === 'girl') {
          a0.sh.rotation.x = -0.9; a1.sh.rotation.x = -1.3; a1.sh.rotation.z = alive ? -0.3 + Math.sin(t * 5) * 0.3 : -0.3; p.head.rotation.x = 0.25; p.torso.rotation.y = alive ? Math.sin(t * 0.9) * 0.12 : 0;
        } else if (o.kind === 'boy') {
          a1.sh.rotation.x = -2.5 + (alive ? Math.sin(t * 1.6) * 0.12 : 0); a0.sh.rotation.z = -0.3; p.head.rotation.x = -0.45; p.root.rotation.z = alive ? Math.sin(t * 1.3) * 0.03 : 0;
        } else if (o.kind === 'eat') {       // a lick, a look around, another lick
          const lick = alive ? Math.max(0, Math.sin(t * 1.5)) : 0.5;
          a1.sh.rotation.set(-0.3 - lick * 0.12, -0.95, 0.8); a1.el.rotation.x = -1.75 - lick * 0.12; p.head.rotation.x = 0.1 + lick * 0.2; p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.3 * (1 - lick) : 0; a0.sh.rotation.z = -0.1;
          // (arm and wrist found by search: the cone leans 26 degrees towards her face, 10 to the side; at each lick the top scoop reaches her lips, 1 cm short; still, 4 cm off; her arm clear of her chest, nothing in her head)
        } else if (o.kind === 'photo') {     // lowers the camera to look, lifts it again
          const up = alive ? sm(Math.sin(t * 0.6) * 2 + 1.2) : 1;
          p.camera.position.set(0, 0.52 + 0.35 * up, 0.32 - 0.11 * up); p.camera.rotation.x = 0.4 * (1 - up); for (const i of [0, 1]) hold(p, i, p.camera, i ? 0.125 : -0.125, -0.02, 0, 0.35);
          p.head.rotation.x = 0.4 * (1 - up);
        } else if (o.kind === 'swimmer') {   // front crawl, up and down the river
          if (alive) {
            // a lap: up one lane, a U-turn onto a parallel lane (towards the middle of the river), back down it and a U-turn
            // home, so he swims round each turn instead of spinning on the spot
            const L = p.from.distanceTo(p.to), r = 1, dx = (p.to.x - p.from.x) / L, dz = (p.to.z - p.from.z) / L;
            const sd = Math.sign(-p.from.x) || 1, nx = dz * sd, nz = -dx * sd, nf = nx * -p.from.x > 0 ? 1 : -1, Nx = nx * nf, Nz = nz * nf;
            const lap = 2 * L + 2 * Math.PI * r; p.u = ((p.u ?? 0) + dt * o.speed) % lap; const u = p.u;
            let px, pz, vx, vz;
            if (u < L) { px = p.from.x + dx * u; pz = p.from.z + dz * u; vx = dx; vz = dz; }
            else if (u < L + Math.PI * r) { const a = (u - L) / r, cx = p.to.x + Nx * r, cz = p.to.z + Nz * r; px = cx - Nx * r * Math.cos(a) + dx * r * Math.sin(a); pz = cz - Nz * r * Math.cos(a) + dz * r * Math.sin(a); vx = Nx * Math.sin(a) + dx * Math.cos(a); vz = Nz * Math.sin(a) + dz * Math.cos(a); }
            else if (u < 2 * L + Math.PI * r) { const w = u - L - Math.PI * r; px = p.to.x + 2 * Nx * r - dx * w; pz = p.to.z + 2 * Nz * r - dz * w; vx = -dx; vz = -dz; }
            else { const a = (u - 2 * L - Math.PI * r) / r, cx = p.from.x + Nx * r, cz = p.from.z + Nz * r; px = cx + Nx * r * Math.cos(a) - dx * r * Math.sin(a); pz = cz + Nz * r * Math.cos(a) - dz * r * Math.sin(a); vx = -Nx * Math.sin(a) - dx * Math.cos(a); vz = -Nz * Math.sin(a) - dz * Math.cos(a); }
            const ry = Math.atan2(vx, vz); p.root.rotation.y = ry;
            p.root.position.set(px, p.from.y, pz).addScaledVector(birdD.set(Math.sin(ry), 0, Math.cos(ry)), -0.95);
            go(birdD.set(px, p.from.y, pz), ry, 0.6, 0.6);
            // the arms: over the water reaching forward, under it pulling back. His body rolls with the strokes (the side
            // whose arm is out of the water comes up), and every second stroke he turns his face out on the right to breathe
            const ph = t * 3.2, roll = -Math.sin(ph) * 0.4;
            a0.sh.rotation.x = ph % 6.283; a1.sh.rotation.x = (ph + Math.PI) % 6.283;
            const c1 = ((ph + Math.PI) % 6.283) / 6.283, breath = sm((c1 - 0.02) / 0.12) * (1 - sm((c1 - 0.32) / 0.14));      // (as the right arm leaves the water)
            p.torso.rotation.y = roll + 0.15 * breath; p.head.rotation.y = -roll * 0.8 + 1.0 * breath;
          }
          p.legs.forEach((l, i) => { l.hip.rotation.x = (alive ? Math.sin(t * 9 + i * Math.PI) : i ? 0.2 : -0.2) * 0.3; });
          p.root.position.y = p.y0 + (alive ? Math.sin(t * 3.2) * 0.02 : 0);
          // his collision box: his body, from his feet to his reaching hands, turned the way he swims (still or moving)
          const ry = p.root.rotation.y; birdD.set(Math.sin(ry), 0, Math.cos(ry));
          p.block.matrixWorld.compose(tmpA.copy(p.root.position).addScaledVector(birdD, 1.1).setY(0.3), p.block.quaternion.setFromAxisAngle(UPY, ry), tmpB.set(1.0, 1.1, 2.3));
        } else if (o.kind === 'fisher') {    // waits; now and then lifts the rod a little
          const tug = alive ? Math.max(0, Math.sin(t * 0.7)) ** 6 : 0;
          p.rod.rotation.x = -tug * 0.12 + (alive ? Math.sin(t * 1.3) * 0.01 : 0); p.head.rotation.y = alive ? Math.sin(t * 0.3) * 0.2 : 0; p.float.position.y = -1.62 + (alive ? Math.sin(t * 2.2) * 0.03 : 0);
        } else if (o.kind === 'drink') {     // the cup at his lips, sipping; now and then he lowers it to the saucer and lifts it again
          // the cup leads and his left hand follows it, laid round its far side; its rim is at his lips and it is tipped towards him as he drinks. The other hand rests on his knee
          const sip = alive ? sm(Math.sin(t * 0.7) * 2.6 + 1.1) : 1, tip = 0.62 * sm(sip * 2 - 1), way = sm(sip * 1.6 - 0.1);
          p.torso.rotation.x = 0.16 * (1 - sip); p.head.rotation.x = -0.2 * sip; p.head.rotation.y = alive ? Math.sin(t * 0.4) * 0.3 * (1 - sip) : 0;
          p.cup.position.set(0, 1.318, 0.14).lerp(birdD.set(...p.rest), 1 - way); p.cup.position.y += way < 1 ? 0.06 * Math.sin(Math.PI * way) : 0; p.cup.position.z += (0.067 * Math.cos(tip) + 0.116 * Math.sin(tip)) * way; p.cup.position.y -= (0.116 * Math.cos(tip) - 0.067 * Math.sin(tip)) * way;
          p.cup.rotation.x = -tip; hold(p, 1, p.cup, 0.098, 0.05, 0.012, 0.75); reach(a0, -0.12, 0.125, 0.2, 0.7);
        } else if (o.kind === 'argue') {     // leaning in, hands flying, taking turns
          const mine = alive ? sm(Math.sin(t * 0.7 + (o.woman ? Math.PI : 0)) * 3) : o.woman ? 0 : 1, w = alive ? Math.sin(t * 9) : 0.5;
          // whoever is speaking throws their hands up and apart; the other sits back with arms crossed, shaking their head
          p.torso.rotation.x = -0.08 + 0.3 * mine; p.head.rotation.x = -0.1; p.head.rotation.y = alive ? Math.sin(t * 6) * 0.25 * (1 - mine) : 0;
          for (const a of p.arms) {
            a.sh.rotation.set(-0.55 - (0.95 + w * 0.3 * a.s) * mine, 0, a.s * (-0.45 + 1.05 * mine));
            a.el.rotation.x = -1.9 + (1.3 + w * 0.4) * mine;
          }
        } else if (o.kind === 'wait') {      // looks down the road, checks her watch, shifts her weight
          const watch = alive ? sm(Math.sin(t * 0.5) * 3 - 1.8) : 0;
          a0.sh.rotation.x = -0.9 * watch; a0.el.rotation.x = -1.5 * watch; p.head.rotation.x = 0.35 * watch; p.head.rotation.y = alive ? Math.sin(t * 0.35) * 0.7 * (1 - watch) : 0.5; p.root.rotation.z = alive ? Math.sin(t * 0.6) * 0.03 : 0;
        } else if (o.kind === 'post') {      // three knocks on the door, a wait, a glance around, three more
          const c = alive ? (time + p.phase) % 4.4 : 0.35, kc = (c - 0.1) / 0.3, knocking = kc >= 0 && kc < 3;
          p.raise += ((alive ? (c < 1.6 ? 1 : 0.15) : 1) - p.raise) * k(7, dt);
          const tap = knocking ? Math.sin((kc % 1) * Math.PI) : 0;
          a1.sh.rotation.set(-1.45 * p.raise, 0, -0.12); a1.el.rotation.x = -0.6 * p.raise - 0.75 * tap;
          a0.sh.rotation.set(-0.45, 0, 0.1); a0.el.rotation.x = -0.9;
          p.head.rotation.y = alive && !knocking && c > 1.8 ? Math.sin(c * 1.4) * 0.45 : 0; p.head.rotation.x = 0.05;
          const kn = knocking ? Math.floor(kc + 0.5) : -1;
          if (alive && knocking && kn !== p.lastK && kc % 1 > 0.5) { p.lastK = kn; this.onKnock?.(p.root.position); }
          if (!knocking) p.lastK = -1;
        } else if (o.kind === 'hammer') {      // a few quick blows, a look at the work, again
          const c = alive ? (time + p.phase) % 3.2 : 0.2, beat = c < 2 ? Math.max(0, Math.sin(c * Math.PI * 3)) : 0;
          a1.sh.rotation.set(-0.55 - 1.1 * beat, 0, 0.05); a1.el.rotation.x = -0.6 - 0.5 * beat;
          p.head.rotation.x = 0.35; p.torso.rotation.x = 0.18; p.head.rotation.y = alive && c > 2.2 ? Math.sin(c * 3) * 0.2 : 0;
        } else if (o.kind === 'sled' || o.kind === 'ski') {      // down the slope (the skier in long turns), a pause at the bottom, then from the top again
          // there in long turns, a pause, then back again along the side in a straight glide (never jumping back to the start)
          const run = o.run, back = run.dur * 1.3, total = run.dur + 1.5 + back + 1.0, c = alive ? (time * 1 + p.phase * 3) % total : null;
          let e, side, turn, rev = false;
          if (c === null) { const u = o.still ?? 0.5; e = u * u * (3 - 2 * u) * 0.25 + u * 0.75; side = o.kind === 'ski' ? Math.sin(e * Math.PI * 5) * 3.2 : 0; turn = o.kind === 'ski' ? Math.cos(e * Math.PI * 5) * 0.55 : 0; }
          else if (c < run.dur) { const u = c / run.dur; e = u * u * (3 - 2 * u) * 0.25 + u * 0.75; side = o.kind === 'ski' ? Math.sin(e * Math.PI * 5) * 3.2 : 0; turn = o.kind === 'ski' ? Math.cos(e * Math.PI * 5) * 0.55 : 0; }
          else if (c < run.dur + 1.5) { e = 1; side = 0; turn = 0; }
          else if (c < run.dur + 1.5 + back) { const u = (c - run.dur - 1.5) / back; e = 1 - u; side = -4.5 * Math.min(1, u * 6, (1 - u) * 6); turn = 0; rev = true; }
          else { e = 0; side = 0; turn = 0; }
          tmpA.set(run.from[0] + (run.to[0] - run.from[0]) * e + side, run.from[1] + (run.to[1] - run.from[1]) * e, run.from[2] + (run.to[2] - run.from[2]) * e);
          p.root.position.copy(tmpA); p.root.position.y += (o.lift ?? 0.05);
          const dir = Math.atan2(run.to[0] - run.from[0], run.to[2] - run.from[2]);
          p.root.rotation.y = dir + turn + (rev ? Math.PI : 0); p.root.rotation.z = -turn * 0.35;
          p.block.matrixWorld.setPosition(tmpA.x, tmpA.y + p.sc, tmpA.z);
          if (o.kind === 'sled') { a0.sh.rotation.x = alive ? -0.5 + Math.sin(t * 9) * 0.05 : -0.5; p.head.rotation.x = -0.1; }
        } else if (o.kind === 'chop') {      // the axe up over his head, down onto the log, again
          const c = alive ? (time + p.phase) % 2.4 : 0.4, up = c < 1.3 ? Math.sin(c / 1.3 * Math.PI / 2) : Math.max(0, 1 - (c - 1.3) / 0.18);
          for (const a of p.arms) { a.sh.rotation.set(-0.55 - 2.1 * up, 0, a.s * -0.25); a.el.rotation.x = -0.3 - 0.5 * up; }
          p.torso.rotation.x = 0.1 + 0.25 * (1 - up); p.head.rotation.x = 0.3;
        } else if (o.kind === 'sweep' || o.kind === 'rake' || o.kind === 'shovel') {      // the tool goes side to side (sweeping) or is drawn back towards him (raking)
          const w = alive ? Math.sin(t * (o.kind === 'sweep' ? 2.6 : 1.5)) : 0.4;
          if (o.kind === 'sweep') { p.tool.rotation.y = w * 0.5; p.torso.rotation.y = w * 0.25; }
          else if (o.kind === 'shovel') { p.tool.position.z = 0.52 + w * 0.12; p.tool.rotation.x = -Math.max(0, w) * 0.5; p.torso.rotation.x = 0.2 + w * 0.12; }
          else { p.tool.position.z = 0.52 + w * 0.16; p.torso.rotation.x = 0.12 + w * 0.08; }
          p.head.rotation.x = 0.3;
        } else if (o.kind === 'read') {      // reading; now and then he looks up over the paper
          const up = alive ? sm(Math.sin(t * 0.45) * 3 - 2) : 0;
          p.head.rotation.x = 0.28 - 0.4 * up; p.head.rotation.y = alive ? Math.sin(t * 0.3) * 0.25 * up : 0; p.paper.rotation.z = alive ? Math.sin(t * 0.8) * 0.02 : 0;
        } else if (o.kind === 'umbrella') {      // stands waiting, the umbrella swaying a little
          p.tool.rotation.z = alive ? Math.sin(t * 0.9) * 0.05 : 0; p.head.rotation.y = alive ? Math.sin(t * 0.35) * 0.5 : 0.3;
        } else if (o.kind === 'pose') {      // stand close, wave at the camera
          a1.sh.rotation.z = alive ? 2.4 + Math.sin(t * 5) * 0.3 : 2.5; a1.el.rotation.z = alive ? Math.sin(t * 5) * 0.3 : 0; a0.sh.rotation.z = -0.15; p.torso.rotation.z = alive ? Math.sin(t * 0.9) * 0.05 : 0; p.head.rotation.y = alive ? Math.sin(t * 0.4) * 0.15 : 0;
        } else if (o.kind === 'raft') {      // one blade in, then the other
          const st = alive ? Math.sin(t * 2.2) : 0.6;
          p.paddle.rotation.set(0, st * 0.3, st * 0.5); p.torso.rotation.y = st * 0.18; p.torso.rotation.x = 0.1; hold(p, 0, p.paddle, -0.27, 0, 0, 0.6); hold(p, 1, p.paddle, 0.27, 0, 0, 0.6);
        } else if (o.kind === 'swing') {
          const a = alive ? Math.sin(t * 2.3) * 0.6 : 0.3;
          p.pivot.rotation.x = a; for (const l of p.legs) l.knee.rotation.x = 1.1 - (alive ? Math.cos(t * 2.3) * 0.6 : 0.4); p.torso.rotation.x = alive ? -Math.cos(t * 2.3) * 0.2 : 0;
        } else if (o.kind === 'keeper') {
          if (alive) { p.root.position.z = o.z + Math.sin(t * 1.3) * 0.9; p.block.matrixWorld.setPosition(o.x, o.y + p.sc, p.root.position.z); go(p.root.position, Math.cos(t * 1.3) > 0 ? 0 : Math.PI, 0.45 * p.sc, 1.9 * p.sc, 1.2); }      // (shuffling from side to side)
          keeperShuffle(p, dt);
          for (const a of p.arms) { a.sh.rotation.z = a.s * (0.95 + (alive ? Math.sin(t * 2.1 + (a.s > 0 ? 0 : 0.5)) * 0.32 : 0)); a.el.rotation.x = -0.15; }      // arms out wide, rising and falling at an easy pace
        } else if (o.kind === 'cheer') {
          const j = alive ? Math.abs(Math.sin(t * 3.4)) : 0;
          p.root.position.y = p.y0 + j * 0.14; a1.sh.rotation.z = 2.5 + (alive ? Math.sin(t * 6.8) * 0.3 : 0); a0.sh.rotation.z = alive ? -0.4 - j * 1.6 : -0.2; p.head.rotation.x = -0.15;
        } else if (o.kind === 'slide') {
          const [sit, ry, walk, climb] = alive ? slideAt(time + p.phase, tmpA) : [1, -Math.PI / 2, 0, 0];
          if (alive) { p.root.position.set(SLD.x + tmpA.x, SLD.y + tmpA.y, SLD.z + tmpA.z); p.root.rotation.y += Math.atan2(Math.sin(ry - p.root.rotation.y), Math.cos(ry - p.root.rotation.y)) * k(8, dt); if (walk > 0.3 || sit > 0.3) go(p.root.position, p.root.rotation.y, 0.45 * p.sc, 1.9 * p.sc, sit > 0.3 ? 3 : 1.4); }
          else p.root.position.set(SLD.x + TOPSEAT.x, SLD.y + TOPSEAT.y, SLD.z);
          const sw = Math.sin(t * 8) * 0.6 * walk * (1 - sit);
          p.hips.position.y = 0.92 - 0.42 * sit;
          p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s - 1.45 * sit; l.knee.rotation.x = Math.max(0, -s) * 0.9 + 0.5 * sit; });
          if (alive) p.block.matrixWorld.setPosition(p.root.position.x, p.root.position.y + 0.6, p.root.position.z);
          const up = sit * (alive ? 1 : 0.6); a0.sh.rotation.z = -up * 2.3; a1.sh.rotation.z = up * 2.3; a0.sh.rotation.x = sw * 0.5; a1.sh.rotation.x = -sw * 0.5;
          if (climb) {          // on the ladder: hands up the rails, one knee lifting to the next rung, then the other
            const lift = Math.sin(Math.abs(climb) * Math.PI), lead = climb > 0 ? 1 : 0;
            p.legs.forEach((l, i) => { const k2 = i === lead ? lift : 0; l.hip.rotation.x = -0.25 - 1.1 * k2; l.knee.rotation.x = 0.25 + 1.4 * k2; });
            p.arms.forEach((a, i) => { a.sh.rotation.set(-2.2 - (i === lead ? 0.35 * lift : 0), 0, a.s * 0.12); a.el.rotation.x = -0.35; });
            p.torso.rotation.x = 0.12;
          } else { p.torso.rotation.x = 0; for (const a of p.arms) a.el.rotation.x = 0; }
        } else if (o.kind === 'sarCornSell') {
          a0.sh.rotation.set(-1.05 + (alive ? Math.sin(t * 2.2) * 0.16 : 0), 0, -0.15); a0.el.rotation.x = -0.45;
          a1.sh.rotation.set(-0.25 + (alive ? Math.sin(t * 1.7) * 0.18 : 0), 0, 0.12); a1.el.rotation.x = -0.35;
          p.head.rotation.y = alive ? Math.sin(t * 0.9) * 0.35 : 0.1;
          if (alive && pigeonsForced > 0) p.head.rotation.x = -0.38; else p.head.rotation.x = 0.05;
        } else if (o.kind === 'sarFeed') {
          const thr = alive ? Math.sin(t * 2.6) : 0.65;
          a0.sh.rotation.set(-0.9 - thr * 0.45, 0, -0.18); a0.el.rotation.x = -0.55 + thr * 0.35;
          a1.sh.rotation.set(-0.45, 0, 0.14); a1.el.rotation.x = -0.6;
          p.torso.rotation.x = 0.12 + thr * 0.06;
          p.head.rotation.x = alive && pigeonsForced > 0 ? -0.42 : 0.22;
        } else if (o.kind === 'sarSweep') {
          const w = alive ? Math.sin(t * 2.2) : 0.35;
          p.torso.rotation.y = w * 0.2; p.torso.rotation.x = 0.22; p.broom.rotation.set(-0.5, 0, w * 0.2);
          hold(p, 0, p.broom, 0, -0.02, 0); hold(p, 1, p.broom, 0, -0.3, 0);
          p.head.rotation.x = alive && pigeonsForced > 0 ? -0.35 : 0.28;
        } else if (o.kind === 'sarDrinkSpout') {
          const c = alive ? (time + p.phase) % 6.0 : 0.5;
          const bend = alive ? (c < 2.6 ? 1 : c < 3.4 ? 1 - sm((c - 2.6) / 0.8) : c < 5.2 ? 0 : sm((c - 5.2) / 0.8)) : 1;
          const wipe = alive && c >= 3.4 && c < 4.7 ? Math.sin(((c - 3.4) / 1.3) * Math.PI) : 0;
          p.torso.rotation.x = 0.58 * bend;
          a0.sh.rotation.set(-0.85 * bend - 1.15 * wipe, 0, -0.22 * bend - 0.15 * wipe); a0.el.rotation.x = -0.85 * bend - 1.45 * wipe;
          a1.sh.rotation.set(-0.85 * bend, 0, 0.22 * bend); a1.el.rotation.x = -0.85 * bend;
          p.head.rotation.x = 0.12 * bend - 0.1 * wipe;
        } else if (o.kind === 'sarHammer') {
          const c = alive ? (time + p.phase) % 3.6 : 0.15;
          const strike = c < 2.4 ? Math.max(0, Math.sin(c * Math.PI * 3.0)) : 0;
          a0.sh.rotation.set(-0.75 - 0.72 * strike, 0, -0.14); a0.el.rotation.x = -0.95 - 0.35 * strike;
          a1.sh.rotation.set(-0.85, 0, 0.18); a1.el.rotation.x = -0.75;
          p.torso.rotation.x = 0.16; p.head.rotation.x = 0.34;
          p.head.rotation.y = alive && c >= 2.4 ? Math.sin((c - 2.4) * 3.2) * 0.22 : 0;
        } else if (o.kind === 'sarCarry') {
          const speed = o.speed || 1.0;
          if (alive && p.from && p.to) {
            p.s += p.dir * dt * speed / p.from.distanceTo(p.to);
            if (p.s > 1 || p.s < 0) { p.dir *= -1; p.s = Math.min(1, Math.max(0, p.s)); }
            p.root.position.lerpVectors(p.from, p.to, p.s);
            const want = Math.atan2((p.to.x - p.from.x) * p.dir, (p.to.z - p.from.z) * p.dir);
            p.root.rotation.y += Math.atan2(Math.sin(want - p.root.rotation.y), Math.cos(want - p.root.rotation.y)) * k(5, dt);
            p.block.matrixWorld.setPosition(p.root.position.x, p.root.position.y + p.sc, p.root.position.z);
            go(p.root.position, p.root.rotation.y, 0.45 * p.sc, 1.9 * p.sc, speed);
          }
          const sw = alive ? Math.sin(t * 4.8) * 0.42 : 0.28;
          p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s; l.knee.rotation.x = Math.max(0, -s) * 0.85; });
          for (const a of p.arms) { a.sh.rotation.set(-0.52, 0, a.s * -0.14); a.el.rotation.x = -1.25; }
          p.torso.rotation.x = -0.05;
          p.hips.position.y = 0.92 + (alive ? Math.abs(Math.cos(t * 4.8)) * 0.014 : 0);
        } else if (o.kind === 'sarWaiter') {
          if (alive && p.loopPts && p.loopPts.length >= 2) {
            const speed = o.speed || 0.95;
            p.wi = p.wi ?? 0; p.ws = p.ws ?? 0;
            const A = p.loopPts[p.wi], B = p.loopPts[(p.wi + 1) % p.loopPts.length], L = Math.max(0.1, A.distanceTo(B));
            p.ws += dt * speed / L;
            if (p.ws >= 1) { p.ws -= 1; p.wi = (p.wi + 1) % p.loopPts.length; }
            const A2 = p.loopPts[p.wi], B2 = p.loopPts[(p.wi + 1) % p.loopPts.length];
            p.root.position.lerpVectors(A2, B2, p.ws);
            const want = Math.atan2(B2.x - A2.x, B2.z - A2.z);
            p.root.rotation.y += Math.atan2(Math.sin(want - p.root.rotation.y), Math.cos(want - p.root.rotation.y)) * k(6, dt);
            p.block.matrixWorld.setPosition(p.root.position.x, p.root.position.y + p.sc, p.root.position.z);
            go(p.root.position, p.root.rotation.y, 0.45 * p.sc, 1.9 * p.sc, speed);
          }
          const sw = alive ? Math.sin(t * 4.4) * 0.36 : 0.22;
          p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s; l.knee.rotation.x = Math.max(0, -s) * 0.75; });
          hold(p, 0, p.tray, 0, -0.064, 0, 0.25);
          a1.sh.rotation.set(sw * 0.4, 0, 0.08); a1.el.rotation.x = -0.2;
          p.hips.position.y = 0.92 + (alive ? Math.abs(Math.cos(t * 4.4)) * 0.012 : 0);
        } else if (o.kind === 'sarTalk') {
          const mine = alive ? sm(Math.sin(t * 0.65 + (o.turn ? Math.PI : 0)) * 2.5) : (o.turn ? 0 : 1);
          const gest = alive ? Math.sin(t * 4.2) : 0.4;
          p.torso.rotation.x = 0.05 + 0.14 * mine;
          a0.sh.rotation.set(-0.6 - 0.45 * mine, 0, -0.15 - 0.2 * mine * gest); a0.el.rotation.x = -0.8 - 0.3 * mine;
          a1.sh.rotation.set(-0.55 - 0.25 * mine, 0, 0.15 + 0.15 * mine * gest); a1.el.rotation.x = -0.85;
          p.head.rotation.y = alive ? Math.sin(t * 1.1) * 0.22 : (o.turn ? -0.15 : 0.15);
          p.head.rotation.x = alive && !mine ? Math.sin(t * 2.8) * 0.08 : 0;
        } else if (o.kind === 'sarDriver') {
          a0.sh.rotation.set(-0.85, 0, -0.15); a0.el.rotation.x = -0.45;
          a1.sh.rotation.set(-0.85, 0, 0.15); a1.el.rotation.x = -0.45;
          p.head.rotation.y = alive ? Math.sin(t * 0.6) * 0.18 : 0;
        } else if (o.kind === 'sarChestnutSell') {
          const st = alive ? Math.sin(t * 3.1) : 0.3;
          a0.sh.rotation.set(-0.78 + st * 0.14, 0, -0.18 + st * 0.12); a0.el.rotation.x = -0.75;
          a1.sh.rotation.set(-1.05 + (alive ? Math.sin(t * 1.4) * 0.15 : 0), 0, 0.12); a1.el.rotation.x = -0.5;
          p.head.rotation.x = 0.18; p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.25 : 0;
        } else if (o.kind === 'sarBuy') {
          const bite = alive ? sm(Math.sin(t * 1.2) * 2.2) : 0;
          a1.sh.rotation.set(-0.85 - 0.35 * bite, 0, 0.14); a1.el.rotation.x = -0.75 - 0.5 * bite;
          a0.sh.rotation.set(-0.75, 0, -0.1); a0.el.rotation.x = -0.45;
          p.head.rotation.x = 0.08 * bite;
        } else if (o.kind === 'sarUmbrellaWait') {
          const watch = alive ? sm(Math.sin(t * 0.5) * 3 - 1.6) : 0;
          a0.sh.rotation.set(-0.35, 0, -0.1); a0.el.rotation.x = -1.25;
          a1.sh.rotation.set(-0.85 * watch, 0, 0.1); a1.el.rotation.x = -1.35 * watch;
          p.head.rotation.x = 0.32 * watch; p.head.rotation.y = alive ? Math.sin(t * 0.4) * 0.65 * (1 - watch) : 0.45;
        } else if (o.kind === 'sarChess') {
          const myTurn = alive ? sm(Math.sin(t * 0.55 + (o.turn ? Math.PI : 0)) * 3) : (o.turn ? 0 : 1);
          p.torso.rotation.x = 0.15 + 0.32 * myTurn;
          a0.sh.rotation.set(-0.45 - 0.85 * myTurn, 0, -0.1); a0.el.rotation.x = -0.4 - 0.35 * myTurn;
          a1.sh.rotation.set(-0.3, 0, 0.12); a1.el.rotation.x = -0.35;
          p.head.rotation.x = 0.35;
        } else if (o.kind === 'sarReadBench') {
          const up = alive ? sm(Math.sin(t * 0.45) * 3 - 1.8) : 0;
          for (const a of p.arms) { a.sh.rotation.set(-0.72, 0, a.s * 0.06); a.el.rotation.x = -1.05; }
          p.head.rotation.x = 0.28 - 0.38 * up; p.head.rotation.y = alive ? Math.sin(t * 0.35) * 0.25 * up : 0;
          if (p.paper) p.paper.rotation.z = alive ? Math.sin(t * 0.9) * 0.025 : 0;
        } else if (o.kind === 'sarRoast') {
          const c = alive ? (time + p.phase) % 5.5 : 0.4;
          const wipe = alive && c > 4.0 ? Math.sin(((c - 4.0) / 1.5) * Math.PI) : 0;
          const turn = alive && c <= 4.0 ? Math.sin(c * 3.5) : 0.25;
          a0.sh.rotation.set(-0.85 + turn * 0.14, 0, -0.14); a0.el.rotation.x = -0.68;
          a1.sh.rotation.set(-0.35 - 1.55 * wipe, 0, 0.15 - 0.25 * wipe); a1.el.rotation.x = -0.45 - 1.1 * wipe;
          p.torso.rotation.x = 0.16 * (1 - wipe); p.head.rotation.x = 0.24 * (1 - wipe);
        } else if (o.kind === 'sarPick') {
          const reach = alive ? 0.5 + 0.5 * Math.sin(t * 1.4) : 0.85;
          a0.sh.rotation.set(-2.05 - 0.42 * reach, 0, -0.18); a0.el.rotation.x = -0.55 + 0.3 * reach;
          a1.sh.rotation.set(-1.05, 0, 0.18); a1.el.rotation.x = -0.75;
          p.head.rotation.x = -0.35; p.torso.rotation.x = -0.06;
        } else if (o.kind === 'sarNana') {
          const wave = alive ? sm(Math.sin(t * 0.6) * 2.2) : 0;
          a0.sh.rotation.set(-0.95 - 0.95 * wave, 0, -0.22 - 0.35 * wave); a0.el.rotation.x = -1.15 + 0.5 * wave;
          a0.el.rotation.z = alive && wave > 0.2 ? Math.sin(t * 5.2) * 0.28 * wave : 0;
          a1.sh.rotation.set(-0.95, 0, 0.22); a1.el.rotation.x = -1.15;
          p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.35 : 0.1; p.head.rotation.x = 0.15;
        } else if (o.kind === 'sarRimSit') {
          const pt = o.point ? 1 : 0;
          a0.sh.rotation.set(-0.55 - 1.1 * pt + (alive ? Math.sin(t * 1.2) * 0.18 : 0), 0, -0.15); a0.el.rotation.x = -0.65 + 0.45 * pt;
          if (pt) { a1.sh.rotation.set(-0.5 + (alive ? Math.sin(t * 1.5 + 1) * 0.16 : 0), 0, 0.15); a1.el.rotation.x = -0.75; } else reach(a1, 0.11, 0.95, 0.16, 0.8);      // (one points, the other shades her eyes with her hand: they look out over the town)
          p.head.rotation.y = alive ? Math.sin(t * 0.65) * 0.35 : (pt ? -0.15 : 0.2);
          p.head.rotation.x = 0.08;
        } else if (o.kind === 'sarPaint') {
          const st = alive ? Math.sin(t * 3.4) : 0.2;
          const stepBack = alive ? sm(Math.sin(t * 0.45) * 2.4 - 1.4) : 0;
          a0.sh.rotation.set(-1.15 + st * 0.16 * (1 - stepBack), 0, -0.12 + Math.cos(t * 2.1) * 0.12 * (1 - stepBack));
          a0.el.rotation.x = -0.55 - 0.2 * stepBack;
          a1.sh.rotation.set(-0.85, 0, 0.22); a1.el.rotation.x = -0.95;
          p.torso.rotation.x = -0.08 * stepBack; p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.2 * stepBack : 0;
        } else if (o.kind === 'jajBinoc') {
          const pan = alive ? Math.sin(t * 0.6) * 0.35 : 0;
          p.head.rotation.y = pan * 0.55; p.torso.rotation.y = pan * 0.9; for (const i of [0, 1]) hold(p, i, p.glasses, i ? 0.085 : -0.085, -0.01, 0.06, 0.4);
        } else if (o.kind === 'jajHiker') {
          a0.sh.rotation.set(-0.35 + (alive ? Math.sin(t * 0.7) * 0.15 : 0), 0, -0.12); a0.el.rotation.x = -0.5;
          a1.sh.rotation.set(-0.25, 0, 0.12); a1.el.rotation.x = -0.4;
          p.head.rotation.y = alive ? Math.sin(t * 0.55) * 0.35 : 0.15;
        } else if (o.kind === 'jajMiller') {
          const bob = alive ? Math.sin(t * 1.8) * 0.08 : 0;
          hold(p, 0, p.sack, -0.02, -0.09, 0.22, 0.5); a1.sh.rotation.set(-0.35 - bob, 0, 0.16); a1.el.rotation.x = -0.4;
          p.torso.rotation.x = 0.08; p.torso.rotation.z = -0.05 - bob * 0.2; p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.25 : 0;
        } else if (o.kind === 'jajFish') {
          p.rodG.rotation.x = alive ? Math.sin(t * 1.4) * 0.025 : 0; hold(p, 0, p.rodG, 0, -0.14, -0.28); hold(p, 1, p.rodG, 0, -0.06, -0.12);
          p.head.rotation.x = 0.18; p.head.rotation.y = alive ? Math.sin(t * 0.4) * 0.18 : 0;
        } else if (o.kind === 'jajGarden') {
          const pour = alive ? sm(0.5 + 0.9 * Math.sin(t * 0.9)) : 0.8;
          p.torso.rotation.x = 0.05 + 0.13 * pour; p.head.rotation.x = 0.1 + 0.22 * pour; p.can.rotation.x = 0.05 + 0.6 * pour; hold(p, 0, p.can, 0, 0, 0, 0.3);
          a1.sh.rotation.set(-0.35, 0, 0.15); a1.el.rotation.x = -0.45;
          rP.set(0, 0, 0.4).applyQuaternion(p.can.quaternion).add(p.can.position).applyQuaternion(p.torso.quaternion).add(p.hips.position);      // where the water leaves it
          p.drops.forEach((d, i) => { const f = ((alive ? t * 1.7 : 0.1) + i / 7) % 1; d.visible = pour > 0.45; d.position.set(rP.x + ((i % 3) - 1) * 0.022, rP.y + (0.22 - rP.y) * f * f, rP.z + 0.03 + f * 0.14 + (i % 2) * 0.012); });
        } else if (o.kind === 'jajGuitar') {
          const u = alive ? 0.5 + 0.5 * Math.sin(t * 7.5) : 0.5;      // up and down over the strings, the forearm laid over the body's edge, the other hand round the neck (found by search)
          a0.sh.rotation.set(1.265 + 0.401 * u, 1.075 - 0.106 * u, -2.411 - 0.345 * u); a0.el.rotation.x = -1.576 + 0.198 * u;
          a1.sh.rotation.set(0.42, 0.36, 0.58); a1.el.rotation.x = -1.58;
          p.head.rotation.x = alive ? 0.12 + Math.sin(t * 3.75) * 0.09 : 0.15;
        } else if (o.kind === 'jajSing') {
          const sway = alive ? Math.sin(t * 2.2) : 0;
          a0.sh.rotation.set(-0.72 + sway * 0.18, 0, -0.25); a0.el.rotation.x = -0.75;
          a1.sh.rotation.set(-0.72 - sway * 0.18, 0, 0.25); a1.el.rotation.x = -0.75;
          p.torso.rotation.z = sway * 0.08; p.head.rotation.x = -0.12 + sway * 0.06;
        } else if (o.kind === 'jajWarmSit') {
          a0.sh.rotation.set(-0.45, 0, -0.15); a0.el.rotation.x = -0.55;
          a1.sh.rotation.set(-0.45, 0, 0.15); a1.el.rotation.x = -0.55;
          p.head.rotation.x = -0.22; p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.3 : 0;
        } else if (o.kind === 'jahThrow') {
          const c = alive ? (time * 0.7 + p.phase) % 2.4 : 0.35;
          const wind = c < 0.7 ? sm(c / 0.7) : c < 1.05 ? 1 - sm((c - 0.7) / 0.35) : 0;
          const thr = c >= 0.7 && c < 1.2 ? Math.sin(((c - 0.7) / 0.5) * Math.PI) : 0;
          a0.sh.rotation.set(-1.9 * wind - 0.65 * thr, 0, -0.22); a0.el.rotation.x = -0.85 * wind - 0.15;
          a1.sh.rotation.set(-0.6, 0, 0.25); a1.el.rotation.x = -0.4;
          p.torso.rotation.y = 0.25 * wind - 0.3 * thr;
        } else if (o.kind === 'jahChop') {      // with both hands: up over the head, down on the log
          const c = alive ? (time * 0.85 + p.phase) % 2.2 : 0.2;
          const lift = c < 1.0 ? sm(c / 1.0) : c < 1.35 ? 1 - sm((c - 1.0) / 0.35) : 0;
          p.torso.rotation.x = 0.25 * (1 - lift) - 0.08 * lift; p.axe.position.set(0, 0.2 + 0.78 * lift, 0.25 - 0.09 * lift); p.axe.rotation.x = -0.14 - 1.95 * lift;
          hold(p, 0, p.axe, 0, 0, 0.11, 0.7); hold(p, 1, p.axe, 0, 0, 0, 0.7);
        } else if (o.kind === 'jahShovel') {
          const w = alive ? Math.sin(t * 2.0) : 0.4;
          p.torso.rotation.x = 0.34 - w * 0.08; p.torso.rotation.y = w * 0.24; p.shovel.rotation.y = w * 0.24; p.shovel.position.y = Math.max(0, w) * 0.1;
          hold(p, 0, p.shovel, 0, 1.22, 0.232); hold(p, 1, p.shovel, 0, 0.95, 0.376);
        } else if (o.kind === 'jahWarm') {
          const rub = alive ? Math.sin(t * 4.5) * 0.08 : 0;
          p.torso.rotation.x = 0.22;
          a0.sh.rotation.set(-0.92, 0, -0.2 + rub); a0.el.rotation.x = -0.65;
          a1.sh.rotation.set(-0.92, 0, 0.2 - rub); a1.el.rotation.x = -0.65;
          p.head.rotation.x = 0.15;
        } else if (o.kind === 'jahShiver') {
          const sh = alive ? Math.sin(t * 16) * 0.045 : 0;
          p.torso.rotation.z = sh; p.torso.rotation.x = 0.1;
          a0.sh.rotation.set(-0.55, 0, -0.48); a0.el.rotation.x = -1.55;
          a1.sh.rotation.set(-0.55, 0, 0.48); a1.el.rotation.x = -1.55;
          p.head.rotation.x = 0.18;
        } else if (o.kind === 'jahSledRide') {      // down the hill on the sled, then up again on foot beside the run, pulling it behind, and down again
          let walking = false, wk = 0;
          if (alive && p.pathPts && p.pathPts.length >= 2) {
            const P = p.pathPts, n = P.length - 1, RIDE = 6, PAUSE = 1.2, CLIMB = 18, TOP = 1.0, cyc = RIDE + PAUSE + CLIMB + TOP;
            const c = (time + p.phase * 3) % cyc;
            const at = (u, side) => { const seg = Math.min(0.9999, u) * n, i = Math.floor(seg), f = seg - i; tmpA.lerpVectors(P[i], P[i + 1], f); const dx = P[i + 1].x - P[i].x, dz = P[i + 1].z - P[i].z, l = Math.hypot(dx, dz) || 1; tmpA.x += dz / l * side; tmpA.z -= dx / l * side; return Math.atan2(dx, dz); };
            let ry;
            if (c < RIDE) { const u = c / RIDE; ry = at(u * u * (3 - 2 * u) * 0.3 + u * 0.7, 0); }
            else if (c < RIDE + PAUSE) ry = at(1, 0);
            else if (c < RIDE + PAUSE + CLIMB) { const u = (c - RIDE - PAUSE) / CLIMB; walking = true; wk = u; ry = at(1 - u, 1.4 * Math.min(1, u * 8, (1 - u) * 8)) + Math.PI; }
            else ry = at(0, 0);
            tmpA.y = o.groundY ? o.groundY(tmpA.x, tmpA.z) : tmpA.y;
            p.root.position.copy(tmpA); p.root.rotation.y = ry;
            if (p.block) p.block.matrixWorld.setPosition(tmpA.x, tmpA.y + 0.7, tmpA.z);
          }
          if (walking) {      // on foot, the sled on its rope behind
            const sw = Math.sin(t * 6) * 0.42;
            p.hips.position.y = 0.92; p.torso.rotation.x = 0.1;
            p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s; l.knee.rotation.x = Math.max(0, -s) * 0.7; });
            a0.sh.rotation.set(0.5, 0, -0.15); a0.el.rotation.x = -0.2; a1.sh.rotation.set(-sw * 0.6, 0, 0.12); a1.el.rotation.x = -0.2;
            if (p.sled) p.sled.position.set(0.15, 0.05, -1.5);
          } else {
            p.hips.position.y = 0.5; for (const l of p.legs) { l.hip.rotation.x = -1.5; l.knee.rotation.x = 1.45; }
            if (p.sled) p.sled.position.set(0, 0.05, 0.05);
            a0.sh.rotation.set(-1.1, 0, -0.2); a0.el.rotation.x = -0.45;
            a1.sh.rotation.set(-1.1, 0, 0.2); a1.el.rotation.x = -0.45;
            p.torso.rotation.x = -0.12;
          }
        } else if (o.kind === 'jahSledPull') {
          const sw = alive ? Math.sin(t * 3.8) * 0.36 : 0.22;
          p.legs.forEach((l, i) => { const s = i ? sw : -sw; l.hip.rotation.x = s; l.knee.rotation.x = Math.max(0, -s) * 0.7; });
          p.torso.rotation.x = 0.18;
          a0.sh.rotation.set(0.42, 0, -0.14); a0.el.rotation.x = -0.35;
          a1.sh.rotation.set(-0.35 + sw * 0.4, 0, 0.14); a1.el.rotation.x = -0.35;
        } else if (o.kind === 'jahLaugh') {
          const b = alive ? Math.abs(Math.sin(t * 5.0)) : 0.5;
          p.hips.position.y = 0.92 + b * 0.06;
          a0.sh.rotation.set(-2.3 - b * 0.25, 0, -0.45); a0.el.rotation.x = -0.35;
          a1.sh.rotation.set(-2.3 - b * 0.25, 0, 0.45); a1.el.rotation.x = -0.35;
          p.head.rotation.x = -0.25; p.torso.rotation.x = -0.1;
        } else if (o.kind === 'jahSkater') {
          if (alive && p.orbit) {
            const ang = time * (p.orbit.speed || 0.45) + p.phase;
            const nx = p.orbit.cx + Math.cos(ang) * p.orbit.rx, nz = p.orbit.cz + Math.sin(ang) * p.orbit.rz;
            p.root.position.set(nx, p.y0, nz);
            p.root.rotation.y = Math.atan2(-Math.sin(ang) * p.orbit.rx, Math.cos(ang) * p.orbit.rz);
            if (p.block) p.block.matrixWorld.setPosition(nx, p.y0 + p.sc, nz);
            go(p.root.position, p.root.rotation.y, 0.5, 1.9, 2.2);
          }
          const gl = alive ? Math.sin(t * 2.2) : 0.4;
          p.torso.rotation.x = 0.18; p.torso.rotation.z = gl * 0.12;
          p.legs[0].hip.rotation.x = -0.25 + gl * 0.35; p.legs[0].knee.rotation.x = 0.45;
          p.legs[1].hip.rotation.x = -0.25 - gl * 0.35; p.legs[1].knee.rotation.x = 0.45;
          a0.sh.rotation.set(-0.35, 0, -0.65 - gl * 0.2); a0.el.rotation.x = -0.25;
          a1.sh.rotation.set(-0.35, 0, 0.65 - gl * 0.2); a1.el.rotation.x = -0.25;
        } else if (o.kind === 'jahSlip') {
          const w = alive ? Math.sin(t * 5.2) : 0.55;
          p.torso.rotation.z = w * 0.22; p.torso.rotation.x = -0.16;
          a0.sh.rotation.set(-0.4 + w * 0.5, 0, -1.25); a0.el.rotation.x = -0.2;
          a1.sh.rotation.set(-0.4 - w * 0.5, 0, 1.25); a1.el.rotation.x = -0.2;
          p.legs[0].hip.rotation.x = -0.35; p.legs[1].hip.rotation.x = 0.2;
        } else if (o.kind === 'jahSkier' && o.loop) {      // round the ski lift for ever: up on its chair, off at the top, down a run, back to the lift
          const q = alive || o.frozenOnLoop ? o.loop(o.lift.clock) : null;
          if (q) {
            p.root.position.set(q.x, q.y, q.z); p.root.rotation.y = q.ry;
            if (p.block) p.block.matrixWorld.setPosition(q.x, q.y + p.sc, q.z);
            if (!q.seated && alive) go(p.root.position, q.ry, 0.6, 1.9, 4.5);
          }
          if (q?.seated) {      // sitting on the chair, skis dangling, poles across the lap
            p.hips.position.y = 0.5; p.torso.rotation.set(0, 0, 0);
            for (const l of p.legs) { l.hip.rotation.x = -1.5; l.knee.rotation.x = 1.3; }
            a0.sh.rotation.set(-0.9, 0, -0.25); a0.el.rotation.x = -0.6; a1.sh.rotation.set(-0.9, 0, 0.25); a1.el.rotation.x = -0.6;
            p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.4 : 0.2;
          } else {
            const carve = alive ? Math.sin(t * 2.4) : 0.35;
            p.hips.position.y = 0.80; p.torso.rotation.x = 0.30; p.torso.rotation.z = carve * 0.16;
            for (const l of p.legs) { l.hip.rotation.x = -0.4; l.knee.rotation.x = 0.72; }
            a0.sh.rotation.set(-0.65, 0, -0.35); a0.el.rotation.x = -0.55;
            a1.sh.rotation.set(-0.65, 0, 0.35); a1.el.rotation.x = -0.55;
          }
        } else if (o.kind === 'jahSkier') {
          if (alive && p.pathPts && p.pathPts.length >= 2) {
            const u = ((time * (o.speed || 0.11) + p.phase * 0.12) % 1);
            const seg = u * (p.pathPts.length - 1), i = Math.min(p.pathPts.length - 2, Math.floor(seg)), f = seg - i;
            p.root.position.lerpVectors(p.pathPts[i], p.pathPts[i + 1], f);
            const dx = p.pathPts[i + 1].x - p.pathPts[i].x, dz = p.pathPts[i + 1].z - p.pathPts[i].z;
            p.root.rotation.y = Math.atan2(dx, dz) + Math.sin(u * Math.PI * 6) * 0.28;
            if (p.block) p.block.matrixWorld.setPosition(p.root.position.x, p.root.position.y + p.sc, p.root.position.z);
            go(p.root.position, p.root.rotation.y, 0.6, 1.9, 4.5);
          }
          const carve = alive ? Math.sin(t * 2.4) : 0.35;
          p.hips.position.y = 0.80; p.torso.rotation.x = 0.30; p.torso.rotation.z = carve * 0.16;
          for (const l of p.legs) { l.hip.rotation.x = -0.4; l.knee.rotation.x = 0.72; }
          a0.sh.rotation.set(-0.65, 0, -0.35); a0.el.rotation.x = -0.55;
          a1.sh.rotation.set(-0.65, 0, 0.35); a1.el.rotation.x = -0.55;
        } else if (o.kind === 'jahTumble') {
          const w = alive ? Math.sin(t * 3.2) : 0;
          a0.sh.rotation.set(-0.9 + w * 0.25, 0, -0.65); a1.sh.rotation.set(-0.9 - w * 0.25, 0, 0.65);
          p.head.rotation.y = w * 0.28;
        } else if (o.kind === 'trvWaitress') {
          const sw = alive ? Math.sin(t * 1.8) * 0.10 : 0;
          p.tray.position.y = 0.62 + sw * 0.15; hold(p, 0, p.tray, 0, -0.064, 0, 0.25);
          a1.sh.rotation.set(-0.35 - sw, 0, 0.14); a1.el.rotation.x = -0.45;
          p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.3 : 0.1;
        } else if (o.kind === 'trvTailor') {      // draws the thread through and up, and goes back for the next stitch
          const c = alive ? (t * 0.55) % 1 : 0.62, u = c < 0.65 ? sm(c / 0.65) : 1 - sm((c - 0.65) / 0.35), x = 0.02 - 0.2 * u, y = 0.17 + 0.28 * u, z = 0.35 + 0.03 * u;
          p.needle.position.set(x, y - 0.05, z + 0.055); aim(p.needle, -0.5, 1, -0.2); rP.set(x - 0.02, y - 0.115, z - 0.34 + 0.055); p.thread.scale.y = Math.max(0.02, rP.length()); aim(p.thread, rP.x, rP.y, rP.z);
          reach(a0, x, y, z, 0.6); reach(a1, 0.15, 0.17, 0.36, 0.4); p.head.rotation.x = 0.34;
        } else if (o.kind === 'trvWriter') {
          const scrib = alive ? Math.sin(t * 5.0) : 0;
          a0.sh.rotation.set(-0.88 + scrib * 0.06, 0, -0.14 + Math.cos(t * 3.1) * 0.05); a0.el.rotation.x = -0.92;
          a1.sh.rotation.set(-0.80, 0, 0.16); a1.el.rotation.x = -0.85;
          p.head.rotation.x = 0.32;
        } else if (o.kind === 'trvChef') {
          const stir = alive ? Math.sin(t * 3.2) : 0;
          a0.sh.rotation.set(-0.92 + stir * 0.16, 0, -0.16 + Math.cos(t * 3.2) * 0.12); a0.el.rotation.x = -0.78;
          a1.sh.rotation.set(-0.52, 0, 0.16); a1.el.rotation.x = -0.55;
          p.torso.rotation.x = 0.12; p.head.rotation.x = 0.22;
        } else if (o.kind === 'trvShepherd') {
          a0.sh.rotation.set(-0.58, 0, -0.16); a0.el.rotation.x = -0.65;
          a1.sh.rotation.set(-0.25 + (alive ? Math.sin(t * 0.8) * 0.12 : 0), 0, 0.14); a1.el.rotation.x = -0.4;
          p.head.rotation.y = alive ? Math.sin(t * 0.45) * 0.38 : 0.1;
        } else if (o.kind === 'trvVizier') {
          a0.sh.rotation.set(-0.42, 0, -0.14); a0.el.rotation.x = -0.75;
          a1.sh.rotation.set(-0.42, 0, 0.14); a1.el.rotation.x = -0.75;
          p.head.rotation.y = alive ? Math.sin(t * 0.4) * 0.28 : 0;
        } else if (o.kind === 'neuSunbathe') {
          const br = alive ? Math.sin(t * 1.1) * 0.03 : 0;
          p.torso.rotation.x = br;
          p.head.rotation.y = alive ? Math.sin(t * 0.45) * 0.18 : 0.08;
        } else if (o.kind === 'neuNap') {
          const br = alive ? Math.sin(t * 0.9) * 0.025 : 0;
          p.torso.rotation.x = br;
        } else if (o.kind === 'neuRead') {      // both hands on the book; now and then one turns a page
          const pg = alive ? Math.max(0, Math.sin(t * 0.6)) ** 5 : 0;
          hold(p, 0, p.book, -0.2, -0.07, -0.03, 0.4); hold(p, 1, p.book, 0.2 - pg * 0.22, -0.07 + pg * 0.06, -0.03 - pg * 0.03, 0.4);
          p.head.rotation.x = 0.30; p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.12 : 0;
        } else if (o.kind === 'neuFan') {
          const fw = alive ? Math.sin(t * 6.5) : 0.4;
          a1.sh.rotation.set(-1.15, 0, 0.18); a1.el.rotation.x = -0.95;
          a1.el.rotation.z = fw * 0.35;
          a0.sh.rotation.set(-0.25, 0, -0.18); a0.el.rotation.x = -0.25;
          p.head.rotation.x = -0.06;
        } else if (o.kind === 'neuSnorkel') {
          if (alive && p.orbit) {
            const ang = time * (p.orbit.speed || 0.25) + p.phase;
            const nx = p.orbit.cx + Math.cos(ang) * p.orbit.rx, nz = p.orbit.cz + Math.sin(ang) * p.orbit.rz;
            p.root.position.set(nx, p.y0 + Math.sin(t * 2.2) * 0.04, nz);
            p.root.rotation.y = Math.atan2(-Math.sin(ang) * p.orbit.rx, Math.cos(ang) * p.orbit.rz);
            if (p.block) p.block.matrixWorld.setPosition(nx, p.y0 + 0.3, nz);
            go(p.root.position, p.root.rotation.y, 0.7, 0.9, 1.0);
          }
          const kk = alive ? Math.sin(t * 4.5) * 0.32 : 0.15;
          p.legs[0].hip.rotation.x = kk; p.legs[1].hip.rotation.x = -kk;
          a0.sh.rotation.set(-0.3, 0, -0.45); a1.sh.rotation.set(-0.3, 0, 0.45);
        } else if (o.kind === 'neuLifeguard') {
          p.torso.rotation.y = alive ? Math.sin(t * 0.65) * 0.3 : 0.1; p.head.rotation.y = alive ? Math.sin(t * 0.65) * 0.25 : 0.1;
          reach(a0, -0.07, 0.945, 0.165, 0.7); reach(a1, 0.19, 0.18, 0.3, 0.4);
        } else if (o.kind === 'neuVolley') {
          const jp = o.jump ? (alive ? Math.max(0, Math.sin(t * 2.2)) ** 2 : 0.65) : 0;
          p.root.position.y = p.y0 + jp * 0.75;
          if (o.jump) {
            a0.sh.rotation.set(-2.65, 0, -0.22); a0.el.rotation.x = -0.2;
            a1.sh.rotation.set(-2.45, 0, 0.28); a1.el.rotation.x = -0.3;
            p.legs[0].knee.rotation.x = 0.5 * jp; p.legs[1].knee.rotation.x = 0.4 * jp;
          } else {
            const b = alive ? Math.sin(t * 2.2 + 1.4) * 0.15 : 0;
            p.hips.position.y = 0.82; p.torso.rotation.x = 0.25;
            a0.sh.rotation.set(-1.05 + b, 0, -0.28); a0.el.rotation.x = -0.15;
            a1.sh.rotation.set(-1.05 + b, 0, 0.28); a1.el.rotation.x = -0.15;
          }
        } else if (o.kind === 'neuSailor') {
          const sw = alive ? Math.sin(t * 1.4) * 0.16 : 0.08;
          p.torso.rotation.z = sw;
          a0.sh.rotation.set(-0.75, 0, -0.3); a0.el.rotation.x = -0.45;
          a1.sh.rotation.set(-0.55, 0, 0.35); a1.el.rotation.x = -0.35;
        } else if (o.kind === 'neuCaptain') {
          const wv = alive ? Math.sin(t * 4.2) * 0.32 : 0;
          a0.sh.rotation.set(-2.2, 0, -0.45 + wv * 0.4); a0.el.rotation.x = -0.35; a0.el.rotation.z = wv;
          a1.sh.rotation.set(-0.65, 0, 0.12); a1.el.rotation.x = -0.5;
          p.head.rotation.y = alive ? Math.sin(t * 0.6) * 0.35 : 0.1;
        } else if (o.kind === 'neuDine') {
          const sip = alive ? Math.max(0, Math.sin(t * 0.8)) ** 4 : 0.2;
          a1.sh.rotation.set(-0.75 - sip * 0.55, 0, 0.15); a1.el.rotation.x = -0.75 - sip * 0.55;
          a0.sh.rotation.set(-0.6, 0, -0.15); a0.el.rotation.x = -0.65;
          p.head.rotation.y = alive ? Math.sin(t * 0.5) * 0.25 : 0;
        } else if (o.kind === 'blDajak') {      // leans on it, and lets it come up again
          const st = alive ? Math.sin(t * 1.3) : 0.3;
          p.torso.rotation.x = 0.12 + st * 0.1; p.pole.position.set(0.3, 0.36 - st * 0.07, 0.22 + st * 0.03); aim(p.pole, -0.27, 1, 0.24 - p.torso.rotation.x);
          hold(p, 0, p.pole, 0, 0.2, 0, 0.3); hold(p, 1, p.pole, 0, -0.16, 0, 0.4);
        } else if (o.kind === 'blViolin') {
          const bw = alive ? Math.sin(t * 5.2) : 0.2;
          a0.sh.rotation.set(-1.07, 0.15, -0.66); a0.el.rotation.x = -0.9;
          a1.sh.rotation.set(-1.42, -0.71, -0.21 + 0.05 * bw); a1.el.rotation.x = -0.74 + 0.23 * bw; p.bow.position.x = -0.3 - 0.08 * bw;
          p.head.rotation.z = 0.22;
        } else if (o.kind === 'blDrum') {      // left, right
          p.sticks.forEach((g, i) => { const u = Math.max(0, alive ? Math.sin(t * 7.5 + i * Math.PI) : 0.5 - i * 0.5); g.position.y = 0.42 + u * 0.05; g.rotation.set(0.43 - u * 0.62, i ? -0.42 : 0.42, 0); hold(p, i, g, 0, 0, 0, 0.6); });
        } else if (o.kind === 'blTrumpet') {
          const sw = alive ? Math.sin(t * 2.2) * 0.12 : 0;
          a0.sh.rotation.set(-1.35, 0, -0.28); a0.el.rotation.x = -1.25;
          a1.sh.rotation.set(-1.35, 0, 0.28); a1.el.rotation.x = -1.25;
          p.torso.rotation.x = -0.10 + sw;
        } else if (o.kind === 'blDance') {
          const sw = alive ? Math.sin(t * 3.4) : 0.3;
          p.hips.position.y = 0.92 + Math.abs(sw) * 0.05;
          p.torso.rotation.y = sw * 0.28;
          a0.sh.rotation.set(-1.6 - sw * 0.35, 0, -0.45); a0.el.rotation.x = -0.45;
          a1.sh.rotation.set(-1.6 + sw * 0.35, 0, 0.45); a1.el.rotation.x = -0.45;
        } else if (o.kind === 'blListen') {
          p.head.rotation.x = alive ? Math.sin(t * 3.2) * 0.10 : 0.04;
          a0.sh.rotation.set(-0.55, 0, -0.1); a0.el.rotation.x = -0.85;
          a1.sh.rotation.set(-0.55, 0, 0.1); a1.el.rotation.x = -0.85;
        } else if (o.kind === 'blWaitress') {
          p.tray.position.y = 0.62 + (alive ? Math.sin(t * 1.7) * 0.015 : 0); hold(p, 1, p.tray, 0, -0.065, 0, 0.25);
          a0.sh.rotation.set(-0.25, 0, -0.15); a0.el.rotation.x = -0.35;
          p.head.rotation.y = alive ? Math.sin(t * 0.8) * 0.3 : 0.1;
        } else if (o.kind === 'blScooter') {      // one foot on the board, the other pushes
          const ps = alive ? Math.sin(t * 3.6) : 0.3;
          p.hips.position.y = 1.015; p.torso.rotation.x = 0.2; hold(p, 0, p.scooter, -0.2, 1.1, 0.28, 0.6); hold(p, 1, p.scooter, 0.2, 1.1, 0.28, 0.6);
          p.legs[1].hip.rotation.x = 0.25 + Math.max(0, ps) * 0.55;
        } else if (o.kind === 'blFrisbee') {
          const tw = alive ? Math.sin(t * 2.4) : 0.4;
          p.torso.rotation.y = tw * 0.55;
          a1.sh.rotation.set(-1.05, 0, 0.35 + tw * 0.45); a1.el.rotation.x = -0.45;
          a0.sh.rotation.set(-0.4, 0, -0.35);
        } else if (o.kind === 'blTennis') {
          const sw = alive ? Math.sin(t * 2.8) : 0.3;
          p.torso.rotation.y = sw * 0.45;
          a1.sh.rotation.set(-0.95 - sw * 0.55, 0, 0.35); a1.el.rotation.x = -0.45;
          a0.sh.rotation.set(-0.5, 0, -0.25);
        } else if (o.kind === 'blBasket') {
          const sh = alive ? Math.max(0, Math.sin(t * 2.0)) ** 2 : 0.6;
          p.root.position.y = p.y0 + sh * 0.45;
          a1.sh.rotation.set(-2.3 - sh * 0.4, 0, 0.12); a1.el.rotation.x = -0.35;
          a0.sh.rotation.set(-2.1 - sh * 0.3, 0, -0.15); a0.el.rotation.x = -0.45;
        } else if (o.kind === 'blStroller') {      // she stands and rocks it to and fro
          const sw = alive ? Math.sin(t * 1.6) * 0.07 : 0.03;
          p.legs[0].hip.rotation.x = -0.12; p.legs[1].hip.rotation.x = 0.1; p.stroller.position.z = 0.8 + sw; p.torso.rotation.x = 0.1 + sw * 0.5;
          hold(p, 0, p.stroller, -0.18, 1.02, -0.5, 0.5); hold(p, 1, p.stroller, 0.18, 1.02, -0.5, 0.5); p.head.rotation.x = 0.2;
        } else if (o.kind === 'blPhoto') {
          for (const i of [0, 1]) hold(p, i, p.camera, i ? 0.125 : -0.125, -0.02, 0, 0.35);
          p.torso.rotation.y = alive ? Math.sin(t * 0.55) * 0.35 : 0;
        } else if (o.kind === 'blDraw') {
          const c = alive ? t * 5 : 1; p.pencil.position.set(0.08 + Math.cos(c) * 0.03, 0.018, 0.02 + Math.sin(c * 0.7) * 0.05); aim(p.pencil, -0.45, 1, -0.35);
          hold(p, 0, p.pencil, 0, 0.1, 0, 0.45); hold(p, 1, p.board, 0.2, 0, -0.03, 0.3); p.head.rotation.x = 0.36;
        } else if (o.kind === 'bihPotter') {
          const g = alive ? Math.sin(t * 0.9) : 0.2, r = 1 - g * 0.12; p.pot.scale.set(r, 1 + g * 0.16, r); p.pot.rotation.y = alive ? t * 6 : 0;
          p.torso.rotation.x = 0.14; for (const i of [0, 1]) hold(p, i, p.wheel, (i ? 1 : -1) * (0.055 + 0.1 * r), 0.77 + g * 0.03, -0.01, 0.6);
          p.head.rotation.x = 0.3;
        } else if (o.kind === 'bihGuard') {
          a0.sh.rotation.set(-0.18, 0, -0.12); a0.el.rotation.x = -0.25;
          a1.sh.rotation.set(-0.78, 0, 0.14); a1.el.rotation.x = -0.62;
          p.head.rotation.y = alive ? Math.sin(t * 0.65) * 0.35 : 0.08;
        } else if (o.kind === 'bihTambura') {
          const u = alive ? 0.5 + 0.5 * Math.sin(t * 5.2) : 0.6;      // (as with the guitar)
          a0.sh.rotation.set(1.505 - 0.68 * u, 1.227, -2.48 + 0.64 * u); a0.el.rotation.x = -1.238 - 0.243 * u;
          a1.sh.rotation.set(0.46, 0.03, 0.72); a1.el.rotation.x = -1.81;
          p.head.rotation.z = alive ? Math.sin(t * 1.4) * 0.12 : 0.05;
        } else if (o.kind === 'tuzFloat') {
          const bob = alive ? Math.sin(t * 1.4) * 0.08 : 0;
          p.root.position.y = p.y0 + bob;
          p.root.rotation.z = alive ? Math.sin(t * 0.9) * 0.08 : 0;
          const sw = alive ? Math.sin(t * 1.1) * 0.15 : 0;
          a0.sh.rotation.set(-0.35, 0, -0.95 + sw); a1.sh.rotation.set(-0.35, 0, 0.95 - sw);
        } else if (o.kind === 'tuzSplash') {
          const sp = alive ? Math.sin(t * 5.2) : 0.4;
          a0.sh.rotation.set(-0.95 + sp * 0.45, 0, -0.30); a0.el.rotation.x = -0.65;
          a1.sh.rotation.set(-0.95 - sp * 0.45, 0, 0.30); a1.el.rotation.x = -0.65;
          if (p.splashes) p.splashes.forEach((d, i) => {
            const cyc = ((t * 1.8 + i * 0.21) % 1);
            d.position.y = alive ? 0.65 + Math.sin(cyc * Math.PI) * 0.72 : 0.72 + (i % 3) * 0.15;
            d.position.z = 0.38 + cyc * 0.35;
          });
        } else if (o.kind === 'tuzMiner') {
          hold(p, 0, p.tool, 0, 0.04, 0, 0.25); a1.sh.rotation.set(-0.15 + (alive ? Math.sin(t * 1.1) * 0.05 : 0), 0, 0.14); a1.el.rotation.x = -0.35;
          p.torso.rotation.x = alive ? 0.03 + Math.sin(t * 1.6) * 0.02 : 0.03;
        } else if (o.kind === 'tuzStudent') {
          a0.sh.rotation.set(-0.65, 0, -0.18); a0.el.rotation.x = -0.95;
          a1.sh.rotation.set(-0.25 + (alive ? Math.sin(t * 1.8) * 0.25 : 0), 0, 0.15);
          p.head.rotation.y = alive ? Math.sin(t * 0.9) * 0.35 : 0;
        } else if (o.kind === 'tuzAccordion') {
          const sq = alive ? Math.sin(t * 3.2) : 0.2, w = 0.25 + sq * 0.08;
          p.bellows.scale.x = w; for (const i of [0, 1]) { p.ends[i].position.x = (i ? 1 : -1) * (w / 2 + 0.045); hold(p, i, p.ends[i], i ? 0.075 : -0.06, 0.02 + (alive ? Math.sin(t * 9 + i) * 0.02 : 0), i ? 0.03 : 0.13, 0.7); }
          p.torso.rotation.z = alive ? sq * 0.05 : 0;
        } else if (o.kind === 'tuzPiano') {
          const pk = alive ? Math.sin(t * 5.8) : 0.2;
          a0.sh.rotation.set(-0.95, 0, -0.14); a0.el.rotation.x = -0.75 + pk * 0.14;
          a1.sh.rotation.set(-0.95, 0, 0.14); a1.el.rotation.x = -0.75 - pk * 0.14;
          p.torso.rotation.z = alive ? Math.sin(t * 1.4) * 0.08 : 0;
        } else if (o.kind === 'tuzFlute') {
          const fl = alive ? Math.sin(t * 1.8) * 0.08 : 0;
          a0.sh.rotation.set(-1.66, 0.49, 0.64); a0.el.rotation.x = -1.53; a1.sh.rotation.set(-1.11, 0.21, 1.06); a1.el.rotation.x = -2.0;      // (both hands on the flute)
          p.torso.rotation.z = fl; p.head.rotation.z = fl * 0.1;
        } else if (o.kind === 'tuzSing') {
          const sg = alive ? Math.sin(t * 2.4) : 0.3;
          a1.sh.rotation.set(-1.35 + sg * 0.22, 0, 0.32); a1.el.rotation.x = -0.55;
          a0.sh.rotation.set(-0.75, 0, -0.18); a0.el.rotation.x = -0.85;
          p.head.rotation.x = -0.12 + (alive ? Math.sin(t * 1.6) * 0.08 : 0);
          if (p.notes) p.notes.forEach((n, i) => {
            n.position.y = 2.02 + i * 0.18 + (alive ? Math.sin(t * 2.5 + i * 1.4) * 0.14 : 0);
            n.rotation.y = alive ? t * 0.9 + i : 0;
          });
        } else if (o.kind === 'tuzRaincoat') {
          a0.sh.rotation.set(-0.22, 0, -0.10); a1.sh.rotation.set(-0.22, 0, 0.10);
          p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.38 : 0;
        } else if (o.kind === 'visMason') {
          const c = alive ? (t * 1.5) % 1 : 0.3, u = c < 0.6 ? sm(c / 0.6) : 1 - sm((c - 0.6) / 0.25);
          p.torso.rotation.x = 0.28; p.hammer.position.set(-0.16 - u * 0.05, 0.42 + u * 0.2, 0.3 - u * 0.06); p.hammer.rotation.set(0.12 - u * 0.9, 0.75 - u * 0.25, 0);
          hold(p, 0, p.hammer, 0, 0, 0, 0.7); hold(p, 1, p.chisel, 0, 0.13, 0, 0.5); p.head.rotation.x = 0.28;
        } else if (o.kind === 'visAuthor') {
          const wr = alive ? Math.sin(t * 5.2) * 0.12 : 0.08;
          a0.sh.rotation.set(-0.82, 0, -0.18); a0.el.rotation.x = -0.92;
          a1.sh.rotation.set(-0.88 + wr, 0, 0.16 + wr); a1.el.rotation.x = -0.90;
          p.head.rotation.x = 0.30;
        } else if (o.kind === 'visSmith') {      // up, and down on the iron
          const c = alive ? (t * 0.9) % 1 : 0.35, u = c < 0.6 ? sm(c / 0.6) : 1 - sm((c - 0.6) / 0.25);
          p.torso.rotation.x = 0.2 - u * 0.08; p.hammer.position.set(-0.1 - u * 0.12, 0.42 + u * 0.38, 0.5 - u * 0.2); p.hammer.rotation.set(-u * 1.5, 0.2 * (1 - u), 0);
          hold(p, 0, p.hammer, 0, 0, 0, 0.6); hold(p, 1, p.tongs, 0.13, 0.05, -0.57, 0.5); p.head.rotation.x = 0.3;
        } else if (o.kind === 'visLumber') {
          hold(p, 0, p.tool, 0, 0.04, 0, 0.25); a1.sh.rotation.set(-0.12, 0, 0.14); a1.el.rotation.x = -0.35;
          p.head.rotation.y = alive ? Math.sin(t * 0.8) * 0.35 : 0.08;
        } else if (o.kind === 'visConductor') {
          const wv = alive ? Math.sin(t * 2.2) * 0.22 : 0.12;
          a0.sh.rotation.set(-0.35, 0, -0.14); a0.el.rotation.x = -0.45;
          a1.sh.rotation.set(-1.35 + wv, 0, 0.24); a1.el.rotation.x = -0.85;
          p.head.rotation.y = alive ? Math.sin(t * 0.9) * 0.3 : 0.06;
        } else if (o.kind === 'visRaftsman') {
          const sw = alive ? Math.sin(t * 1.2) : 0.3;
          p.torso.rotation.x = 0.06 + sw * 0.06; p.torso.rotation.z = alive ? Math.sin(t * 1.2 + 1) * 0.04 : 0; p.pole.position.y = 0.34 - sw * 0.05; aim(p.pole, -0.66, 0.745, -0.06 - sw * 0.1);
          hold(p, 0, p.pole, 0, 0.27, 0, 0.35); hold(p, 1, p.pole, 0, -0.12, 0, 0.4);
        } else if (o.kind === 'visRower') {      // leans forward, the blades dip in, pulls, and lifts them out again
          const f = alive ? t * 2.2 : 0.7, c = Math.cos(f), d = Math.sin(f);
          if (o.paddle) { p.torso.rotation.y = -o.paddle * (0.1 + c * 0.16); aim(p.paddle, o.paddle, -0.12 - d * 0.05, 0.1 + c * 0.2); hold(p, o.paddle > 0 ? 0 : 1, p.paddle, 0, -0.2, 0); hold(p, o.paddle > 0 ? 1 : 0, p.paddle, 0, 0.24, 0); }
          else { p.torso.rotation.x = 0.1 + c * 0.18; for (const i of [0, 1]) { aim(p.oars[i], i ? 0.67 : -0.67, -0.3 - d * 0.07, -c * 0.16); hold(p, i, p.oars[i], 0, -0.7, 0, 0.6); } }
        } else if (o.kind === 'visTraveller') {
          a0.sh.rotation.set(-0.22, 0, -0.12); a0.el.rotation.x = -0.25;
          a1.sh.rotation.set(-0.76, 0, 0.14); a1.el.rotation.x = -0.58;
          p.head.rotation.y = alive ? Math.sin(t * 0.65) * 0.38 : 0.10;
        } else if (o.kind === 'treBeekeeper') {
          const pf = alive ? Math.sin(t * 2.2) * 0.16 : 0.06;
          a0.sh.rotation.set(-0.55, 0, -0.14); a0.el.rotation.x = -0.65;
          a1.sh.rotation.set(-0.85 + pf, 0, 0.16); a1.el.rotation.x = -0.72;
          p.head.rotation.y = alive ? Math.sin(t * 0.75) * 0.28 : 0.05;
        } else if (o.kind === 'livShepherd') {
          a0.sh.rotation.set(-0.26, 0, -0.12); a0.el.rotation.x = -0.28;
          a1.sh.rotation.set(-0.78, 0, 0.14); a1.el.rotation.x = -0.56;
          p.head.rotation.y = alive ? Math.sin(t * 0.65) * 0.36 : 0.08;
        } else if (o.kind === 'livHiker') {
          const sw = alive ? Math.sin(t * 1.6) * 0.14 : 0;
          a0.sh.rotation.set(-0.72 + sw, 0, -0.16); a0.el.rotation.x = -0.52;
          a1.sh.rotation.set(-0.72 - sw, 0, 0.16); a1.el.rotation.x = -0.52;
          p.head.rotation.y = alive ? Math.sin(t * 0.7) * 0.34 : 0.06;
        } else if (o.kind === 'livHunter') {
          a0.sh.rotation.set(-1.35, 0, 0.22); a0.el.rotation.x = -1.25;
          a1.sh.rotation.set(-0.76, 0, 0.14); a1.el.rotation.x = -0.58;
          p.head.rotation.y = alive ? Math.sin(t * 0.55) * 0.42 : 0.10;
        } else if (alive) {
          // Whoever has no part of their own to play (two neighbours stopped for a chat, somebody who only stands there: the kinds 'chat' and 'stand' of
          // the newer towns, and any kind nobody has written yet) is alive all the same once the town is. Two who stand together talk by turns, the one
          // with their hands and the other nodding; one alone looks about; all of them breathe and shift their weight. (Hands that hold something keep still.)
          const talk = o.kind === 'chat', turn = time * 0.6 + (p.n >> 1) * 1.7 + (p.n & 1 ? Math.PI : 0), mine = talk ? sm(Math.sin(turn) * 2.5) : 0, gest = Math.sin(t * 4.4), free = !o.holds;
          p.torso.rotation.x = 0.03 + 0.09 * mine + 0.014 * Math.sin(t * 1.9); p.root.rotation.z = Math.sin(t * 0.62) * 0.022;
          p.head.rotation.y = talk ? (1 - mine) * 0.14 * Math.sin(t * 1.3) + mine * 0.1 * gest : 0.6 * (sm(Math.sin(t * 0.45) * 2) - 0.5) + 0.1 * Math.sin(t * 1.7);
          p.head.rotation.x = talk ? 0.12 * (1 - mine) * Math.max(0, Math.sin(t * 2.6)) : 0.05 * Math.sin(t * 0.8);
          if (free) {
            a0.sh.rotation.set(-0.12 - 0.75 * mine - 0.1 * mine * gest, 0, -0.1 - 0.22 * mine * gest); a0.el.rotation.x = -0.25 - 0.95 * mine;
            a1.sh.rotation.set(-0.1 - 0.35 * mine + 0.08 * mine * gest, 0, 0.1 + 0.12 * mine); a1.el.rotation.x = -0.2 - 0.6 * mine;
          }
        }
        if (o.lookUpOnClimax && alive && pigeonsForced > 0) p.head.rotation.x = -0.45;
      }
      // the ball goes back and forth between the two who chase it
      if (alive && kickers.length === 2) {
        const h = 0.5 - 0.5 * Math.cos(time * 1.15);
        for (const [p, v] of [[kickers[0], tmpA], [kickers[1], tmpB]]) v.copy(p.root.position).add(new THREE.Vector3(Math.sin(p.root.rotation.y) * 0.45, 0, Math.cos(p.root.rotation.y) * 0.45));
        ball.position.lerpVectors(tmpA, tmpB, h); ball.position.y = ballHome.y + Math.abs(Math.sin(time * 2.3)) * 0.35 * Math.sin(Math.PI * h); ball.rotation.x += dt * 5;
        ballBlock.matrixWorld.setPosition(ball.position.x, ball.position.y, ball.position.z);
        { const to = Math.sin(time * 1.15) > 0 ? tmpB : tmpA; go(tmpC.set(ball.position.x, ballHome.y - 0.2, ball.position.z), Math.atan2(to.x - ball.position.x, to.z - ball.position.z), 0.25, 0.8, 4); }      // the ball, on its way to the other kid
      }
      // smoke, the fountain and the traffic light
      if (alive) flow(time); else if (this.flowed) flow(0);
      this.flowed = alive;
      const st = alive ? time : 0;
      for (const { SM, k, puffs } of smokes) puffs.forEach((m, i) => {
        const f = (i / puffs.length + st * 0.1 + k * 0.37) % 1, sz = (0.18 + f * 0.75) * Math.min(1, (1 - f) / 0.25);
        m.position.set(SM.x + f * 1.7 + Math.sin(f * 5 + i) * 0.18, SM.y + 0.3 + f * 4.2, SM.z + Math.cos(f * 4 + i * 1.3) * 0.15); m.scale.setScalar(sz); m.visible = sz > 0.02;
      });
      if (alive) waveFlag(time, true); else if (this.flagMoved) waveFlag(0, false);
      this.flagMoved = alive;
      const lc = alive ? time % 10 : 9, light = lc < 4.5 ? 2 : lc < 5.8 ? 1 : 0;
      for (const l of lamps) l.on.visible = l.i === light;
      // the horse and the sheep graze
      for (const a of animals) {
        const t = time * (alive ? 1 : 0) + a.phase, horse = a.big, sp = horse ? 0.7 : 0.45;      // (the deer moves and grazes like the horse)
        let moving = false;
        if (alive) {       // a few steps to a new patch of grass, then graze there for a while
          a.rest -= dt;
          if (a.rest < 0) {
            const d = birdD.subVectors(a.to, a.root.position); d.y = 0; const len = d.length();
            if (len < 0.15) {     // a new patch, clear of the others (where they stand and where they are heading)
              a.rest = 4 + R() * 7;
              for (let tries = 0; tries < 10; tries++) {
                const ang = R() * 6.28, r = 1 + R() * (a.o.roam ?? (horse ? 4 : 2.5)); tmpB.set(a.home.x + Math.cos(ang) * r, a.root.position.y, a.home.z + Math.sin(ang) * r);
                const gy = groundAt(tmpB.x, tmpB.y, tmpB.z), far = Math.hypot(tmpB.x - a.root.position.x, tmpB.z - a.root.position.z); if (gy === null || Math.abs(gy - a.root.position.y) > 0.06 + far * 0.25) continue;      // (no cliff, no steep slope)
                tmpB.y = gy; if (!freeWay(a.root.position, tmpB, horse ? 0.9 : 0.5)) continue;
                if (animals.every((b) => b === a || (Math.hypot(b.root.position.x - tmpB.x, b.root.position.z - tmpB.z) > a.size + b.size + 0.3 && Math.hypot(b.to.x - tmpB.x, b.to.z - tmpB.z) > a.size + b.size + 0.3))) { a.to.copy(tmpB); break; }
              }
            } else if (animals.some((b) => b !== a && Math.hypot(b.root.position.x - (a.root.position.x + d.x / len * 0.25), b.root.position.z - (a.root.position.z + d.z / len * 0.25)) < a.size + b.size)) {
              a.to.copy(a.root.position); a.rest = 1 + R() * 2;       // another one is in the way: stop here and graze
            } else { moving = true; const want = Math.atan2(d.x, d.z); a.root.rotation.y += Math.atan2(Math.sin(want - a.root.rotation.y), Math.cos(want - a.root.rotation.y)) * k(3, dt); a.root.position.addScaledVector(d.normalize(), Math.min(len, sp * dt)); const gy = groundAt(a.root.position.x, a.root.position.y, a.root.position.z); if (gy !== null) a.root.position.y += (gy - a.root.position.y) * k(9, dt); a.block.matrixWorld.setPosition(a.root.position.x, a.root.position.y + (horse ? 1 : 0.5), a.root.position.z); }
          }
        }
        a.walk += ((moving ? 1 : 0) - a.walk) * k(4, dt);
        if (moving) go(a.root.position, a.root.rotation.y, a.size, a.o.kind === 'horse' ? 2.2 : 1.2);
        // now and then the horse lifts its head high and neighs (the sound is played in main.js)
        if (a.o.kind === 'horse' && alive) { a.nextNeigh = (a.nextNeigh ?? 4 + R() * 4) - dt; if (a.nextNeigh <= 0 && !moving && !(a.neigh > 0)) { a.neigh = 2.8; a.nextNeigh = 12 + R() * 10; this.onNeigh?.(a.root.position); } }      // a neigh every 12 to 22 s (once it stands still)
        if (a.neigh > 0) a.neigh -= dt;
        const proud = a.neigh > 0 ? sm(Math.min(1, (2.8 - a.neigh) / 0.3, a.neigh / 0.6)) : 0, toss = a.neigh > 0 ? Math.sin((2.8 - a.neigh) * 8) * 0.14 * proud : 0;
        const down = alive ? (1 - a.walk) * sm(Math.sin(t * 0.5) * 2 + 1.1) * (1 - proud) : 0.3;
        const pull = alive ? Math.sin(t * 5) * 0.04 * down : 0;      // (tearing off the grass)
        a.neck.rotation.x = down * (horse ? 1.95 : 0.62) + pull - proud * 0.62 - toss;      // neighing: head lifted high, with a toss or two
        if (a.hd) a.hd.rotation.x = down * -0.85 - proud * 0.3; else { a.neck.position.y = 0.74 - 0.3 * down; a.neck.position.z = 0.4 + 0.08 * down; }
        if (a.tail) a.tail.rotation.z = alive ? Math.sin(t * 2.4) * 0.35 : 0.1;
        const sw = Math.sin(t * (horse ? 5 : 8)) * 0.4 * a.walk;
        a.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? sw : -sw; });
      }
      // pigeons peck about; once the town is alive they scatter when the nightingale comes close, circle, and come back
      if (pigeonsForced > 0) pigeonsForced = Math.max(0, pigeonsForced - dt);
      const near = bird ? bird.pos.distanceTo(pcentre) : 99, scare = alive && (near < 3 || (near < 5.5 && bird.mode === 'perched'));
      if (scare && pigeons[0]?.mode === 'ground') this.onScatter?.();
      for (const q of pigeons) {
        const t = time + q.phase;
        if (q.mode === 'ground') {
          if (scare) { q.mode = 'fly'; q.t = 0; for (const w of q.wings) w.visible = true; q.rest.visible = false; }
          q.hd.rotation.x = alive ? Math.max(0, Math.sin(t * 2.3)) ** 4 * 1.1 : 0; if (alive) { q.yaw += Math.sin(t * 0.5) * dt * 0.6; q.g.rotation.y = q.yaw; q.g.position.x = q.home.x + Math.sin(t * 0.3) * 0.25; q.g.position.z = q.home.z + Math.cos(t * 0.23) * 0.25; }
        } else {
          q.t += dt; const back = pigeonsForced <= 0 && near > 7 && q.t > 5 ? (q.back = (q.back || 0) + dt / 2.2) : (q.back = 0);
          const up = sm(q.t / 1.1) * (1 - sm((back - 0.45) / 0.55)), over = sm((q.t - 0.5) / 1.4) * (1 - sm(back * 1.6));      // (up first and then across, and home again above the roofs before they sink: never through what stands in between)
          const a = q.t * 1.5 + q.phase, rr = (PG.fr || 2) + (q.r - 3) * 0.9, tx = PG.fx + Math.cos(a) * rr, tz = PG.fz + Math.sin(a) * rr;
          q.g.position.set(q.home.x + (tx - q.home.x) * over, q.home.y + (PG.fh + q.h * 0.4) * up + Math.sin(t * 3) * 0.15 * up, q.home.z + (tz - q.home.z) * over);
          q.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); q.hd.rotation.x = 0;
          q.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 38) * 0.9; });
          if (back >= 1) { q.mode = 'ground'; q.back = 0; for (const w of q.wings) w.visible = false; q.rest.visible = true; q.g.position.copy(q.home); }
        }
      }
      // ducks paddling on the Miljacka
      for (const dk of ducks) {
        const a = (alive ? time * dk.speed : 0) + dk.phase;
        if (alive) {
          dk.g.position.set(dk.home.x + Math.cos(a) * dk.r, dk.home.y + Math.sin(time * 2.5 + dk.phase) * 0.025, dk.home.z + Math.sin(a) * dk.r * 0.65);
          dk.g.rotation.y = Math.atan2(-Math.sin(a) * dk.r, Math.cos(a) * dk.r * 0.65);
          const dab = Math.max(0, Math.sin(time * 0.9 + dk.phase)) ** 6;
          dk.neck.rotation.x = dab * 0.75;
        }
      }
      // squirrel on the walnut branch
      if (squirrel) {
        if (alive) {
          const c = (time * 0.45) % 4.0, scurry = c < 1.5 ? sm(c / 1.5) : c < 2.2 ? 1 : c < 3.7 ? 1 - sm((c - 2.2) / 1.5) : 0;
          squirrel.g.position.copy(squirrel.home).addScaledVector(squirrel.dir, scurry * squirrel.span);
          squirrel.g.position.y += Math.abs(Math.sin(scurry * Math.PI * 4)) * 0.05;
          squirrel.hd.rotation.x = (c >= 1.5 && c < 2.2) || c >= 3.7 ? Math.sin(time * 12) * 0.14 : 0;
          squirrel.tl.rotation.x = Math.sin(time * 4.5) * 0.16;
        }
      }
      // kitten pouncing at leaves in the old house courtyard
      if (kitten) {
        if (alive) {
          const c = (time * 0.55) % 4.2, pounce = c < 0.7 ? Math.sin((c / 0.7) * Math.PI) : 0;
          const off = c < 0.7 ? sm(c / 0.7) * 0.55 : c < 2.4 ? 0.55 : c < 3.4 ? 0.55 * (1 - sm((c - 2.4) / 1.0)) : 0;
          kitten.g.position.set(kitten.home.x + Math.sin(kitten.ry) * off, kitten.home.y + pounce * 0.24, kitten.home.z + Math.cos(kitten.ry) * off);
          kitten.body.rotation.x = -pounce * 0.35 + (c >= 3.4 ? 0.18 : 0);
          kitten.tl.rotation.z = Math.sin(time * 5.2) * 0.4;
          kitten.hd.rotation.y = Math.sin(time * 1.4) * 0.35;
        }
      }
      // Jahorina mountain wildlife
      for (const a of jahAnimals) {
        if (!alive) continue;
        const t = time + a.phase;
        if (a.o.kind === 'fox') {
          const ang = t * 0.38, r = a.o.r || 2.4;
          const x = a.home.x + Math.cos(ang) * r, z = a.home.z + Math.sin(ang) * r * 0.65, was = a.g.position.y, gy = groundAt(x, was, z), step = Math.max(1e-4, Math.hypot(x - a.g.position.x, z - a.g.position.z));
          a.g.position.set(x, gy !== null && Math.abs(gy - a.home.y) < 1.5 ? was + (gy - was) * k(12, dt) : was, z);
          if (dt > 0 && step < 1) a.body.rotation.x += (-Math.atan((a.g.position.y - was) / step) - a.body.rotation.x) * k(6, dt);      // (up and down the slope)
          a.g.rotation.y = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r * 0.65);
          const sw = Math.sin(t * 7.5) * 0.42;
          a.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? sw : -sw; });
          if (a.tl) a.tl.rotation.y = Math.sin(t * 4) * 0.28; along(a); go(a.g.position, a.g.rotation.y, 0.6, 0.9, 1);
        } else if (a.o.kind === 'hare') {
          const hop = Math.max(0, Math.sin(t * 2.2)) ** 3;
          a.g.position.y = a.home.y + hop * 0.22;
          if (a.hd) a.hd.rotation.y = Math.sin(t * 1.5) * 0.35;
        } else if (a.o.kind === 'owl') {
          if (a.hd) a.hd.rotation.y = Math.sin(t * 0.7) * 0.65;
          a.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.06 + Math.max(0, Math.sin(t * 0.45)) ** 6 * 0.35); });
        } else if (a.o.kind === 'roe') {
          const nod = sm(Math.sin(t * 0.55) * 2.2);
          if (a.neck) a.neck.rotation.x = 0.55 * nod;
          if (a.hd) a.hd.rotation.y = Math.sin(t * 0.8) * 0.25 * (1 - nod);
        } else if (a.o.kind === 'wolf') {
          const howl = Math.max(0, Math.sin(t * 0.35)) ** 4;
          if (a.neck) a.neck.rotation.x = -0.62 * howl;
          if (a.tl) a.tl.rotation.z = Math.sin(t * 1.8) * 0.16;
        } else if (a.o.kind === 'crow') {
          const hop = Math.max(0, Math.sin(t * 3.0)) ** 6;
          a.g.position.y = a.home.y + hop * 0.14;
          if (a.hd) a.hd.rotation.y = Math.sin(t * 1.9) * 0.45;
        }
      }
      // Neum coastal & marine wildlife
      for (const a of neuAnimals) {
        if (!alive) continue;
        const t = time + a.phase;
        if (a.o.kind === 'gull') {
          if (a.o.fly) {
            const ang = t * (a.o.speed || 0.34), r = a.o.r || 12;
            a.g.position.set(a.home.x + Math.cos(ang) * r, a.home.y + Math.sin(t * 1.1) * 1.4, a.home.z + Math.sin(ang) * r * 0.72);
            a.g.rotation.y = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r * 0.72);
            const fl = Math.sin(t * 5.2) * 0.32;
            a.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * fl; });
          } else {
            if (a.hd) a.hd.rotation.y = Math.sin(t * 1.2) * 0.55;
            a.g.position.y = a.home.y + Math.max(0, Math.sin(t * 2.1)) ** 8 * 0.08;
          }
        } else if (a.o.kind === 'dolphin') {
          const cyc = (t * 0.32) % 1;
          const ang = t * 0.22, r = a.o.r || 7.5;
          const bx = a.home.x + Math.cos(ang) * r, bz = a.home.z + Math.sin(ang) * r * 0.65;
          const leap = cyc < 0.42 ? Math.sin((cyc / 0.42) * Math.PI) : 0;
          a.g.position.set(bx, a.home.y - 0.15 + leap * 2.1, bz);
          a.g.rotation.y = Math.atan2(-Math.sin(ang) * r, Math.cos(ang) * r * 0.65);
          a.body.rotation.x = cyc < 0.42 ? -Math.cos((cyc / 0.42) * Math.PI) * 0.62 : 0.08;
          if (a.tl) a.tl.rotation.x = Math.sin(t * 7) * 0.25;
        } else if (a.o.kind === 'crab') {
          const sc = Math.sin(t * 1.4) * 0.45;
          a.g.position.x = a.home.x + Math.cos(a.o.ry || 0) * sc;
          a.g.position.z = a.home.z - Math.sin(a.o.ry || 0) * sc;
          a.armsA.forEach((c, i) => { c.rotation.x = -0.25 - Math.sin(t * 4.5 + i) * 0.2; });
        } else if (a.o.kind === 'octopus') {
          a.g.position.y = a.home.y + 0.05 + Math.sin(t * 1.8) * 0.05;
          a.armsA.forEach((tn, i) => { tn.rotation.z = 0.12 + Math.sin(t * 2.6 + i * 1.1) * 0.12; });
        } else if (a.o.kind === 'jellyfish') {
          const p2 = Math.sin(t * 2.4);
          a.g.position.y = a.home.y + p2 * 0.18;
          a.body.scale.set(1 + p2 * 0.08, 1 - p2 * 0.07, 1 + p2 * 0.08);
        } else if (a.o.kind === 'lizard') {
          const dart = Math.max(0, Math.sin(t * 0.7)) ** 6;
          a.g.position.x = a.home.x + Math.sin(a.o.ry || 0) * dart * 0.35;
          a.g.position.z = a.home.z + Math.cos(a.o.ry || 0) * dart * 0.35;
          if (a.tl) a.tl.rotation.y = Math.sin(t * 6) * 0.28;
        }
      }
      // Banja Luka river & park wildlife
      for (const a of blAnimals) {
        if (!alive) continue;
        const t = time + a.phase;
        if (a.o.kind === 'heron') {
          const dip = Math.max(0, Math.sin(t * 0.65)) ** 5;
          if (a.neck) a.neck.rotation.x = 0.75 * dip;
        } else if (a.o.kind === 'otter') {
          if (a.hd) a.hd.rotation.y = Math.sin(t * 1.4) * 0.45;
          if (a.tl) a.tl.rotation.y = Math.sin(t * 3.0) * 0.22;
        } else if (a.o.kind === 'hedgehog') {
          const w = Math.sin(t * 1.1) * 0.42;
          a.g.position.x = a.home.x + Math.sin(a.o.ry || 0) * w;
          a.g.position.z = a.home.z + Math.cos(a.o.ry || 0) * w; along(a);
        } else if (a.o.kind === 'sparrow') {
          const hop = Math.max(0, Math.sin(t * 3.8)) ** 4;
          a.g.position.y = a.home.y + hop * 0.12;
          if (a.hd) a.hd.rotation.y = Math.sin(t * 2.2) * 0.5;
        } else if (a.o.kind === 'ladybug') {
          a.g.rotation.y = (a.o.ry || 0) + Math.sin(t * 0.8) * 0.35;
        } else if (a.o.kind === 'goose') {
          const w = Math.sin(t * 2.6) * 0.12;
          a.body.rotation.z = w;
          if (a.neck) a.neck.rotation.x = Math.max(0, Math.sin(t * 0.8)) ** 4 * 0.5;
        }
      }
      // Tuzla park & lakeside wildlife
      for (const a of tuzAnimals) {
        if (!alive) continue;
        const t = time + a.phase;
        if (a.o.kind === 'woodpecker') {
          const burst = Math.sin(t * 1.4) > 0.25 ? Math.sin(t * 28) * 0.34 : 0;
          if (a.hd) a.hd.rotation.x = 0.20 + burst;
        } else if (a.o.kind === 'mole') {
          const peek = Math.max(0, Math.sin(t * 1.1));
          a.body.position.y = -0.14 + peek * 0.16;
          if (a.hd) a.hd.rotation.y = Math.sin(t * 2.4) * 0.42;
        } else if (a.o.kind === 'snail') {
          const sl = Math.sin(t * 0.35) * 0.26;
          a.g.position.x = a.home.x + Math.sin(a.o.ry || 0) * sl;
          a.g.position.z = a.home.z + Math.cos(a.o.ry || 0) * sl; along(a);
        } else if (a.o.kind === 'firefly') {
          a.glow.forEach((fg, i) => {
            fg.position.y = 0.40 + (i % 3) * 0.24 + Math.sin(t * 2.2 + i * 1.3) * 0.24;
            fg.position.x = (i - 2) * 0.38 + Math.cos(t * 1.3 + i) * 0.22;
            fg.rotation.y = Math.sin(t * 1.5 + i) * 0.6;
          });
        } else if (a.o.kind === 'dragonfly') {
          const ang = t * 1.1, r = a.o.r || 1.2;
          a.g.position.set(a.home.x + Math.cos(ang) * r, a.home.y + Math.sin(t * 3.1) * 0.18, a.home.z + Math.sin(ang * 2) * r * 0.45);
          a.g.rotation.y = Math.atan2(-Math.sin(ang) * r, Math.cos(ang * 2) * r * 0.9);
          const fl = Math.sin(t * 36) * 0.42;
          a.wings.forEach((w, i) => { w.rotation.z = (i % 2 ? 1 : -1) * fl; });
        }
      }
      // the fish jumps now and then
      if (alive && FS) { const u = ((((time - fishT0) % 5.5) + 5.5) % 5.5) / 1.1; fish.visible = u < 1; if (u < 1) { fish.position.set(fishHome.x + (u - 0.5) * 1.3, fishHome.y - 0.67 + Math.sin(Math.PI * u) * 0.95, fishHome.z); fish.rotation.set(-1.1 + u * 2.2, Math.PI / 2, 0, 'YXZ'); } }
      // the cat sits until the town wakes, then strolls along its wall with pauses
      if (world.cat) {
      const c = catS;
      if (alive) { c.rest -= dt; if (c.rest < 0) { c.x += c.dir * dt * 0.9; if (c.x > C.x1 || c.x < C.x0) { c.dir *= -1; c.rest = 1.5 + R() * 3; c.x = Math.min(C.x1, Math.max(C.x0, c.x)); } else if (R() < dt * 0.12) c.rest = 1 + R() * 2.5; } }
      const moving = alive && c.rest < 0; c.walk += ((moving ? 1 : 0) - c.walk) * k(5, dt);
      if (moving) go(cat.position, c.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0.45, 0.7);
      if (alive && !moving && R() < dt / 14) this.onMeow?.(cat.position);      // a miaow now and then while it sits (the sound is played in main.js)
      cat.position.x = c.x; cat.rotation.y = c.dir > 0 ? 0 : Math.PI; world.catBlock.matrixWorld.setPosition(c.x, C.y + 0.4, C.z); delete world.catBlock.userData._ws;
      // sitting up: the body tilts back onto its haunches, the front legs stand straight and upright, the hind legs fold under it
      const sit = 1 - c.walk; cbody.rotation.z = sit * CAT_SIT.tilt; cbody.position.y = c.walk * CAT_SIT.walkY - sit * CAT_SIT.drop;
      const sw = Math.sin(time * 9) * 0.5 * c.walk;
      clegs.forEach((l, i) => { const front = i < 2; l.rotation.z = (i === 0 || i === 3 ? sw : -sw) + sit * (front ? -CAT_SIT.tilt : CAT_SIT.hind); l.scale.y = front ? 1 + sit * (CAT_SIT.front - 1) : 1; });
      ctail.rotation.z = 0.5 + (alive ? Math.sin(time * 1.7) * 0.35 : 0); ctail.rotation.x = alive ? Math.sin(time * 1.1) * 0.3 : 0;
      chead.rotation.y = alive && !moving ? Math.sin(time * 0.8) * 0.5 : 0;
      }
    },
  };
}
