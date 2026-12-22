// Small painted things that fly for a moment and are gone: drops, sparkles, rings on the water, splats, puffs of dust,
// feathers. One pool made once and drawn in one call, the furthest first. Each has a kind, a place, a speed and a life; its
// shader draws the shape (src/brushes.js).
import * as THREE from 'three';
import { brushMat, send, glsl } from './brushes.js';
import S from './settings.js';

export const WATER = new THREE.Color('#fbf7ec');      // (water is bare paper: a river only has a colour once its word is learned)
export const DROP = 0, STAR = 1, RING = 2, SPLAT = 3, PUFF = 4, FEATHER = 5;
const N = 320, FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'fall', 'px', 'pz', 'drag', 'size', 'to', 'rot', 'spin', 'age', 'life', 'r', 'g', 'b', 'a', 'nx', 'ny', 'nz', 'seed', 'tall', 'pace', 'ink', 'floor', 'kind', 'scene', 'wet', 'once'];

const VERT = /* glsl */`
attribute vec3 iPos, iX, iY; attribute vec4 iCol, iK; attribute float iTall; varying vec2 vP; varying vec4 vC, vK; varying float vT;
void main(){
  vP = position.xy * vec2(1.0, iTall); vC = iCol; vK = iK; vT = iTall;      // (vP: in sizes of the thing, longer along its own y)
  float near = -(viewMatrix * vec4(iPos, 1.0)).z, flat_ = step(1.5, iK.x) * step(iK.x, 3.5), k = mix(smoothstep(0.35, 1.3, near), 1.0, flat_);      // (what comes too close to the eye shrinks away)
  vec4 v = viewMatrix * vec4(iPos + (iX * position.x + iY * position.y * iTall) * k, 1.0); gl_Position = projectionMatrix * v;
  vec4 n = projectionMatrix * vec4(v.xy, min(v.z + mix(0.04 + length(iX) * 0.6, 0.03 + 0.002 * near, flat_), v.z * 0.6), 1.0); gl_Position.z = n.z / n.w * gl_Position.w;      // (its place in the depth: a touch nearer than it is)
}`;
const FRAG = /* glsl */`
varying vec2 vP; varying vec4 vC, vK; varying float vT;      // vK: kind, how much of its life is over, seed, how strong its pen line is
const vec3 WHITE = vec3(1.0, 0.985, 0.93), SKY = ${glsl('#6fa0ff')}, NIGHT = ${glsl(S.bird.blueDark)};
void main(){
  C = vec4(0.0); float k = vK.x, u = vK.y, seed = vK.z, ink = vK.w * uLine, r = length(vP); vec2 dir = vP / max(r, 1e-4);
  if (k < 0.5) {            // a drop, its round end first, its tail bent a little
    float top = vT - 0.72, t = clamp((top - vP.y) / (top + vT * 0.94), 0.0, 1.0), x = vP.x + (seed - 0.5) * 0.5 * t * t;
    float d = vP.y > top ? length(vec2(x, vP.y - top)) - 0.62 : max(abs(x) - 0.62 * pow(1.0 - t, 0.8) * (1.0 - 0.35 * sin(t * 3.1416)), -0.94 * vT - vP.y);
    lay(vC.rgb, fill(d)); lay(vC.rgb * vec3(0.7, 0.71, 0.76), fill(d) * fill(0.1 - x - 0.3 * (vP.y - top)) * 0.75);
    lay(WHITE, fill(length((vec2(x, vP.y - top) - vec2(-0.24, 0.14)) * vec2(1.0, 0.7)) - 0.14)); lay(uInk, pen(d, ink));
  } else if (k < 1.5) {     // a sparkle
    float d = star(vP, 0.2), big = smoothstep(4.5, 7.5, 1.0 / px(vP.x)); lay(mix(vC.rgb * vec3(0.95, 0.66, 0.3), vC.rgb, big), fill(d)); lay(uInk, pen(d, ink * 0.8) * big);
  } else if (k < 2.5) {     // a ring spreading on the water: two pen lines, the paper left bare beside them, breaking up as they go
    float n = texture2D(uNoise, dir * 0.075 + seed).g, m = texture2D(uNoise, dir * 0.17 + seed * 2.0).b, p1 = px(r), d = r - 0.88 - (n - 0.5) * 0.06, whole = smoothstep(u * 0.8 - 0.1, u * 0.8 + 0.05, m), w = min(0.05, 2.6 * p1) * (1.0 - 0.6 * u);
    lay(vC.rgb, fill(abs(d + w * 1.2) - w) * 0.9 * whole); lay(uInk, pen(d, ink) * whole);
    float d2 = r - 0.52 - (n - 0.5) * 0.05; lay(uInk, pen(d2, ink * 0.7) * smoothstep(0.42, 0.55, m) * (1.0 - smoothstep(0.25, 0.7, u)) * 0.75);
  } else if (k < 3.5) {     // a splat, flat on what it fell on
    float d = r - 0.6 - (texture2D(uNoise, dir * 0.1 + seed).b - 0.5) * 0.55; lay(vC.rgb, fill(d) * 0.92); lay(uInk, pen(d, ink));
  } else if (k < 4.5) {     // a puff of dust: a pale little cloud with a curl of ink in it, its outline coming apart
    float a = atan(vP.y, vP.x), d = r - 0.6 - 0.16 * abs(sin(a * 1.5 + seed * 9.0)) - 0.1 * abs(sin(a * 2.5 + seed * 23.0)) - (texture2D(uNoise, dir * 0.08 + seed).g - 0.5) * 0.14;
    lay(vC.rgb, fill(d) * 0.94); lay(vC.rgb * vec3(0.82, 0.8, 0.78), fill(d) * fill(0.12 - dot(vP, vec2(0.45, -0.75)) - 0.12 * sin(a * 3.0 + seed * 7.0)) * 0.6);
    lay(uInk, pen(d, ink) * smoothstep(u * 1.1 - 0.3, u * 1.1 - 0.12, texture2D(uNoise, dir * 0.12 + seed * 1.7).b));
    vec2 q = turn(vP - vec2(0.1, -0.05), seed * 6.0); float b = atan(q.y, q.x); lay(uInk, pen(length(q) - 0.24 - 0.075 * b, ink * 0.9) * smoothstep(-2.9, -2.4, b) * (1.0 - smoothstep(1.6, 2.4, b)) * (1.0 - smoothstep(0.45, 0.95, u)));
  } else {                  // a feather: a bent quill, a vane to each side of it
    float t = clamp((vP.y / vT + 1.0) * 0.5, 0.0, 1.0), x = vP.x - 0.34 * (t - 0.5) * (t - 0.5) * 4.0 + 0.16, v = clamp((t - 0.17) / 0.8, 0.0, 1.0);
    float wide = 0.62 * pow(v, 0.45) * pow(1.0 - v, 0.42) * 1.35, nick = (1.0 - smoothstep(0.0, 0.08, abs(fract(v * 2.3 + seed) - 0.5))) * 0.16 * step(0.0, x), d = max(abs(x) - wide + nick, abs(vP.y / vT) - 0.97);
    if (v <= 0.0 || v >= 1.0) d = 0.4;
    lay(x < 0.0 ? mix(vC.rgb, SKY, 0.35) : mix(vC.rgb, NIGHT, 0.45), fill(d)); lay(WHITE, fill(d) * (1.0 - smoothstep(0.0, 0.24, v)) * 0.8);
    lay(uInk, fill(d) * 0.35 * (1.0 - smoothstep(0.0, 0.3, abs(fract((v * 9.0 - abs(x) * 2.2)) - 0.5) / max(px(v * 9.0), 1e-4) * 0.35)) );
    lay(uInk, pen(d, ink)); lay(uInk, pen(x, ink * 0.8) * step(0.02, t) * step(t, 0.93));
  }
  hold(k > 0.5 && k < 1.5 ? 1.0 : 0.0); gl_FragColor.a *= vC.a; /*done*/
}`;

