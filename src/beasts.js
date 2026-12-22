// The animals: how each one is drawn (src/people.js decides where they are and moves them). An animal is a few groups that move: body, head (hd), neck,
// tail (tl), legs, wings, arms. What does not move against each other inside a group is welded into one piece, so ears, eyes and fur cost nothing extra.
// Every animal faces +z and stands on y = 0; b: { o: its entry in the map, root, body, grp(parent, x, y, z), weld(parent, ...parts) }.
import * as THREE from 'three';
import * as small from './maps/small.js';

export const INK = '#1d1a1c';
const { hose } = small, PI = Math.PI;
export const BALL = new THREE.SphereGeometry(1, 11, 9), BEAD = new THREE.SphereGeometry(1, 7, 5), CONE = new THREE.ConeGeometry(1, 1, 7), DOME = new THREE.SphereGeometry(1, 14, 7, 0, PI * 2, 0, PI / 2), GLINT = new THREE.OctahedronGeometry(1, 0), THORN = new THREE.ConeGeometry(1, 1, 4, 1, true).translate(0, 0.5, 0), UP = new THREE.Vector3(0, 1, 0);
// one part: a shape and its colour, its place, its size and how it is turned. skin: a soft form along a line (hose), in one colour or painted by a function
export const part = (geo, col, x = 0, y = 0, z = 0, s = 1, turn = [0, 0, 0], bleed) => ({ geo, col, bleed, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)) });
export const skin = (pts, col, o = {}) => ({ geo: hose(pts, typeof col === 'function' ? { ...o, paint: col } : o), col: typeof col === 'function' ? undefined : col, bleed: o.bleed });
export const two = (fn) => [fn(-1), fn(1)];
export const eye = (x, y, z, r = 0.017, col = INK) => two((s) => [part(BEAD, col, s * x, y, z, r), part(GLINT, '#fffdf4', s * x + r * 0.3, y + r * 0.5, z + r * 0.72, r * 0.38)]);      // (with a glint of the light in it)
export const thorn = (a, b, r, col) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return { geo: THORN, col, m: new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l)), new THREE.Vector3(r, l, r)) }; };      // (a toe, a claw: a thin point from a to b)
const ear = (x, y, z, w, h, lean, col, inner) => two((s) => [part(CONE, col, s * x, y, z, [w, h, w * 0.5], [-0.1, 0, -s * lean]), inner && part(CONE, inner, s * x, y - h * 0.08, z + w * 0.24, [w * 0.62, h * 0.72, w * 0.4], [-0.1, 0, -s * lean])]);
// four legs in the order people.js counts them (front, front, back, back). y: how high the hip is, r: how thick, foot: how big, low: another colour from u = sock down
export const legs = ({ body, grp, weld }, { x, y, front, back, r, foot = r * 0.75, toe = 1.5, col, low = col, sock = 0.5, at = body, thigh = 1.75 }) => [[x, front], [-x, front], [x, -back], [-x, -back]].map(([lx, lz], i) => {
  const g = grp(at, lx, y, lz), end = [[0, -y + foot * 0.95, 0, foot * 0.85], [0, -y + foot * 0.72, foot * toe, foot * 0.72]];
  weld(g, skin(i < 2 ? [[0, 0.1 * y, 0, r * 1.35], [0, -0.28 * y, 0, r * 0.95], [0, -0.56 * y, 0.01 * y, r * 0.66], [0, -0.84 * y, 0, r * 0.58], ...end] : [[0, 0.12 * y, 0.02 * y, r * thigh], [0, -0.22 * y, 0.05 * y, r * 1.2], [0, -0.52 * y, -0.07 * y, r * 0.66], [0, -0.82 * y, -0.03 * y, r * 0.58], ...end], (u) => (u > sock ? low : col), { n: 7, m: 2 }));
  return g;
});
// a bird's two legs with their toes, and its folded wings (one for each side, thin in x)
export const feet = (x, y, z, col, r = 0.01, toe = 0.06) => two((s) => [skin([[s * x, y, z, r * 1.2], [s * x * 1.05, y * 0.5, z - y * 0.08, r], [s * x * 1.05, r, z, r]], col, { n: 5, m: 1 }), ...[-0.55, 0, 0.55, PI].map((a) => thorn([s * x * 1.05, r, z], [s * x * 1.05 + Math.sin(a) * toe * (a > 1 ? 0.6 : 1), r * 0.5, z + Math.cos(a) * toe * (a > 1 ? 0.6 : 1)], r * 1.1, col))]);
// a folded wing: soft, round at the shoulder, its long feathers darker (bleed). size: how thick, how high, how long; turn: its tip up or down (a bird that sits upright: -PI / 2)
export const wing = (s, x, y, z, [t, h, l], col, bleed = col, turn = 0, out = 0.06, lean = 0) => {
  const tip = new THREE.Color(col).lerp(new THREE.Color(bleed), 0.6), w = skin([[0, 0.12 * h, 0.34 * l, 0.27 * h], [0, 0.04 * h, 0.1 * l, 0.45 * h], [0, -0.03 * h, -0.2 * l, 0.31 * h], [0, -0.06 * h, -0.5 * l, 0.04 * h]], (u) => (u > 0.6 ? tip : col), { n: 7, m: 2, wide: 1.1 * t / h, round: 0.6 });
  w.m = part(null, null, s * x, y, z, 1, [turn, -s * out, s * lean]).m; return w;
};
export const folded = (x, y, z, size, col, bleed, turn, out) => two((s) => wing(s, x, y, z, size, col, bleed, turn, out));
const web = (x, z, w, col) => two((s) => part(small.FAN, col, s * x, 0.012, z + w * 0.4, [w, 0.02, w * 1.1], [0, PI, 0]));      // (a webbed foot)
export const under = (top, low, at = 0.3) => (u, v) => (-v.y > at ? low : top);      // (a pale belly)
const antlers = (col, k = 1) => two((s) => [[[0.045, 0.02, 0], [0.13, 0.2, -0.06], [0.25, 0.4, -0.06], [0.24, 0.62, 0.04]], [[0.09, 0.12, -0.03], [0.12, 0.22, 0.12], [0.13, 0.33, 0.17]], [[0.2, 0.31, -0.07], [0.31, 0.42, 0.04], [0.32, 0.53, 0.08]], [[0.25, 0.46, -0.04], [0.34, 0.6, -0.12]]].map((line, i) => skin(line.map(([x, y, z], j) => [s * x * k, y * k, z * k, (i ? 0.014 : 0.02) * k * (1 - 0.6 * j / (line.length - 1))]), col, { n: 5, m: 2 })));

// the horse and the deer: long legs, a neck that reaches the grass (its own joint at the head)
export function grazer({ root, grp, weld }, c) {
  const k = c.k, S = (pts) => pts.map((p) => p.map((v) => v * k)), body = grp(root, 0, 0, 0);
  weld(body, skin(S([[0, 1.2, -0.72, 0.2], [0, 1.24, -0.52, 0.33], [0, 1.2, -0.12, 0.31], [0, 1.2, 0.26, 0.34], [0, 1.3, 0.58, 0.25]]), c.coat, { n: 11, wide: 0.86 }), c.more?.(k) || []);
  const neck = grp(root, 0, 1.36 * k, 0.6 * k), hd = grp(neck, 0, 0.68 * k, 0.32 * k);
  weld(neck, skin(S([[0, -0.04, -0.02, 0.215], [0, 0.14, 0.05, 0.188], [0, 0.4, 0.17, 0.145], [0, 0.66, 0.29, 0.12]]), c.col, { n: 9, wide: 0.78 }), c.mane ? skin(S([[0, 0.1, -0.1, 0.05], [0, 0.28, -0.03, 0.085], [0, 0.5, 0.07, 0.08], [0, 0.72, 0.2, 0.06]]).map(([x, y, z, r]) => [x, y, z + (1 - (c.tuft ?? 1)) * 0.06, r * (c.tuft ?? 1)]), c.mane, { n: 6, wide: 0.42 }) : []);      // (its root is round and lies in the shoulders: they stay whole when it grazes)
  weld(hd, skin(S([[0, 0.04, -0.06, 0.105], [0, 0.03, 0.08, 0.13], [0, -0.09, 0.26, 0.09], [0, -0.2, 0.42, 0.076]]), c.face, { n: 9, wide: 0.82 }), eye(0.1 * k, 0.045 * k, 0.12 * k, 0.022 * k),
    two((s) => [part(CONE, c.ear || c.col, s * 0.07 * k, 0.2 * k, -0.04 * k, [0.04 * k * c.ears, 0.17 * k * c.ears, 0.025 * k], [-0.15, 0, -s * c.spread])]), two((s) => part(BEAD, INK, s * 0.035 * k, -0.2 * k, 0.485 * k, 0.013 * k)),
    c.mane ? skin(S([[0, 0.2, -0.1, 0.05], [0, 0.16, 0.05, 0.055], [0, 0.05, 0.17, 0.025]]), c.mane, { n: 6, wide: 0.6 }) : [], c.horns ? c.horns.map((h) => ({ ...h, m: new THREE.Matrix4().makeTranslation(0, 0.1 * k, 0) })) : []);
  const L = legs({ grp, weld }, { x: 0.13 * k, y: 0.98 * k, front: 0.46 * k, back: 0.5 * k, r: c.leg * k, foot: 0.058 * k, toe: 0.7, col: c.col, low: c.hoof, sock: c.sock ?? 0.82, at: root, thigh: 1.8 }), tail = grp(root, 0, 1.36 * k, -0.76 * k);
  weld(tail, c.tail(k)); return { trunk: body, neck, hd, legs: L, tail };
}

