// The nightingale's body: a skeleton, and one painted skin over all of it, with one ink outline for its round shapes and
// one for its feathers (three draw calls for the whole bird). The skin is a smooth trunk and head, and feathers: thin
// leaves, each on a bone of its own where it moves by itself (wings, tail), laid in rows over the back where it does not.
// src/bird.js moves the bones.
// It is built like the real bird (Luscinia megarhynchos): a small round head without a crest, a large dark eye in a thin
// pale ring, a fine beak, a pale throat over a warmer breast, long thin legs, wings that are plain but for a fine bar, and a
// longish rounded tail whose outer feathers are the bright ones. Only its colours are its own: blue where the real one is
// brown, yellow where it is buff, gold where it is rust red.
// From beak to tail it has to stay inside the ellipse with which src/flight.js feels for walls (wallPush: 0.64 to the front and
// to the back, 0.26 to each side): whoever makes its tail or its beak longer has to widen that first.
// Sizes are in units of S.bird.scale; it looks along +z, +x is its left, 0,0,0 is where flight.js has the bird.
import * as THREE from 'three';
import S from './settings.js';
import { washMat, hullMat, shared, rng } from './paper.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, UP = V(0, 1, 0);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// the trunk, from the root of the tail to the breast: [z, half its width, its back, its belly, the height of its widest line]
// (a nightingale is a slim bird: longer than it is deep, its belly well clear of the ground on long legs, its breast round under a small head)
const TRUNK = [[-0.445, 0, 0.063, 0.063, 0.063], [-0.43, 0.026, 0.08, 0.046, 0.064], [-0.38, 0.052, 0.094, 0.018, 0.058], [-0.32, 0.084, 0.112, -0.028, 0.046], [-0.25, 0.12, 0.134, -0.085, 0.034], [-0.17, 0.154, 0.157, -0.14, 0.022],
  [-0.08, 0.176, 0.178, -0.18, 0.01], [0.01, 0.188, 0.196, -0.202, 0.004], [0.1, 0.188, 0.214, -0.206, 0], [0.173, 0.182, 0.23, -0.19, 0.004], [0.238, 0.158, 0.236, -0.152, 0.012], [0.29, 0.116, 0.214, -0.098, 0.03], [0.33, 0.078, 0.2, -0.04, 0.07], [0.36, 0.045, 0.17, 0.03, 0.1], [0.372, 0, 0.11, 0.11, 0.11]];      // (it ends inside the head, well behind the chin)
const PAD = [[-0.46, 0.05, 0.096, 0.034, 0.07], [-0.38, 0.074, 0.108, 0.008, 0.058], [-0.32, 0.098, 0.12, -0.036, 0.046], [-0.25, 0.128, 0.138, -0.085, 0.034], ...TRUNK.slice(5)];      // (where the folded wings lie: over the trunk, and on past the root of the tail)
const row = (z, T = TRUNK) => {      // (a smooth curve through the rows)
  let i = 0; while (i < T.length - 2 && z > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], u = clamp((z - a[0]) / (b[0] - a[0]), 0, 1), o = T[Math.max(0, i - 1)], e = T[Math.min(T.length - 1, i + 2)], d = b[0] - a[0], u2 = u * u, u3 = u2 * u;
  return a.map((v, j) => (j ? (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * d * (b[j] - o[j]) / (b[0] - o[0]) + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * d * (e[j] - v) / (e[0] - a[0]) : z));
};
// a point of its surface: how far along it, and the angle round it (0 on the back, 180 under the belly, + to its left)
const trunkAt = (z, deg, T = TRUNK) => { const [, w, top, low, mid] = row(z, T), a = deg * RAD, c = Math.cos(a); return V(w * Math.sin(a), mid + (c > 0 ? top - mid : mid - low) * c, z); };
const trunkN = (z, deg, T = TRUNK) => { const q = clamp(z, T[0][0] + 0.03, 0.345), u = trunkAt(q + 0.022, deg, T).sub(trunkAt(q - 0.022, deg, T)), v = trunkAt(q, deg + 5, T).sub(trunkAt(q, deg - 5, T)), n = u.cross(v).normalize(); return n.dot(V(Math.sin(deg * RAD), Math.cos(deg * RAD), 0)) < 0 ? n.negate() : n; };
const SIDE = (z) => 103 - 16 * smooth((z - 0.12) / 0.17) - 32 * smooth((z - 0.23) / 0.09) - 55 * smooth((z - 0.29) / 0.03) + 14 * smooth((-0.2 - z) / 0.2);      // where the blue of the back meets the gold of the belly (degrees round the trunk)

// the head: small beside the body, a flat crown, a forehead that runs down to a fine beak
const HEAD = V(0, 0.2, 0.3), SKULL = [0.142, 0.132, 0.128, 0.158, 0.142];      // half width, up, down, front, back
export const BEAK = { from: SKULL[3] - 0.035, long: 0.155 };      // where it leaves the skull (ahead of the middle of the head), and how long it is
export const TAIL = { y: 0.062, z: -0.34, long: 0.35 };      // its root on the rump, and the length of its longest feathers
const dirOf = (az, el) => V(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD));      // (az 0 is straight ahead, + to its left)
const radii = (d) => [SKULL[0], d.y > 0 ? SKULL[1] : SKULL[2], d.z > 0 ? SKULL[3] : SKULL[4]];
const skullAt = (d) => { const [x, y, z] = radii(d); return d.clone().multiplyScalar(1 / Math.hypot(d.x / x, d.y / y, d.z / z)); };
const skullN = (d) => { const p = skullAt(d), [x, y, z] = radii(d); return V(p.x / (x * x), p.y / (y * y), p.z / (z * z)).normalize(); };

