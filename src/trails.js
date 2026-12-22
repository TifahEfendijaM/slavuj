// Flight you can feel: ribbons of thin paint drawn by the wing tips in hard turns and dives (gold ones in the finale), and a
// few pen strokes of rushing air at the edges of the picture in a fast dive.
import * as THREE from 'three';
import S from './settings.js';
import { shared } from './paper.js';
import { brushMat, glsl, GOLD } from './brushes.js';

const N = 64, STEP = 1 / 70;      // places kept for each ribbon, and how often a new one is added (seconds)

const VERT = /* glsl */`attribute vec4 aR; varying vec4 vR; varying float vNear;
void main(){ vR = aR; vec4 v = viewMatrix * vec4(position, 1.0); vNear = -v.z; gl_Position = projectionMatrix * v; }`;
const FRAG = /* glsl */`
varying vec4 vR; varying float vNear; uniform float uGold;      // vR: across (-1 to 1), age (0 to 1), strength, metres along it
const vec3 WET = ${glsl(S.bird.blue)}, DRY = ${glsl('#8db4ff')}, EDGE = ${glsl(S.bird.blueDark)}, GILT = ${glsl(GOLD.gold)}, BRIGHT = ${glsl(GOLD.light)}, DEEP = ${glsl(GOLD.deep)};
void main(){
  C = vec4(0.0); float v = vR.x, age = vR.y, e = 1.0 - abs(v);
  // the hairs of the brush: streaks along the stroke; as it dries they come apart, the ragged edge first
  float h = texture2D(uNoise, vec2(vR.w * 0.012, v * 0.055 + 0.37)).b, h2 = texture2D(uNoise, vec2(vR.w * 0.05, v * 0.11 + 0.8)).g, hair = h * 0.62 + h2 * 0.38, rag = (texture2D(uNoise, vec2(vR.w * 0.16, v > 0.0 ? 0.2 : 0.7)).b - 0.5) * 0.5;
  float left = smoothstep(age * 1.05 - 0.12, age * 1.05 + 0.06, hair + 0.12), a = fill(-(e - 0.06 - 0.3 * age + rag * (0.4 + age))) * left * (1.0 - age * age * age) * min(1.0, vR.z * 1.2);
  vec3 c = mix(mix(WET, DRY, clamp(age * 1.1 + (hair - 0.5) * 0.7, 0.0, 0.85)), mix(BRIGHT, GILT, hair), uGold); c = mix(c, mix(EDGE, DEEP, uGold), (1.0 - smoothstep(0.1, 0.34, e)) * (1.0 - age) * 0.75);
  lay(c, a * mix(0.8, 0.95, uGold) * smoothstep(0.45, 1.5, vNear));      // (thin where it passes close to the camera)
  hold(uGold); /*done*/
}`;

const DASHES = 18;
const AIR_VERT = /* glsl */`attribute float aI; varying vec2 vP; varying float vA; uniform vec2 uFrom; uniform float uTime, uRush, uWide, uThick;
float chance(float n){ return fract(sin(n * 91.345 + 3.1) * 47453.5453); }
void main(){
  float c = uTime / (0.26 + 0.2 * chance(aI + 0.5)) + chance(aI * 3.7), n = floor(c), f = c - n, a = 6.2831853 * chance(aI + n * 17.3);      // (each lives about a third of a second, then another somewhere else)
  vec2 page = vec2(uWide, 1.0), at = vec2(cos(a), sin(a)) * page * mix(0.86, 1.3, f), along = normalize(at - uFrom * page), across = vec2(-along.y, along.x);
  vP = position.xy; vA = smoothstep(0.0, 0.2, f) * (1.0 - smoothstep(0.6, 1.0, f)) * step(chance(aI * 1.9), uRush);
  vec2 q = at + along * position.x * mix(0.13, 0.33, chance(aI + n * 5.1)) * (0.55 + 0.45 * uRush) + across * position.y * uThick * (0.8 + 1.1 * chance(aI + 8.0)); gl_Position = vec4(q / page, 0.0, 1.0);
}`;
const AIR_FRAG = /* glsl */`varying vec2 vP; varying float vA; uniform vec3 uPaper;      // (a little bare paper to each side of the stroke, so it stands clear of the town's own lines)
void main(){ C = vec4(0.0); float w = vP.x < -0.3 ? (vP.x + 1.0) / 0.7 : (1.0 - vP.x) / 1.3; lay(uPaper, (1.0 - smoothstep(0.55 * w, 0.95 * w, abs(vP.y))) * vA * 0.85); lay(uInk, fill(abs(vP.y) - 0.45 * w) * vA * 0.95); hold(0.0); /*done*/ }`;

