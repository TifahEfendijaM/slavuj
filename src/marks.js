// What lies on the ground (or a roof, or the water): the bird's own shadow, and the dashed golden ring where a word opens.
// Both are laid on the drawing itself (src/ground.js), cut out of the very surfaces they fall on, so they follow every
// slope, ridge and step and can neither float nor cut through anything.
import * as THREE from 'three';
import { brushMat, send, glsl, GOLD } from './brushes.js';
import { onStyle, look } from './paper.js';

export const FINE = 420;      // the ground under a ring may have so many corners; more: too finely drawn to be cut out
const RING_V = 720;           // room for each ring (its ground is halved here and there: ringSkin)
const RINGS = 10, SHADE_V = 3600, MAP = 32;      // rings at once (a few of them just fading out); corners for the shadow; the shadow's own little map, so many squares wide
const HIGH = 14;      // the shadow is gone this high up (metres)
const LAID = /* glsl */`
vec4 laid(vec3 p){ vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.0); c.z += projectionMatrix[3][2] * 0.002; return c; }`;      // its place in the depth: a five-hundredth of the way nearer to the eye than the surface it lies on (the same for a whole triangle, also for one that reaches behind the camera)

const SHADE_VERT = /* glsl */`attribute float aLow; uniform vec4 uBird; uniform vec2 uFwd; uniform float uSlant; varying vec4 vS; ${LAID}
void main(){ float y = position.y - uBird.w; vS = vec4(position.xz - uBird.xz + uFwd * y * uSlant, y, aLow); gl_Position = laid(position); }`;      // uBird: where it is, and the height at which its shadow lies right under it. vS: where in the shadow this is, seen along the light; how high (below 0: lower than the bird's feet); is this piece under another one?
const SHADE_FRAG = /* glsl */`
#define MAP ${MAP}
varying vec4 vS; uniform vec2 uFwd, uSpan; uniform vec4 uTips; uniform float uDark, uCrisp, uReach, uSlant, uStand; uniform uvec4 uFirst[MAP * MAP / 8];
// The light stops at the first thing it meets below the bird (uFirst: how high that is, seen along the light; uReach: how far that map reaches, 0: there is only one thing below).
// So what lies deeper gets no shadow; nor does a piece close under another one, for the shadow would be there twice and twice as dark (up: how steep the piece is itself)
float met(ivec2 p){ p = clamp(p, 0, MAP - 1); int i = p.y * MAP + p.x; uint v = uFirst[i >> 3][(i >> 1) & 3] >> uint((i & 1) * 16) & 65535u; return v == 0u ? -1e9 : uSpan.x + float(v) * uSpan.y; }
float lit(vec2 q, float y, vec2 up, float low){
  if (uReach <= 0.0) return 1.0;
  float cell = 2.0 * uReach / float(MAP); vec2 g = q / cell + 0.5 * float(MAP) - 0.5, f = fract(g), e = 1.0 - f; ivec2 i = ivec2(floor(g));
  vec4 a = vec4(met(i), met(i + ivec2(1, 0)), met(i + ivec2(0, 1)), met(i + ivec2(1, 1))), w = vec4(e.x * e.y, f.x * e.y, e.x * f.y, f.x * f.y), own = y + cell * vec4(dot(up, -f), dot(up, vec2(e.x, -f.y)), dot(up, vec2(-f.x, e.y)), dot(up, e));
  return dot(w, step(a, max(own, vec4(y)) + 0.2)) * (1.0 - low * smoothstep(0.65, 1.0, dot(w, step(own + 0.0004, a))));
}
float limb(vec2 p, vec2 a, vec2 b, float r){ vec2 e = b - a, w = p - a; return length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-5), 0.0, 1.0)) - r; }
float egg(vec2 p, vec2 r){ return (length(p / r) - 1.0) * min(r.x, r.y); }
float join(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
void main(){
  C = vec4(0.0);
  vec2 q = vS.xy, ex = dFdx(q), ey = dFdy(q), dy = vec2(dFdx(vS.z), dFdy(vS.z)), up = vec2(dy.x * ey.y - dy.y * ex.y, dy.y * ex.x - dy.x * ey.x) / max(abs(ex.x * ey.y - ex.y * ey.x), 1e-12) * sign(ex.x * ey.y - ex.y * ey.x);
  float h = max(-vS.z, 0.0), k = 1.0 + h * 0.09, soft = 0.02 + h * 0.05;      // the higher the bird, the wider and fainter
  vec2 p = vec2(q.x * uFwd.y - q.y * uFwd.x, dot(q, uFwd)) / k;      // the bird's own left and forward
  float d = join(egg(p - vec2(0.0, 0.02), vec2(0.13, 0.215)), min(limb(p, vec2(0.07, 0.03), uTips.xy, 0.07), limb(p, vec2(-0.07, 0.03), uTips.zw, 0.07)), 0.07);
  d = join(join(d, limb(p, vec2(0.0, -0.1), vec2(0.0, -0.27), 0.045), 0.06), length(p - vec2(0.0, 0.18)) - 0.1, 0.05);
  float a = (1.0 - smoothstep(-soft, soft * 1.4, d + (texture2D(uNoise, p * 0.31).b - 0.5) * 0.035)) * uDark * pow(clamp(1.0 - h / ${HIGH.toFixed(1)}, 0.0, 1.0), 1.3) * (1.0 - smoothstep(0.2, 0.4, vS.z)) * lit(q, vS.z, up, vS.w);
  // pencil: a soft grey, slanted strokes over it, some pressed harder, that skip where the paper is rough
  // (a bird that stands on a parapet has its shadow on top of it: down the wall behind, that of its tail would hang like a beard)
  vec3 at = vec3(q - uFwd * vS.z * uSlant, vS.z).xzy, n = cross(dFdx(at), dFdy(at)); a *= 1.0 - uStand * (1.0 - smoothstep(0.2, 0.5, abs(n.y) / max(length(n), 1e-9)));
  float grain = texture2D(uNoise, p * 1.7).r, s = (p.x * 0.75 + p.y) * 25.0 + (texture2D(uNoise, p * 0.4).g - 0.5) * 1.8, w = fwidth(s) * 1.2, press = 0.6 + 0.4 * texture2D(uNoise, vec2(floor(s) * 0.137, 0.3)).b;
  float l = mix(1.0 - smoothstep(0.42 - w, 0.42 + w, abs(fract(s) - 0.5) * 2.0), 0.42, clamp(w * 1.5 - 0.3, 0.0, 1.0));
  float ink = mix(a * (0.32 + 0.5 * l * press * (0.6 + 0.6 * grain)), step(0.3, a) * mix(0.62, 0.3, smoothstep(0.0, 7.0, h)), uCrisp);
  lay(uInk, ink); hold(0.0); /*done*/
}`;