// the flight feathers of one wing, from the body out. Spread: where the root of each lies on the wing (out, forward) and
// how far it turns outwards from pointing straight back; flexed: that angle with the wrist drawn in; folded: where its
// root and its tip lie on the pad (z, degrees round it).
export const SHOULDER = V(0.145, 0.125, 0.1), WRIST = V(0.35, 0, 0.05);
const FLIGHT = [      // length, half width, out, forward, angle, flexed angle, folded: root, tip
  ['t', 0.235, 0.054, 0.035, -0.012, -10, -14, [0.04, 38, -0.18, 32]], ['t', 0.265, 0.055, 0.085, -0.016, -4, -11, [0.05, 46, -0.22, 37]],
  ['s', 0.28, 0.053, 0.135, -0.016, 0, -8, [0.056, 53, -0.25, 42]], ['s', 0.285, 0.053, 0.185, -0.012, 3, -5, [0.06, 60, -0.272, 48]], ['s', 0.29, 0.053, 0.235, -0.005, 7, -2, [0.06, 67, -0.29, 54]], ['s', 0.3, 0.053, 0.285, 0.005, 12, 2, [0.06, 73, -0.307, 59]],
  ['p', 0.335, 0.05, 0.335, 0.015, 20, 5, [0.05, 79, -0.33, 62]], ['p', 0.365, 0.048, 0.365, 0.022, 32, 10, [0.035, 84, -0.36, 62]], ['p', 0.395, 0.046, 0.395, 0.028, 44, 16, [0.015, 88, -0.392, 58]],
  ['p', 0.405, 0.043, 0.425, 0.032, 56, 23, [-0.005, 91, -0.425, 50]], ['p', 0.385, 0.04, 0.45, 0.034, 67, 31, [-0.025, 93, -0.445, 45]], ['p', 0.325, 0.036, 0.47, 0.034, 78, 40, [-0.045, 95, -0.41, 62]],
];
// the arm that carries them: where its joints lie on the spread wing (out, forward), and folded on the trunk (z, degrees, how far turned back)
export const ARM = [[0, 0, 0.09, 44, 0], [0.18, 0.025, 0.15, 63, 16], [WRIST.x, WRIST.z, 0.135, 84, 38], [0.48, 0.034, 0.02, 94, 75]];