export function createTrails(root, camera) {
  // ---- the ribbons ----
  const pos = new Float32Array(N * 12), dat = new Float32Array(N * 16), idx = [], g = new THREE.BufferGeometry();
  for (let r = 0; r < 2; r++) for (let i = 0; i < N - 1; i++) { const a = (r * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), da = new THREE.BufferAttribute(dat, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('aR', da); g.setIndex(idx);
  const u = { uGold: { value: 0 } }, mesh = new THREE.Mesh(g, brushMat(VERT, FRAG, u, { side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; root.add(mesh);
  // each one goes round in a list of places; the newest (at head) moves with the wing tip. Of every place: where it is, since when, how strong, how far along the ribbon
  const R = [0, 1].map(() => ({ x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), t: new Float64Array(N).fill(-99), k: new Float32Array(N), m: new Float32Array(N), head: 0, since: 0 }));

  // ---- the rushing air ----
  const ag = new THREE.InstancedBufferGeometry(); ag.setIndex([0, 1, 2, 0, 2, 3]); ag.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); ag.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: DASHES }, (_, i) => i), 1));
  const au = { uFrom: { value: new THREE.Vector2() }, uRush: { value: 0 }, uWide: { value: 1.6 }, uThick: { value: 0.003 }, uPaper: shared.uPaper }, air = new THREE.Mesh(ag, brushMat(AIR_VERT, AIR_FRAG, au, { depthTest: false })); air.frustumCulled = false; air.renderOrder = 9; air.visible = false; root.add(air);

  return {
    // tips: where the wing tips are; k0, k1: how strongly each draws now (0: not at all); wide: metres (px: how much of the world one
    // pixel covers, a metre away; a ribbon is never more than 26 of them); life: seconds; gold: 0 or 1
    ribbons(time, tips, k0, k1, wide, px, life, gold) {
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; let live = false; u.uGold.value = gold;
      for (let q = 0; q < 2; q++) {
        const r = R[q], p = tips[q], k = q ? k1 : k0, h = r.head, d = Math.hypot(p.x - r.x[h], p.y - r.y[h], p.z - r.z[h]), was = r.t[h] > 0;
        if (k > 0.02) {
          if (was && d > 5) r.t.fill(-99);      // (it was somewhere else a moment ago: a new ribbon)
          const old = r.t[h] > 0 && time - r.t[h] < life, m = old ? r.m[h] + d : r.m[h];
          if (!old || time - r.since > STEP) { r.since = time; r.head = (h + 1) % N; if (!old) { r.x[h] = p.x; r.y[h] = p.y; r.z[h] = p.z; r.t[h] = time; r.k[h] = 0; r.m[h] = m; } }
          const n = r.head; r.x[n] = p.x; r.y[n] = p.y; r.z[n] = p.z; r.t[n] = time; r.k[n] = k; r.m[n] = m;
        }
        for (let i = 2; i < N - 1; i++) {      // (the wingbeats' bumps settle into a smooth curve behind the wing)
          const a = (r.head - i + N) % N, f = (a + 1) % N, b = (a - 1 + N) % N; if (time - r.t[b] > life || r.t[b] > r.t[a]) break;
          r.x[a] += ((r.x[f] + r.x[b]) * 0.5 - r.x[a]) * 0.5; r.y[a] += ((r.y[f] + r.y[b]) * 0.5 - r.y[a]) * 0.5; r.z[a] += ((r.z[f] + r.z[b]) * 0.5 - r.z[a]) * 0.5;
        }
        for (let i = 0; i < N; i++) {
          const a = (r.head - i + N) % N, age = Math.min(1, (time - r.t[a]) / life), dead = age >= 1, b = i < N - 1 && time - r.t[(a - 1 + N) % N] < life && r.t[(a - 1 + N) % N] <= r.t[a] ? (a - 1 + N) % N : a, f = i ? (a + 1) % N : a;
          const tx = r.x[f] - r.x[b], ty = r.y[f] - r.y[b], tz = r.z[f] - r.z[b], vx = r.x[a] - cx, vy = r.y[a] - cy, vz = r.z[a] - cz;
          const sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx, l = Math.hypot(sx, sy, sz), w = dead || l < 1e-9 ? 0 : (Math.min(wide, 13 * px * Math.hypot(vx, vy, vz)) * Math.min(1, 0.25 + r.k[a]) * Math.min(1, 0.15 + (age * life) / 0.07) * Math.pow(1 - age, 0.6)) / l, o = (q * N + i) * 2;
          if (!dead && r.k[a] > 0.02) live = true;
          for (let e = 0; e < 2; e++) { const v = (o + e) * 3, j = (o + e) * 4, side = e ? 1 : -1; pos[v] = r.x[a] + sx * w * side; pos[v + 1] = r.y[a] + sy * w * side; pos[v + 2] = r.z[a] + sz * w * side; dat[j] = side; dat[j + 1] = age; dat[j + 2] = dead ? 0 : r.k[a]; dat[j + 3] = r.m[a]; }
        }
      }
      mesh.visible = live; if (live) pa.needsUpdate = da.needsUpdate = true;
    },
    // rush: 0 to 1; x, y: the point of the picture the bird is heading for (the strokes run away from it); h: the picture's height in pixels
    air(rush, x, y, h) { air.visible = rush > 0.02; if (!air.visible) return; au.uRush.value = rush; au.uFrom.value.set(x, y); au.uWide.value = camera.aspect; au.uThick.value = 7.5 / h; },
  };
}