const RING_VERT = /* glsl */`attribute vec3 aAt; varying vec3 vR; varying vec4 vS; uniform vec4 uRing[${RINGS}]; ${LAID}
void main(){ vR = aAt; vS = uRing[int(aAt.z + 0.5)]; gl_Position = laid(position); }`;
const RING_FRAG = /* glsl */`
varying vec3 vR; varying vec4 vS;      // vR: where in the ring (its radius is 1), and which; vS: cover, turned by, how big it is (metres), how far it has opened
const vec3 PALE = ${glsl(GOLD.pale)}, LIGHT = ${glsl(GOLD.light)}, GOLDEN = ${glsl(GOLD.gold)}, DEEP = ${glsl(GOLD.deep)};
void main(){
  C = vec4(0.0); float seed = vR.z * 0.37;
  vec2 q = vR.xy / max(vS.w, 0.01); float r = length(q), u = px(r); if (r > 1.3) discard;
  vec2 dir = turn(q / max(r, 1e-4), vS.y); float n = texture2D(uNoise, dir * 0.08 + seed).g - 0.5;
  // a pool of thin gold inside, darker along its edge where the colour gathered as it dried
  vec2 to = q / max(r, 1e-4); float E = 0.83 + (texture2D(uNoise, to * 0.07 + seed * 1.7).g - 0.5) * 0.2 + (texture2D(uNoise, to * 0.4 + seed).b - 0.5) * 0.05, pool = 1.0 - smoothstep(E - max(0.02, 1.3 * u), E, r), rim = smoothstep(E - 0.17, E - 0.02, r);
  lay(mix(LIGHT, GOLDEN, 0.6 * rim), pool * (0.16 + 0.2 * texture2D(uNoise, q * 0.09 + seed).b + 0.28 * rim));
  // the dashes: brush strokes, each a little different, a pen line round them
  float K = 9.0, a = atan(dir.y, dir.x) / 6.2831853 * K, id = mod(floor(a), K), f = fract(a) - 0.5, j = fract(sin(id * 12.9898 + 4.1) * 43758.5453);
  float arc = 6.2831853 / K, x = (f + (j - 0.5) * 0.12) * arc, L = arc * (0.27 + 0.07 * j), t = clamp(x / L, -1.0, 1.0), W = clamp(1.7 * u, 0.062, 0.13) * (1.0 - 0.32 * t * t + 0.16 * t);      // (a little broader from far away)
  float d = length(vec2(max(abs(x) - L, 0.0), r - 1.0 - n * 0.06 - (j - 0.5) * 0.035)) - W;
  lay(mix(GOLDEN, DEEP, smoothstep(0.35, 0.75, texture2D(uNoise, q * 0.21 + seed).b + 0.18 * t)), fill(d));
  lay(uInk, pen(d, uLine * 0.85) * smoothstep(1.2, 3.0, W / u));
  hold(0.75); gl_FragColor.a *= vS.x; /*done*/
}`;