// ---- drawing it ----
// the game's own shaders draw it; they are given the place and direction where the bones, and the fluffing and trembling
// of the feathers, leave each point; a wing that closes ends exactly where it is laid on the flank (aFold, on the chest,
// the first bone). (The names they use for a point and its direction are lent to that place.)
const posed = (src, up, mine, after) => /* glsl */`#include <skinning_pars_vertex>
attribute vec3 aLift, aFold, aFoldN; uniform float uFluff, uShake, uClock; uniform vec2 uFold; ${mine}
vec3 pAt, nAt;
#define position pAt
#define normal nAt
#define main drawn
${src}
#undef position
#undef normal
#undef main
void main(){
  mat4 b = bindMatrixInverse * (getBoneMatrix(skinIndex.x) * skinWeight.x + getBoneMatrix(skinIndex.y) * skinWeight.y);
  float up = aLift.x * uFluff + aLift.y * uShake * sin(uClock * 71.0 + aLift.z), f = aFold.x > 0.0 ? uFold.x : aFold.x < 0.0 ? uFold.y : 0.0;
  pAt = (b * vec4(position + ${up} * up, 1.0)).xyz; nAt = mat3(b) * normal;
  if (f > 0.0) { b = bindMatrixInverse * getBoneMatrix(0.0); pAt = mix(pAt, (b * vec4(aFold, 1.0)).xyz, f); nAt = mix(nAt, mat3(b) * aFoldN, f); }
  nAt = normalize(nAt);
  drawn();
  ${after}
}`;
// the paint: its blotches and strokes lie on the feathers themselves (not on the world it flies through), the undersides
// are paler, and every feather gets a fine ink edge and a faint shaft that thin out with distance
const skinMat = (own) => {
  const m = washMat('bird', { vivid: 1, side: THREE.DoubleSide }); Object.assign(m.uniforms, own); m.polygonOffset = false;      // (no lines are drawn on it that it would have to make way for)
  m.vertexShader = posed(m.vertexShader, 'normal', 'attribute vec4 aRim; varying vec4 vRim;', `vRim = aRim;${/\bvLocal\b/.test(m.vertexShader) ? `
#if defined(STYLE_PENCIL) || defined(STYLE_CRAYON) || defined(STYLE_GOUACHE)
  vLocal = aSeed * 2.0; vLN = vec3(0.0, 1.0, 0.0);
#else
  vLocal = aSeed * 7.0; vLN = vec3(0.0, 1.0, 0.0);
#endif` : ''}`);
  m.fragmentShader = `varying vec4 vRim;\n#define main drawn\n${m.fragmentShader.replace('abs(N), SP = vWorld', 'abs(normalize(vLN)), SP = vLocal')}\n#undef main
void main(){
  drawn(); if (!gl_FrontFacing) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.66, 0.77, 1.0), 0.36 * smoothstep(0.0, 0.3, gl_FragColor.b - gl_FragColor.r));
#ifdef STYLE_SPRAY
  gl_FragColor.rgb *= mix(vec3(1.0), vec3(1.15, 0.98, 0.35), smoothstep(0.5, 0.8, vCol.r - vCol.b));      // (a shadow on its gold stays warm)
#endif
  float px = fwidth(vRim.x) + 1e-6, near = 1.0 - smoothstep(0.009, 0.022, px), w = clamp(0.0065 / px, 0.55, 1.6);
  float ink = (1.0 - smoothstep(w - 0.5, w + 0.5, vRim.x / px)) * vRim.z, q = abs(vRim.y) / (fwidth(vRim.y) + 1e-6);
  ink = max(ink, (1.0 - smoothstep(0.2, 1.0, q)) * vRim.w * step(px, 0.02)) * near;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uInk, 1.0)).rgb, ink);
}`;
  return m;
};
// the ink: the same shapes, spread a line's width past their edges and set a little behind, so it shows only round the
// outside; a finer line when the bird is small on the screen, and round feathers (thin) where a look draws very bold ones
const inkMat = (own, side, thin) => {
  const h = hullMat(2.1);
  return new THREE.ShaderMaterial({ side, fragmentShader: h.fragmentShader, uniforms: Object.assign({ ...h.uniforms }, own), vertexShader: posed(h.vertexShader, 'aUp', 'attribute vec2 aInk; attribute vec3 aUp;', `
  vec4 at = projectionMatrix * modelViewMatrix * vec4(pAt, 1.0); float far = at.w + aInk.y;
  gl_Position = vec4(mix(at.xy, gl_Position.xy, aInk.x * (1.0 - 0.35 * f) * clamp(pow(projectionMatrix[1][1] * uRes.y / (at.w * 680.0), 0.35), 0.4, 1.15) * pow(2.1 / uW, ${thin})), (projectionMatrix[3][2] - projectionMatrix[2][2] * far) / far * at.w, at.w);`) });
};

export function createPlumage(body) {
  const B = S.bird, r = rng(5), bones = [], inverses = [], at0 = new Map([[body, V(0, 0, 0)]]);
  // a bone: its place in the body at rest. The drawing hung on it is given in the body's own space, or (own) from the bone itself
  const bone = (parent, at, own, off) => {
    const b = new THREE.Bone(), i = bones.push(b) - 1; at0.set(b, at); b.position.copy(at).sub(at0.get(parent)); parent.add(b); b.userData.i = i;
    inverses.push(new THREE.Matrix4()); if (!own) inverses[i].makeTranslation(-at.x, -at.y, -at.z); else if (off) inverses[i].makeTranslation(-off.x, -off.y, -off.z); return b;
  };
  const group = (parent, at) => { const g = new THREE.Group(); at0.set(g, at); g.position.copy(at).sub(at0.get(parent)); parent.add(g); return g; };

  // the bird's own blue and yellow, and some steps lighter and darker
  const mix = (a, b, k) => new THREE.Color(a).convertLinearToSRGB().lerp(new THREE.Color(b).convertLinearToSRGB(), k).convertSRGBToLinear(), is = (c) => new THREE.Color(c);
  const blue = is(B.blue), dark = is(B.blueDark), deep = mix(B.blueDark, '#0a1d5c', 0.5), night = mix(B.blueDark, '#0a1a4c', 0.8), sky = mix(B.blue, '#ffffff', 0.3);
  const gold = is(B.yellow), amber = mix(B.yellow, '#e06a10', 0.42), cream = mix(B.yellow, '#ffffff', 0.75), black = is('#15110f'), white = is('#ffffff'), mouth = is('#b8392e');
  const butter = mix(B.yellow, '#fff6d8', 0.62), horn = mix(B.blueDark, '#1b1a24', 0.72), flesh = mix(B.yellow, '#e58f6c', 0.6), bright = mix(B.blue, '#2f8dff', 0.55);      // the pale throat and belly, the upper beak, the legs, the rump

  // ---- the two drawings: the paint, and the ink a little behind it that shows round the edges ----
  const paint = {}, ink = {}, rims = {}, add = (T, k, ...v) => (T[k] ||= []).push(...v), count = (T) => T.position.length / 3;
  const common = (T, p, n, o) => { add(T, 'position', p.x, p.y, p.z); add(T, 'normal', n.x, n.y, n.z); add(T, 'aAni', 1e6, 0, 1, 0); add(T, 'aLift', ...(o.lift || [0, 0, 0])); add(T, 'aFold', ...(o.fold ? o.fold.p : [0, 0, 0])); add(T, 'aFoldN', ...(o.fold ? o.fold.n : [0, 0, 0])); const [i, w = 1, j = i] = o.on; add(T, 'skinIndex', i, j, 0, 0); add(T, 'skinWeight', w, 1 - w, 0, 0); return count(T) - 1; };
  const put = (p, n, o) => { const e = o.bleed || o.col; add(paint, 'uv', ...(o.uv || [0.5, 0.5])); add(paint, 'aCol', o.col.r, o.col.g, o.col.b); add(paint, 'aBleed', e.r, e.g, e.b); add(paint, 'aPar', o.pool || 0, 0, o.hatch || 0, 1); add(paint, 'aSeed', ...(o.place || [p.x + p.y, 0, p.z])); add(paint, 'aRim', ...(o.rim || [1, 1, 0, 0])); return common(paint, p, n, o); };
  const line = (T, p, out, up, o) => { add(T, 'aSeed', 0, 0, 0); add(T, 'aInk', o.weight ?? 1, (o.push ?? 0) * B.scale); add(T, 'aUp', up.x, up.y, up.z); return common(T, p, out, o); };
  const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  const tri = (T, i, j, k) => {      // (wound so that it faces the way its corners say)
    a.fromArray(T.position, i * 3); b.fromArray(T.position, j * 3).sub(a); c.fromArray(T.position, k * 3).sub(a); b.cross(c); if (b.lengthSq() < 1e-13) return;
    let d = 0; for (const q of [i, j, k]) d += b.dot(c.fromArray(T.normal, q * 3)); add(T, 'index', i, ...(d >= 0 ? [j, k] : [k, j]));
  };
  const quads = (T, rows) => { for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) { tri(T, rows[i - 1][j - 1], rows[i - 1][j], rows[i][j - 1]); tri(T, rows[i - 1][j], rows[i][j], rows[i][j - 1]); } };
  // a rounded shape, row by row: at(i, j) gives each point (p), its direction (n), colour and bones
  const shell = (nu, nv, at, o) => {
    const rows = [], lines = [];
    for (let i = 0; i < nu; i++) { rows.push([]); lines.push([]); for (let j = 0; j < nv; j++) { const q = at(i, j); rows[i].push(put(q.p, q.n, q)); if (o) lines[i].push(line(ink, q.p, q.n, q.n, { ...q, ...o })); } }
    quads(paint, rows); if (o) quads(ink, lines);
  };

  // one feather. at(x, t) is the point x to the side of its shaft and t of the way from its root to its tip; fold(x, t): where that lies on a closed wing
  const LONG = [0, 0.25, 0.5, 0.7, 0.84, 0.94, 1], SHORT = [0, 0.4, 0.68, 0.88, 1];
  const leaf = (o) => {
    const { L, w, at, fold, on, from, to, band, tc = 0.66, root = 0.55, slim = 0, vanes = [1, 1], edge = 0.85, open = 0, shaft = 0, lift = 0, shake = 0, weight = 1, push = 0.035, dim = 0.3 } = o;
    const wide = (t) => (root + (1 - root) * smooth(t / 0.45)) * (1 - slim * smooth((t - 0.35) / 0.4)) * (t > tc ? Math.sqrt(Math.max(0, 1 - ((t - tc) / (1 - tc)) ** 2)) : 1) * w;
    const ts = band ? [...new Set([...(o.ts || LONG), band.t])].sort((x, y) => x - y) : o.ts || LONG, ph = r() * 6.28, ox = r() * 4, oz = r() * 4, pieces = [[]], sides = [[], []];
    for (const t of ts) {
      const k = wide(t), end = t >= 1, xs = end ? [0, 0, 0] : [-k * vanes[0], 0, k * vanes[1]], rim = Math.min(k * (vanes[0] + vanes[1]) / 2, (1 - t) * L), li = [lift * t, shake * t * t, ph], pts = xs.map((x) => at(x, t)), shut = fold ? xs.map((x) => fold(x, t)) : [];
      const cross = (col, bleed = o.bleed || dark) => pts.map((q, i) => put(q.p, q.n, { col, bleed, uv: [end ? 0.5 : i / 2, t], pool: o.pool ?? 0.8, place: [ox + xs[i], 0, oz - t * L], rim: [i === 1 && !end ? rim : 0, i - 1, edge * smooth((t - open) / 0.3 + (open ? 0 : 1)), shaft * (1 - smooth((t - 0.7) / 0.25))], lift: li, fold: shut[i], on: on(t) }));
      if (!band || t <= band.t) pieces[pieces.length - 1].push(cross(from.clone().lerp(to, t).lerp(deep, dim * (1 - smooth(t / 0.45)))));      // (darker at its root, in the shadow of the feathers over it)
      if (band && t === band.t) pieces.push([]);
      if (band && t >= band.t) pieces[pieces.length - 1].push(cross(band.col, band.bleed || band.col));
      for (const s of [0, 1]) sides[s].push({ t, li, at: pts[s * 2], fold: shut[s * 2] });
    }
    for (const p of pieces) quads(paint, p);
    if (!weight) return;
    const outward = (k) => sides.map((side, s) => side.map((e, i) => {      // (which way its edge looks)
      const q = e[k], far = sides[1 - s], out = V(0, 0, 0);
      if (i === side.length - 1) return out.copy(q.p).sub(side[i - 1][k].p.clone().add(far[i - 1][k].p).multiplyScalar(0.5)).normalize();
      out.copy(side[i + 1][k].p).sub(side[Math.max(0, i - 1)][k].p).cross(q.n); return (out.dot(b.copy(q.p).sub(far[i][k].p)) < 0 ? out.negate() : out).normalize();
    }));
    const now = outward('at'), then = fold && outward('fold'), [A, Z] = sides.map((side, s) => side.map((e, i) => line(rims, e.at.p, now[s][i], e.at.n, { on: on(e.t), lift: e.li, weight, push, fold: then && { p: e.fold.p, n: then[s][i] } })));
    for (let i = 1; i < A.length; i++) add(rims, 'index', A[i - 1], Z[i - 1], A[i], Z[i - 1], Z[i], A[i]);
  };
  // a feather drawn from its own root back along -z: a little arched across, drooping towards the tip; y, x0, z0: moved there
  const flat = (L, w, y = 0, droop = 0.05, arch = 0.2, x0 = 0, z0 = 0, turn = 0) => (x, t) => ({ p: V(x, y - arch * x * x / w - droop * t * t * L, -t * L).applyAxisAngle(UP, turn).add(c.set(x0, 0, z0)), n: V(2 * arch * x / w, 1, -2 * droop * t).applyAxisAngle(UP, turn).normalize() });

  // ---- trunk: blue above, gold below ----
  const chest = bone(body, V(0, 0, 0)), rump = bone(body, V(0, 0.03, -0.1)), neck = bone(body, HEAD), I = (b) => b.userData.i;
  const trunkOn = (p) => (p.z < -0.02 ? [I(rump), smooth((-0.02 - p.z) / 0.2), I(chest)] : [I(neck), smooth((p.z - 0.09) / 0.13) * smooth((p.y + 0.02) / 0.2), I(chest)]);
  const back = (z) => blue.clone().lerp(bright, 0.8 * smooth((-0.12 - z) / 0.14)).lerp(sky, 0.35 * smooth((-0.27 - z) / 0.1));      // (the rump is the brightest of its blues)
  // below: a pale throat, a warm wash across the breast, the middle of the belly pale again, warmer under the tail (k: 0 along the flank, 1 under the middle)
  const under = (z, k) => gold.clone().lerp(butter, Math.max(0.85 * smooth((z - 0.2) / 0.11), 0.7 * smooth((k - 0.3) / 0.6) * smooth((0.17 - z) / 0.2))).lerp(cream, 0.75 * smooth((z - 0.285) / 0.05)).lerp(amber, 0.22 * k * smooth((z - 0.02) / 0.12) * (1 - smooth((z - 0.2) / 0.08)) + 0.3 * smooth((-0.24 - z) / 0.12));
  const RINGS = [-0.445, -0.43, -0.4, -0.36, -0.31, -0.25, -0.18, -0.1, -0.02, 0.06, 0.13, 0.185, 0.23, 0.267, 0.3, 0.33, 0.352, 0.366, 0.372];
  for (const s of [1, -1]) for (const [n, f, belly] of [[9, (z, k) => SIDE(z) * k, 0], [8, (z, k) => SIDE(z) + (180 - SIDE(z)) * k, 1]]) {
    shell(RINGS.length, n, (i, j) => { const z = RINGS[i], k = j / (n - 1), deg = f(z, k), p = trunkAt(z, s * deg); return { p, n: trunkN(z, s * deg), col: belly ? under(z, k) : back(z), bleed: belly ? amber : dark, on: trunkOn(p), place: [s * (belly ? 180 - deg : deg) * RAD * 0.2, 0, z], rim: belly ? undefined : [(1 - k) * SIDE(z) * RAD * Math.max(0.03, row(z)[1]), 1, 0.8, 0] }; }, {});
  }
  // the feathers of the back: a few rows from the nape down, each lying over the roots of the next; only their tips are drawn
  const scale = (z0, deg, L, w, from, to, o = {}) => leaf({ L, w, ts: SHORT, from, to, tc: 0.45, root: 0.75, lift: 0.045, shake: 0.004, weight: 0.5, push: 0.02, dim: 0, open: 0.4, edge: 0.6, pool: 0.5, ...o,
    at: (x, t) => { const z = z0 - t * L, d = deg + x / Math.max(0.1, row(z)[1]) / RAD, n = trunkN(z, d); return { p: trunkAt(z, d).addScaledVector(n, (o.h ?? 0) - 0.006 + 0.018 * t), n }; }, on: (t) => trunkOn(trunkAt(z0 - t * L, deg)) });
  for (const [z, degs, L, w] of [[-0.1, [18, -18], 0.15, 0.07], [-0.02, [0, 34, -34], 0.15, 0.068], [0.07, [18, -18], 0.15, 0.07]]) for (const d of degs) scale(z, d, L, w, back(z), back(z - L));
  for (const d of [0, 32, -32]) scale(0.2, d, 0.15, 0.075, blue, blue, { h: 0.006 });

  // ---- head ----
  const head = bone(body, HEAD), jaw = bone(head, HEAD.clone().add(V(0, -0.016, BEAK.from - 0.012))), throat = bone(head, HEAD.clone().add(V(0, -0.075, 0.05)));
  const onHead = (d, up = 0) => skullAt(d).addScaledVector(skullN(d), up).add(HEAD);
  // the skull, the pale throat under the beak (it swells as it sings), and behind that the blue again, down to the nape
  for (const [part, m, n, g0, g1] of [[0, 13, 18, -122, 122], [1, 7, 8, 122, 238], [2, 7, 8, 122, 238]]) shell(m, n, (i, j) => {
    const k = j / (n - 1), brim = 3.5 + 5 * Math.abs(k - 0.5), at = part === 1 ? lerp(brim, 12, i / 6) : part ? brim * i / 6 : i, f = (at / 12) * Math.PI, g = lerp(g0, g1, k) * RAD, d = V(Math.sin(f) * Math.sin(g), Math.sin(f) * Math.cos(g), -Math.cos(f)), w = part ? smooth(1.6 - Math.abs(k - 0.5) * 3.2) * Math.sin(f) : 0;
    return { p: onHead(d), n: skullN(d), col: part === 1 ? cream.clone().lerp(butter, 0.7 * (1 - smooth(i / 3))) : blue.clone().lerp(dark, 0.4 * smooth(d.y * 1.4 - 0.3)), bleed: part === 1 ? amber : dark, on: w ? [I(throat), w, I(head)] : [I(head)], place: [d.x * 0.2, 0, (d.z + d.y) * 0.2], rim: part === 1 ? undefined : part ? [(brim - at) * 0.262 * SKULL[0], 1, 0.8, 0] : [Math.min(k, 1 - k) * 244 * RAD * SKULL[0] * Math.sin(f), 1, i > 5 ? 0.6 : 0, 0] };
  }, {});
  const eyes = [1, -1].map((s) => {
    // the cheek: a paler bloom that runs out into the blue
    shell(3, 13, (i, j) => { const q = i / 2, g = (j / 12) * Math.PI * 2, d = dirOf(s * 76 + Math.cos(g) * q * 24, -17 + Math.sin(g) * q * 17); return { p: onHead(d, 0.004), n: skullN(d), col: sky.clone().lerp(blue, q ** 1.5), on: [I(head)] }; });
    // the eye: large and dark, as of a bird that sings at night, in a thin pale ring, with one small light in it
    const d = dirOf(s * 57, 7), n = skullN(d), u = V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u), R = 0.036, o0 = onHead(d), lie = (x, y, h) => o0.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, h - (x * x + y * y) / (2 * SKULL[0]));
    const disc = (R0, R1, h0, h1, col, x = 0, y = 0, m = 14, e) => shell(3, m + 1, (i, j) => { const q = lerp(R0, R1, i / 2), g = (j / m) * Math.PI * 2; return { p: lie(x + Math.cos(g) * q, y + Math.sin(g) * q, lerp(h0, h1, (i / 2) ** 2)), n, col, on: [I(head)], rim: e && [(1 - i / 2) * (R1 - R0), 1, e, 0] }; });
    disc(R * 0.94, R * 1.15, 0.006, 0.003, cream, 0, 0, 16, 0.5); disc(0, R, 0.01, 0.004, black, 0, 0, 16);
    disc(0, R * 0.27, 0.0125, 0.0107, white, -s * R * 0.3, R * 0.36, 9);
    // the lower lid rises over the eye: flat against its lower edge until then
    const lid = bone(head, lie(0, -R * 1.08, 0), true), m = new THREE.Matrix4().makeBasis(u, v, n); lid.quaternion.setFromRotationMatrix(m);
    const nl = V(0, 0, 1), RL = R * 1.12; shell(5, 9, (i, j) => { const x = (j / 4 - 1) * RL * 0.985, h = Math.sqrt(Math.max(0, RL * RL - x * x)), q = i / 4; return { p: V(x, RL * 0.98 - h + 2 * h * q, i ? 0.0225 - 0.012 * (x / RL) ** 2 - 0.004 * (2 * q - 1) ** 2 : 0), n: nl, col: sky, bleed: blue, on: [I(lid)], rim: [(1 - q) * 2 * h, 1, 1, 0] }; });
    return lid;
  });
  // the beak of a bird that eats insects: fine and pointed, dark above, yellow below. An upper half on the head, a lower one hinged at the jaw, red inside
  const beak = (L, w, up, low, y0, hook, on, col, tip) => shell(5, 9, (i, j) => { const t = [0, 0.35, 0.65, 0.88, 1][i], k = 1 - t ** 1.5, g = (j / 8) * Math.PI * 2, s = Math.sin(g); return { p: V(Math.cos(g) * w * k, y0 + s * (s > 0 ? up : low) * k - hook * t * t, BEAK.from + t * L).add(HEAD), n: V(Math.cos(g), s, 0.35).normalize(), col: col.clone().lerp(tip, 0.6 * t), bleed: tip, on, place: [g * 0.05, 0, t * 0.2] }; }, { weight: 0.7 });
  beak(BEAK.long, 0.032, 0.027, 0.004, -0.008, 0.013, [I(head)], horn.clone().lerp(amber, 0.25), horn); beak(BEAK.long - 0.022, 0.027, 0.003, 0.017, -0.014, 0.005, [I(jaw)], gold, amber);
  for (const [on, y, up] of [[I(jaw), -0.0105, 1], [I(head), -0.0125, -1]]) leaf({ L: 0.085, w: 0.019, ts: SHORT, from: mouth, to: mouth, dim: 0, edge: 0, weight: 0, on: () => [on], at: (x, t) => ({ p: V(x, y, BEAK.from + t * 0.085).add(HEAD), n: V(0, up, 0) }) });
  // the feathers of the crown and the nape: no crest, only short tips lying back over the skull
  // (In its first drawing each of them had a pen line round it and stood up when the bird ruffled itself: from behind, where the player sees it from, that
  // was a row of spikes on its head. Now they are only a softer tone in the blue, without a line, and hardly lift: a smooth round head.)
  const plume = (f0, g, L, w) => leaf({ L, w, ts: SHORT, from: blue.clone().lerp(dark, 0.16 * smooth(Math.sin(f0 * RAD) * Math.cos(g * RAD) * 1.4 - 0.3)), to: blue, tc: 0.45, root: 0.75, lift: 0.007, shake: 0.001, weight: 0, push: 0.014, dim: 0, open: 0.4, edge: 0, pool: 0.5, on: () => [I(head)],
    at: (x, t) => { const f = (f0 - (t * L / SKULL[4]) / RAD) * RAD, q = g * RAD + x / (SKULL[0] * Math.max(0.3, Math.sin(f))), d = V(Math.sin(f) * Math.sin(q), Math.sin(f) * Math.cos(q), -Math.cos(f)); return { p: onHead(d, -0.003 + 0.007 * t), n: skullN(d) }; } });
  for (const g of [0, 42, -42, 84, -84]) plume(60, g, 0.095, 0.056);

  // ---- tail: seven feathers that fan out from under the rump, the outer ones shorter, so that its end is round. The real bird's
  // tail is the one bright thing about it (rust red beside the brown): here the outer feathers are golden, under blue ones in the middle ----
  const tail = group(rump, V(0, TAIL.y, TAIL.z)), tailFeathers = [0, 1, -1, 2, -2, 3, -3].map((j) => {
    const n = Math.abs(j), L = TAIL.long - n * n * 0.006, w = 0.047, side = n > 1, b = bone(tail, at0.get(tail).clone().add(V(j * 0.008, 0.012 - n * 0.006, 0)), true);
    leaf({ L, w, slim: -0.1, tc: 0.8, root: 0.5, from: side ? amber : bright, to: side ? gold : n ? deep : dark, bleed: side ? amber : night, shaft: 0.5, shake: 0.006, on: () => [I(b)], at: flat(L, w, 0, 0.04, 0.16) });
    return { b, j };
  });

  // ---- wings ----
  const M = new THREE.Matrix4(), frame = (y, z) => { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)).normalize(), X = Y.clone().cross(Z); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
  // where a feather lies on a closed wing: from [z, degrees] to [z, degrees] on the pad, h0 to h1 above it (rise: soon or evenly), its lower edge over the next feather like a shingle
  const shut = (s, [z0, d0, z1, d1], w, h0, h1 = h0, tilt = 0.006, rise = 1) => (x, t) => {
    const z = lerp(z0, z1, t), d = lerp(d0, d1, t), [, W, top, , mid] = row(z, PAD), c = Math.cos(d * RAD), q = Math.sin(d * RAD), deg = s * d + x / Math.hypot(W * c, (top - mid) * q) / RAD, n = trunkN(z, deg, PAD);
    return { p: trunkAt(z, deg, PAD).addScaledVector(n, lerp(h0, h1, 1 - (1 - t) ** rise) + tilt * s * x / w), n };
  };
  const pose = (f) => { const p = f(0, 0).p; return { p, q: frame(f(0, 0.5).n, p.clone().sub(f(0, 1).p)) }; };
  const wings = [1, -1].map((s) => {
    const flip = (v) => V(v.x * s, v.y, v.z);
    // the arm: thick at its leading edge, thinning out towards the hand, small feathers over it; folded it is the bend of the wing, a rounded cap
    const arm = ARM.map(([x, z]) => bone(chest, flip(SHOULDER), true, V(s * x, 0, z))), foldArm = ARM.map(([, , z, deg, turn]) => { const n = trunkN(z, s * deg), fwd = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), down = trunkAt(z, s * (deg + 4)).sub(trunkAt(z, s * (deg - 4))).normalize(); return { p: trunkAt(z, s * deg).addScaledVector(n, -0.045), q: frame(n, fwd.multiplyScalar(Math.cos(turn * RAD)).addScaledVector(down, Math.sin(turn * RAD))) }; });
    const armOn = (x) => { let i = 0; while (i < ARM.length - 2 && x > ARM[i + 1][0]) i++; const w = clamp((x - ARM[i][0]) / (ARM[i + 1][0] - ARM[i][0]), 0, 1); return [I(arm[i + 1]), w, I(arm[i])]; };
    const PLAN = [[0, 0.05, -0.05, 0.048, 0.03, 0.12, 0.05, 40], [0.09, 0.066, -0.04, 0.05, 0.028, 0.15, 0.04, 49], [0.18, 0.078, -0.025, 0.05, 0.025, 0.164, 0.03, 59], [0.27, 0.085, -0.012, 0.048, 0.022, 0.166, 0.03, 70], [0.35, 0.088, 0, 0.042, 0.018, 0.156, 0.02, 80], [0.42, 0.077, 0.01, 0.032, 0.013, 0.132, 0.01, 88], [0.48, 0.061, 0.022, 0.018, 0.007, 0.1, 0, 93], [0.545, 0.042, 0.034, 0.004, 0.002, 0.07, 0.04, 97]];      // out, leading edge, trailing edge, height, half its thickness; folded: front, back, degrees
    shell(PLAN.length, 9, (i, j) => {
      const [x, le, te, y, h, z1, z0, deg] = PLAN[i], g = (j / 8) * Math.PI * 2, W = (le - te) / 2, z = (z1 + z0) / 2 + Math.cos(g) * (z1 - z0) / 2, n = trunkN(z, s * deg, PAD);
      return { p: V(s * x, y + Math.sin(g) * h, (le + te) / 2 + Math.cos(g) * W), n: V(i > 5 ? s * 0.6 : 0, Math.sin(g) / h, Math.cos(g) / W).normalize(), col: blue.clone().lerp(sky, 0.7 * smooth(x / 0.3)), bleed: dark, on: armOn(x), place: [x, 0, g * 0.03], rim: [(1 - Math.cos(g)) * W, 1, 0.9, 0],
        fold: { p: trunkAt(z, s * deg, PAD).addScaledVector(n, (0.006 + 0.02 * Math.sin(g)) * Math.min(1, 0.2 + i * 0.4)), n: n.multiplyScalar(Math.sin(g)).add(V(0, 0, Math.cos(g) * 0.5)).normalize() } };
    }, { push: 0.02 });
    for (const [x0, z0, y, d] of [[0.055, 0.03, 0.074, 44], [0.13, 0.042, 0.074, 54], [0.205, 0.05, 0.072, 64], [0.28, 0.056, 0.068, 74], [0.35, 0.058, 0.06, 84]]) leaf({ L: 0.105, w: 0.05, ts: SHORT, from: blue.clone().lerp(sky, 0.7 * smooth(x0 / 0.3)), to: sky, tc: 0.45, root: 0.75, open: 0.3, edge: 0.7, dim: 0, lift: 0.02, on: () => armOn(x0), at: flat(0.105, 0.05, y, 0.22, 0.2, s * x0, z0, -s * 0.06), fold: shut(s, [0.13, d, 0.012 + (d - 44) * 0.0007, d - 2], 0.05, 0.027, 0.036, 0.004) });
    const n = FLIGHT.length, feathers = FLIGHT.map(([kind, L, w, x, z, a, b, way], i) => {
      const low = n - 1 - i, y = low * 0.004, main = bone(chest, flip(SHOULDER), true), prim = kind === 'p', pivot = V(0, 0, -L * 0.42), tip = prim ? bone(main, at0.get(main).clone().add(pivot), true, pivot) : null, fold = shut(s, way, w, 0.017);
      const vanes = prim ? (s > 0 ? [1.1, 0.66] : [0.66, 1.1]) : [1, 1];
      leaf({ L, w, slim: prim ? 0.22 : 0, tc: prim ? 0.72 : 0.78, root: 0.6, vanes, from: prim ? dark : dark.clone().lerp(blue, 0.3), to: prim ? night : deep, bleed: night, shaft: prim ? 0.6 : 0.3, shake: prim ? 0.01 : 0.004, on: tip ? (t) => [I(main), 1 - smooth((t - 0.3) / 0.6), I(tip)] : () => [I(main)], at: flat(L, w, 0, prim ? 0.03 : 0.07, 0.2), fold });
      // its covert: over its root, lighter, and on the inner ones a fine golden tip: the faint bar across the wing that a young nightingale wears
      const cl = prim ? 0.15 - (i - 6) * 0.006 : 0.15, cw = w * (prim ? 0.86 : 1.04), over = prim ? [way[0] + 0.03, way[1] - 2, way[0] - 0.075, way[1] - 3] : [way[0] + 0.03, way[1] - 1, -0.088 + i * 0.012, way[1] - 3];
      leaf({ L: cl, w: cw, ts: SHORT, vanes: prim ? vanes : [1, 1], from: prim ? dark : blue, to: prim ? blue : sky, band: !prim && { t: 0.86, col: gold, bleed: amber }, tc: 0.6, root: 0.7, bleed: prim ? deep : blue, lift: 0.012, push: 0.03, on: () => [I(main)], at: flat(cl, cw, 0.016, 0.1, 0.2, 0, 0.012), fold: shut(s, over, cw, prim ? 0.021 : 0.024, prim ? 0.023 : 0.028, 0.005) });
      return { b: main, tip, kind, L, x, z, y, a: a * RAD, flex: b * RAD, u: i / (n - 1), fold: pose(fold) };
    });
    const scap = bone(chest, flip(SHOULDER), true), over = [[0.05, 0, 0.26, 0.15, 44], [0.01, 0.006, 0.14, 0.17, 34], [-0.03, 0.012, 0.02, 0.18, 24]]; for (const [i, [x, y, turn, L, d]] of over.entries()) leaf({ L, w: 0.055, ts: SHORT, from: blue, to: blue, tc: 0.45, root: 0.75, open: 0.35, edge: 0.7, weight: 0.5, lift: 0.03, on: () => [I(scap)], at: flat(L, 0.055, y, 0.08, 0.2, s * x, 0.03, -s * turn), fold: shut(s, [0.185, d, 0.185 - L * 1.05, d - 2], 0.055, -0.006, 0.042 + i * 0.005, -0.003, 3) });
    return { s, arm, scap, feathers, foldArm, foldScap: pose(shut(s, [0.185, 35, 0.01, 33], 0.055, 0, 0.045)), tip: feathers[9].tip, tipAt: V(0, 0, -0.405 * 0.58) };
  });

  // ---- legs: long and thin, as of a bird that hops about on the ground: a small feathered thigh, a shin that stretches to the ground, three toes forward and one back ----
  const legs = [1, -1].map((s) => {
    const at = V(s * 0.085, -0.17, -0.02), hip = group(body, at), shin = bone(hip, at, true), foot = bone(hip, at, true), toes = bone(foot, at, true), heel = bone(foot, at, true);
    shell(6, 11, (i, j) => { const f = (i / 5) * Math.PI, g = (j / 10) * Math.PI * 2, n = V(Math.sin(f) * Math.cos(g), -Math.cos(f), Math.sin(f) * Math.sin(g)); return { p: V(n.x * 0.036, n.y * 0.048, n.z * 0.044).add(at).add(V(0, -0.006, 0.006)), n, col: gold.clone().lerp(butter, 0.45), bleed: amber, on: [I(chest)] }; }, {});
    shell(2, 7, (i, j) => { const g = (j / 6) * Math.PI * 2, n = V(Math.cos(g), 0, Math.sin(g)); return { p: V(n.x * 0.0115, -i, n.z * 0.0115), n, col: flesh, on: [I(shin)] }; }, { push: 0.012, weight: 0.7 });
    const toe = (bn, turn, L) => { const R = [0.0095, 0.0098, 0.0085, 0.003]; shell(4, 7, (i, j) => { const t = i / 3, g = (j / 6) * Math.PI * 2, n = V(Math.cos(g), Math.sin(g), i > 2 ? 1 : 0); return { p: V(n.x * R[i] * 1.15, n.y * R[i] - (i > 2 ? 0.006 : 0), -0.01 + t * L).applyAxisAngle(UP, turn), n: n.applyAxisAngle(UP, turn).normalize(), col: i > 2 ? black : i > 1 ? flesh.clone().lerp(amber, 0.5) : flesh, on: [I(bn)] }; }, { push: 0.012, weight: 0.7 }); };
    for (const a of [-0.44, 0, 0.44]) toe(toes, a, a ? 0.118 : 0.138); toe(heel, Math.PI, 0.085);
    return { hip, shin, foot, toes, heel, s, len: 0.1 };
  });

  // ---- put together ----
  const own = { uFluff: { value: 0 }, uShake: { value: 0 }, uFold: { value: new THREE.Vector2() }, uClock: shared.uTime }, skeleton = new THREE.Skeleton(bones, inverses), size = { uv: 2, aInk: 2, aPar: 4, aAni: 4, aRim: 4, skinIndex: 4, skinWeight: 4 };
  const mesh = (T, mat) => {
    const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(T)) if (k !== 'index') g.setAttribute(k, k === 'skinIndex' ? new THREE.Uint16BufferAttribute(v, 4) : new THREE.Float32BufferAttribute(v, size[k] || 3)); g.setIndex(T.index);
    const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.bind(skeleton, new THREE.Matrix4()); return m;
  };
  return { drawn: [mesh(paint, skinMat(own)), mesh(ink, inkMat(own, THREE.BackSide, 0.1)), mesh(rims, inkMat(own, THREE.DoubleSide, 0.5))], fluff: own.uFluff, shake: own.uShake, fold: own.uFold.value, chest, rump, neck, head, jaw, throat, eyes, tail, tailFeathers, wings, legs, HEAD };
}