export function createSpecks(root, camera, ground) {
  // of each one: where, how fast, how fast it falls (m/s2; px, pz: pulled sideways) and slows, its size (and the size it ends at), turn and turning,
  // age and life, colour and cover, the way it faces or swings (n), longer when fast (tall, at the speed pace), how strong its
  // pen line is, the height it falls to, whether it belongs to a colouring scene, leaves a ring where it falls (wet), or is
  // only for this one frame (once)
  const s = Object.fromEntries(FIELDS.map((f) => [f, new Float32Array(N)])), order = new Uint16Array(N), free = new Uint16Array(N), far = new Float32Array(N), fell = new Float32Array(24); let n = 0, spare = N, nFell = 0; for (let i = 0; i < N; i++) free[i] = N - 1 - i;
  const geo = new THREE.InstancedBufferGeometry(); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const att = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * size), size).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const all = [att('iPos', 3), att('iX', 3), att('iY', 3), att('iCol', 4), att('iK', 4), att('iTall', 1)], [P, X, Y, C, K, T] = all.map((a) => a.array);
  const mesh = new THREE.Mesh(geo, brushMat(VERT, FRAG, {}, { side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; root.add(mesh);
  const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

  // a new one; returns its number, so that whatever differs from the usual can be set on s (-1: no room for more)
  function add(kind, x, y, z, vx, vy, vz, size, life, col, cover) {
    if (!spare) return -1; const i = free[--spare]; order[n++] = i;
    s.kind[i] = kind; s.x[i] = x; s.y[i] = y; s.z[i] = z; s.vx[i] = vx; s.vy[i] = vy; s.vz[i] = vz; s.size[i] = s.to[i] = size; s.life[i] = life; s.age[i] = 0; s.r[i] = col.r; s.g[i] = col.g; s.b[i] = col.b; s.a[i] = cover;
    s.fall[i] = s.px[i] = s.pz[i] = s.drag[i] = s.rot[i] = s.spin[i] = s.nx[i] = s.nz[i] = s.scene[i] = s.wet[i] = s.once[i] = 0; s.ny[i] = s.tall[i] = s.pace[i] = 1; s.seed[i] = Math.random(); s.ink[i] = 0.75; s.floor[i] = -1e9; return i;
  }

  // a feather flies on with the bird for a moment, then rocks from side to side as it sinks, slower at each end of its swing,
  // and lies still where it lands
  function rock(i, dt) {
    if (s.y[i] <= s.floor[i] + 0.012) {
      if (s.pace[i] === 1 && ground.under(s.x[i], s.z[i], s.floor[i] + 0.3) && ground.hit.y < s.floor[i] - 0.06) s.floor[i] = ground.hit.y;      // (it has drifted past an edge: further down)
      else { s.y[i] = s.floor[i] + 0.012; s.vx[i] = s.vy[i] = s.vz[i] = 0; s.pace[i] = Math.max(0, s.pace[i] - dt * 4); return; }
    }
    const sw = Math.cos(s.age[i] * 3.1 + s.seed[i] * 6.28); const calm = Math.min(1, s.age[i] * 1.3); s.vy[i] += (-0.42 - 0.3 * sw * sw - s.vy[i]) * Math.min(1, dt * 5 * calm * calm); s.x[i] += s.nx[i] * sw * 0.42 * calm * dt; s.z[i] += s.nz[i] * sw * 0.42 * calm * dt;
  }

  // one turned into its flat piece: two sides in the world, its colour, how far along its life is
  function place(i, c, e, fx, fy, fz) {
    const kind = s.kind[i], u = s.once[i] ? 0.36 : s.age[i] / s.life[i], c3 = c * 3, c4 = c * 4; let ax, ay, az, bx, by, bz, size = s.size[i], tall = 1, cover = s.a[i];
    if (kind === DROP) {      // pointing the way it flies
      const vx = s.vx[i], vy = s.vy[i], vz = s.vz[i], d = vx * fx + vy * fy + vz * fz; bx = vx - d * fx; by = vy - d * fy; bz = vz - d * fz; const l = Math.hypot(bx, by, bz);
      if (l > s.pace[i] * 0.05) { bx /= l; by /= l; bz /= l; tall = 1 + s.tall[i] * Math.min(1.3, l / s.pace[i]); } else { bx = e[4]; by = e[5]; bz = e[6]; }
      ax = by * fz - bz * fy; ay = bz * fx - bx * fz; az = bx * fy - by * fx; size = (size + (s.to[i] - size) * u) * smooth(s.age[i] / 0.07) * smooth((1 - u) / 0.22);
    } else if (kind === RING || kind === SPLAT) {      // flat on its surface
      const nx = s.nx[i] || 1e-6, ny = s.ny[i], nz = s.nz[i], l = 1 / Math.hypot(ny, nx); ax = ny * l; ay = -nx * l; az = 0; bx = ny * az - nz * ay; by = nz * ax - nx * az; bz = nx * ay - ny * ax;
      size = kind === RING ? s.size[i] + (s.to[i] - s.size[i]) * (1 - (1 - u) * (1 - u)) : size * smooth(s.age[i] / 0.09); cover *= kind === RING ? Math.min(1, (1 - u) * 1.8) : smooth((1 - u) / 0.45);
    } else {      // turned to the camera
      let a = s.rot[i];
      if (kind === FEATHER) { a += Math.cos(s.age[i] * 3.1 + s.seed[i] * 6.28 + 1.57) * 0.75 * s.pace[i]; tall = 2.3; size *= smooth(s.age[i] / 0.15); cover *= smooth((1 - u) / 0.2); }
      else if (kind === STAR) size *= s.once[i] ? 1 : Math.sin(Math.PI * Math.pow(u, 0.7)) * (0.85 + 0.15 * Math.sin(s.age[i] * 11 + s.seed[i] * 9));
      else size = (s.size[i] + (s.to[i] - s.size[i]) * (1 - Math.pow(1 - u, 3))) * smooth((1 - u) / 0.5);      // (a puff opens, then shrinks away)
      const ca = Math.cos(a), sa = Math.sin(a); ax = e[0] * ca + e[4] * sa; ay = e[1] * ca + e[5] * sa; az = e[2] * ca + e[6] * sa; bx = -e[0] * sa + e[4] * ca; by = -e[1] * sa + e[5] * ca; bz = -e[2] * sa + e[6] * ca;
    }
    P[c3] = s.x[i]; P[c3 + 1] = s.y[i]; P[c3 + 2] = s.z[i]; X[c3] = ax * size; X[c3 + 1] = ay * size; X[c3 + 2] = az * size; Y[c3] = bx * size; Y[c3 + 1] = by * size; Y[c3 + 2] = bz * size;
    C[c4] = s.r[i]; C[c4 + 1] = s.g[i]; C[c4 + 2] = s.b[i]; C[c4 + 3] = cover; K[c4] = kind; K[c4 + 1] = u; K[c4 + 2] = s.seed[i]; K[c4 + 3] = s.ink[i]; T[c] = tall;
  }

  return {
    s, add, get count() { return n; },
    // everything gone at once (scene: only what belongs to a colouring scene)
    clear(scene) { let m = 0; for (let k = 0; k < n; k++) { const i = order[k]; if (!scene || s.scene[i]) free[spare++] = i; else order[m++] = i; } n = m; if (!n) mesh.visible = false; },
    update(dt) {
      if (!n) { mesh.visible = false; return; }
      const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10]; let m = 0; nFell = 0;
      for (let k = 0; k < n; k++) {
        const i = order[k]; if (s.once[i]) { if (s.once[i] > 1) { free[spare++] = i; continue; } s.once[i] = 2; } else s.age[i] += dt;
        if (s.age[i] >= s.life[i]) { free[spare++] = i; continue; } order[m++] = i;
        if (s.age[i] > 0 && !s.once[i]) {
          const q = Math.exp(-s.drag[i] * dt); s.vx[i] *= q; s.vy[i] *= q; s.vz[i] *= q; s.x[i] += (s.vx[i] + 0.5 * s.px[i] * dt) * dt; s.y[i] += (s.vy[i] - 0.5 * s.fall[i] * dt) * dt; s.z[i] += (s.vz[i] + 0.5 * s.pz[i] * dt) * dt; s.vx[i] += s.px[i] * dt; s.vy[i] -= s.fall[i] * dt; s.vz[i] += s.pz[i] * dt; s.rot[i] += s.spin[i] * dt;
          if (s.kind[i] === FEATHER) rock(i, dt);
          else if (s.y[i] < s.floor[i]) { if (s.wet[i] && nFell < 6) { fell[nFell * 4] = s.x[i]; fell[nFell * 4 + 1] = s.floor[i]; fell[nFell * 4 + 2] = s.z[i]; fell[nFell++ * 4 + 3] = s.size[i]; } free[spare++] = i; m--; continue; }      // (back in the water: gone, a small ring where it fell)
        }
        far[i] = (s.x[i] - cx) * fx + (s.y[i] - cy) * fy + (s.z[i] - cz) * fz;
      }
      n = m;
      for (let q = 0; q < nFell; q++) { const o = q * 4, i = add(RING, fell[o], fell[o + 1] + 0.01, fell[o + 2], 0, 0, 0, fell[o + 3] * 0.6, 0.7, WATER, 1); if (i >= 0) { s.to[i] = fell[o + 3] * 5; s.ink[i] = 0.5; far[i] = 1e9; } }
      for (let k = 1; k < n; k++) { const i = order[k], f = far[i]; let j = k - 1; while (j >= 0 && far[order[j]] < f) { order[j + 1] = order[j]; j--; } order[j + 1] = i; }      // (the furthest first)
      let c = 0; for (let k = 0; k < n; k++) if (s.age[order[k]] > 0 || s.once[order[k]]) place(order[k], c++, e, fx, fy, fz);
      mesh.visible = c > 0; geo.instanceCount = c; for (const a of all) send(a, c * a.itemSize);
    },
  };
}