// the surface under a ring (r: its radius; ny: how much it faces up): how many corners it has
const steep = (r, ny) => 0.2 + (r * 1.9 * Math.sqrt(1 - ny * ny)) / ny;
export const ringPatch = (ground, x, y, z, r, ny, out) => ground.patch(x, z, r * 1.32, y + steep(r, ny), y - steep(r, ny), out, FINE);
// What the ring is laid on, corner after corner, a finger's breadth above the ground (nx, ny, nz: the way it faces; all of
// it goes up that one way, or it would tear along every ridge). Of two pieces over each other (a pavement on its street)
// only the upper one counts, or there would be two rings, one shining through the other; a piece that lies only partly
// under another one is halved, again and again, down to the size of a hand. It stops at every yield and says how much that
// step cost (spots.js)
export function* ringSkin(ground, x, y, z, r, nx, ny, nz) {
  const v = new Float32Array(FINE * 3), n = ringPatch(ground, x, y, z, r, ny, v), top = y + steep(r, ny), todo = [], out = [];
  for (let k = 0; k < Math.min(n, FINE) * 3; k += 9) todo.push(v.slice(k, k + 9));
  while (todo.length) {
    const t = todo.pop(), ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2]; let long = 0, side = 0, under = 0, free = 0;
    for (let k = 0; k < 9; k += 3) { const q = (k + 3) % 9, l = Math.hypot(t[k] - t[q], t[k + 1] - t[q + 1], t[k + 2] - t[q + 2]); if (l > long) { long = l; side = k; } }
    const m = Math.ceil(long / 0.25), w = 1 / (m + 0.24);      // (asked at so many places along each side)
    for (let i = 0; i <= m && !(under && free); i++) for (let j = 0; j <= m - i; j++) { const a = (i + 0.08) * w, b = (j + 0.08) * w; if (ground.under(t[0] + ux * a + vx * b, t[2] + uz * a + vz * b, top) && ground.hit.y > t[1] + uy * a + vy * b + 0.0002) under++; else free++; }
    yield (under + free) * 0.02; if (!free) continue;
    if (under && long > 0.2 && out.length / 9 + todo.length + 2 <= RING_V / 3) { const q = (side + 3) % 9, one = t.slice(), two = t.slice(); for (let k = 0; k < 3; k++) one[q + k] = two[side + k] = (t[side + k] + t[q + k]) / 2; todo.push(one, two); continue; }
    for (let k = 0; k < 9; k += 3) out.push(t[k] + nx * 0.014, t[k + 1] + ny * 0.014, t[k + 2] + nz * 0.014);
  }
  return Float32Array.from(out);
}
const QUAD = [0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0];

