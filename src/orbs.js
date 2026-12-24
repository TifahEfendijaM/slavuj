// The orbs: beads of golden light over the things whose words are still to be learned, and the glow of the golden lily.
// Each is one flat piece turned to the camera; its shader paints it (src/brushes.js): a ragged wash of gold, the bead
// with paint slowly turning inside it, a pen outline, a clean highlight, three little sparkles on their way round.
// All of them together are one draw call.
import * as THREE from 'three';
import S from './settings.js';
import { brushMat, send, glsl, GOLD } from './brushes.js';

const MAX = 100, R = 0.3;      // (R: the bead's radius, times orb.size)

const VERT = /* glsl */`
attribute vec4 iPos, iA, iB; varying vec2 vQ; varying vec4 vA, vB;      // iPos: where, and 1 for a bead (0: only the glow); iA: size, reach, seed, nearer by; iB: ring, call, cover, unrest
void main(){
  vQ = position.xy * iA.y; vA = vec4(iA.z, iPos.w, iA.x, 0.0); vB = iB;
  vec4 v = viewMatrix * vec4(iPos.xyz, 1.0); v.xy += vQ * iA.x;
  gl_Position = projectionMatrix * v;
  vec4 n = projectionMatrix * vec4(v.xy, min(v.z + iA.w, v.z * 0.4), 1.0);      // its place in the depth is a little nearer (or further), so the roof it floats over never cuts through it
  gl_Position.z = n.z / n.w * gl_Position.w;
}`;
const FRAG = /* glsl */`
varying vec2 vQ; varying vec4 vA, vB;
const vec3 PALE = ${glsl(GOLD.pale)}, LIGHT = ${glsl(GOLD.light)}, GOLDEN = ${glsl(GOLD.gold)}, DEEP = ${glsl(GOLD.deep)};
// a ring drawn with one round stroke of the brush: it swells and thins on its way, and does not quite close; w: its width
void ring(float r, float R, float w, float a, vec2 dir){
  float go = fract(atan(dir.y, dir.x) / 6.2831853 + vA.x), d = r - R * (1.0 + (texture2D(uNoise, dir * 0.07 + vA.x).g - 0.5) * 0.06);
  float press = smoothstep(0.0, 0.08, go) * (1.0 - smoothstep(0.9, 0.97, go)) * (0.55 + 0.45 * sin(go * 9.0 + 0.6)), dry = smoothstep(0.1, 0.4, texture2D(uNoise, vec2(go * 0.9, d / w * 0.03 + vA.x)).b + 0.35 * press);
  lay(mix(GOLDEN, DEEP, go), fill(abs(d) - w * max(press, 0.18)) * a * dry * step(0.004, go) * step(go, 0.97));
}
void main(){
  C = vec4(0.0);
  float r = length(vQ), seed = vA.x, u = px(vQ.x), t = uTime + seed * 40.0; vec2 dir = vQ / max(r, 1e-4);      // u: one pixel, in radii of the bead
  // the glow: two washes of thin gold, one over the other, with ragged edges where the colour gathered as it dried
  float n = texture2D(uNoise, dir * 0.055 + seed + vec2(t * 0.003, 0.0)).g, fine = texture2D(uNoise, dir * 0.42 + seed * 1.9).b, g = texture2D(uNoise, vQ * 0.055 + seed * 3.1).b, e = max(0.045, 1.3 * u);
  float E = 2.36 + (n - 0.5) * 0.95 + (fine - 0.5) * 0.16 + vB.w * 0.5, in1 = 1.0 - smoothstep(E - e, E, r), rim = smoothstep(E - 0.2 - 0.25 * g, E - 0.03, r) * in1;
  lay(mix(LIGHT, GOLDEN, 0.35 + 0.5 * rim), in1 * (0.24 + 0.16 * (g - 0.4) + 0.2 * rim * smoothstep(0.25, 0.6, fine)));
  float E2 = 1.7 + (texture2D(uNoise, dir * 0.075 - seed).b - 0.5) * 0.6 + (fine - 0.5) * 0.1 + vB.w * 0.4, in2 = 1.0 - smoothstep(E2 - 2.0 * e, E2, r);
  lay(mix(PALE, LIGHT, smoothstep(0.95, 1.7, r)), in2 * (0.52 + 0.2 * smoothstep(E2 - 0.22, E2 - 0.04, r)));
  if (vB.x > 0.0 && vB.x < 1.0) ring(r, 1.0 + 2.5 * (1.0 - (1.0 - vB.x) * (1.0 - vB.x)), max(0.13 * (1.0 - vB.x), 1.2 * u), 1.0 - vB.x, dir);
  if (vB.y > 0.0) ring(r, 2.2 + 3.9 * vB.y, max(0.16 * (1.0 - 0.45 * vB.y), 1.5 * u), smoothstep(0.0, 0.16, vB.y) * (1.0 - vB.y) * (1.0 - vB.y * 0.35), dir);
  if (vA.y > 0.5) {
    // the bead: not quite round
    float d = r - 1.0 - (texture2D(uNoise, dir * 0.09 + seed * 1.7).b - 0.5) * 0.09, side = dot(vQ, vec2(0.55, -0.835));
    lay(PALE, (1.0 - smoothstep(0.05, 0.05 + max(0.1, 1.5 * u), d)) * 0.85);      // (the paper left bare round it, so it stands out on any colour)
    float a = t * 0.42 + vB.w * 5.0 + (1.0 - r) * 2.7 + (g - 0.5) * 0.5; vec2 s = turn(vQ, a);      // paint stirred round, faster in the middle
    float b1 = texture2D(uNoise, s * 0.1 + seed).g, b2 = texture2D(uNoise, s * 0.21 + seed * 2.3).b, arm = 0.5 + 0.5 * dot(vec2(2.0 * s.x * s.y, s.x * s.x - s.y * s.y) / max(r * r, 1e-3), vec2(cos(b1 * 3.0), sin(b1 * 3.0)));
    float m = arm * 0.7 + b2 * 0.4, k = (1.0 - arm) * 0.7 + b1 * 0.35, w = max(0.045, 3.0 * u), near = 1.0 - smoothstep(0.012, 0.035, u);      // coats of paint, one over the other, each with its own edge
    vec3 c = mix(GOLDEN, LIGHT, smoothstep(0.55 - w, 0.55 + w, m)); c = mix(c, PALE, smoothstep(0.84 - w, 0.84 + w, m) * 0.85); c = mix(c, DEEP, smoothstep(0.72 - w, 0.72 + w, k) * 0.7);
    c = mix(c, DEEP, near * (1.0 - smoothstep(0.0, 0.035, abs(m - 0.55 + 0.03))) * 0.4);      // (the colour gathered along it as it dried)
    float dark = side + (b1 - 0.5) * 0.4 + (b2 - 0.5) * 0.2; c = mix(c, DEEP * 0.9, smoothstep(0.5 - w, 0.5 + w, dark) * 0.5 + smoothstep(0.82 - w, 0.82 + w, dark) * 0.3);
    c *= 1.0 + near * (texture2D(uNoise, vQ * 0.9 + seed).r - 0.5) * 0.16;
    lay(c, fill(d)); lay(DEEP * 0.8, fill(d) * smoothstep(0.62, 0.72, texture2D(uNoise, vec2(a * 0.16 + r * 0.2, r * 0.55) + seed).b) * 0.3 * near);      // (hairs of the brush, seen near by)
    lay(vec3(1.0), fill(length(turn(vQ - vec2(-0.37, 0.42), 0.72) * vec2(1.0, 1.75)) - 0.27) * 0.95); lay(vec3(1.0), fill(length(vQ - vec2(-0.7, 0.03)) - 0.07) * 0.9);
    lay(uInk, pen(d, uLine * (0.95 + 0.55 * smoothstep(-0.6, 1.0, side))));
  }
  // the sparkles: pale with a pen line round them, plain deep gold when they are too small for one (none in a burst's last light)
  if (vA.y > 0.5 || vB.x <= 0.0) for (int i = 0; i < 3; i++) {
    float f = float(i), a = t * 0.3 + f * 2.094 + seed * 9.0; vec2 at = vec2(cos(a), sin(a) * 0.9) * (1.95 + 0.22 * sin(t * 0.7 + f * 1.9));
    float z = (0.36 + 0.08 * f) * (0.76 + 0.24 * sin(t * 1.7 + f * 2.4)), d = star(turn(vQ - at, 0.16 * sin(t * 0.8 + f)) / z, 0.2) * z, big = smoothstep(4.0, 7.0, z / u);
    lay(mix(DEEP, PALE, big), fill(d)); lay(uInk, pen(d, uLine * 0.75) * big);
  }
  hold(1.0); gl_FragColor.a *= vB.z; /*done*/
}`;