export const BEASTS = {
  // ---- the forest and the mountain ----
  fox({ body, grp, weld }) {
    const R = '#d4602a', W = '#f8f1e5', K = '#40322e', hd = grp(body, 0, 0.58, 0.4), tl = grp(body, 0, 0.46, -0.4);
    weld(body, skin([[0, 0.45, -0.38, 0.09], [0, 0.45, -0.24, 0.135], [0, 0.46, 0, 0.125], [0, 0.45, 0.2, 0.15], [0, 0.53, 0.36, 0.115]], (u, v) => (-v.y > 0.45 || (u > 0.7 && -v.y > -0.1) ? W : R), { n: 10, wide: 0.86 }));
    weld(hd, skin([[0, -0.12, -0.1, 0.1], [0, 0.02, -0.03, 0.105], [0, 0.05, 0.07, 0.105], [0, 0.0, 0.18, 0.056], [0, -0.03, 0.29, 0.028]], (u, v) => (-v.y > 0.05 && u > 0.3 ? W : R), { n: 10, wide: 1.12 }), part(BEAD, INK, 0, -0.012, 0.316, 0.024), eye(0.066, 0.075, 0.135, 0.017), ear(0.075, 0.18, -0.01, 0.055, 0.17, 0.22, R, K));
    weld(tl, skin([[0, 0, 0.03, 0.045], [0, -0.04, -0.14, 0.085], [0, -0.05, -0.34, 0.125], [0, 0.01, -0.52, 0.09], [0, 0.08, -0.65, 0.02]], (u) => (u > 0.72 ? W : R)));
    return { hd, tl, legs: legs({ body, grp, weld }, { x: 0.068, y: 0.36, front: 0.25, back: 0.25, r: 0.048, foot: 0.036, col: R, low: K, sock: 0.42 }) };
  },
  wolf({ body, grp, weld }) {
    const T = '#666c75', M = '#9a9ea4', W = '#e6e2da', coat = (u, v) => (v.y > 0.55 ? T : -v.y > 0.45 ? W : M), neck = grp(body, 0, 0.82, 0.44), hd = grp(neck, 0, 0.14, 0.14), tl = grp(body, 0, 0.7, -0.52);
    weld(body, skin([[0, 0.68, -0.5, 0.14], [0, 0.69, -0.32, 0.2], [0, 0.69, 0, 0.19], [0, 0.68, 0.26, 0.235], [0, 0.78, 0.44, 0.18]], coat, { n: 10, wide: 0.86 }));
    weld(neck, skin([[0, -0.14, -0.1, 0.2], [0, 0.0, -0.01, 0.185], [0, 0.12, 0.08, 0.14]], (u, v) => (v.z > 0.6 || -v.y > 0.35 ? W : v.y > 0.3 ? T : M), { n: 10 }));
    weld(hd, skin([[0, -0.02, -0.06, 0.13], [0, 0.03, 0.05, 0.135], [0, -0.02, 0.19, 0.078], [0, -0.05, 0.33, 0.045]], (u, v) => (-v.y > 0.05 ? W : u > 0.6 ? M : T), { n: 10, wide: 1.08 }), part(BEAD, INK, 0, -0.03, 0.365, 0.032), eye(0.08, 0.065, 0.14, 0.018, '#6b4a1e'), ear(0.085, 0.2, -0.03, 0.06, 0.17, 0.2, T, '#c9b8ac'));
    weld(tl, skin([[0, 0.02, 0.03, 0.06], [0, -0.08, -0.1, 0.09], [0, -0.27, -0.15, 0.095], [0, -0.45, -0.12, 0.025]], (u) => (u > 0.8 ? '#3c4047' : T)));
    return { neck, hd, tl, legs: legs({ body, grp, weld }, { x: 0.095, y: 0.56, front: 0.32, back: 0.36, r: 0.066, foot: 0.05, col: M, low: W, sock: 0.55 }) };
  },
  hare({ body, grp, weld }) {
    const C = '#ad8b66', W = '#f5eee0', hd = grp(body, 0, 0.42, 0.22), tl = grp(body, 0, 0.2, -0.27);
    weld(body, skin([[0, 0.17, -0.2, 0.13], [0, 0.23, -0.08, 0.165], [0, 0.25, 0.08, 0.125], [0, 0.32, 0.17, 0.09]], under(C, W, 0.35), { n: 10 }), two((s) => [part(BALL, C, s * 0.1, 0.13, -0.1, [0.065, 0.12, 0.14], [0.3, 0, 0], '#7e6244'), skin([[s * 0.11, 0.03, -0.14, 0.032], [s * 0.115, 0.03, 0.05, 0.03]], W, { n: 6 }), skin([[s * 0.05, 0.24, 0.15, 0.045], [s * 0.052, 0.1, 0.17, 0.028], [s * 0.052, 0.022, 0.2, 0.026]], C, { n: 6 })]));
    weld(hd, skin([[0, -0.1, -0.05, 0.078], [0, 0, 0, 0.092], [0, -0.012, 0.09, 0.076], [0, -0.03, 0.15, 0.045]], (u, v) => (-v.y > 0.35 || u > 0.92 ? W : C), { n: 10 }), part(BEAD, '#c98a86', 0, -0.018, 0.192, [0.02, 0.014, 0.012]), eye(0.074, 0.02, 0.07, 0.02),
      two((s) => [skin([[s * 0.035, 0.06, -0.02, 0.022], [s * 0.052, 0.18, -0.05, 0.04], [s * 0.068, 0.35, -0.1, 0.014]], (u) => (u > 0.8 ? INK : C), { n: 7, high: 0.5 }), skin([[s * 0.04, 0.09, -0.012, 0.014], [s * 0.053, 0.18, -0.033, 0.025], [s * 0.063, 0.29, -0.068, 0.01]], '#e3b7a4', { n: 6, high: 0.4 })]));
    weld(tl, part(BALL, W, 0, 0, -0.03, 0.07));
    return { hd, tl };
  },
  owl({ body, grp, weld }) {
    const C = '#85684c', D = '#5b4532', W = '#ecdfc6', hd = grp(body, 0, 0.62, 0.02);
    weld(body, skin([[0, 0.09, -0.02, 0.1], [0, 0.24, 0, 0.18], [0, 0.42, 0, 0.19], [0, 0.55, 0.01, 0.15]], (u, v) => (v.z > 0.3 ? W : C), { n: 12, wide: 1.05 }), [[-0.07, 0.42, 0.165], [0.05, 0.44, 0.17], [0, 0.35, 0.18], [-0.09, 0.3, 0.15], [0.09, 0.32, 0.152], [-0.03, 0.24, 0.165], [0.05, 0.22, 0.158]].map(([x, y, z]) => part(BEAD, D, x, y, z, [0.011, 0.028, 0.012])),
      part(small.FAN, D, 0, 0.1, -0.13, [0.16, 0.03, 0.24], [-1.25, 0, 0], '#3f2e20'), two((s) => [-0.03, 0, 0.03].map((x) => skin([[s * 0.07 + x, 0.07, 0.08, 0.02], [s * 0.07 + x * 1.5, 0.02, 0.15, 0.012]], '#d8b25a', { n: 5, m: 1 }))));
    weld(hd, part(BALL, C, 0, 0, 0, [0.175, 0.15, 0.15], undefined, D), two((s) => [part(BALL, W, s * 0.066, 0.002, 0.1, [0.082, 0.088, 0.052], [0, s * 0.3, 0], '#b89a72'), part(BEAD, '#f2b92e', s * 0.068, 0.008, 0.143, [0.04, 0.04, 0.016], [0, s * 0.3, 0], '#d9932a'), part(BEAD, INK, s * 0.071, 0.008, 0.153, [0.023, 0.024, 0.012], [0, s * 0.3, 0]), part(GLINT, '#fffdf4', s * 0.071 + 0.008, 0.019, 0.165, 0.007), part(CONE, D, s * 0.105, 0.16, 0.02, [0.035, 0.13, 0.025], [0, 0, -s * 0.35])]), part(CONE, '#d99a26', 0, -0.04, 0.16, [0.02, 0.055, 0.022], [2.7, 0, 0]));
    const wings = two((s) => { const w = grp(body, s * 0.18, 0.46, -0.02); weld(w, wing(s, 0.004, -0.15, -0.015, [0.09, 0.29, 0.46], D, '#3a2a1d', -PI / 2 - 0.06)); return w; });
    return { hd, wings };
  },
  roe({ o = {}, body, grp, weld }) {      // (o.buck: with his small antlers)
    const C = '#a8744a', W = '#f3ecde', neck = grp(body, 0, 1.0, 0.4), hd = grp(neck, 0, 0.52, 0.2);
    weld(body, skin([[0, 0.9, -0.44, 0.15], [0, 0.92, -0.28, 0.215], [0, 0.88, 0, 0.19], [0, 0.88, 0.24, 0.2], [0, 0.98, 0.42, 0.135]], (u, v) => (u < 0.08 || -v.y > 0.6 ? W : C), { n: 10, wide: 0.82 }));
    weld(neck, skin([[0, -0.1, -0.06, 0.13], [0, 0.12, 0.04, 0.085], [0, 0.34, 0.12, 0.07], [0, 0.52, 0.18, 0.075]], (u, v) => (v.z > 0.8 && u < 0.7 ? '#d3aa80' : C), { n: 9 }));
    weld(hd, skin([[0, 0.01, -0.04, 0.075], [0, 0.025, 0.06, 0.088], [0, -0.02, 0.18, 0.055], [0, -0.05, 0.28, 0.036]], (u, v) => (-v.y > 0.45 || (u > 0.75 && u < 0.95) ? W : C), { n: 9 }), part(BEAD, INK, 0, -0.04, 0.312, [0.027, 0.022, 0.018]), eye(0.076, 0.04, 0.09, 0.02), two((s) => [part(BALL, C, s * 0.12, 0.13, -0.05, [0.035, 0.115, 0.018], [-0.15, 0, -s * 0.75], '#7a5232'), part(BALL, '#ead3bd', s * 0.12, 0.128, -0.037, [0.022, 0.085, 0.012], [-0.15, 0, -s * 0.75]),
      o.buck ? [skin([[s * 0.034, 0.09, 0.0, 0.017], [s * 0.05, 0.2, -0.015, 0.014], [s * 0.052, 0.3, 0.0, 0.011], [s * 0.066, 0.39, 0.02, 0.004]], '#7d6046', { n: 6, m: 2, bleed: '#4b3828' }), thorn([s * 0.05, 0.215, -0.01], [s * 0.052, 0.3, 0.075], 0.011, '#7d6046'), thorn([s * 0.052, 0.285, -0.004], [s * 0.075, 0.35, -0.07], 0.01, '#7d6046')] : []]));
    return { neck, hd, legs: legs({ body, grp, weld }, { x: 0.082, y: 0.78, front: 0.3, back: 0.33, r: 0.048, foot: 0.032, toe: 0.8, col: C, low: '#4a382c', sock: 0.86, thigh: 2.2 }) };
  },
  // the crow, and its family: o.raven (a heavy beak, a shaggy throat), o.cavka (the jackdaw: small, a grey nape, pale eyes), o.svraka (the magpie: white
  // belly and shoulders, a long tail), o.kos (the blackbird, with its orange beak)
  crow({ o = {}, body, grp, weld }) {
    const Ks = o.kos, Rv = o.raven, Cv = o.cavka, Sv = o.svraka, W = '#faf8f1', K = Ks ? '#26242a' : Sv ? '#23262e' : '#2b2e36', B = Ks ? '#3b3841' : Sv ? '#23262e' : '#4a5160', hd = grp(body, 0, 0.34, 0.18), tl = grp(body, 0, 0.2, -0.24);
    weld(body, skin([[0, 0.2, -0.27, 0.035], [0, 0.2, -0.13, 0.095], [0, 0.22, 0.03, 0.128], [0, 0.26, 0.13, 0.11], [0, 0.32, 0.19, 0.08]], (u, v) => (Sv && -v.y > -0.3 && u < 0.62 ? W : Cv && u > 0.8 && v.z < 0.2 ? '#8d97a4' : v.y > 0.6 ? B : K), { n: Sv ? 12 : 10, m: Sv ? 5 : 3 }), folded(0.112, 0.235, -0.07, [0.045, 0.17, 0.44], Sv ? '#2c5a94' : '#363b47', Sv ? '#16305a' : '#1b1d23', -0.08), Sv ? two((s) => wing(s, 0.128, 0.27, 0.0, [0.034, 0.085, 0.24], W, '#b9bfc6', -0.08)) : [], feet(0.05, 0.13, 0.02, '#3a3e44', 0.011, 0.07));
    weld(hd, skin([[0, -0.07, -0.03, 0.08], [0, 0.01, 0, 0.086], [0, 0.015, 0.06, 0.066], [0, 0.0, 0.1, 0.04]], (u, v) => (Cv && v.z < 0.15 && v.y < 0.75 ? '#8d97a4' : v.y > 0.7 ? B : K), { n: Cv ? 12 : 9 }), skin(Rv ? [[0, 0.002, 0.09, 0.041], [0, 0.0, 0.16, 0.035], [0, -0.01, 0.215, 0.023], [0, -0.03, 0.243, 0.007]] : [[0, 0.0, 0.1, Ks ? 0.028 : 0.034], [0, -0.004, Cv ? 0.145 : 0.16, Ks ? 0.02 : 0.026], [0, Ks ? -0.01 : -0.022, Cv ? 0.185 : 0.22, 0.008]], Ks ? '#f0951f' : '#4b4f57', { n: 7 }), eye(0.07, 0.028, 0.05, Ks ? 0.017 : Cv ? 0.018 : 0.014, Ks ? '#f3a52c' : Cv ? '#eef2f4' : '#c9cfd6'), two((s) => part(BEAD, INK, s * 0.079, 0.028, 0.055, 0.0085)),
      Rv ? [[0, -0.075, 0.075], [-0.03, -0.085, 0.055], [0.03, -0.085, 0.055], [-0.015, -0.11, 0.045], [0.018, -0.115, 0.04]].map(([x, y, z]) => thorn([x, y, z], [x * 1.3, y - 0.045, z - 0.004], 0.019, K)) : []);
    weld(tl, Sv ? part(small.FAN, '#24564f', 0, 0.012, -0.17, [0.11, 0.024, 0.44], [0.06, 0, 0], '#142e2c') : part(small.FAN, K, 0, 0, -0.07, [0.15, 0.022, Rv ? 0.29 : 0.24], undefined, '#15171b'));
    return { hd, tl };
  },
  // ---- the sea ----
  gull({ o, body, grp, weld }) {
    const W = '#fbfaf6', G1 = '#8e9aa6', BK = '#e6a828', Wb = '#b9c4d0', hd = grp(body, 0, 0.36, 0.22), tl = grp(body, 0, 0.24, -0.28);
    weld(body, skin([[0, 0.24, -0.27, 0.04], [0, 0.235, -0.12, 0.105], [0, 0.24, 0.05, 0.132], [0, 0.28, 0.17, 0.1], [0, 0.34, 0.21, 0.075]], W, { n: 10, bleed: Wb }), o.fly ? [] : feet(0.05, 0.15, 0.02, BK, 0.011, 0.07));
    weld(hd, skin([[0, -0.06, -0.02, 0.074], [0, 0.0, 0.0, 0.083], [0, 0.005, 0.06, 0.06]], W, { bleed: Wb }), skin([[0, 0.0, 0.09, 0.028], [0, -0.005, 0.17, 0.024], [0, -0.03, 0.225, 0.008]], BK, { n: 7 }), part(BEAD, '#d2452e', 0, -0.028, 0.188, 0.012), eye(0.066, 0.02, 0.045, 0.014));
    weld(tl, part(small.FAN, W, 0, 0, -0.07, [0.15, 0.025, 0.22], undefined, Wb));
    const wings = two((s) => {
      const w = grp(body, s * 0.1, 0.28, 0.02), i = s > 0 ? 1 : 0;
      weld(w, o.fly ? [part(small.SICKLE[i], G1, s * 0.34, 0, -0.02, [0.7, 0.026, 0.34], undefined, '#6c7884'), part(small.SICKLE[i], '#2b3036', s * 0.625, 0.002, -0.115, [0.17, 0.03, 0.17])] : [wing(s, 0.03, -0.03, -0.05, [0.055, 0.18, 0.44], G1, '#5b6570'), wing(s, 0.026, -0.05, -0.25, [0.04, 0.07, 0.24], '#2b3036')]);
      return w;
    });
    return { hd, tl, wings };
  },
  dolphin({ body, grp, weld }) {
    const T = '#4f6f8c', M = '#7c9cb6', W = '#e6eef4', tl = grp(body, 0, 0, -0.92);
    weld(body, skin([[0, 0, -0.92, 0.085], [0, 0.02, -0.56, 0.18], [0, 0.03, -0.1, 0.29], [0, 0.01, 0.34, 0.285], [0, 0.01, 0.68, 0.2], [0, -0.05, 0.86, 0.095], [0, -0.06, 1.06, 0.05]], (u, v) => (-v.y > 0.35 ? W : v.y > 0.45 ? T : M), { n: 12, wide: 0.92 }), part(small.FIN, T, 0, 0.38, -0.12, [0.06, 0.26, 0.36], undefined, '#33506b'),
      two((s) => [part(small.PETAL[s > 0 ? 1 : 0], T, s * 0.36, -0.2, 0.26, [0.38, 0.045, 0.24], [0, s * 0.5, -s * 0.55], '#33506b'), skin([[s * 0.045, -0.055, 1.05, 0.007], [s * 0.095, -0.045, 0.88, 0.007], [s * 0.17, -0.005, 0.72, 0.005]], INK, { n: 4, m: 2 })]), eye(0.175, 0.055, 0.68, 0.02));
    weld(tl, skin([[0, 0, 0.04, 0.09], [0, 0, -0.2, 0.06], [0, 0, -0.42, 0.034]], (u, v) => (v.y > 0.2 ? T : M), { n: 9 }), two((s) => part(small.SICKLE[s > 0 ? 1 : 0], T, s * 0.17, 0, -0.44, [0.36, 0.04, 0.32], undefined, '#33506b')));
    return { tl };
  },
  crab({ body, grp, weld }) {
    const C = '#dc5230', D = '#a83a1e', W = '#f0c9a8', L = [];
    weld(body, part(BALL, C, 0, 0.16, 0, [0.26, 0.1, 0.19], undefined, D), part(BALL, W, 0, 0.125, 0.012, [0.225, 0.075, 0.172]), [-0.1, 0, 0.1].map((x) => part(BEAD, D, x, 0.245 - Math.abs(x) * 0.12, -0.03 + Math.abs(x) * 0.3, [0.022, 0.012, 0.022])), two((s) => [skin([[s * 0.06, 0.2, 0.15, 0.015], [s * 0.075, 0.275, 0.17, 0.013]], D, { n: 5, m: 1 }), part(BEAD, INK, s * 0.077, 0.295, 0.172, 0.028), part(BEAD, '#fffdf4', s * 0.077 + 0.009, 0.31, 0.192, 0.009)]));
    const armsA = two((s) => { const g = grp(body, s * 0.18, 0.16, 0.14); weld(g, skin([[-s * 0.03, 0, -0.02, 0.034], [s * 0.1, 0.02, 0.03, 0.036], [s * 0.1, 0.03, 0.1, 0.03]], C, { n: 6 }), part(small.CLAW, C, s * 0.05, 0.035, 0.2, [0.16, 0.085, 0.22], [0, -s * 0.5, 0], D)); return g; });
    for (const s of [-1, 1]) for (const [z, e] of [[-0.11, -0.14], [-0.04, -0.05], [0.03, 0.04], [0.09, 0.13]]) { const g = grp(body, s * 0.2, 0.14, z); weld(g, skin([[0, 0, 0, 0.022], [s * 0.12, 0.05, e * 0.6, 0.019], [s * 0.21, -0.14, e, 0.007]], D, { n: 5, m: 2 })); L.push(g); }
    return { armsA, legs: L };
  },
  octopus({ body, grp, weld }) {
    const C = '#cc6150', D = '#96402f', W = '#f3bfa4', N = 8;
    weld(body, skin([[0, 0.12, 0.01, 0.17], [0, 0.26, 0.02, 0.19], [0, 0.42, -0.04, 0.245], [0, 0.58, -0.11, 0.2]], C, { n: 12, bleed: D }), two((s) => [part(BALL, C, s * 0.125, 0.29, 0.13, [0.07, 0.065, 0.06], undefined, D), part(BEAD, '#fbf0cf', s * 0.135, 0.3, 0.172, 0.042), part(BEAD, INK, s * 0.14, 0.3, 0.205, [0.026, 0.013, 0.013])]), [[-0.08, 0.6, 0.06], [0.09, 0.55, 0.12], [0.02, 0.68, 0.02], [0.14, 0.42, 0.16]].map(([x, y, z]) => part(BEAD, W, x, y, z, 0.022)));
    const armsA = Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.5) / N) * PI * 2, g = grp(body, Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12), k = i % 2 ? 1 : 0.86, w = i % 2 ? 1 : -1; g.rotation.y = -a;
      weld(g, skin([[-0.02, 0, 0, 0.075], [0.18 * k, -0.06, 0.03 * w, 0.056], [0.36 * k, -0.075, -0.04 * w, 0.04], [0.52 * k, -0.02, 0.03 * w, 0.028], [0.57 * k, 0.08, 0.09 * w, 0.018], [0.5 * k, 0.12, 0.12 * w, 0.009]], (u, v) => (-v.y > 0.3 ? W : C), { n: 7 })); return g;
    });
    return { armsA };
  },
  jellyfish({ body, weld }) {
    const C = '#dba4ea', D = '#a765bd', L = '#f0d3f8', N = 16, pale = { n: 5, m: 3, bleed: '#c99adb' };
    weld(body, skin([[0, 0.17, 0, 0.27], [0, 0.23, 0, 0.3], [0, 0.34, 0, 0.255], [0, 0.44, 0, 0.12]], (u, v) => (Math.abs(v.y) < 0.93 && Math.cos(Math.atan2(v.z, v.x) * 8) > 0.5 ? D : C), { n: N, round: 0.25 }), Array.from({ length: N }, (_, i) => part(BEAD, L, Math.cos(i / N * PI * 2) * 0.275, 0.135, Math.sin(i / N * PI * 2) * 0.275, [0.045, 0.04, 0.045], undefined, C)),
      [0.4, 2, 3.5, 5.1].map((a, i) => { const x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07; return skin([[x, 0.14, z, 0.045], [x + 0.05, 0, z - 0.03, 0.04], [x - 0.04, -0.16, z + 0.03, 0.032], [x + 0.04, -0.34 - i * 0.03, z, 0.012]], L, pale); }),
      Array.from({ length: 9 }, (_, i) => { const a = i / 9 * PI * 2 + 0.2, x = Math.cos(a) * 0.25, z = Math.sin(a) * 0.25, k = 0.32 + (i * 5 % 4) * 0.08; return skin([[x, 0.13, z, 0.012], [x * 1.12, 0.13 - k * 0.4, z * 0.96, 0.011], [x * 0.92, 0.13 - k * 0.8, z * 1.1, 0.009], [x * 1.05, 0.13 - k * 1.3, z, 0.005]], L, pale); }));
    return {};
  },
  lizard({ o = {}, body, grp, weld }) {      // (o.fire: the black and yellow salamander)
    const F = o.fire, C = F ? '#2a282d' : '#62a548', D = F ? '#19181c' : '#33632a', Y = F ? '#3a373d' : '#cfd98a', coat = (u, v) => (-v.y > 0.45 ? Y : v.y > 0.8 ? D : C), hd = grp(body, 0, 0.09, 0.24), tl = grp(body, 0, 0.07, -0.22);
    weld(body, skin([[0, 0.075, -0.25, 0.038], [0, 0.08, -0.12, 0.062], [0, 0.085, 0.04, 0.066], [0, 0.088, 0.16, 0.05], [0, 0.09, 0.25, 0.042]], coat, { n: 10, high: 0.8, m: 4 }), two((s) => [[0.13, 0.05], [-0.13, -0.05]].map(([z, e]) => [skin([[s * 0.04, 0.075, z, 0.024], [s * 0.115, 0.07, z + e * 0.4, 0.018], [s * 0.125, 0.012, z + e * 1.3, 0.012]], C, { n: 6, m: 2 }), [-0.6, 0, 0.6].map((a) => thorn([s * 0.12, 0.01, z + e * 1.3], [s * (0.125 + Math.cos(a) * 0.05), 0.005, z + e * 1.3 + Math.sin(a) * 0.05], 0.01, C))])), F ? [[0.026, 0.134, 0.13], [-0.03, 0.134, 0.06], [0.03, 0.137, -0.02], [-0.026, 0.134, -0.1], [0.02, 0.118, -0.18]].map(([x, y, z]) => part(BEAD, '#f4c426', x, y, z, [0.026, 0.011, 0.036], [0, x * 9, 0], '#c98f12')) : []);
    weld(hd, skin([[0, 0, -0.02, 0.043], [0, 0.006, 0.05, 0.056], [0, 0, 0.12, 0.043], [0, -0.008, 0.175, 0.02]], (u, v) => (-v.y > 0.2 ? Y : C), { n: 10, high: 0.8 }), eye(0.043, 0.022, 0.085, 0.013), F ? two((s) => part(BEAD, '#f4c426', s * 0.028, 0.044, 0.045, [0.016, 0.009, 0.026], undefined, '#c98f12')) : two((s) => skin([[s * 0.012, -0.012, 0.196, 0.004], [s * 0.042, -0.01, 0.12, 0.004]], INK, { n: 4, m: 1 })));
    weld(tl, skin([[0, 0, 0.02, 0.038], [0.02, -0.018, -0.14, 0.028], [-0.02, -0.042, -0.3, 0.018], [0.05, -0.058, -0.48, 0.006]], coat, { n: 8, m: 4 }));
    return { hd, tl };
  },
  // ---- the river and the park ----
  heron({ o = {}, body, grp, weld }) {      // (o.stork: white, with black wing tips, on red legs)
    const St = o.stork, C = St ? '#fbfaf5' : '#93a3b2', W = St ? '#fbfaf5' : '#f3f5f6', K = '#333c47', Y = St ? '#d8412c' : '#e2a22c', Wb = '#b3bfca', neck = grp(body, 0, 0.96, 0.28), hd = grp(neck, 0, 0.46, 0.1);
    weld(body, skin([[0, 0.76, -0.44, 0.03], [0, 0.81, -0.26, 0.115], [0, 0.86, -0.02, 0.17], [0, 0.92, 0.18, 0.13], [0, 0.98, 0.3, 0.065]], (u, v) => (-v.y > 0.35 ? W : C), { n: 10 }), folded(0.15, 0.87, -0.12, [0.06, 0.25, 0.62], C, St ? Wb : '#66788a', 0.2), St ? folded(0.162, 0.82, -0.24, [0.04, 0.17, 0.5], K, '#1f262e', 0.2) : folded(0.158, 0.79, -0.33, [0.04, 0.1, 0.34], K, '#1f262e', 0.2), feet(0.07, 0.76, -0.02, St ? '#cf4a34' : '#8a7a50', 0.015, 0.11));
    weld(neck, skin([[0, -0.01, -0.02, 0.068], [0, 0.1, 0.08, 0.052], [0, 0.22, 0.045, 0.042], [0, 0.34, 0.01, 0.038], [0, 0.45, 0.07, 0.04]], W, { n: 8, bleed: Wb }), St ? [] : [[0.08, 0.127], [0.15, 0.118], [0.22, 0.09], [0.29, 0.062]].map(([y, z]) => part(BEAD, K, 0, y, z, [0.01, 0.022, 0.008])));
    weld(hd, skin([[0, -0.02, -0.05, 0.04], [0, 0.008, 0.01, 0.055], [0, 0.0, 0.09, 0.03]], W, { n: 8, bleed: Wb }), skin([[0, 0, 0.1, 0.025], [0, -0.012, 0.22, 0.017], [0, -0.022, 0.36, 0.005]], Y, { n: 7, m: 2 }), St ? [] : two((s) => skin([[s * 0.036, 0.034, 0.05, 0.012], [s * 0.034, 0.036, -0.04, 0.016], [s * 0.012, -0.012, -0.19, 0.005]], K, { n: 5 })), eye(0.048, 0.012, 0.045, 0.013, St ? INK : '#e8b030'), St ? [] : two((s) => part(BEAD, INK, s * 0.056, 0.012, 0.05, 0.008)));
    return { neck, hd };
  },
  otter({ body, grp, weld }) {
    const C = '#7a5437', D = '#4a301d', W = '#e4d3ba', hd = grp(body, 0, 0.34, 0.42), tl = grp(body, 0, 0.18, -0.44);
    weld(body, skin([[0, 0.17, -0.46, 0.085], [0, 0.2, -0.27, 0.15], [0, 0.185, 0, 0.142], [0, 0.22, 0.24, 0.13], [0, 0.31, 0.38, 0.1]], (u, v) => (-v.y > 0.3 && u > 0.55 ? W : C), { n: 11 }), two((s) => [skin([[s * 0.09, 0.17, 0.24, 0.05], [s * 0.11, 0.06, 0.27, 0.036], [s * 0.115, 0.022, 0.33, 0.034]], D, { n: 7, m: 2 }), skin([[s * 0.1, 0.17, -0.25, 0.075], [s * 0.135, 0.06, -0.25, 0.045], [s * 0.14, 0.022, -0.17, 0.038]], D, { n: 7, m: 2 })]));
    weld(hd, skin([[0, -0.06, -0.06, 0.1], [0, 0.01, 0.01, 0.112], [0, 0.0, 0.1, 0.085], [0, -0.02, 0.15, 0.055]], (u, v) => (-v.y > 0.05 ? W : C), { n: 11, wide: 1.14 }), two((s) => [part(BEAD, W, s * 0.03, -0.034, 0.178, [0.04, 0.032, 0.034]), part(BALL, C, s * 0.1, 0.07, -0.01, [0.034, 0.03, 0.018], undefined, D)]), part(BEAD, INK, 0, 0.0, 0.205, [0.026, 0.018, 0.016]), eye(0.066, 0.042, 0.12, 0.016));
    weld(tl, skin([[0, 0, 0.04, 0.088], [0, -0.05, -0.14, 0.07], [0, -0.115, -0.33, 0.048], [0, -0.14, -0.52, 0.014]], D, { n: 9 }));
    return { hd, tl };
  },
  hedgehog({ body, grp, weld }) {
    const C = '#7a6250', D = '#4a3a2e', F = '#d3bd9e', hd = grp(body, 0, 0.14, 0.2);
    weld(body, part(BALL, C, 0, 0.18, 0, [0.2, 0.17, 0.25], undefined, D), part(small.SPINES, D, 0, 0.24, -0.03, [0.5, 0.34, 0.58], undefined, '#2e231a'), two((s) => [0.13, -0.12].map((z) => part(BEAD, F, s * 0.1, 0.025, z, [0.035, 0.026, 0.05]))));
    weld(hd, skin([[0, 0.02, -0.06, 0.125], [0, 0.0, 0.04, 0.092], [0, -0.02, 0.13, 0.045], [0, -0.005, 0.18, 0.022]], F, { n: 10, bleed: '#a68d6c' }), part(BEAD, INK, 0, 0.004, 0.205, 0.024), eye(0.058, 0.035, 0.09, 0.016), two((s) => part(BALL, F, s * 0.085, 0.085, 0.02, [0.032, 0.036, 0.016], undefined, '#a68d6c')));
    return { hd };
  },
  sparrow({ o = {}, body, grp, weld }) {      // (o.tit: the great tit, black cap and yellow breast; o.zeba: the chaffinch, blue cap and rusty breast)
    const T = o.tit, Z = o.zeba, C = T ? '#7d9a52' : Z ? '#8a5638' : '#9c6c40', D = T ? '#54708c' : Z ? '#33302f' : '#5e4228', W = T ? '#f3d24a' : Z ? '#d98a62' : '#efe4d0', K = T ? INK : Z ? '#6d8cac' : D, Ck = T ? '#fbf8ef' : W, hd = grp(body, 0, 0.22, 0.1);
    weld(body, skin([[0, 0.125, -0.16, 0.02], [0, 0.13, -0.08, 0.062], [0, 0.14, 0.02, 0.086], [0, 0.17, 0.09, 0.07]], (u, v) => (T && v.z > 0.5 && Math.abs(v.x) < 0.3 ? INK : -v.y > 0.1 || (T && u > 0.6 && v.z > 0.1) ? W : C), { n: 10 }), folded(0.074, 0.15, -0.045, [0.035, 0.115, 0.25], T || Z ? D : C, T ? '#36495c' : Z ? INK : D, 0.05), folded(0.09, 0.16, -0.0, [0.012, Z ? 0.034 : 0.024, 0.1], Z ? '#fbf8ef' : Ck, Z ? '#b9bfc6' : C, 0.05), part(small.FAN, D, 0, 0.13, -0.21, [0.075, 0.016, 0.15], [0.12, 0, 0]), feet(0.035, 0.07, 0.02, '#a07a5a', 0.007, 0.042));
    weld(hd, skin([[0, -0.04, -0.03, 0.058], [0, 0.0, 0, 0.064], [0, 0.0, 0.04, 0.05]], (u, v) => (v.y > 0.35 ? K : Math.abs(v.x) > 0.55 ? Ck : T ? INK : C), { n: 10 }), Z ? [] : part(BALL, INK, 0, -0.035, 0.05, [0.03, 0.028, 0.028]), part(CONE, Z ? '#8f9aa8' : '#4c4238', 0, -0.004, 0.105, [0.02, 0.05, 0.02], [PI / 2, 0, 0]), eye(0.05, 0.014, 0.038, 0.011));
    return { hd };
  },
  ladybug({ body, weld }) {
    const R = '#dc2f27', K = '#25262c', A = 0.3, H = 0.25, B = 0.35, Y = 0.075, up = new THREE.Vector3(0, 1, 0);
    // a spot lies on the shell, turned the way the shell is there
    const spot = (x, z, r) => { const y = H * Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (z / B) ** 2)), v = new THREE.Vector3(x / A ** 2, y / H ** 2, z / B ** 2).normalize(); return { geo: BALL, col: K, m: new THREE.Matrix4().compose(new THREE.Vector3(x, Y + y, z), new THREE.Quaternion().setFromUnitVectors(up, v), new THREE.Vector3(r, r * 0.22, r)) }; };
    weld(body, part(BALL, K, 0, 0.08, 0.01, [0.28, 0.06, 0.33]), part(DOME, R, 0, Y, 0, [A, H, B], undefined, '#9e1c18'), two((s) => [spot(s * 0.14, 0.13, 0.055), spot(s * 0.19, -0.04, 0.052), spot(s * 0.1, -0.19, 0.052)]), spot(0, 0.245, 0.06),
      skin([0.2, 0.1, 0, -0.1, -0.2, -0.3].map((z) => [0, Y + H * Math.sqrt(1 - (z / B) ** 2) - 0.002, z, 0.008]), K, { n: 5, m: 2 }), part(BALL, K, 0, 0.115, 0.34, [0.15, 0.1, 0.1]), two((s) => [part(BEAD, '#fbf6ea', s * 0.085, 0.145, 0.4, [0.035, 0.03, 0.028]), part(BEAD, INK, s * 0.085, 0.148, 0.424, 0.013), skin([[s * 0.05, 0.19, 0.39, 0.009], [s * 0.1, 0.27, 0.45, 0.007]], K, { n: 4, m: 1 }), part(BEAD, K, s * 0.105, 0.278, 0.455, 0.016),
        [0.2, 0, -0.2].map((z) => skin([[s * 0.2, 0.07, z, 0.017], [s * 0.34, 0.075, z * 1.2, 0.014], [s * 0.39, 0.01, z * 1.4, 0.008]], K, { n: 5, m: 1 }))]));
    return {};
  },
  goose({ o = {}, body, grp, weld }) {      // (o.wild: the grey one of the marshes)
    const V = o.wild, W = V ? '#a29282' : '#fbf9f3', S = V ? '#5f5348' : '#b4b6bd', B = V ? '#e58a4a' : '#ea8f2a', neck = grp(body, 0, 0.48, 0.26), hd = grp(neck, 0, 0.36, 0.08), pale = { bleed: S };
    weld(body, skin([[0, 0.47, -0.45, 0.025], [0, 0.4, -0.28, 0.13], [0, 0.36, -0.04, 0.2], [0, 0.39, 0.18, 0.165], [0, 0.48, 0.29, 0.085]], V ? (u, v) => (u < 0.2 || -v.y > 0.72 ? '#efe9dc' : W) : W, { n: 11, ...(V ? {} : pale) }), folded(0.175, 0.42, -0.1, [0.07, 0.25, 0.56], V ? '#7d6e60' : W, V ? '#46392f' : '#8f97a6', 0.1), folded(0.198, 0.4, -0.24, [0.03, 0.1, 0.32], V ? '#574a40' : '#dfe2e6', V ? '#352b25' : '#8f97a6', 0.1), two((s) => skin([[s * 0.09, 0.22, 0, 0.03], [s * 0.095, 0.1, -0.01, 0.02], [s * 0.095, 0.02, 0.01, 0.02]], B, { n: 6, m: 1 })), web(0.095, 0.01, 0.15, B));
    weld(neck, skin([[0, -0.05, -0.02, 0.092], [0, 0.08, 0.055, 0.058], [0, 0.22, 0.05, 0.047], [0, 0.36, 0.07, 0.052]], V ? '#8f7f70' : W, pale));
    weld(hd, skin([[0, -0.02, -0.03, 0.056], [0, 0.01, 0.02, 0.066], [0, 0.0, 0.07, 0.046]], V ? '#8f7f70' : W, pale), skin([[0, 0.002, 0.08, 0.038], [0, -0.01, 0.14, 0.03], [0, -0.016, 0.19, 0.018]], B, { n: 8, wide: 1.2 }), eye(0.054, 0.024, 0.045, 0.012));
    return { neck, hd };
  },
  // ---- the park and the lake ----
  woodpecker({ body, grp, weld }) {
    const K = '#262a30', W = '#f4f2ec', R = '#d9342c', hd = grp(body, 0, 0.24, 0.02);
    weld(body, skin([[0, -0.24, -0.01, 0.045], [0, -0.11, -0.02, 0.1], [0, 0.05, -0.01, 0.115], [0, 0.18, 0.01, 0.085]], (u, v) => (v.z > 0.1 ? (u < 0.3 ? R : W) : K), { n: 11 }), two((s) => [wing(s, 0.085, -0.05, -0.045, [0.055, 0.17, 0.4], K, '#14161a', -PI / 2 - 0.06), part(BALL, W, s * 0.112, 0.03, -0.055, [0.012, 0.075, 0.035], [-0.1, 0, 0]), [-0.08, -0.13, -0.18].map((y) => part(BEAD, W, s * 0.11, y, -0.075, [0.008, 0.009, 0.03]))]), part(small.FAN, K, 0, -0.31, 0.035, [0.1, 0.022, 0.2], [-PI / 2 - 0.3, 0, 0]),
      two((s) => skin([[s * 0.05, -0.08, 0.06, 0.016], [s * 0.055, -0.07, 0.13, 0.012], [s * 0.055, -0.03, 0.16, 0.007]], '#6d6a66', { n: 5, m: 1 })));
    weld(hd, skin([[0, -0.07, -0.01, 0.07], [0, 0.0, -0.005, 0.082], [0, 0.01, 0.06, 0.058]], (u, v) => (Math.abs(v.x) > 0.62 && v.y < 0.4 ? W : K), { n: 12 }), part(BALL, R, 0, 0.045, -0.035, [0.064, 0.05, 0.058], [0.4, 0, 0], '#a01e18'), part(CONE, '#5a6068', 0, 0.0, 0.165, [0.02, 0.15, 0.02], [PI / 2, 0, 0]), eye(0.07, 0.02, 0.045, 0.013));
    return { hd };
  },
  mole({ root, body, grp, weld }) {
    const K = '#3b3743', E = '#7a5a3c', Eb = '#523920', P = '#eba3ae', hd = grp(body, 0, 0.44, 0.06);
    weld(root, part(DOME, E, 0, -0.02, 0, [0.42, 0.3, 0.42], undefined, Eb), [[0.2, 0.24, 0.16, 0.1], [-0.24, 0.2, 0.1, 0.12], [0.05, 0.22, -0.24, 0.13], [-0.13, 0.12, 0.33, 0.1], [0.32, 0.08, 0.05, 0.11], [0.2, 0.07, 0.35, 0.09], [-0.36, 0.07, 0.17, 0.08]].map(([x, y, z, r]) => part(BEAD, E, x, y, z, [r, r * 0.8, r], [r * 9, x * 5, 0], Eb)));
    weld(body, skin([[0, 0.16, -0.01, 0.15], [0, 0.31, 0, 0.17], [0, 0.44, 0.03, 0.125]], K, { n: 11, bleed: '#1c1a24' }), two((s) => [part(BALL, P, s * 0.19, 0.33, 0.12, [0.07, 0.026, 0.06], [0.2, s * 0.4, -s * 0.2]), [-0.5, -0.17, 0.17, 0.5].map((a) => part(CONE, '#fbeee6', s * 0.205 + Math.sin(a + s * 0.35) * 0.085, 0.335, 0.12 + Math.cos(a + s * 0.35) * 0.08, [0.013, 0.05, 0.013], [PI / 2, a + s * 0.35, 0]))]));
    weld(hd, skin([[0, -0.03, -0.05, 0.11], [0, 0.0, 0.03, 0.112], [0, -0.012, 0.12, 0.062], [0, -0.006, 0.17, 0.034]], K, { n: 11, bleed: '#1c1a24' }), part(BEAD, P, 0, -0.002, 0.205, 0.034), eye(0.066, 0.045, 0.1, 0.013, '#0d0c10'));
    return { hd };
  },
  snail({ body, weld }) {
    weld(body, part(small.SLUG, '#e0cb9e', 0, 0.16, 0.08, [0.26, 0.32, 0.66], undefined, '#ab9058'), part(small.SHELL, '#c07a40', 0, 0.26, -0.07, [0.22, 0.4, 0.42], undefined, '#7a4520'), two((s) => part(BEAD, INK, s * 0.075, 0.307, 0.388, 0.019)));
    return {};
  },
  firefly({ body, grp, weld }) {
    const glow = [], wings = [];
    for (let i = 0; i < 5; i++) {
      const g = grp(body, (i - 2) * 0.38, 0.4 + (i % 3) * 0.24, Math.sin(i * 1.9) * 0.35); glow.push(g);
      weld(g, skin([[0, 0, 0.02, 0.036], [0, 0.004, 0.08, 0.04], [0, 0.0, 0.125, 0.026]], '#4a4238', { n: 7 }), part(BEAD, '#d8703a', 0, 0.02, 0.08, [0.034, 0.028, 0.03]), part(BALL, '#ffe45e', 0, -0.008, -0.045, [0.062, 0.058, 0.08], undefined, '#f2b81e'), eye(0.024, 0.012, 0.14, 0.01));
      for (const s of [-1, 1]) { const w = grp(g, s * 0.02, 0.035, 0.05); weld(w, part(small.PETAL[s > 0 ? 1 : 0], '#f1f3ea', s * 0.075, 0.02, -0.01, [0.15, 0.01, 0.075], [0, s * 0.5, s * 0.35], '#b9c7c9')); wings.push(w); }
    }
    return { glow, wings };
  },
  dragonfly({ body, grp, weld }) {
    const C = '#1f9fb8', D = '#0f6277', wings = [];
    weld(body, part(BALL, C, 0, 0.2, 0.05, [0.055, 0.062, 0.1], undefined, D), skin([[0, 0.2, -0.04, 0.036], [0, 0.195, -0.24, 0.02], [0, 0.18, -0.48, 0.019], [0, 0.17, -0.62, 0.026]], (u) => (Math.round(u * 15) % 3 ? C : INK), { n: 7, m: 5 }), part(BALL, C, 0, 0.205, 0.17, [0.045, 0.045, 0.04]), two((s) => [part(BALL, '#2f7d4a', s * 0.038, 0.225, 0.185, 0.043, undefined, '#1c4f2e'), part(BEAD, '#fffdf4', s * 0.038 + 0.012, 0.25, 0.212, 0.009), [0.1, 0.05, 0].map((z) => skin([[s * 0.03, 0.17, z, 0.007], [s * 0.09, 0.13, z + 0.03, 0.005], [s * 0.07, 0.07, z + 0.05, 0.003]], INK, { n: 4, m: 1 }))]));
    for (const [z, len, turn] of [[0.08, 0.5, 0.12], [0.0, 0.46, -0.16]]) for (const s of [-1, 1]) {
      const w = grp(body, s * 0.03, 0.245, z), side = small.PETAL[s > 0 ? 1 : 0];
      weld(w, part(side, '#bfe6f0', s * len * 0.5, 0, 0, [len, 0.012, 0.15], [0, s * turn, 0], '#4a9fbd'), part(BEAD, D, s * len * 0.86, 0.006, -s * Math.sin(s * turn) * len * 0.86 + 0.02, [0.032, 0.008, 0.012], [0, s * turn, 0])); wings.push(w);
    }
    return { wings };
  },
  // ---- the meadow ----
  horse(b) {      // (o.coat, o.low, o.mane: a horse of another colour; o.plain: no blaze on its face; o.foal: small, on long legs, its mane still short)
    const o = b.o || {}, C = o.coat || '#96623a', L = o.low || '#7a4d2c', K = o.mane || '#33271f', F = o.foal;
    const r = grazer(b, { k: F ? 0.7 : 1, col: C, mane: K, tuft: F ? 0.6 : 1, hoof: o.coat ? '#3a2d25' : K, sock: o.sock ?? 0.74, leg: F ? 0.066 : 0.074, ears: F ? 1.2 : 1, spread: 0.12, coat: (u, v) => (-v.y > 0.7 ? L : C), face: (u, v) => (u > 0.8 ? (o.coat ? L : '#5a3c2a') : !o.plain && v.y > 0.72 && u > 0.2 ? '#f3e8d4' : C), tail: (k) => skin([[0, 0.02, 0.04, 0.05], [0, -0.04, -0.09, 0.065], [0, -0.3, -0.17, 0.095], [0, -0.62, -0.16, 0.085], [0, -0.84, -0.13, 0.02]].map((p) => p.map((v) => v * k * (F ? 0.62 : 1))), K, { n: 8, wide: 0.7 }) });
    if (F) { r.trunk.scale.set(0.8, 0.8, 0.8); r.trunk.position.y = 0.17; for (const l of r.legs) { l.position.z *= 0.8; l.position.x *= 0.86; } r.neck.position.z *= 0.84; r.neck.scale.setScalar(0.92); r.tail.position.z *= 0.84; }
    return r;
  },
  deer(b) {
    const C = '#a2683e', W = '#eee2ca';
    return grazer(b, { k: 0.86, col: C, hoof: '#3f3028', sock: 0.86, leg: 0.06, ears: 1.15, spread: 0.9, horns: antlers('#8a6a48', 1.05).flat(3), coat: (u, v) => (u < 0.06 || -v.y > 0.72 ? W : C), face: (u, v) => (u > 0.85 ? '#4a3426' : -v.y > 0.5 ? W : C), tail: (k) => skin([[0, 0, 0.02, 0.05 * k], [0, -0.03, -0.07, 0.06 * k], [0, -0.14, -0.1, 0.03 * k]], W, { n: 7 }) });
  },
  sheep({ o = {}, root, grp, weld }) {      // (o.lamb: a white one, with a pale face)
    const W = o.lamb ? '#fdfaf1' : '#f6f2e7', S = '#bfb7a2', D = o.lamb ? '#ead9c2' : '#443c36', neck = grp(root, 0, 0.74, 0.4);
    // the fleece: curls in a spiral over the whole back, so that its outline is wavy
    const curls = Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) / 26 * 1.72, a = i * 2.39996, r = Math.sqrt(1 - y * y); return part(BEAD, W, Math.cos(a) * r * 0.24, 0.68 + y * 0.22, Math.sin(a) * r * 0.38 - 0.02, [0.13, 0.115, 0.13], [i, i * 2, 0], S); });
    weld(root, part(BALL, W, 0, 0.67, -0.02, [0.29, 0.25, 0.42], undefined, S), curls, part(BEAD, W, 0, 0.72, -0.46, [0.06, 0.1, 0.05], undefined, S));
    weld(neck, skin([[0, -0.02, -0.12, 0.13], [0, 0.03, 0.0, 0.12]], W, { n: 8, bleed: S }), skin([[0, 0.07, 0.03, 0.095], [0, 0.06, 0.13, 0.095], [0, -0.01, 0.25, 0.062]], D, { n: 9, wide: 0.92 }), part(BALL, W, 0, 0.16, 0.05, [0.1, 0.06, 0.09], undefined, S), two((s) => part(BALL, D, s * 0.14, 0.09, 0.05, [0.07, 0.026, 0.036], [0, 0, -s * 0.35])), two((s) => [part(BEAD, '#fbf6ea', s * 0.074, 0.085, 0.145, 0.021), part(BEAD, INK, s * 0.084, 0.085, 0.157, 0.012)]));
    return { neck, legs: legs({ grp, weld }, { x: 0.13, y: 0.46, front: 0.24, back: 0.26, r: 0.05, foot: 0.045, toe: 0.7, col: D, at: root, thigh: 1.4 }) };
  },
  // ---- the town ----
  pigeon({ o, root, grp, weld }) {
    const D = '#5f6b78', hd = grp(root, 0, 0.2, 0.09), col = o.col, rest = grp(root, 0, 0, 0);
    weld(root, skin([[0, 0.1, -0.14, 0.02], [0, 0.1, -0.07, 0.055], [0, 0.11, 0.02, 0.075], [0, 0.15, 0.08, 0.056], [0, 0.19, 0.09, 0.04]], (u) => (u > 0.72 ? '#5b8f7d' : u > 0.6 ? '#8a6f96' : col), { n: 9 }), part(small.FAN, D, 0, 0.095, -0.17, [0.085, 0.014, 0.13]), feet(0.03, 0.05, 0.02, '#c9605a', 0.006, 0.035));
    weld(rest, folded(0.066, 0.115, -0.03, [0.028, 0.09, 0.23], col, D), two((s) => [-0.045, -0.085].map((z) => part(BEAD, '#3d4650', s * 0.079, 0.108, z, [0.006, 0.026, 0.009], [0.4, 0, 0]))));      // (its folded wings: gone when it flies)
    weld(hd, skin([[0, -0.03, -0.01, 0.036], [0, 0.0, 0.0, 0.042], [0, 0.0, 0.025, 0.032]], '#7d8d99', { n: 8, bleed: D }), part(CONE, '#4d4a48', 0, -0.004, 0.066, [0.01, 0.036, 0.01], [PI / 2 + 0.2, 0, 0]), part(BEAD, '#f4f0e6', 0, 0.006, 0.05, [0.012, 0.008, 0.01]), eye(0.034, 0.008, 0.018, 0.008, '#c8552e'));
    const wings = two((s) => { const w = grp(root, s * 0.045, 0.14, 0); weld(w, part(small.SICKLE[s > 0 ? 1 : 0], col, s * 0.13, 0, -0.01, [0.27, 0.012, 0.15], undefined, D)); w.visible = false; return w; });
    return { hd, wings, rest };
  },
  duck({ o, root, grp, weld }) {
    const drake = o.drake, C = drake ? '#a8a196' : '#97795a', H = drake ? '#2b7a55' : '#82664a', D = drake ? '#5a4e42' : '#5f4a35', B = drake ? '#e8b23a' : '#d08a3c', neck = grp(root, 0, 0.22, 0.18);
    weld(root, skin([[0, 0.25, -0.28, 0.02], [0, 0.17, -0.18, 0.09], [0, 0.12, -0.02, 0.142], [0, 0.13, 0.12, 0.118], [0, 0.2, 0.2, 0.07]], (u, v) => (drake && u > 0.68 ? '#6e4a34' : u < 0.12 ? D : C), { n: 11 }), folded(0.125, 0.17, -0.05, [0.045, 0.15, 0.36], drake ? '#8b8378' : '#7b5f45', D, 0.12), folded(0.143, 0.155, -0.11, [0.014, 0.045, 0.12], '#3f64a8', '#2b4676', 0.12), drake ? skin([[0, 0.24, -0.25, 0.014], [0, 0.3, -0.27, 0.012], [0, 0.315, -0.23, 0.006]], '#26282c', { n: 5 }) : []);
    weld(neck, skin([[0, -0.04, 0, 0.066], [0, 0.03, 0.01, 0.056], [0, 0.09, 0.02, 0.078], [0, 0.095, 0.06, 0.062]], (u) => (drake && u > 0.12 && u < 0.3 ? '#f8f4ea' : drake && u <= 0.12 ? '#6e4a34' : H), { n: 10, m: 4 }), skin([[0, 0.085, 0.09, 0.034], [0, 0.07, 0.14, 0.03], [0, 0.066, 0.19, 0.026]], B, { n: 8, wide: 1.35, high: 0.6 }), eye(0.062, 0.112, 0.05, 0.012));
    return { neck };
  },
  squirrel({ o = {}, root, grp, weld }) {      // (o.puh: the dormouse, grey, with round ears)
    const Pu = o.puh, C = Pu ? '#a3978c' : '#b85a28', D = Pu ? '#6e6259' : '#7e3a16', W = '#f6ead6', hd = grp(root, 0, 0.24, 0.12), tl = grp(root, 0, 0.1, -0.12);
    weld(root, skin([[0, 0.07, -0.09, 0.07], [0, 0.11, -0.03, 0.098], [0, 0.17, 0.05, 0.078], [0, 0.22, 0.1, 0.05]], (u, v) => (v.z > 0.45 || (-v.y > 0.35 && v.z > 0) ? W : C), { n: 10 }), two((s) => [part(BALL, C, s * 0.065, 0.075, -0.03, [0.042, 0.07, 0.08], [0.3, 0, 0], D), skin([[s * 0.065, 0.018, -0.05, 0.018], [s * 0.07, 0.016, 0.06, 0.017]], D, { n: 6, m: 1 }), skin([[s * 0.05, 0.19, 0.08, 0.026], [s * 0.052, 0.14, 0.13, 0.017], [s * 0.02, 0.165, 0.17, 0.014]], C, { n: 6 })]), part(BALL, '#7a5230', 0, 0.17, 0.185, [0.026, 0.024, 0.026], undefined, '#4c3018'), part(BALL, '#b08a5a', 0, 0.185, 0.185, [0.028, 0.013, 0.028]));
    weld(hd, skin([[0, -0.02, -0.03, 0.058], [0, 0.005, 0.01, 0.066], [0, -0.005, 0.06, 0.044], [0, -0.014, 0.085, 0.026]], (u, v) => (-v.y > 0.35 ? W : C), { n: 10 }), part(BEAD, INK, 0, -0.004, 0.11, 0.011), eye(0.047, 0.016, 0.045, Pu ? 0.018 : 0.014), Pu ? two((s) => [part(BALL, C, s * 0.045, 0.062, -0.012, [0.03, 0.032, 0.012], [0, 0, -s * 0.3], D), part(BEAD, '#e6bfb2', s * 0.045, 0.062, -0.002, [0.02, 0.022, 0.008], [0, 0, -s * 0.3])]) : ear(0.042, 0.075, -0.015, 0.02, 0.085, 0.15, D, null));
    weld(tl, skin([[0, 0, 0, 0.04], [0, 0.07, -0.08, 0.065], [0, 0.2, -0.11, 0.085], [0, 0.32, -0.05, 0.08], [0, 0.35, 0.05, 0.05]], (u, v) => (v.z < -0.3 ? D : C), { n: 10 }));
    return { hd, tl };
  },
  // a cat or a kitten: striped, a pale chin and chest. (people.js turns the cat of Mostar so that it faces along its wall)
  cat({ o = {}, body, hd, tl, legs: L, weld }) {
    const C = '#e6a050', D = '#bd6a26', W = '#fbf0de', at = (u) => Math.round(u * 16) % 3 === 0;
    weld(body, skin([[0, 0.34, -0.36, 0.11], [0, 0.37, -0.18, 0.165], [0, 0.36, 0.06, 0.16], [0, 0.4, 0.27, 0.13], [0, 0.48, 0.34, 0.1]], (u, v) => (-v.y > 0.55 || (u > 0.8 && v.z > 0.4) ? W : at(u) && v.y > -0.3 ? D : C), { n: 11, m: 4, wide: 0.92 }));
    weld(hd, skin([[0, -0.02, -0.1, 0.11], [0, 0.01, -0.02, 0.165], [0, -0.005, 0.08, 0.145], [0, -0.03, 0.14, 0.08]], (u, v) => (-v.y > 0.45 ? W : v.y > 0.6 && Math.abs(v.x) < 0.3 ? D : C), { n: 12, wide: 1.1 }), two((s) => [part(BALL, W, s * 0.036, -0.048, 0.18, [0.05, 0.038, 0.04]), part(CONE, C, s * 0.11, 0.17, -0.01, [0.062, 0.15, 0.036], [-0.05, 0, -s * 0.28], D), part(CONE, '#efb9a6', s * 0.11, 0.16, 0.008, [0.038, 0.105, 0.03], [-0.05, 0, -s * 0.28]), part(BEAD, '#9dbb45', s * 0.074, 0.03, 0.16, [0.036, 0.034, 0.018], [0, s * 0.35, 0], '#6f8a2c'), part(BEAD, INK, s * 0.079, 0.03, 0.172, [0.013, 0.027, 0.009], [0, s * 0.35, 0]), part(GLINT, '#fffdf4', s * 0.076 + 0.006, 0.043, 0.18, 0.007)]), part(BEAD, '#d97f74', 0, -0.018, 0.216, [0.018, 0.013, 0.012]));
    weld(tl, skin([[0, 0, 0.02, 0.05], [0, 0.18, -0.03, 0.047], [0, 0.38, -0.04, 0.045], [0, 0.54, 0.03, 0.042], [0, 0.6, 0.1, 0.03]], (u) => (at(u) || u > 0.9 ? D : C), { n: 8, m: 4 }));
    L.forEach((g, i) => weld(g, skin([[0, 0.05, 0, i < 2 ? 0.066 : 0.085], [0, -0.08, 0, 0.052], [0, -0.17, 0, 0.041], [0, -0.198, 0.012, 0.043], [0, -0.203, 0.05, 0.036]], (u) => (u > 0.72 ? W : at(u) ? D : C), { n: 8 })));
    return {};
  },
  // the dog on the leash: hanging ears, a pale muzzle and chest; its jaw opens to bark
  dog({ body, hd, jaw, tl, legs: L, weld }) {
    const C = '#bd8850', D = '#7c5228', W = '#f7ecd8';
    weld(body, skin([[0, 0.42, -0.34, 0.1], [0, 0.43, -0.2, 0.145], [0, 0.42, 0.02, 0.14], [0, 0.42, 0.2, 0.165], [0, 0.52, 0.34, 0.11]], (u, v) => (-v.y > 0.5 || (u > 0.78 && v.z > 0.35) ? W : v.y > 0.75 ? '#9a6a38' : C), { n: 11, wide: 0.9 }), skin([[-0.09, 0.53, 0.33, 0.02], [0, 0.49, 0.43, 0.02], [0.09, 0.53, 0.33, 0.02]], '#c0392b', { n: 5 }));
    weld(hd, skin([[0, -0.07, -0.07, 0.1], [0, 0.02, -0.01, 0.13], [0, 0.02, 0.08, 0.115], [0, -0.02, 0.17, 0.068], [0, -0.022, 0.235, 0.056]], (u, v) => (u > 0.66 || (v.y > 0.7 && Math.abs(v.x) < 0.25 && u > 0.35) ? W : C), { n: 11 }), part(BEAD, INK, 0, 0.012, 0.285, [0.032, 0.025, 0.022]), eye(0.066, 0.058, 0.128, 0.018), two((s) => skin([[s * 0.09, 0.09, -0.02, 0.035], [s * 0.145, 0.05, -0.01, 0.052], [s * 0.155, -0.07, 0.01, 0.042]], D, { n: 7, wide: 0.5 })));
    weld(jaw, skin([[0, 0.0, 0.0, 0.05], [0, -0.012, 0.08, 0.044], [0, -0.008, 0.14, 0.034]], '#e8d3b4', { n: 8, high: 0.5, bleed: '#c9a882' }), part(BEAD, '#d9756c', 0, 0.018, 0.08, [0.028, 0.008, 0.055]));
    weld(tl, skin([[0, 0, 0, 0.042], [0, 0.14, -0.01, 0.045], [0, 0.28, 0.04, 0.036], [0, 0.36, 0.11, 0.014]], (u) => (u > 0.72 ? W : C), { n: 8 }));
    L.forEach((g, i) => weld(g, skin([[0, 0.06, 0, i < 2 ? 0.07 : 0.09], [0, -0.1, i < 2 ? 0 : 0.012, 0.05], [0, -0.2, i < 2 ? 0 : -0.02, 0.038], [0, -0.262, 0, 0.042], [0, -0.268, 0.05, 0.036]], (u) => (u > 0.6 ? W : C), { n: 8 })));
    return {};
  },
  // a trout, as it leaps
  fish({ root, weld }) {
    const T = '#6f8f86', M = '#b3c6c8', P = '#dba598';
    weld(root, skin([[0, 0, -0.27, 0.022], [0, 0.0, -0.16, 0.058], [0, 0, 0.0, 0.1], [0, 0, 0.14, 0.088], [0, -0.006, 0.23, 0.035]], (u, v) => (v.y > 0.5 ? T : -v.y > 0.55 ? '#f1ece0' : Math.abs(v.y) < 0.12 ? P : M), { n: 14, wide: 0.55, m: 4 }), part(small.FISHTAIL, T, 0, 0, -0.33, [0.02, 0.2, 0.16], undefined, '#47635c'), part(small.FIN, T, 0, 0.107, -0.01, [0.015, 0.062, 0.15], undefined, '#47635c'), part(small.FIN, T, 0, 0.056, -0.19, [0.012, 0.03, 0.045], undefined, '#47635c'), part(small.FIN, T, 0, -0.085, -0.12, [0.015, 0.06, 0.08], [PI, 0, 0], '#47635c'), two((s) => part(small.PETAL[s > 0 ? 1 : 0], T, s * 0.062, -0.062, 0.085, [0.075, 0.01, 0.045], [0, s * 1.05, -s * 0.75])), eye(0.036, 0.022, 0.19, 0.014),
      [[0.05, 0.05], [0.06, -0.02], [0.045, -0.09], [0.07, 0.01], [0.055, 0.1]].flatMap(([y, z]) => two((s) => part(BEAD, '#43544f', s * 0.047 * Math.sqrt(1 - (y / 0.105) ** 2), y, z, 0.008))));
    return {};
  },
};