export function createMarks(root, ground) {
  // ---- the bird's shadow ----
  const sv = new Float32Array(SHADE_V * 3), low = new Float32Array(SHADE_V), sg = new THREE.BufferGeometry(), sa = new THREE.BufferAttribute(sv, 3).setUsage(THREE.DynamicDrawUsage), sl = new THREE.BufferAttribute(low, 1).setUsage(THREE.DynamicDrawUsage); sg.setAttribute('position', sa); sg.setAttribute('aLow', sl);
  const su = { uBird: { value: new THREE.Vector4() }, uFwd: { value: new THREE.Vector2(0, 1) }, uTips: { value: new THREE.Vector4() }, uSlant: { value: 0.7 }, uStand: { value: 0 }, uDark: { value: 1 }, uCrisp: { value: 0 }, uReach: { value: 0 }, uFirst: { value: new Uint32Array(MAP * MAP / 2) }, uSpan: { value: new THREE.Vector2() } };
  const first = new Float32Array(MAP * MAP);
  const shade = new THREE.Mesh(sg, brushMat(SHADE_VERT, SHADE_FRAG, su)); shade.frustumCulled = false; shade.renderOrder = 2; shade.visible = false; root.add(shade);
  const crisp = () => { su.uCrisp.value = ['pixel', 'cel'].includes(look.style) ? 1 : 0; }; crisp(); onStyle.push(crisp);

  // Which of the surfaces below does the light meet first? Every piece of them is entered in the map, seen along the light, the
  // highest one stays: so a bird on a roof has its shadow there, and not on the street under it as well. If there are two over
  // each other, all are gone through again, to mark those that lie under another one. The map goes along as plain numbers, two
  // heights in each (0: nothing there): a picture sent in the middle of the drawing would hold up a phone
  function chart(n, x, z, r, y, lx, lz, two, lo, hi) {
    first.fill(-1e9); low.fill(0, 0, n); const k = MAP / (2 * r), o = MAP / 2 - 0.5;
    for (let again = 0; again < (two ? 2 : 1); again++) for (let i = 0; i < n * 3; i += 9) {
      const ay = sv[i + 1], by = sv[i + 4], cy = sv[i + 7], ax = (sv[i] - x - lx * (y - ay)) * k + o, az = (sv[i + 2] - z - lz * (y - ay)) * k + o;
      const bx = (sv[i + 3] - x - lx * (y - by)) * k + o - ax, bz = (sv[i + 5] - z - lz * (y - by)) * k + o - az, cx = (sv[i + 6] - x - lx * (y - cy)) * k + o - ax, cz = (sv[i + 8] - z - lz * (y - cy)) * k + o - az, d = bx * cz - bz * cx; if (Math.abs(d) < 1e-6) continue;
      let under = 0; const x0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx) - 1e-3)), x1 = Math.min(MAP - 1, Math.floor(ax + Math.max(0, bx, cx) + 1e-3)), z0 = Math.max(0, Math.ceil(az + Math.min(0, bz, cz) - 1e-3)), z1 = Math.min(MAP - 1, Math.floor(az + Math.max(0, bz, cz) + 1e-3));
      for (let q = z0; q <= z1; q++) for (let p = x0; p <= x1; p++) {
        const u = ((p - ax) * cz - (q - az) * cx) / d, v = (bx * (q - az) - bz * (p - ax)) / d; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
        const h = ay + (by - ay) * u + (cy - ay) * v - y; if (again) { if (h < first[q * MAP + p] - 0.0002) under = 1; } else if (h > first[q * MAP + p]) first[q * MAP + p] = h;
      }
      if (under) low[i / 3] = low[i / 3 + 1] = low[i / 3 + 2] = 1;
    }
    const to = su.uFirst.value, step = Math.max((hi - lo) / 65000, 1e-6), from = lo - y - step; su.uSpan.value.set(from, step); send(sl, n);
    for (let i = 0; i < MAP * MAP; i++) { const h = first[i] < -1e8 ? 0 : Math.max(1, Math.min(65535, Math.round((first[i] - from) / step))); if (i & 1) to[i >> 1] += h * 65536; else to[i >> 1] = h; }
  }

  // ---- the landing rings ----
  const rv = new Float32Array(RINGS * RING_V * 3), rq = new Float32Array(RINGS * RING_V * 3), rg = new THREE.BufferGeometry(), ra = new THREE.BufferAttribute(rv, 3), rb = new THREE.BufferAttribute(rq, 3);
  rg.setAttribute('position', ra); rg.setAttribute('aAt', rb); const slot = Array.from({ length: RINGS }, () => new THREE.Vector4());
  const ring = new THREE.Mesh(rg, brushMat(RING_VERT, RING_FRAG, { uRing: { value: slot } })); ring.frustumCulled = false; ring.renderOrder = 1; ring.visible = false; root.add(ring);

  return {
    // pos: the bird; foot: how far below it its feet are when it stands; fx, fz: the way it faces; then its two wing tips, to its
    // left and ahead (metres); dark: 0 to 1; stand: the height it stands at (null: it does not). The light comes from behind the
    // bird: for every metre it is up, its shadow lies so much ahead (slant), where the player can see it and the bird is heading
    shadow(pos, foot, fx, fz, rx, rf, lx, lf, dark, stand, slant) {
      const y = pos.y - foot, max = SHADE_V - 6; let n = 0, r = 1.2, lo = 0, hi = 0;
      for (let go = dark > 0.01 ? 5 : 0; go > 0; go--) {
        n = ground.patch(pos.x, pos.z, r, y + 0.4, y - HIGH, sv, max, fx * slant, fz * slant, y); if (n > max) { n = 0; r *= 0.7; go = Math.min(go, 4); continue; }      // (too finely drawn to be cut out whole: a smaller piece)
        lo = 1e9; hi = -1e9; for (let i = 1; i < n * 3; i += 3) { if (sv[i] < lo) lo = sv[i]; if (sv[i] > hi) hi = sv[i]; }
        const h = n ? y - lo : 0, need = Math.min(2.6, (1 + h * 0.09) * (0.65 + h * 0.07)); if (go < 5 || need <= r) break; r = need;      // (the higher the bird, the wider its shadow: once more, with a larger piece)
      }
      if (dark > 0.01 && stand !== null && (!ground.under(pos.x, pos.z, stand + 0.2) || ground.hit.y < stand - 0.25)) {      // on something that moves about by itself (a boat, a tram): a small flat piece on top of it
        const top = stand + 0.012; lo = n ? Math.min(lo, top) : top; hi = n ? Math.max(hi, top) : top; for (let i = 0; i < 6; i++, n++) { sv[n * 3] = pos.x + (QUAD[i * 2] - 0.5) * 0.8; sv[n * 3 + 1] = top; sv[n * 3 + 2] = pos.z + (QUAD[i * 2 + 1] - 0.5) * 0.8; }
      }
      shade.visible = n > 0; if (!n) return;
      const sx = fx * slant, sz = fz * slant; let all = 0;      // (how much ground there is, seen along the light: more than the square holds means that some of it lies over the rest)
      for (let i = 0; i < n * 3; i += 9) { const u = sv[i + 4] - sv[i + 1], v = sv[i + 7] - sv[i + 1]; all += Math.abs((sv[i + 3] - sv[i] + sx * u) * (sv[i + 8] - sv[i + 2] + sz * v) - (sv[i + 6] - sv[i] + sx * v) * (sv[i + 5] - sv[i + 2] + sz * u)) / 2; }
      const two = all > 4.002 * r * r; if (two || hi - lo > 0.25) { chart(n, pos.x, pos.z, r, y, sx, sz, two, lo, hi); su.uReach.value = r; } else su.uReach.value = 0;
      su.uBird.value.set(pos.x, pos.y, pos.z, y); su.uFwd.value.set(fx, fz); su.uTips.value.set(rx, rf, lx, lf); su.uSlant.value = slant; su.uDark.value = dark; su.uStand.value += ((stand === null ? 0 : 1) - su.uStand.value) * 0.2;
      sg.setDrawRange(0, n); send(sa, n * 3);
    },
    // which rings are on show: spot { p, r, ax, az (two directions in its plane), skin (what it is laid on) } goes into place i
    put(i, spot) {
      const o = i * RING_V * 3, out = rv.subarray(o, o + RING_V * 3); let c = 0;
      if (spot) {
        const { p, ax, az, skin } = spot; out.set(skin); c = skin.length / 3;
        for (let k = 0; k < c; k++) { const x = out[k * 3] - p.x, y = out[k * 3 + 1] - p.y, z = out[k * 3 + 2] - p.z; rq[o + k * 3] = (x * ax.x + y * ax.y + z * ax.z) / spot.r; rq[o + k * 3 + 1] = (x * az.x + y * az.y + z * az.z) / spot.r; rq[o + k * 3 + 2] = i; }
      }
      for (let k = c * 3; k < RING_V * 3; k++) { out[k] = 0; rq[o + k] = i; }      // (what is left over folds up to nothing)
      for (const a of [ra, rb]) { a.addUpdateRange(o, RING_V * 3); a.needsUpdate = true; } slot[i].set(0, 0, spot ? spot.r : 1, 1);
    },
    slot, show(on) { ring.visible = on; },
  };
}
