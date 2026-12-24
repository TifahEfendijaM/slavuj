// What every passing thing in the world is drawn with (the orbs, the landing ring, the bird's shadow, drops, ribbons): a
// pen line of the same width as the town's own ink, a clean painted edge, a four-pointed sparkle. Each thing is a flat
// piece of paper whose shader works its shape out, so it stays sharp at any size and needs no pictures.
import * as THREE from 'three';
import { shared, inkMaterial } from './paper.js';

// a colour written into a shader (the way the game's own shader wants it: linear)
export const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
export const GOLD = { pale: '#fff0b4', light: '#ffdc62', gold: '#ffc61a', deep: '#f2a00f', brown: '#a8650c' };

const line = { value: 1.7 };      // how wide a pen line is, in pixels of the picture (bolder in the cel and comic looks)
export function updateBrushes() { line.value = inkMaterial.linewidth * (shared.uPen || shared.uPx).value; }      // (uPen: the pen that follows the height of the picture)

const HEAD = /* glsl */`
uniform sampler2D uNoise; uniform vec3 uInk, uSunTint; uniform float uTime, uLine, uSun;
vec4 C;      // what is painted so far
void lay(vec3 col, float a){ C = vec4(col * a + C.rgb * (1.0 - a), a + C.a * (1.0 - a)); }                        // one more coat over it
float px(float d){ return max(length(vec2(dFdx(d), dFdy(d))), 1e-6); }                                             // how much d changes from one pixel to the next
float fill(float d){ return clamp(0.5 - d / px(d), 0.0, 1.0); }                                                    // the inside of an outline (d below 0)
float pen(float d, float w){ return clamp(min(w, 1.0), 0.0, 1.0) * clamp(max(w, 1.0) * 0.5 + 0.5 - abs(d) / px(d), 0.0, 1.0); }      // a pen line along the outline, w pixels wide
vec2 turn(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// a four-pointed sparkle reaching to 1, its waist at k
float star(vec2 p, float k){
  p = abs(p); if (p.y > p.x) p = p.yx;
  vec2 e = vec2(k - 1.0, k), w = p - vec2(1.0, 0.0), b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
  return -sign(e.x * w.y - e.y * w.x) * length(b);
}
void hold(float lit){ gl_FragColor = vec4(C.rgb / max(C.a, 1e-4) * mix(vec3(1.0), uSunTint, uSun * (1.0 - lit)), C.a); }      // done (lit: 1 for light, which the evening does not tint)
`;
// of a buffer that changes in every frame only the part in use goes to the graphics card: its first n numbers
export function send(buffer, n) { if (!n) return; const part = (buffer.part ||= { start: 0, count: 0 }); part.count = n; buffer.updateRanges.length = 0; buffer.updateRanges.push(part); buffer.needsUpdate = true; }
export function brushMat(vertexShader, body, uniforms = {}, o = {}) {
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader: HEAD + body.replace('/*done*/', '\n  #include <colorspace_fragment>\n'), transparent: true, depthWrite: false, ...o,
    uniforms: { uNoise: shared.uNoise, uInk: shared.uInk, uSunTint: shared.uSunTint, uSun: shared.uSun, uTime: shared.uTime, uLine: line, ...uniforms },
  });
}