export function createOrbs(root) {
  const geo = new THREE.InstancedBufferGeometry(); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const at = [0, 1, 2].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(['iPos', 'iA', 'iB'][i], a); return a; }), [P, A, B] = at.map((a) => a.array);
  const mesh = new THREE.Mesh(geo, brushMat(VERT, FRAG)); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false; root.add(mesh);
  // what is drawn this frame, the furthest first
  const N = MAX, x = new Float64Array(N), y = new Float64Array(N), z = new Float64Array(N), a1 = new Float64Array(N * 7), far = new Float64Array(N), order = new Uint16Array(N); let n = 0;
  return {
    mesh, begin() { n = 0; },
    // size: the bead's radius; d: how far from the camera; bias: how much nearer (in radii) its place in the depth is; ring, call: 0 to 1, how far
    // that ring has spread (0: none); cover: 1 solid, 0 gone; unrest: 0 calm to 1 about to burst; bead: 0 for only the glow and the sparkles
    add(px, py, pz, size, d, seed, bias, ring, call, cover, unrest, bead) {
      if (n >= N || cover <= 0.003 || size <= 0) return; const i = n++, o = i * 7; x[i] = px; y[i] = py; z[i] = pz; far[i] = d; order[i] = i;
      a1[o] = size; a1[o + 1] = seed; a1[o + 2] = bias * size; a1[o + 3] = ring; a1[o + 4] = call; a1[o + 5] = bead ? cover : -cover; a1[o + 6] = unrest;
    },
    end() {
      for (let i = 1; i < n; i++) { const o = order[i], f = far[o]; let j = i - 1; while (j >= 0 && far[order[j]] < f) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
      for (let k = 0; k < n; k++) { const i = order[k], o = i * 7, q = k * 4, c = a1[o + 5];
        P[q] = x[i]; P[q + 1] = y[i]; P[q + 2] = z[i]; P[q + 3] = c > 0 ? 1 : 0;
        A[q] = a1[o]; A[q + 1] = a1[o + 4] > 0 ? 6.6 : a1[o + 3] > 0 && a1[o + 3] < 1 ? 3.8 : 3.3; A[q + 2] = a1[o + 1]; A[q + 3] = a1[o + 2];
        B[q] = a1[o + 3]; B[q + 1] = a1[o + 4]; B[q + 2] = Math.abs(c); B[q + 3] = a1[o + 6]; }
      mesh.visible = n > 0; geo.instanceCount = n; for (const a of at) send(a, n * 4);
    },
  };
}
// how much bigger than life something R across is drawn at this distance, so that it can still be seen: nothing near by,
// then growing gently (it still gets smaller on the screen the further it is, only more slowly)
export const seenFrom = (d, near = 6, p = 0.7) => Math.pow(1 + Math.pow(d / near, 4), p / 4);
export const beadSize = () => R * S.orb.size;
