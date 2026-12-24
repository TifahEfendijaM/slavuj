// The paper-and-wash look. One shader for everything; colours live in the geometry,
// so each "paint tag" (house, tree, river ...) is a single merged mesh that can be
// coloured in as a wave by moving one number (uT).
import * as THREE from 'three';
import { facing, isOpen, lean, flipped } from './shells.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import S from './settings.js';

// The look. The original is the watercolour; the others are trials (this file's shader differs between them, and
// pixel art is also drawn small and scaled up, src/look.js): coloured pencil, crayon, gouache, spray paint, pixel art,
// cel shading and comic book (these two also draw bolder, darker outlines: inkFor()).
// ?style= in the address wins, then the choice made in the pause menu ("Style"), then settings.js
export const STYLES = ['watercolor', 'pencil', 'crayon', 'gouache', 'spray', 'pixel', 'cel', 'comic', 'sepia', 'blueprint', 'pastel', 'dusk', 'kilim'];      // (the last five are a choice of colours over the watercolour: see the end of FRAG)
export const onStyle = [];      // called after a switch
const STYLE_KEY = 'slavuj-style';
const storedStyle = () => { try { return localStorage.getItem(STYLE_KEY); } catch (e) { return null; } };
const pickStyle = (...c) => c.find((x) => STYLES.includes(x)) || 'watercolor';
export const look = { style: pickStyle(new URLSearchParams(location.search).get('style'), storedStyle(), S.style) };
const styleDefines = () => (look.style === 'watercolor' ? {} : { ['STYLE_' + look.style.toUpperCase()]: '' });
const washMats = [];
// switch the look while playing: every painted material is rebuilt with that style's part of the shader
// later: the paints only learn their new look (so that they can be made ready while the old picture still stands), and what else belongs to a change
// of the look (the pen, the size of the picture) is done by the function that comes back, when the first picture in it is about to be drawn
export function setStyle(name, later) {
  look.style = pickStyle(name); try { localStorage.setItem(STYLE_KEY, look.style); } catch (e) { /* no storage */ }
  for (const m of washMats) { m.defines = { ...styleDefines(), ...m.userData.defines }; m.needsUpdate = true; }
  const rest = () => { applyInk(); for (const f of onStyle) f(look.style); };
  if (later) return rest; rest();
}


export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- noise texture: R = paper grain, G = big blotches, B = medium blotches ----
function makeNoiseTexture() {
  const size = 256, r = rng(1234);
  const lerp = (a, b, t) => a + (b - a) * t;
  const layer = (period) => {
    const g = new Float32Array(period * period).map(() => r());
    return (x, y) => {
      const fx = (x / size) * period, fy = (y / size) * period;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      let tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const i = (xx, yy) => g[(yy % period) * period + (xx % period)];
      return lerp(lerp(i(x0, y0), i(x0 + 1, y0), tx), lerp(i(x0, y0 + 1), i(x0 + 1, y0 + 1), tx), ty);
    };
  };
  const fbm = (periods) => {
    const ls = periods.map(layer);
    return (x, y) => { let v = 0, a = 0.5, s = 0; for (const l of ls) { v += l(x, y) * a; s += a; a *= 0.5; } return v / s; };
  };
  const stretch = (v) => Math.min(1, Math.max(0, (v - 0.5) * 2.4 + 0.5));
  const grainF = fbm([64, 128]), big = fbm([4, 8, 16, 32]), mid = fbm([8, 16, 32, 64]);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    data[i] = 255 * (0.5 * r() + 0.5 * grainF(x, y));
    data[i + 1] = 255 * stretch(big(x, y));
    data[i + 2] = 255 * stretch(mid(x, y));
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

export const SUN_DIR = new THREE.Vector3(-0.62, 0.3, -0.72).normalize();
export const shared = {
  uTime: { value: 0 }, uFlow: { value: 0 }, uPx: { value: 1 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uLight: { value: new THREE.Vector3(-0.5, 0.8, 0.35).normalize() },
  uSunDir: { value: SUN_DIR.clone() }, uSun: { value: 0 }, uLife: { value: 0 },
  uWaterDir: { value: new THREE.Vector2(0, 1) },
  uSunShadow: { value: new THREE.Vector3(0.7, 0.58, 0.76) },
  uSunGlow: { value: new THREE.Vector3(1.0, 0.7, 0.32) },
  uSunTint: { value: new THREE.Vector3(1.05, 0.95, 0.84) },
  uSkyGlow: { value: new THREE.Vector3(1.0, 0.86, 0.5) },
  uNoise: { value: makeNoiseTexture() },
  uPaper: { value: new THREE.Color(S.colors.paper) },
  uInk: { value: new THREE.Color(S.ink.color) },
  uPen: { value: 1 }, uNib: { value: new THREE.Vector4(1, 1, 0.5, 2) },      // the pen on this screen: its scale in real pixels; its scale, thinnest line, finest and boldest (setResolution, applyInk)
  uFocus: { value: 18 }, uZoom: { value: 1 }, uHand: { value: new THREE.Vector3(1, 0, 0) },      // how far away (m) the pen has its usual width; how much closer the camera's lens brings things (1 in flight, less when it zooms in); the page's right in the town (x, z), to an eighth of a turn, and how far the next eighth has taken over (src/shade.js)
  // the air (src/shade.js): its colour, that around the sun, and where it begins, how quickly it thickens, how much of it there is at most, how much of the sky is painted
  uAirCol: { value: new THREE.Color(S.colors.paper) }, uAirGlow: { value: new THREE.Color(S.colors.paper) }, uAir: { value: new THREE.Vector4(20, 0.007, 0, 0) },
  // the shadows (src/shade.js), the day's and the evening's: their pictures, where a place is in them, which are there and how strong they are (x, y) and how far off a surface one looks (z, w), how soft they are
  uPieces: { value: null },      // where every piece of the living town is: four points a piece, its matrix (src/still.js)
  uCast: { value: null }, uCastM: { value: new THREE.Matrix4() }, uCastK: { value: new THREE.Vector4() }, uCastF: { value: new THREE.Vector2(7, 19) },      // the bird's own shadow: its picture of distances, where a place lies in it, how strong, how far it reaches (src/cast.js)
  uShDay: { value: null }, uShEve: { value: null }, uShDayM: { value: new THREE.Matrix4() }, uShEveM: { value: new THREE.Matrix4() }, uSh: { value: new THREE.Vector4(0, 0, 0.1, 0.1) }, uShR: { value: new THREE.Vector4() },
  uFolk: { value: new Float32Array(24) },      // who walks about nearby in the evening: six times where, and how tall (src/shade.js)
};

// pattern ids used in aPar.y
export const PAT = { none: 0, kilim: 1, cobble: 2, roof: 3, blocks: 4, planks: 5, water: 6, grass: 7, fall: 8, sky: 9 };

const SWAY = /* glsl */`
  if (aAni.w >= 10.0) {                   // 10 + size: churning foam, the surface boils and heaves in place
    float a = (aAni.w - 10.0) * uLife, q = uTime * 3.2;
    w.y += (sin(q + w.x * 5.1 + w.z * 3.7) * 0.6 + sin(q * 1.7 - w.z * 6.3) * 0.4) * a;
    w.x += sin(q * 1.3 + w.z * 4.4 + w.y * 7.0) * a * 0.55;
    w.z += cos(q * 1.1 + w.x * 4.9) * a * 0.55;
  } else if (aAni.w > 0.0) {             // a breeze in leaves, hanging things: at most 20 cm, and never sliding as one block
    float a = (aAni.w >= 1.0 ? 0.1 : min(aAni.w, 0.2)) * uLife, ph = aSeed.x * 0.37 + aSeed.z * 0.51;      // (1 and up: older towns' "sway" settings, read as a gentle default)
    w.x += (sin(uTime * 1.3 + ph + w.y * 0.7) * 0.75 + sin(uTime * 2.3 + ph * 1.7 + w.z * 0.9) * 0.25) * a * 0.6;
    w.z += cos(uTime * 1.05 + ph * 1.3 + w.y * 0.6 + w.x * 0.4) * a * 0.35;
  } else if (aAni.w < 0.0) {              // negative: a slow drift (clouds)
    w.x += sin(uFlow * 0.11 - aAni.w) * -aAni.w * 1.3;
    w.z += sin(uFlow * 0.067 - aAni.w * 1.7) * -aAni.w * 0.6;
  }`;

// the air between the eye and what it looks at: far things pale towards its colour (src/shade.js sets it)
const AIR = /* glsl */`
uniform vec3 uAirCol, uAirGlow, uSunDir; uniform vec4 uAir;
// the evening sky is golden around the sun, less widely in a blue one, and cream between that gold and its own colour (blue and gold mixed would be grey)
vec3 sunlit(vec3 c, vec3 gold, vec3 dir, float k){ float blue = smoothstep(-0.1, 0.25, c.b - c.r), g = pow(max(dot(dir, uSunDir), 0.0), 5.0 + 4.0 * blue) * 0.75 * k; return mix(mix(c, vec3(1.0, 0.95, 0.84), min(1.0, g * 2.2) * 0.75 * blue), gold, g); }
// (v: the way from the eye to something; the air lies thickest in the valley, so a hill rises out of it)
float airAt(vec3 v){ return uAir.z * (1.0 - exp(-max(length(v) - uAir.x, 0.0) * uAir.y)) * (0.5 + 0.5 * exp(-max(v.y + cameraPosition.y - 12.0, 0.0) * 0.03)); }
vec3 airColour(vec3 v){ return sunlit(uAirCol, uAirGlow, normalize(v), uAir.w); }`;

// how thick the pen is: bold close by, its usual width at about 18 m (further off in a wide scene), fine far away. A film camera zooms in, so there things count as closer
const PEN = /* glsl */`
uniform vec4 uNib; uniform float uFocus;
float nib(float w, float d){ return max(w * uNib.x * clamp(pow(uFocus * projectionMatrix[1][1] / (1.732 * max(d, 0.1)), 0.52), uNib.z, uNib.w), uNib.y); }`;

// LIVE: many things that move, drawn as one (the living town, src/still.js). Each corner says which piece it belongs to (aPiece), and where that
// piece is just now is looked up in a list of matrices (uPieces): so a whole town of walkers, each of thirty pieces, is a handful of things to draw
// STILL: many things that stand still, drawn as one (src/still.js). Each corner is already at its place in the town, and brings what the drawing
// takes from the thing itself: its place and direction on the thing (aOwn, aOwnN) and how the thing is turned and how big it is (aRx: its
// right and, as w, how tall; aRz: its front). So the picture is the same to the last stroke, whether a thing is drawn alone or with the others
const OWN = /* glsl */`
#ifdef STILL
attribute vec3 aOwn, aOwnN, aRz; attribute vec4 aRx;
#define OWN_AT aOwn
#define OWN_N aOwnN
#define OWN_X aRx.xyz
#define OWN_Z aRz
#define OWN_SIZE vec3(length(aRx.xyz), aRx.w, length(aRz))
#elif defined(LIVE)
attribute float aPiece; uniform highp sampler2D uPieces; mat4 MM;
mat4 pieceM(){ int i = int(aPiece + 0.5) * 4; ivec2 at = ivec2(i % 256, i / 256); return mat4(texelFetch(uPieces, at, 0), texelFetch(uPieces, at + ivec2(1, 0), 0), texelFetch(uPieces, at + ivec2(2, 0), 0), texelFetch(uPieces, at + ivec2(3, 0), 0)); }
#define MODEL MM
#define TURNED(n) normalize(transpose(inverse(mat3(MM))) * (n))
#define OWN_AT position
#define OWN_N normal
#define OWN_X MM[0].xyz
#define OWN_Z MM[2].xyz
#define OWN_SIZE vec3(length(MM[0].xyz), length(MM[1].xyz), length(MM[2].xyz))
#else
#define OWN_AT position
#define OWN_N normal
#define OWN_X modelMatrix[0].xyz
#define OWN_Z modelMatrix[2].xyz
#define OWN_SIZE vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz))
#endif
#ifndef MODEL
#define MODEL modelMatrix
#endif`;

const VERT = /* glsl */`
attribute vec3 aCol, aBleed, aSeed; attribute vec4 aPar, aAni; attribute vec2 aFace;
uniform float uT, uTime, uLife, uFlow; uniform vec3 uHand;
varying vec3 vWorld, vN, vCol, vBleed, vSeed, vLocal, vLN, vHand; varying vec4 vPar, vUv; varying vec2 vAni;
${OWN}
void main(){
#ifdef LIVE
  MM = pieceM();
#endif
  vLocal = OWN_AT * OWN_SIZE; vLN = OWN_N;      // (the object's own: a pattern drawn with these moves with it)
  vec4 w = MODEL * vec4(position, 1.0);
  ${SWAY}
  vWorld = w.xyz;
#ifdef LIVE
  vN = TURNED(normal);
#else
  vN = normalize((vec4(normalMatrix * normal, 0.0) * viewMatrix).xyz);
#endif
  vUv = vec4(uv, aFace * 0.01); vCol = aCol; vBleed = aBleed; vSeed = aSeed; vPar = aPar;
  vAni = vec2(clamp((uT - aAni.y) / aAni.z, 0.0, 1.0), aAni.x);
  // a thing that is turned (people, animals) has its own page's right, so that the strokes hold fast on it when it turns
  vHand = uHand; vec3 rx = OWN_X, rz = OWN_Z;
  if (rx.y != 0.0 || rx.z != 0.0) { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); float t = atan(dot(r, normalize(rz)), dot(r, normalize(rx)) + 1e-6) / 0.785398, i = floor(t); vHand = vec3(cos(i * 0.785398), sin(i * 0.785398), smoothstep(0.38, 0.62, t - i)); }
#ifdef MIRROR
  // (an image in the water, laid out on it as it is seen from the place MIRROR, uv.x: where what it shows stands. It lies where whoever looks now sees it, so it is never a pattern on the river)
  vec3 at = MIRROR; float k = (w.z - at.z) / (uv.x - at.z), up = at.y / k - at.y, me = max(cameraPosition.y, 0.3);
  w.xz = mix(cameraPosition.xz, vec2(at.x + (w.x - at.x) / k, uv.x), me / (me + up));
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
uniform sampler2D uNoise; uniform sampler2DShadow uShDay, uShEve;
uniform mat4 uShDayM, uShEveM; uniform vec4 uSh, uShR; uniform highp sampler2DShadow uCast; uniform mat4 uCastM; uniform vec4 uCastK; uniform vec2 uCastF;
uniform vec3 uPaper, uInk, uLight, uSunShadow, uSunGlow, uSunTint, uSkyGlow;
uniform vec4 uFolk[6];
uniform vec2 uWaterDir;
uniform float uTime, uFlow, uPx, uPen, uZoom, uVivid, uSun, uFar;
varying vec3 vWorld, vN, vCol, vBleed, vSeed, vLocal, vLN, vHand; varying vec4 vPar, vUv; varying vec2 vAni;
${AIR}
float strokes(float h, float lw){
  float w = fwidth(h) * 1.2;
  float t = abs(fract(h) - 0.5) * 2.0;
  float l = 1.0 - smoothstep(lw - w, lw + w, t);
  return mix(l, lw, clamp(w * 1.5 - 0.3, 0.0, 1.0));
}
// a line pattern that covers this share of the surface, fading to an even tone where its lines get too fine
float lineCov(float h, float cov){
  float w = fwidth(h) * 1.5, p = 1.0 - abs(fract(h) - 0.5) * 2.0;
  float l = smoothstep(1.0 - cov - w, 1.0 - cov + w, p);
  return clamp(mix(l, cov, clamp(w * 1.5 - 0.3, 0.0, 1.0)), 0.0, 1.0);
}
float hash1(float n){ return fract(sin(n * 78.233) * 43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// a pen line at q = 0 (w: how much q changes per pixel): lw wide, but never wider than a pen draws on the page, however close one comes
float penLine(float q, float lw, float w){ float h = min(lw, w * uPen * 0.4); return 1.0 - smoothstep(h, h + w, q); }
// stones, tiles, slabs laid in rows shifted by half, each outlined, its corners rounded by r: x = the drawn line, y = this stone's own tone (0..1)
vec2 laid(vec2 p, float lw, float r){
  vec2 ax = dFdx(p), ay = dFdy(p), w = sqrt(ax * ax + ay * ay) + 1e-4; float row = floor(p.y); p.x += 0.5 * mod(row, 2.0);
  vec2 f = 0.5 - abs(fract(p) - 0.5), g = max(r - f, 0.0); float gl = length(g) + 1e-5, wg = dot(g * g, w) / (gl * gl) + 1e-5;
  float tiny = max(w.x, w.y), k = 1.0 - clamp(tiny * 4.0 - 0.5, 0.0, 1.0);
  return vec2(penLine(abs(r - gl), lw, wg) * k * (1.0 - 0.65 * smoothstep(0.02, 0.1, tiny)), mix(0.5, hash2(vec2(floor(p.x), row)), k));
}
// pencil strokes that keep their width and their distance on the page, however far away the surface is (every second one ends where they would
// crowd). h: metres across the strokes, w: metres per pixel. Gives the stroke's number, the pixels from its middle, how much of it there is, their distance
vec4 strokeAt(float h, float w, float gap){
  float l = log2(w * gap), i = ceil(l), s = exp2(i), q = h / s, id = floor(q + 0.5);
  return vec4(id, (q - id) * s / w, abs(mod(id, 2.0)) > 0.5 ? smoothstep(0.0, 0.7, i - l) : 1.0, s);
}
// how much graphite such a stroke leaves here, pressed this hard: it has a beginning and an end, where the hand lifts, and lies a little askew
float pencil(vec4 k, float w, float along, float press){
  float r = hash1(k.x), a = along / (k.w * 32.0) + r * 7.0, f = fract(a), lean = (hash1(k.x + 17.0 * floor(a)) - 0.5) * 0.55;
  float hw = uPen * (0.26 + 0.56 * press) * (0.75 + 0.5 * r) * k.z * smoothstep(0.0, 0.04, f) * (1.0 - 0.75 * smoothstep(0.5, 1.0, f)) * smoothstep(0.04, 0.3, press);
  return clamp(hw + 0.5 - abs(k.y - (f - 0.5) * lean * k.w / w), 0.0, 1.0) * min(1.0, hw * 2.0);
}
// clumps of grass: five blades fanning out side by side (only the one nearest to this spot is worked out), always upright on the page, standing here and
// there in squares of s metres (few: in how many of them). q: the spot, J: pixels across and up the page for a metre of it, tall: how tall they are in pixels
float tufts(vec2 q, mat2 J, float s, float tall, float few){
  vec2 c = floor(q / s); float r = hash2(c + s); if (r > few) return 0.0;
  vec4 h = fract(r * vec4(61.7, 113.3, 211.9, 397.1)); vec2 p = J * (q - s * (c + 0.3 + 0.4 * h.xy)) / tall;
  float fan = 0.13 + 0.16 * p.y * p.y, x = p.x - (h.z - 0.5) * 0.4 * p.y * p.y, i = clamp(floor(x / fan + 0.5), -2.0, 2.0), high = (1.05 - 0.13 * i * i) * (0.65 + 0.5 * fract(h.w + i * 0.382));
  return clamp(uPen * (0.85 - 0.6 * p.y / high) + 0.5 - abs(x - i * fan) * tall * 0.85, 0.0, 1.0) * clamp(p.y * tall + 0.5, 0.0, 1.0) * clamp((high - p.y) * tall + 0.5, 0.0, 1.0);
}
// the way the hand moves, for a page whose right is r in the town: nearly level on what lies flat, leaning to the right on what stands. And straight across that
vec3 handAlong(vec2 r, bool flatly){ return flatly ? vec3(r.x * 0.97 + r.y * 0.24, 0.0, r.y * 0.97 - r.x * 0.24) : vec3(r.x * 0.4695, 0.8829, r.y * 0.4695); }
vec3 handAcross(vec2 r, bool flatly){ return flatly ? vec3(r.x * 0.24 - r.y * 0.97, 0.0, r.x * 0.97 + r.y * 0.24) : vec3(r.x * 0.8829, -0.4695, r.y * 0.8829); }
// one side's blotches (their level of detail worked out by hand: the side changes at an edge). The big ones lie askew, or they would line up with the houses
vec2 blots(vec2 q, float lod, float far, float bs){ return vec2(far < 1.0 ? textureLod(uNoise, mat2(0.883, 0.469, -0.469, 0.883) * q * bs, lod + log2(bs)).g : 0.0, textureLod(uNoise, q * 0.17 + 0.3, lod - 2.556).b); }
// how much of the light something in its way takes from this spot (0 = none). u: the spot in the light's picture, r: how soft the edge is
float inShade(highp sampler2DShadow map, vec3 u, vec2 r){
  u.z = min(u.z, 0.9999); vec2 e = abs(u.xy - 0.5); float inside = 1.0 - smoothstep(0.47, 0.495, max(e.x, e.y)); if (inside <= 0.0) return 0.0;
  float s = r.x > 0.0 ? (textureLod(map, vec3(u.xy + r * vec2(0.0, 1.0), u.z), 0.0) + textureLod(map, vec3(u.xy + r * vec2(0.87, -0.5), u.z), 0.0) + textureLod(map, vec3(u.xy + r * vec2(-0.87, -0.5), u.z), 0.0)) / 3.0
    : textureLod(map, u, 0.0);
  return (1.0 - s) * inside;
}
// the evening shadows of people and animals: they walk about, so they are in no picture, but an upright body's shadow is quickly worked out. uFolk: the few
// nearest to the camera, where they stand, how tall they are (whole centimetres; less than 0: an animal, broad and low) and, behind the point, how clear it is
float folk(vec3 p, vec3 l){
  float dark = 0.0, run = length(l.xz); vec2 h = l.xz / run;
  for (int i = 0; i < 6; i++) {
    vec4 f = uFolk[i]; if (f.w == 0.0) break; float tall = floor(abs(f.w)) * 0.01; vec2 e = f.xz - p.xz;
    float t = dot(e, h), y = (p.y - f.y + t * l.y / run) / tall, off = abs(e.x * h.y - e.y * h.x) / tall;      // the light on its way here passes the body: how far off, how high up on it, how far beside its middle
    float r = f.w < 0.0 ? 0.4 : y > 0.84 ? 0.075 : 0.07 + 0.055 * smoothstep(0.1, 0.62, y);
    dark = max(dark, (1.0 - smoothstep(r * 0.8, r * 1.25, off)) * smoothstep(-0.02, 0.03, y) * (1.0 - smoothstep(0.97, 1.03, y)) * step(0.04, t) * fract(abs(f.w)) * 1.02);
  }
  return min(dark, 1.0);
}
// strokes lying on the water, long, wavy and broken: how much of this spot they cover. p: along and across them (metres), w: metres per pixel across,
// gap: how close they come on the page (pixels; never closer than 2^lo metres), len: how long they are for their distance, thick: their width in pixels
float ripple(vec2 p, float w, float gap, float lo, float len, float thick, float th, float drift){
  float l = log2(w * gap), i = max(ceil(l), lo), s = exp2(i), x = p.x / s, y = p.y / s;
  y += sin(x * 0.7 + y * 1.3) * 0.2 + sin(x * 1.9 + y * 2.4) * 0.09 + sin(x * 4.3 - y * 1.7) * 0.025;
  float id = floor(y + 0.5), n = texture2D(uNoise, vec2(x / len + id * 0.317, id * 0.093 + drift)).g;
  float hw = thick * smoothstep(th, th + 0.34, n) * (abs(mod(id, 2.0)) > 0.5 ? smoothstep(0.0, 0.6, i - l) : 1.0);
  return clamp(hw + 0.5 - abs(y - id) * s / w, 0.0, 1.0) * min(1.0, hw * 2.0);
}
void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 an = abs(normalize(vLN)), SP = vLocal;      // everything is drawn on the object itself, so it stays put as the thing moves (the bird, people, leaves in the wind)
  vec3 dx = dFdx(SP), dy = dFdy(SP); float mpp = sqrt(max(dot(dx, dx), dot(dy, dy)));      // (metres per pixel)
  bool lying = an.y > an.x && an.y > an.z, side = an.x > an.z * 1.013;      // (a wall at exactly 45 degrees must not waver between two)
  vec2 wuv = lying ? SP.xz : side ? SP.zy : SP.xy, ux = lying ? dx.xz : side ? dx.zy : dx.xy, uy = lying ? dy.xz : side ? dy.zy : dy.xy;
  float pat = vPar.y, ps = vPar.w;
  bool sky = pat > 8.5, water = pat > 5.5 && pat < 6.5;
  vec3 dir = vec3(0.0); float scale = mpp;
  if (sky) { dir = normalize(vWorld - vec3(0.0, 10.0, 0.0)); wuv = dir.xz * 2.6 / (0.45 + max(dir.y, -0.25)); vec2 a = dFdx(wuv), b = dFdy(wuv); scale = sqrt(max(dot(a, a), dot(b, b))); }      // (the dome of the sky spread out flat, without a seam)

  float grain  = texture2D(uNoise, gl_FragCoord.xy / (uPx * 190.0)).r;
  // the blotches of the paint (x: big, y: medium), drawn on the thing. On a round one they come from up to three sides and melt into each other
  float lod = log2(scale * 256.0 + 1e-6), away = distance(vWorld, cameraPosition), far = sky || water ? 0.0 : smoothstep(26.0, 80.0, away * uZoom), bs = water ? 0.013 : 0.045; vec2 bl = vec2(0.0);
  if (sky || vUv.z > 0.05) bl = blots(wuv, lod, far, bs);
  else {
    vec3 k = max(an - max(an.x, max(an.y, an.z)) + 0.22, 0.0); k /= k.x + k.y + k.z;
    if (k.x > 0.0) bl += k.x * blots(SP.zy, lod, far, bs); if (k.y > 0.0) bl += k.y * blots(SP.xz, lod, far, bs); if (k.z > 0.0) bl += k.z * blots(SP.xy, lod, far, bs);
  }
  // far away a much larger, calmer pattern takes over, so that a hillside is not a repeating mottle. It lies slanted through the whole country, the same for all sides: no seams
  if (far > 0.0) bl.x = mix(bl.x, textureLod(uNoise, (SP.xz + SP.y * vec2(0.71, -0.64)) * 0.0117 + 0.37, lod - 6.4).g, far);
  float blotch = bl.x, mid = bl.y; if (uFar < 0.5) { blotch = 0.4; mid = 0.5; }      // (the sun: one clean colour)

  // wet paint front spreading from the seed
  float p = 1.0 - pow(1.0 - vAni.x, 1.5);
  float d = min(distance(vWorld, vSeed) / vAni.y, 1.4) + blotch * 0.45 + mid * 0.15;
  float front = p * 2.3 - 0.1;
  float m   = 1.0 - smoothstep(front - 0.05, front, d);
#ifdef SHEER
  bool bare = m < 0.5; m = 1.0;      // (a patch on another word's water: not there until its own paint is, or it would lie on the painted sea like a sandbank)
#endif
  float wet = m * smoothstep(front - 0.55, front, d);
  float rim = m * smoothstep(front - 0.11, front - 0.04, d);
  float damp = (1.0 - m) * (1.0 - smoothstep(front, front + 0.25, d)) * step(0.001, p);

  // the evening light arrives as a wave from the side of the sun
  float tS = clamp((150.0 - dot(vWorld.xz, uSunDir.xz)) / 300.0, 0.0, 1.0);
  float sun = sky ? 0.0 : smoothstep(tS, tS + 0.25, uSun * 1.25);
  vec3 L = uLight;      // (one sun: the light of the day and of the evening is the same, from where the sun is drawn. src/shade.js, prepare)
  float nl = dot(N, L); if (uFar < 0.5) nl = 0.6;      // (the sun itself has no shady side)
  float shade = 0.5 - 0.5 * nl;

  // one hand draws all the pencil, and always the same way on the page, whatever it draws on (vHand: as the camera turns, strokes in the next
  // direction take over). Only on a flat wall do they keep to the wall
  bool wall = vUv.z > 0.05 && !lying, flatly = vUv.z > 0.05 ? lying : an.y > 0.82;
  vec2 r0 = wall ? (side ? vec2(0.0, -sign(vLN.x)) : vec2(sign(vLN.z), 0.0)) : vHand.xy, r1 = vec2(r0.x - r0.y, r0.x + r0.y) * 0.7071; float turn = wall ? 0.0 : vHand.z;
  if (turn > 0.5) { vec2 r = r0; r0 = r1; r1 = r; }      // (r0: the direction that is the stronger one now)
  float turned = min(turn, 1.0 - turn), bend = (blotch - 0.5) * 0.12;
  vec3 hd = handAcross(r0, flatly), ha = handAlong(r0, flatly);
  float w1 = max(length(vec2(dot(dx, hd), dot(dy, hd))), 1e-5); vec4 k1 = strokeAt(dot(SP, hd) + bend, w1, uPen * 4.6);

  // the shadows things throw, looked up in a picture drawn once from the light (src/shade.js). In the sketch every stroke of the pencil ends
  // at its own place; in paint the edge is that of a soft, wobbly wash
  float thrown = 0.0;
  if (!sky && uSh.x + uSh.y > 0.0 && nl > 0.0) {
    vec3 P = m > 0.5 ? vec3(blotch - 0.5, mid * 0.5 - 0.25, mid - 0.5) * 0.45 : ha * (hash1(k1.x) - 0.5) * (0.35 + mpp * 10.0);
    P += vWorld - N * dot(P, N); float soft = step(0.5, m);      // (looked up a little to the side, along the surface)
    if (sun < 1.0 && uSh.x > 0.0) thrown = inShade(uShDay, (uShDayM * vec4(P + N * uSh.z, 1.0)).xyz, uShR.xy * soft) * (1.0 - sun) * uSh.x;
    if (sun > 0.0 && uSh.y > 0.0) { float e = inShade(uShEve, (uShEveM * vec4(P + N * uSh.w, 1.0)).xyz, uShR.zw * soft); if (uFolk[0].w != 0.0 && away < 50.0 && e < 1.0) e = max(e, folk(mix(vWorld, P, 0.4), L)); thrown += e * sun * uSh.y; }
    thrown *= smoothstep(0.0, 0.14, nl);
  }
  // the bird's own shadow: is it between this spot and the light? (src/cast.js draws it as the light sees it, in every picture.) Its edge grows
  // softer the further the shadow has fallen, and it thins out with the distance; not on the bird itself
  float mine = 0.0;
  if (!sky && uCastK.x > 0.0 && uVivid < 0.5 && nl > 0.0) {
    vec3 u = (uCastM * vec4(vWorld + N * 0.035, 1.0)).xyz; vec2 e = abs(u.xy - 0.5);
    if (max(e.x, e.y) < 0.5 && u.z > uCastK.y && u.z < 1.0) {
      float fell = (u.z - uCastK.y) * uCastK.z, r = uCastK.w * (1.0 + 1.1 * fell), z = u.z - 0.0012;
      float s = 4.0 - textureLod(uCast, vec3(u.xy + vec2(r, 0.37 * r), z), 0.0) - textureLod(uCast, vec3(u.xy + vec2(-0.37 * r, r), z), 0.0) - textureLod(uCast, vec3(u.xy + vec2(-r, -0.37 * r), z), 0.0) - textureLod(uCast, vec3(u.xy + vec2(0.37 * r, -r), z), 0.0);
      mine = s * 0.25 * uCastK.x * (1.0 - smoothstep(uCastF.x, uCastF.y, fell)) * smoothstep(0.0, 0.14, nl) * (1.0 - smoothstep(0.42, 0.5, max(e.x, e.y))); thrown = max(thrown, mine);
    }
  }

  vec3 paper = uPaper * (0.945 + 0.075 * grain);

  // pencil hatching on the sides away from the light and in the shadows, a second layer across it where it is darkest
  float press = max(smoothstep(0.50, 0.70, shade) * vPar.z, thrown * 0.9) * (0.62 + 0.38 * smoothstep(0.15, 0.5, mid)) * (1.0 - 0.4 * far);
  float h1 = 0.0, h2 = 0.0, a2 = smoothstep(0.84, 0.98, shade) * (1.0 - 2.0 * turned);
  if (press > 0.0) h1 = pencil(k1, w1, dot(SP, ha), press * (1.0 - turned));
  if (turned > 0.0 && press > 0.0) { vec3 q = handAcross(r1, flatly); float w = max(length(vec2(dot(dx, q), dot(dy, q))), 1e-5); h1 = max(h1, pencil(strokeAt(dot(SP, q) + bend, w, uPen * 4.6), w, dot(SP, handAlong(r1, flatly)), press * turned)); }
  if (a2 > 0.0) { vec3 q = mix(hd, ha, flatly ? 0.42 : -0.42) * 1.38; float w = max(length(vec2(dot(dx, q), dot(dy, q))), 1e-5); h2 = pencil(strokeAt(dot(SP, q), w, uPen * 5.0), w, dot(SP, cross(q, normalize(cross(hd, ha)))), a2 * 0.7); }
  float hatch = clamp(max(h1, h2 * vPar.z), 0.0, 1.0);

  // drawn surface patterns and the colour itself (tone: this stone's, plank's or tile's own shade of it)
  vec3 col = vCol; float pink = 0.0, streak = 0.0, bleedK = 1.0, tone = 0.5, deep = 0.0, tuft = 0.0;
  vec2 hand = vec2(blotch - 0.5, 0.5 - blotch) * 0.16;      // (no line drawn by hand is quite straight)
  float some = smoothstep(0.38, 0.58, blotch * 0.6 + mid * 0.4);      // (nor does anybody draw every stone: a patch here, a patch there)
  if (pat > 0.5 && pat < 1.5) {            // kilim
    float b = vUv.y * ps;
    col = mix(vCol, vBleed, step(0.5, fract(b * 0.5)));
    float dm = abs(fract(vUv.x * ps * 0.6) - 0.5) + abs(fract(b) - 0.5);
    col = mix(col, vec3(0.93, 0.86, 0.68), step(dm, 0.22));
    pink = penLine(0.5 - abs(fract(b) - 0.5), 0.04, fwidth(b)) * 0.4;
    bleedK = 0.0;
  } else if (pat < 4.5 && pat > 1.5) {     // cobbles, roof slabs or tiles, stone blocks
    bool cobbles = pat < 2.5, tiles = !cobbles && pat < 3.5;
    vec2 g = laid(cobbles ? wuv * ps + hand : tiles ? vUv.xy * vec2(ps, ps * 1.7) + hand * 0.6 : wuv * vec2(ps, ps * 2.0) + hand, cobbles ? 0.035 : 0.03, cobbles ? 0.3 : tiles ? 0.05 : 0.09);
    pink = g.x * (cobbles ? 0.03 + 0.35 * some : tiles ? 0.07 + 0.29 * some : smoothstep(0.42, 0.7, blotch) * 0.3); tone = g.y;
  } else if (pat < 5.5 && pat > 4.5) {     // planks
    float q = vUv.x * ps, w = fwidth(q) + 1e-4;
    pink = penLine(0.5 - abs(fract(q) - 0.5), 0.04, w) * 0.45; tone = mix(0.5, hash1(floor(q) + 3.0), 1.0 - clamp(w * 2.0 - 0.3, 0.0, 1.0));
  } else if (water) {                      // water: long wavy strokes and small ripples
    vec2 wd = normalize(uWaterDir), wp = vec2(wuv.x * wd.y - wuv.y * wd.x, dot(wuv, wd));
    float ww = max(length(vec2(dot(ux, wd), dot(uy, wd))), 1e-5), tk = uPen * mix(0.75, 1.7, m);
    streak = ripple(wp - vec2(0.0, uFlow * 0.3), ww, 12.0 * uPen, 0.0, 22.0, tk, 0.46, -uFlow * 0.004);
    deep = ripple(wp - vec2(3.0, uFlow * 0.22), ww, 7.0 * uPen, -1.0, 11.0, tk, 0.5, uFlow * 0.006);
  } else if (pat < 7.5 && pat > 6.5) {     // grass tufts
    if (!lying && an.y > 0.3) { wuv = SP.xz; ux = dx.xz; uy = dy.xz; }      // (seen from above on all but the steepest slopes, so that no clump is cut in two)
    float det = ux.x * uy.y - uy.x * ux.y; mat2 J = mat2(uy.y, -ux.y, -uy.x, ux.x) / (abs(det) < 1e-9 ? 1e-9 : det);
    float l = log2(max(mpp * 60.0 * uPen, 0.8)), i = floor(l), tall = clamp(0.26 / length(vec2(ux.x, uy.x)), 12.0 * uPen, 46.0 * uPen), few = 0.1 + 0.75 * smoothstep(0.4, 0.75, blotch);
    tuft = tufts(wuv, J, exp2(i), tall, few) * (1.0 - smoothstep(0.6, 1.0, l - i)); if (l - i > 0.4) tuft = max(tuft, tufts(wuv + 7.3, J, exp2(i + 1.0), tall, few) * smoothstep(0.4, 0.8, l - i)); pink = tuft * 0.42;
  } else if (pat < 8.5 && pat > 7.5) {     // falling water: long streaks running down
    float fb = texture2D(uNoise, wuv * vec2(0.22, 0.045) + vec2(0.0, uFlow * 0.07)).g;
    float fb2 = texture2D(uNoise, wuv * vec2(0.5, 0.11) + vec2(0.3, uFlow * 0.12)).b;
    streak = max(strokes(wuv.x * 1.5 + sin(wuv.y * 0.9 + blotch * 4.0) * 0.18, 0.16) * smoothstep(0.34, 0.56, fb), strokes(wuv.x * 3.7 + mid, 0.12) * smoothstep(0.55, 0.75, fb2) * 0.8);
    hatch = 0.0;
  } else if (sky) {                        // evening sky: warm at the horizon, deep above
    col = mix(vCol, vBleed, smoothstep(0.02, 0.6, dir.y));
    col = sunlit(col, uSkyGlow, dir, 1.0);
    hatch = 0.0; bleedK = 0.0;
  }
  float nearK = sky ? 1.0 : 1.0 - clamp(mpp * 5.0 - 0.5, 0.0, 1.0);   // drawn detail fades out far away
  pink *= nearK;
  col = mix(col, vBleed, smoothstep(0.45, 0.9, blotch) * 0.45 * bleedK);
  shade = mix(shade, max(shade, 0.72), thrown);      // (every look draws what lies in a shadow as it draws the side away from the light)

#if defined(STYLE_PENCIL) || defined(STYLE_CRAYON) || defined(STYLE_GOUACHE) || defined(STYLE_SPRAY) || defined(STYLE_PIXEL) || defined(STYLE_CEL) || defined(STYLE_COMIC)
  streak = max(streak, deep * 0.8);
  float lit = 1.0 - shade;
  vec3 base = col; float lum = dot(base, vec3(0.3, 0.59, 0.11));
  vec3 painted;
  #ifdef STYLE_PENCIL
  // ---- coloured pencil: layers of fine diagonal strokes; the pigment only catches on the paper's tooth ----
  base = clamp(mix(vec3(lum), base, 1.35), 0.0, 1.0);
  float sc = sky ? 9.0 : 15.0, thin = sky ? 0.82 : 0.45;
  float pr = texture2D(uNoise, wuv * (sky ? 0.03 : 0.9) + 0.2).b;                  // the pressure changes along the strokes
  float cov1 = mix(clamp(0.62 + 0.35 * shade + (pr - 0.5) * 0.5, 0.0, 1.0), 1.4, uVivid);      // (the bird: fully coloured)
  float cov2 = smoothstep(0.42, 0.85, shade) * 0.85;
  float l1 = lineCov(dot(wuv, vec2(0.71, 0.71)) * sc + blotch * 1.5, cov1);
  float l2 = lineCov(dot(wuv, vec2(-0.6, 0.8)) * sc * 1.15 + mid * 1.3, cov2);
  float tooth = mix(mix(0.68, 1.0, smoothstep(0.25, 0.7, texture2D(uNoise, wuv * 9.0).r)), 1.0, uVivid * 0.7);      // the paper's tooth, on the object
  painted = paper * mix(vec3(1.0), base, mix(thin, 1.0, l1) * tooth);      // (a lighter layer fills between the strokes)
  painted *= mix(vec3(1.0), mix(vec3(0.6, 0.58, 0.86), vec3(0.72, 0.5, 0.62), sun), sky ? 0.0 : l2 * tooth);   // a blue-violet pencil over the shadows
  painted = mix(painted, paper, streak * 0.7);                                       // light on the water: the paper left bare
  #endif
  #ifdef STYLE_GOUACHE
  // ---- gouache: opaque, matte, flat colour in a few clear steps of light; dry-brush edges ----
  base = clamp(mix(vec3(lum), base, 1.25), 0.0, 1.0);
  float steps = 0.5 * smoothstep(0.36, 0.42, lit + (mid - 0.5) * 0.06) + 0.5 * smoothstep(0.62, 0.68, lit + (mid - 0.5) * 0.06);
  vec3 shadowC = base * mix(vec3(0.58, 0.56, 0.76), vec3(0.6, 0.48, 0.66), sun), lightC = base * mix(vec3(1.04, 1.02, 0.97), vec3(1.12, 1.0, 0.84), sun);
  painted = sky ? col : mix(shadowC, lightC, steps);
  float drag = texture2D(uNoise, wuv * vec2(0.25, 2.6) + 0.6).b;                      // faint brush drag
  painted *= 0.95 + 0.1 * mix(0.5, drag, nearK) + 0.04 * (blotch - 0.5);
  painted = mix(painted, vec3(0.97, 0.96, 0.9), streak * 0.65);
  m *= smoothstep(0.0, 0.35, (front - d) * 3.0 + grain * 0.5);                      // the edge of the paint as it arrives: dry and broken
  hatch *= 0.25;
  #endif
  #ifdef STYLE_CRAYON
  // ---- crayon: broad waxy scribbles, bright colour, the paper showing through where the wax skips ----
  base = clamp(mix(vec3(lum), base, 1.5), 0.0, 1.0);
  float csc = sky ? 4.0 : 7.0, cthin = sky ? 0.7 : 0.3;
  float cpr = texture2D(uNoise, wuv * (sky ? 0.02 : 0.45) + 0.4).b;
  float ccov = mix(clamp(0.8 + 0.2 * shade + (cpr - 0.5) * 0.45, 0.0, 1.0), 1.4, uVivid);
  float sw = sin(dot(wuv, vec2(-0.6, 0.8)) * csc * 0.55 + blotch * 5.0) * 0.3;      // the scribble wanders
  float c1 = lineCov(dot(wuv, vec2(0.8, 0.6)) * csc + sw + blotch * 2.0, ccov);
  float c2 = lineCov(dot(wuv, vec2(-0.45, 0.9)) * csc * 1.2 + mid * 2.0, smoothstep(0.45, 0.85, shade) * 0.9);
  float wax = mix(smoothstep(0.3, 0.62, texture2D(uNoise, wuv * vec2(2.6, 7.5)).r), 1.0, uVivid * 0.7);
  painted = paper * mix(vec3(1.0), base, mix(cthin, 1.0, c1) * mix(0.45, 1.0, wax));
  painted *= mix(vec3(1.0), mix(base * 0.62, vec3(0.42, 0.4, 0.66), 0.35), sky ? 0.0 : c2 * wax);      // a darker crayon over the shadows
  painted = mix(painted, paper, streak * 0.7);
  hatch *= 0.5;
  #endif
  #ifdef STYLE_SPRAY
  // ---- spray paint: bold colour sprayed on in fine dots; the shadow side sprayed in speckles, drips running down walls ----
  base = clamp(mix(vec3(lum), base, 1.55), 0.0, 1.0);
  float sd1 = texture2D(uNoise, wuv * 1.3).r, sd2 = texture2D(uNoise, wuv * 1.05 + 0.5).r;      // the spray's dots, on the object
  float shAmt = smoothstep(0.25, 0.9, shade + (mid - 0.5) * 0.15);
  float spk = mix(shAmt, smoothstep(sd2 - 0.06, sd2 + 0.06, shAmt), nearK);
  painted = sky ? col : mix(base * 1.05, min(mix(base * 0.5, vec3(0.24, 0.2, 0.44), 0.35), base * 0.86), spk * 0.85);      // (never lighter than what it falls on: dark wood, a dark window)
  painted = mix(painted, min(base * 1.3 + 0.08, vec3(1.0)), smoothstep(0.82, 0.92, sd1) * smoothstep(0.75, 0.95, lit) * 0.6);      // light catches in a few dots
  if (!sky && an.y < 0.5) {      // drips down the walls
    float dr = texture2D(uNoise, vec2(wuv.x * 0.9, wuv.y * 0.04)).g;
    float drip = smoothstep(0.76, 0.8, dr) * smoothstep(0.25, 0.7, fract(-wuv.y * 0.15 + dr * 3.0));
    painted *= 1.0 - drip * 0.3 * nearK;
  }
  painted = mix(painted, vec3(0.97, 0.96, 0.9), streak * 0.65);
  // the edge of the colour as it arrives: a cloud of dots, sprayed past the line
  m = smoothstep(sd1 * 0.85, sd1 * 0.85 + 0.12, clamp((front - d) * 3.0 + 0.3, 0.0, 1.0)) * step(0.0001, vAni.x);
  rim = 0.0; hatch *= 0.3;
  #endif
  #ifdef STYLE_PIXEL
  // ---- pixel art: drawn small and scaled up (src/look.js); flat colour in crisp steps of light, no paper texture ----
  paper = uPaper;
  base = clamp(mix(vec3(lum), base, 1.2), 0.0, 1.0);
  float px3 = 0.5 * step(0.4, lit) + 0.5 * step(0.66, lit);
  painted = sky ? col : mix(base * mix(vec3(0.6, 0.58, 0.8), vec3(0.62, 0.5, 0.7), sun), base * mix(vec3(1.04), vec3(1.12, 1.0, 0.85), sun), px3);
  painted = mix(painted, vec3(0.95, 0.96, 0.92), step(0.35, streak));
  m = step(0.5, m); rim = 0.0; damp = 0.0;      // a crisp edge as the colour arrives
  hatch = step(0.45, press) * step(mpp, 0.2) * mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) * 0.45 * (1.0 - m); pink = step(0.18, pink) * 0.6;      // (shadows in the sketch: every second pixel, but none on the hills)
  #endif
  #ifdef STYLE_CEL
  // ---- cel shading: flat colour in two hard bands of light, a crisp highlight and a thin rim of light; bold outlines ----
  paper = uPaper;
  base = (pat > 0.5 && pat < 1.5) ? col : mix(vCol, vBleed, step(0.72, blotch) * 0.3);      // (no soft blotches: crisp patches)
  base = clamp(mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), base, 1.3), 0.0, 1.0);
  vec3 V = normalize(cameraPosition - vWorld), H = normalize(L + V);
  float band = step(0.46, lit);
  painted = sky ? col : mix(base * mix(vec3(0.6, 0.58, 0.8), vec3(0.64, 0.5, 0.68), sun), base * 1.03, band);
  float spec = pat > 6.5 || vUv.z > 0.05 ? 0.0 : step(0.965, max(dot(N, H), 0.0)) * band;      // (on round things: on flat ground and on hills it would be a huge disc)
  painted = mix(painted, min(base * 1.25 + 0.16, vec3(1.0)), spec * 0.7);
  painted = mix(painted, min(base * 1.18 + 0.06, vec3(1.0)), sky ? 0.0 : step(0.66, 1.0 - max(dot(N, V), 0.0)) * band * 0.35);
  painted = mix(painted, vec3(0.97, 0.98, 1.0), step(0.35, streak));
  m = step(0.5, m); rim = 0.0; damp = 0.0;      // a crisp edge as the colour arrives
  hatch = step(0.45, press) * 0.2 * (1.0 - m); pink = step(0.18, pink) * 0.55;      // (shadows in the sketch: one flat tone)
  #endif
  #ifdef STYLE_COMIC
  // ---- comic book: punchy flat colour, halftone dots in the shadows (and over the sky), ink cross-hatching in the
  // deepest shadows, newsprint paper, thick black outlines. The dots are on the page (screen), as printed. ----
  paper = uPaper * vec3(1.0, 0.985, 0.93) * (0.97 + 0.05 * grain);
  base = (pat > 0.5 && pat < 1.5) ? col : vCol;      // (flat colour, no blotches)
  base = clamp(mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), base, 1.6), 0.0, 1.0);
  vec2 hp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (gl_FragCoord.xy / (uPx * 5.0));
  float dd = length(fract(hp) - 0.5), aa = fwidth(dd) + 0.02;
  float shAmt = smoothstep(0.4, 0.86, shade + (mid - 0.5) * 0.08);
  float dotIn = 1.0 - smoothstep(shAmt * 0.56 - aa, shAmt * 0.56 + aa, dd);
  vec3 dotC = base * mix(vec3(0.42, 0.4, 0.62), vec3(0.48, 0.36, 0.5), sun);
  painted = sky ? mix(col * 1.02, col * 0.8, 1.0 - smoothstep(0.17 - aa, 0.17 + aa, dd)) : mix(base * 1.04, dotC, dotIn);
  painted = mix(painted, vec3(1.0), sky ? 0.0 : step(0.93, lit) * 0.35);
  painted = mix(painted, vec3(0.98, 0.98, 0.95), step(0.35, streak));
  hatch = sky ? 0.0 : max(clamp(h2 * 1.3, 0.0, 1.0) * vPar.z * 1.6, smoothstep(0.2, 0.6, press) * (1.0 - smoothstep(0.3 - aa, 0.3 + aa, dd)) * 0.8 * (1.0 - m));      // only the darkest shadows get ink lines, those of the sketch are printed in dots
  m = step(0.5, m); rim = 0.0; damp = 0.0; pink = step(0.18, pink) * 0.7;
  #endif
  painted += sun * 0.08 * max(dot(N, uSunDir), 0.0) * uSunGlow;
  painted *= 1.0 - 0.18 * rim;
  vec3 c = mix(paper * (1.0 - 0.05 * damp), painted, m);
  c = mix(c, uInk, max(hatch * mix(0.5, 0.3, m), max(pink, streak * 0.75) * (1.0 - m * (streak > 0.0 ? 1.0 : 0.45))));
  c *= mix(vec3(1.0), uSunTint, sun);
  float air = sky ? 0.0 : airAt(vWorld - cameraPosition) * uFar;
  #ifdef STYLE_PIXEL
  c = uPaper * pow(floor(pow(clamp(c, 0.0, 1.0) / uPaper, vec3(1.0 / 2.2)) * 12.0 + 0.5) / 12.0, vec3(2.2)); air = floor(air * 12.0 + 0.5) / 12.0;      // a limited palette (its lightest colour is the paper's), and the distance in layers
  #endif
  if (air > 0.0) c = mix(c, airColour(vWorld - cameraPosition), air);
#else
  // ---- watercolour: clean, transparent paint. The light in it is the white of the paper shining through ----
  vec3 painted = paper;
  if (m > 0.0) {
    float light = smoothstep(-0.05, 0.8, nl) * (1.0 - thrown), dark = max(1.0 - smoothstep(-0.28, 0.03, nl + (mix(mid, blotch, smoothstep(0.015, 0.05, mpp)) - 0.5) * 0.1), thrown);
    if (sky) { light = 0.4 + 2.2 * pow(max(dot(dir, uSunDir), 0.0), 9.0); dark = 0.0; }      // (hardly any paint around the sun)
    float lum = dot(col, vec3(0.3, 0.59, 0.11)); vec3 pig = mix(vec3(lum), col, 1.18);
    float green = smoothstep(0.08, 0.4, (col.g - max(col.r, col.b)) / (col.g + 0.01)); pig.r *= 1.0 - 0.13 * green; pig = clamp(pig, 0.012, 1.0);      // (greens fresh, not yellow)
    // how thick the paint lies: thin where the light falls, gathered along the edges of a wall and running down it, settled in the paper's grain
    float loose = 1.0 - 0.7 * uVivid, close = 1.0 - smoothstep(0.02, 0.1, mpp);
    float thick = 1.06 - 0.26 * light + ((blotch - 0.5) * (0.34 - 0.1 * far) + (mid - 0.5) * 0.2 * close + (grain - 0.5) * 0.2) * loose + (tone - 0.5) * 0.3 * nearK;
    float dried = blotch + (mid - 0.5) * 0.14; thick += 0.12 * smoothstep(0.5, 0.52, dried) * (1.0 - smoothstep(0.52, 0.64, dried)) * close * loose * (sky || water ? 0.0 : 1.0);      // where one wash dried over another
    float bare = 0.0;
    if (vUv.z > 0.05) {      // a flat face, vUv.zw metres wide and high
      vec2 e = min(vUv.xy, 1.0 - vUv.xy) * vUv.zw; float small = min(vUv.z, vUv.w);
      thick += (lying ? 0.0 : 0.5 - vUv.y) * 0.3 + 0.5 * exp(-min(e.x, e.y) / (clamp(small * 0.03, 0.02, 0.12) + mpp * 0.8)) * smoothstep(0.1, 0.5, small);
      // a sliver of bare paper along the edges that catch the light
      float gap = (lying ? min(e.x, e.y) : (1.0 - vUv.y) * vUv.w) / (min(small * 0.035, min(0.11, mpp * uPx * 6.0)) * (0.3 + 1.5 * mid) + 1e-4);
      bare = (1.0 - smoothstep(0.7, 1.0, gap)) * smoothstep(0.35, 0.8, light) * smoothstep(0.42, 0.62, blotch * 0.5 + mid * 0.5) * loose;
    }
    if (water) {             // clear and deep where one looks down into it, pale where it mirrors the sky; strokes of bare paper and of deeper paint
      float down = clamp(dot(N, normalize(cameraPosition - vWorld)), 0.0, 1.0);
      thick = 0.5 + 0.62 * smoothstep(0.02, 0.65, down) + (blotch - 0.5) * 0.26 + (grain - 0.5) * 0.12 + deep * 0.5; thick *= mix(0.72, 1.0, smoothstep(0.08, 0.3, lum));
      light = 1.0 - thrown; dark = thrown * 0.8;
    }
    thick += 0.35 * wet + 0.9 * rim + 0.8 * tuft * nearK; thick = min(thick, 1.0) + max(thick - 1.0, 0.0) * mix(0.35, 1.0, smoothstep(0.04, 0.3, lum));      // (a dark colour, laid on thickly, would turn black)
    vec3 wash = exp2(log2(pig) * max(thick, 0.15));
    // a clear cool glaze over what lies in the shade (its edge a little darker, as a wash dries), warmed underneath by what the ground throws back.
    // On yellow, orange and red it leans to violet: blue laid over sand would be a muddy green
    vec3 cool = mix(vec3(0.68, 0.68, 0.88), uSunShadow, sun); float warm = smoothstep(0.05, 0.35, (col.r - col.b) / (col.r + 0.01)) * (1.0 - green);
    cool.r = mix(cool.r, max(cool.r, cool.g * 1.04), warm); cool.g *= 1.0 - 0.07 * warm;
    wash *= mix(vec3(1.0), mix(cool, vec3(0.56, 0.7, 0.72), green * 0.75), dark * (0.86 + 0.5 * thrown * (1.0 - thrown)));
    wash *= mix(vec3(1.0), vec3(1.1, 1.0, 0.9), dark * (1.0 - smoothstep(-0.8, 0.0, N.y)) * 0.8);
    vec3 white = mix(paper, vec3(1.0, 0.99, 0.96) * (0.955 + 0.06 * grain), 0.75);
    painted = white * wash;
    painted = mix(painted, white, max(bare, streak * 0.8 * (1.0 - 0.6 * thrown)));
    painted = painted * mix(vec3(1.0), vec3(1.045, 1.0, 0.94), sky ? 0.0 : light * (1.0 - sun)) + dark * (1.0 - uVivid) * (1.0 - 0.7 * green) * vec3(0.014, 0.016, 0.028);      // (a trace of the sky's light in the shade: it only shows on dark things, and hardly on greenery, which stays fresh)
    if (!water) painted += sun * light * 0.17 * uSunGlow * (0.35 + 0.65 * max(dot(N, uSunDir), 0.0)) * (0.25 + 0.95 * lum) * (1.0 - 0.5 * uVivid) * clamp((0.965 - painted) * 5.0, 0.0, 1.0);      // (on a dark, strong colour the glow would lie like chalk; on snow it goes only as far as the white of the paper)
    else painted += sun * (1.0 - thrown) * (0.1 + 1.2 * streak) * uSunGlow * pow(max(dot(reflect(normalize(vWorld - cameraPosition), N), uSunDir), 0.0), 14.0);      // (the low sun glitters on it)
  }
  vec3 c = mix(paper * (1.0 - 0.07 * damp), painted, m);
  c = mix(c, uInk, max(hatch * mix(0.42, 0.1, m) + thrown * 0.05 * (1.0 - m), max(pink * (1.4 - m * (0.7 + 0.3 * tuft)), max(streak, deep * 0.8) * 0.6 * (1.0 - m))));
  c *= mix(vec3(1.0), uSunTint, sun * (water ? 0.35 : 1.0));
  if (!sky) c = mix(c, airColour(vWorld - cameraPosition), airAt(vWorld - cameraPosition) * uFar);
#endif
#ifdef SHEER
  if (bare) discard;
#endif
  // the bird's shadow is drawn a little more firmly than the others: it is how the player sees where the bird is
  if (mine > 0.0) c = mix(c, uInk, mine * (0.2 + 0.36 * hatch) * mix(0.8, 0.3, m));      // (graphite rubbed in under the strokes that every shadow has)
  // ---- the looks that are a choice of colours: the drawing is the watercolour's, and what is painted takes the colours of an old postcard, of a
  // blueprint, of pastel chalks, of the evening or of a kilim. The bird keeps its own blue and yellow in all of them (uVivid), the orbs their gold ----
#if defined(STYLE_SEPIA) || defined(STYLE_BLUEPRINT) || defined(STYLE_PASTEL) || defined(STYLE_DUSK) || defined(STYLE_KILIM)
  {
    float L = dot(c, vec3(0.3, 0.59, 0.11)); vec3 g = c;
  #ifdef STYLE_SEPIA
    // an old postcard: brown ink on cream card, a breath of the old colours still in it, a little faded where it was lightest
    vec3 ramp = mix(vec3(0.16, 0.095, 0.055), mix(vec3(0.63, 0.45, 0.28), vec3(0.985, 0.945, 0.85), smoothstep(0.4, 0.97, L)), smoothstep(0.02, 0.5, L));
    g = mix(ramp, c * vec3(1.04, 0.98, 0.9), 0.22);
  #endif
  #ifdef STYLE_BLUEPRINT
    // a cyanotype: everything in Prussian blue, the lights left as the pale paper
    vec3 ramp = mix(vec3(0.03, 0.11, 0.33), mix(vec3(0.38, 0.58, 0.82), uPaper * vec3(0.965, 1.0, 1.035), smoothstep(0.4, 0.95, L)), smoothstep(0.03, 0.46, L));      // (its middle tones are pale: the bird's own blue has to stand out on them)
    g = mix(ramp, c, 0.07);
  #endif
  #ifdef STYLE_PASTEL
    // pastel chalks: light and soft, the colour lying as powder in the tooth of the paper
    float chalk = texture2D(uNoise, gl_FragCoord.xy / (uPx * 64.0)).r;
    g = mix(mix(vec3(L), c, 0.82), vec3(1.0, 0.985, 0.955), 0.36); g = mix(g, uPaper, clamp((chalk - 0.46) * 0.5, 0.0, 0.22) * m);
  #endif
  #ifdef STYLE_DUSK
    // aksam, the hour after sunset: blue and violet over everything, and what was light and warm still glowing like a lit window
    float warmth = smoothstep(0.02, 0.3, (c.r - c.b) / (c.r + 0.02)), lit = smoothstep(0.5, 0.92, L);
    vec3 night = pow(c, vec3(1.12)) * vec3(0.44, 0.5, 0.86) + vec3(0.02, 0.018, 0.06);
    g = mix(night, c * vec3(1.16, 0.92, 0.62), lit * mix(0.25, 0.95, warmth));
    g = mix(c, g, m);      // (what is not painted yet stays the paper it is)
  #endif
  #ifdef STYLE_KILIM
    // a kilim: the few strong colours of the wool (madder red, indigo, ochre, green, walnut, cream), flat, with the weave in them
    const vec3 WOOL[10] = vec3[10](vec3(0.63, 0.11, 0.11), vec3(0.12, 0.17, 0.43), vec3(0.87, 0.63, 0.17), vec3(0.95, 0.9, 0.77), vec3(0.15, 0.37, 0.24), vec3(0.15, 0.11, 0.09), vec3(0.8, 0.37, 0.19), vec3(0.17, 0.44, 0.5), vec3(0.55, 0.62, 0.74), vec3(0.6, 0.46, 0.3));      // (the last: undyed camel wool, for earth and stone)
    vec3 near = WOOL[0]; float best = 9.0;
    for (int i = 0; i < 10; i++) { vec3 d = (c - WOOL[i]) * vec3(0.9, 1.0, 0.8); float e = dot(d, d); if (e < best) { best = e; near = WOOL[i]; } }
    vec2 wv = wuv * (sky ? 0.6 : 26.0); float weave = 0.5 + 0.5 * sin(wv.x * 6.2832) * sin(wv.y * 6.2832), thread = 1.0 - smoothstep(0.004, 0.03, mpp);      // (the threads show only from near)
    g = mix(c, near * (0.93 + 0.14 * weave * thread), (sky ? 0.5 : 0.74) * m);
  #endif
    c = mix(g, c, uVivid);
  }
#endif
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// A list of numbers that grows. The town is built into these and not into ordinary arrays, which take eight bytes a number and twice the
// room while they grow: a big town needed some 100 MB more while it was being built, and a phone with little memory closed the page
class Grow {
  constructor(Type = Float32Array) { this.a = new Type(0); this.n = 0; }
  more(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(1024, (this.n + k) * 2)); b.set(this.a.subarray(0, this.n)); this.a = b; } this.n += k; }
  done() { return this.a.slice(0, this.n); }
}
const LISTS = { pos: 3, nor: 3, uv: 2, col: 3, bleed: 3, par: 4, sway: 1, face: 2 };      // (numbers for each corner)

export const tags = {};
export function tag(name) {
  return tags[name] ||= { name, uT: { value: -1e4 }, pos: new Grow(), nor: new Grow(), uv: new Grow(), col: new Grow(), bleed: new Grow(), par: new Grow(), sway: new Grow(), face: new Grow(Uint16Array),
    pieces: [], subs: [], source: null, mode: 'wave', waveDelay: 0.5, painted: false };
}

export function washMat(tagName, o = {}) {
  const defines = { ...(o.sheer && { SHEER: '' }), ...(o.mirror && { MIRROR: `vec3(${o.mirror.map((x) => x.toFixed(2))})` }) };
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? THREE.FrontSide, defines: { ...styleDefines(), ...defines }, userData: { defines },
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    uniforms: { ...shared, uT: tag(tagName).uT, uVivid: { value: o.vivid ?? 0 }, uFar: { value: tagName === 'sun' ? 0 : 1 } },      // (no air in front of the sun, and no shady side on it)
  });
  washMats.push(m); return m;
}

// ---- ink ----
// the pen: every line is as thick as nib() says at its own distance, pressed a little harder here than there, and pales into the air
// A stroke is one long four-cornered piece with round ends (three.js draws it as three pieces, with eight corners; a town has tens of thousands of
// strokes, and they were more than a third of all the triangles of a picture). So the shader has to know for every point how far along the stroke it
// lies, in pixels (vAlong: the two numbers together go straight across the page, however the stroke runs into the distance), how wide the stroke is
// at its two ends and how long it is (vEnds). The strokes three.js makes itself (src/people.js) are drawn by it just the same.
const ROUND = /if \( abs\( vUv\.y \) > 1\.0 \) \{\s*float a = vUv\.x;\s*float b = [^;]+;\s*float len2 = a \* a \+ b \* b;\s*if \( len2 > 1\.0 \) discard;\s*\}/;
let four = true;      // (false: this three.js draws its ends in a way not known here, so strokes keep its own eight corners)
function pen(o) {
  const m = new LineMaterial(o); Object.assign(m.uniforms, { uNib: shared.uNib, uAir: shared.uAir, uAirCol: shared.uAirCol, uAirGlow: shared.uAirGlow, uSunDir: shared.uSunDir });
  four &&= ROUND.test(m.fragmentShader) && m.vertexShader.includes('gl_Position = clip;');
  m.vertexShader = m.vertexShader.replace('void main() {', `attribute vec4 aPress; varying vec4 vAir; varying vec3 vEnds; varying vec2 vAlong;
    ${AIR}
    ${PEN}
    void main() {`)
    .replace('offset *= linewidth;', `vec3 there = ( modelMatrix * vec4( position.y < 0.5 ? instanceStart : instanceEnd, 1.0 ) ).xyz - cameraPosition; vAir = vec4( airColour( there ), airAt( there ) * 0.8 );
      float p0 = 2.55 * aPress.x, p1 = 2.55 * aPress.y, w0 = nib( linewidth * ( p0 > 0.0 ? p0 : 1.0 ), length( start.xyz ) ), w1 = nib( linewidth * ( p1 > 0.0 ? p1 : 1.0 ), length( end.xyz ) );
      offset *= position.y < 0.5 ? w0 : w1;
      float run = length( ( ndcEnd.xy - ndcStart.xy ) * resolution ) * 0.5; vEnds = vec3( w0 * 0.5, w1 * 0.5, run );
      float along = position.y < 0.0 ? 0.0 : position.y < 0.5 ? vEnds.x : position.y < 1.5 ? vEnds.x + run : vEnds.x + run + vEnds.y;`)
    // (its depth goes on past its two ends as it runs between them: with the depth of an end at the outer corners, the stroke would lie deeper
    // than what it is drawn on along one half, and show in dots there. An end itself keeps the depth it has, also one that lies nearer than
    // the camera can see: brought into sight, it would push the whole stroke that runs past the camera behind what it is drawn on)
    .replace('gl_Position = clip;', `float far = ndcEnd.z - ndcStart.z, deeper = run > 0.5 ? far / run : 0.0, here = position.y < 0.5 ? ndcStart.z : ndcEnd.z;
      float on = here + clamp( deeper * ( position.y < 0.0 ? - vEnds.x : position.y > 1.0 ? vEnds.y : 0.0 ), - abs( far ), abs( far ) );
      clip.z = ( abs( here ) < 1.0 ? clamp( on, - 1.0, 1.0 ) : on ) * clip.w;
      gl_Position = clip; vAlong = vec2( along, 1.0 ) * clip.w;`);
  m.fragmentShader = m.fragmentShader.replace('void main() {', 'varying vec4 vAir; varying vec3 vEnds; varying vec2 vAlong;\n void main() {').replace('vec4( diffuse, alpha )', 'vec4( mix( diffuse, vAir.rgb, vAir.a ), alpha )');
  if (four) m.fragmentShader = m.fragmentShader.replace(ROUND, `{
      float s = vAlong.x / vAlong.y, a = vUv.x, b = s < vEnds.x ? ( vEnds.x - s ) / vEnds.x : s > vEnds.x + vEnds.z ? ( s - vEnds.x - vEnds.z ) / vEnds.y : 0.0;
      if ( b > 0.0 && a * a + b * b > 1.0 ) discard;
    }`);
  return m;
}
export const inkMaterial = pen({ color: new THREE.Color(S.ink.color), linewidth: S.ink.lineWidth });
const fadeMats = [];   // outlines that disappear once their tag has been coloured (grass, hanging branches)
// cel shading and comic book draw bolder, darker outlines; every other look keeps the usual ink
const INK = { cel: { k: 1.6, color: '#1f1b18' }, comic: { k: 2.1, color: '#100e0d' } };
const NIB = { sepia: '#4a3220', blueprint: '#143868', dusk: '#2a2542', kilim: '#261b16' };      // (the pen of a look that is a choice of colours)
const inkFor = () => INK[look.style] || { k: 1, color: NIB[look.style] || S.ink.color };
function applyInk() {
  const { k, color } = inkFor();
  shared.uInk.value.set(color); inkMaterial.color.set(color); inkMaterial.linewidth = S.ink.lineWidth * k;
  for (const m of fadeMats) { m.color.set(color); m.linewidth = S.ink.lineWidth * k; }
  for (const m of Object.values(hullMats)) m.uniforms.uW.value = m.userData.w * k;
}

const HULL_VERT = /* glsl */`
attribute vec3 aSeed; attribute vec4 aAni;
uniform float uW, uTime, uLife, uFlow, uBold; uniform vec2 uRes; varying vec4 vAir;
${AIR}
${PEN}
${OWN}
void main(){
#ifdef LIVE
  MM = pieceM();
#endif
  vec4 w = MODEL * vec4(position, 1.0);
  ${SWAY}
  vec4 c = projectionMatrix * viewMatrix * w;
#ifdef LIVE
  vec4 cn = projectionMatrix * vec4(mat3(viewMatrix) * TURNED(normal), 0.0);
#else
  vec4 cn = projectionMatrix * vec4(normalMatrix * normal, 0.0);
#endif
  vec3 there = w.xyz - cameraPosition; vAir = vec4(airColour(there), airAt(there) * 0.8);
  vec3 on = OWN_AT; float press = 0.8 + 0.2 * sin(on.x * 2.3 + on.y * 1.7) + 0.2 * sin(on.z * 2.9 - on.y * 1.1);      // (pressed harder here than there)
  c.xy += normalize(cn.xy + 1e-6) * (uBold > 0.0 ? uW * max(uNib.x, 0.8) : nib(uW * press, length(there))) * 2.0 / uRes * c.w;
  gl_Position = c;
}`;
const HULL_FRAG = /* glsl */`
uniform vec3 uInk; varying vec4 vAir;
void main(){ gl_FragColor = vec4(mix(uInk, vAir.rgb, vAir.a), 1.0);
  #include <colorspace_fragment>
}`;
const hullMats = {};
// (one wider than 2 belongs to the bird or its lily, always right in front of the camera: it keeps its weight, whatever the distance)
export function hullMat(width = S.ink.lineWidth) {
  return hullMats[width] ||= new THREE.ShaderMaterial({
    vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, userData: { w: width }, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4,      // (a hair behind the paint: the shell of a flat sheet, a sail, lies in the sheet's own plane)
    uniforms: { ...shared, uW: { value: width * inkFor().k }, uBold: { value: width > 2 ? 1 : 0 } },
  });
}
export function addHull(mesh, width) { const h = new THREE.Mesh(mesh.geometry, hullMat(width)); mesh.add(h); return h; }
// The same paint and the same outline for things drawn together while they stand still (STILL, above; src/still.js). They share all their
// values with the material they stand in for, so a word colours both, and a change of the look or of the pen reaches both
export const isWash = (m) => m.isShaderMaterial && m.vertexShader === VERT && m.fragmentShader === FRAG, isHull = (m) => m.isShaderMaterial && m.vertexShader === HULL_VERT && m.fragmentShader === HULL_FRAG;
const stills = new Map();
export function stillMat(m) {
  let s = stills.get(m); if (s) return s;
  const hull = isHull(m), defines = { ...m.userData.defines, STILL: '' };
  s = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, uniforms: m.uniforms, userData: { ...m.userData, defines }, defines: hull ? defines : { ...styleDefines(), ...defines },
    polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
  if (!hull) washMats.push(s); stills.set(m, s); return s;
}

// the same once more for things drawn together while they move (LIVE)
const lives = new Map();
export function liveMat(m) {
  let s = lives.get(m); if (s) return s;
  const hull = isHull(m), defines = { ...m.userData.defines, LIVE: '' };
  s = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, uniforms: m.uniforms, userData: { ...m.userData, defines }, defines: hull ? defines : { ...styleDefines(), ...defines },
    polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
  if (!hull) washMats.push(s); lives.set(m, s); return s;
}

// A geometry for a moving object (bird, diver): the colour attributes are baked in as constants.
export function paintGeo(geo, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const n = g.attributes.position.count;
  const fill = (name, size, vals) => {
    const a = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = vals[k];
    g.setAttribute(name, new THREE.BufferAttribute(a, size));
  };
  const c = new THREE.Color(o.col ?? '#ffffff'), b = new THREE.Color(o.bleed ?? o.col ?? '#ffffff'), s = o.seed ?? [0, 0, 0];
  fill('aCol', 3, [c.r, c.g, c.b]); fill('aBleed', 3, [b.r, b.g, b.b]); fill('aSeed', 3, s);
  fill('aPar', 4, [o.pool ?? 0, o.pat ?? 0, o.hatch ?? 0, o.ps ?? 1]);
  fill('aAni', 4, [o.radius ?? 3, o.delay ?? 0, o.dur ?? 3, 0]);
  if (!g.attributes.uv) fill('uv', 2, [0, 0]);
  for (const [own, name] of [['tint', 'aCol'], ['dark', 'aBleed']]) if (g.attributes[own]) { g.setAttribute(name, g.attributes[own]); g.deleteAttribute(own); }      // (a shape that brings its own colours: hose in maps/small.js)
  return g;
}

// strokes of the pen, and how hard each is pressed at its beginning and at its end (in hundredths)
function lines(ink, press) {
  const g = new LineSegmentsGeometry();
  if (four) { g.setIndex([0, 2, 1, 2, 3, 1]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 2, 0, 1, 2, 0, -1, -1, 0, 1, -1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([-1, 2, 1, 2, -1, -2, 1, -2], 2)); }      // (the four outer corners of three.js's eight)
  g.setPositions(ink); g.setAttribute('aPress', new THREE.InstancedBufferAttribute(new Uint8Array(press), 4, true)); return g;
}

// ---- the world builder: merges everything of one tag into one mesh ----
export const COLLIDE = new THREE.MeshBasicMaterial(), COLLIDE2 = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });      // (two-sided: an open ring or sheet, solid from inside too)
const edgeCache = new Map(), flats = new WeakMap();      // (what is worked out once for each shape; kept here and not on the shape, whose clones would bring it along)
// Which corners of a shape are one and the same. A shape comes here as loose triangles, three corners each, and most corners are there four to six
// times over: a box has 36 of them and only 24 that differ. rep[i] is the first corner that is like corner i in all it brings (place, direction,
// uv, its own colours); what is drawn in the end is each of them once (parts(), below). Worked out once for each shape
const welds = new WeakMap(), wordsOf = (a) => (a.array instanceof Float32Array ? new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length) : null);
function weldOf(geo, g) {
  const lists = ['position', 'normal', 'uv', 'tint', 'dark'].map((k) => g.attributes[k]).filter(Boolean).map((a) => [a.array && wordsOf(a), a.itemSize]), n = g.attributes.position.count;
  // (a shape handed over as it is may have been changed since it was last added: a few of its numbers tell)
  let sum = n; const w = lists[0][0]; if (w && g === geo) for (let k = 0; k < w.length; k += 7) sum = Math.imul(sum ^ w[k], 0x01000193);
  let rep = welds.get(geo); if (rep && rep.sum === sum) return rep;
  rep = new Uint32Array(n); rep.sum = sum; welds.set(geo, rep);
  if (lists.some(([b]) => !b)) { for (let i = 0; i < n; i++) rep[i] = i; return rep; }      // (numbers of another kind: every corner for itself)
  let size = 64; while (size < n * 2) size *= 2; const mask = size - 1, table = new Int32Array(size).fill(-1), L = lists.length;
  for (let i = 0, p = 0; i < n; i++, p += 3) {      // (looked up by their place; which of those at one place are alike in all the rest is then compared)
    let h = Math.imul(Math.imul(Math.imul(0x811c9dc5 ^ w[p], 0x01000193) ^ w[p + 1], 0x01000193) ^ w[p + 2], 0x01000193);
    for (let q = (h ^ (h >>> 15)) & mask; ; q = (q + 1) & mask) {
      const j = table[q]; if (j < 0) { table[q] = i; rep[i] = i; break; }
      let same = true; for (let l = 0; same && l < L; l++) { const b = lists[l][0], s = lists[l][1]; for (let k = 0; k < s; k++) if (b[i * s + k] !== b[j * s + k]) { same = false; break; } }
      if (same) { rep[i] = j; break; }
    }
  }
  return rep;
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const _nm = new THREE.Matrix3(), _c = new THREE.Color(), _jm = new THREE.Matrix4();
// no two drawn pieces ever share a plane: each is shifted by its own hair's breadth (at most 1 cm, its collider stays put),
// so overlapping or touching faces (two boxes with the same top, a wall on a wall) never flicker as they fight for the same depth
const JIT = 0.01, frac = (x) => x - Math.floor(x);

// how wide and high the faces of a box or a flat sheet are, in the order of its vertices (the paint gathers along their edges)
const FACES = { BoxGeometry: ({ width: w, height: h, depth: d }) => [[2, d, 1, h], [2, d, 1, h], [0, w, 2, d], [0, w, 2, d], [0, w, 1, h], [0, w, 1, h]], PlaneGeometry: ({ width: w, height: h }) => [[0, w, 1, h]] };
// what throws a shadow: everything that stands in the town, but not its sky, clouds and water, nor the land itself (pieces more than 26 m across in two directions)
const NO_SHADOW = new Set(['sky', 'sun', 'cloud']), BIG = 26, LAND = 20;

export class Builder {
  constructor() { this.M = new THREE.Matrix4(); this.stack = []; this.ink = []; this.press = []; this.r2 = rng(7); this.colliders = []; this.cur = null; this.r = rng(99); this.id = 0; this.nAdd = 0; }
  push(m) { this.stack.push(this.M); this.M = this.M.clone().multiply(m); }
  pop() { this.M = this.stack.pop(); }
  // everything added inside fn belongs to one object (one house, one tree ...)
  object(fn) { const prev = this.cur; this.cur = { id: ++this.id, subs: {} }; const r = fn(this.cur); this.cur = prev; return r; }

  add(geo, m, o) {
    if (!this.cur) return this.object(() => this.add(geo, m, o));
    // An animal (a shape of src/fauna.js) is not drawn into the town: it becomes a figure of its own there, which can move when the town comes alive
    // (Builder.creature, set by fauna.js). The bird feels it as before, and whoever looks for the things of its word finds where it stands
    if (this.fig && Builder.creature) {      // (a living thing a town draws by hand, piece by piece: see figure())
      const W = this.M.clone().multiply(m); ++this.nAdd; if (!geo.boundingBox) geo.computeBoundingBox();
      const box = new THREE.Box3().copy(geo.boundingBox).applyMatrix4(W), size = box.getSize(_v), across = [size.x, size.y, size.z].sort((a, b) => b - a)[1];
      tag(o.tag).subs.push({ ranges: [], hranges: [], box }); this.fig.pieces.push({ geo, W, o: { ...o } });
      return this.solid(geo, W, o, across, true);
    }
    if (geo.userData.kind !== undefined && Builder.creature && o.still !== true) {
      const W = this.M.clone().multiply(m); ++this.nAdd; if (!geo.boundingBox) geo.computeBoundingBox();
      const box = new THREE.Box3().copy(geo.boundingBox).applyMatrix4(W), size = box.getSize(_v), across = [size.x, size.y, size.z].sort((a, b) => b - a)[1];
      tag(o.tag).subs.push({ ranges: [], hranges: [], box }); (this.creatures ||= []).push({ geo, W, o: { ...o } });
      return this.solid(geo, W, o, across, true);
    }
    const t = tag(o.tag), W = this.M.clone().multiply(m), q = ++this.nAdd;
    const Wd = _jm.makeTranslation((frac(q * 0.7548776662) - 0.5) * 2 * JIT, (frac(q * 0.6180339887) - 0.5) * 2 * JIT, (frac(q * 0.5698402910) - 0.5) * 2 * JIT).multiply(W);
    const sub = this.cur.subs[o.tag] ||= (() => { const s = { ranges: [], hranges: [], box: new THREE.Box3() }; t.subs.push(s); return s; })();
    let g = geo; if (geo.index && !(g = flats.get(geo))) flats.set(geo, g = geo.toNonIndexed());
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, n = P.count;
    _nm.getNormalMatrix(W);
    const col = _c.set(o.col ?? '#fff'), cr = col.r, cg = col.g, cb = col.b;
    const bl = _c.set(o.bleed ?? o.col ?? '#fff'), br = bl.r, bg = bl.g, bb = bl.b;
    const v0 = t.pos.n / 3, own = g.attributes.tint, low = g.attributes.dark || own;      // (a shape that brings its own colours: an animal of src/fauna.js)
    for (const k in LISTS) t[k].more(n * LISTS[k]);
    const tp = t.pos.a, tn = t.nor.a, tu = t.uv.a, tc = t.col.a, tb = t.bleed.a, tr = t.par.a, ts = t.sway.a, tf = t.face.a, pool = o.pool ?? 0, pat = o.pat ?? 0, hatch = o.hatch ?? 1, ps = o.ps ?? 1, bends = typeof o.sway === 'function', sway = bends ? 0 : (o.sway ?? 0);
    const faces = FACES[geo.type]?.(geo.parameters), flat = faces && n === faces.length * 6, E = W.elements, long = (a) => Math.hypot(E[a * 4], E[a * 4 + 1], E[a * 4 + 2]);
    if (!geo.boundingBox) geo.computeBoundingBox();
    geo.boundingBox.getSize(_v); const across = [_v.x * long(0), _v.y * long(1), _v.z * long(2)].sort((a, b) => b - a)[1];
    const stands = !NO_SHADOW.has(o.tag) && !(o.sway < 0) && ![PAT.water, PAT.fall, PAT.sky].includes(o.pat), throws = (o.shadow ?? (stands && across < BIG)) ? 1 : 0;
    // round shapes (given a high edge angle) have no edges to ink along their sides, so they get an outline as well
    const hull = o.hull ?? ((o.edge ?? 0) >= 40 && o.ink !== false);
    const cm = (a, l) => Math.min(32767, Math.round(l * long(a) * 50)) * 2;      // (in centimetres, even: the odd one of the first says that it throws a shadow)
    for (let i = 0, a = v0 * 3, b = v0 * 2, c = v0 * 4; i < n; i++, a += 3, b += 2, c += 4) {
      _v.fromBufferAttribute(P, i).applyMatrix4(Wd); _n.fromBufferAttribute(Nn, i).applyMatrix3(_nm).normalize();
      tp[a] = _v.x; tp[a + 1] = _v.y; tp[a + 2] = _v.z; tn[a] = _n.x; tn[a + 1] = _n.y; tn[a + 2] = _n.z;
      if (U) { tu[b] = U.getX(i); tu[b + 1] = U.getY(i); }
      if (own) { tc[a] = own.getX(i); tc[a + 1] = own.getY(i); tc[a + 2] = own.getZ(i); tb[a] = low.getX(i); tb[a + 1] = low.getY(i); tb[a + 2] = low.getZ(i); } else { tc[a] = cr; tc[a + 1] = cg; tc[a + 2] = cb; tb[a] = br; tb[a + 1] = bg; tb[a + 2] = bb; }
      tr[c] = pool; tr[c + 1] = pat; tr[c + 2] = hatch; tr[c + 3] = ps;
      ts[v0 + i] = bends ? o.sway(_v) : sway;
      const f = flat && o.ink !== false ? faces[Math.floor(i / 6)] : null;
      tf[b] = (f ? cm(f[0], f[1]) : 0) + throws; tf[b + 1] = f ? cm(f[2], f[3]) : 0;
      sub.box.expandByPoint(_v);
      if (throws) (sub.throws ||= new THREE.Box3()).expandByPoint(_v);
    }
    sub.ranges.push([v0, n]); t.pieces.push({ v0, n, sub, hull, rep: weldOf(geo, g) });      // (hull: its outline is drawn from the same corners)
    if (o.ink !== false && !o.hull) {
      const key = geo.uuid + (o.edge ?? 30);
      let e = edgeCache.get(key);
      if (!e) edgeCache.set(key, e = new THREE.EdgesGeometry(geo, o.edge ?? 30).attributes.position);
      const r = this.r, jit = o.jitter ?? 0.03, j = () => (r() - 0.5) * 2 * jit, ink = o.inkFade ? (t.fink ||= []) : this.ink, press = o.inkFade ? (t.fpress ||= []) : this.press, r2 = this.r2;
      for (let i = 0; i < e.count; i += 2) {
        _a.fromBufferAttribute(e, i).applyMatrix4(Wd); _b.fromBufferAttribute(e, i + 1).applyMatrix4(Wd);
        _d.subVectors(_b, _a); const len = _d.length(); if (len < 1e-3) continue;
        const k = len > 0.6 && r() < 0.5 ? 2 : 1;
        for (let s = 0; s < k; s++) {
          const ov = Math.min(len * 0.05, 0.2) * (0.4 + r()) / len;
          const x = _a.x - _d.x * ov + j(), y = _a.y - _d.y * ov + j(), z = _a.z - _d.z * ov + j(), X = _b.x + _d.x * ov + j(), Y = _b.y + _d.y * ov + j(), Z = _b.z + _d.z * ov + j();
          // a long stroke is drawn in pieces, so that it can get finer along the way as it runs into the distance
          const parts = len > 9 ? Math.ceil(len / 7) : 1, hard = 84 + 34 * r2(); let p0 = hard * (0.78 + 0.42 * r2());
          for (let q = 0; q < parts; q++) {
            const u = q / parts, v = (q + 1) / parts, p1 = hard * (q === parts - 1 ? 0.78 + 0.42 * r2() : 0.9 + 0.25 * r2());
            ink.push(x + (X - x) * u, y + (Y - y) * u, z + (Z - z) * u, x + (X - x) * v, y + (Y - y) * v, z + (Z - z) * v); press.push(p0, p1, 0, 0); p0 = p1;
          }
        }
      }
    }
    return this.solid(geo, W, o, across, stands);
  }

  // Whatever fn adds is one living thing that its town draws by hand (Livno's horses, Perućica's dormouse): not part of the town's drawing, but a
  // figure of its own that stands at `at` and lives as one of that kind once the town is alive (src/fauna.js). It looks and colours as it would have
  figure(kind, at, fn) { const was = this.fig; this.fig = { kind, at, pieces: [] }; const r = fn(); (this.creatures ||= []).push(this.fig); this.fig = was; return r; }

  // what the bird feels of a piece: its collider, if it has one
  solid(geo, W, o, across, stands) {
    if (o.solid !== false || (stands && across >= LAND && !o.air)) {      // (hills and fields always: the bird must never fly through the land, whatever its map says; air: a rainbow or a mist, which it may)
      // facing: a closed shape is solid from outside, however its faces were written. An open one (a sheet, an awning, a palm leaf, a roof without
      // a floor) has no inside and is solid from both sides. So is the land (one wall of Jajce's canyon looked into the rock, and the bird flew into
      // it from the river); but the land is open at its far edges as well, and a hill is a bowl turned over, so flight.js also keeps the bird from
      // coming round such an edge to the back of it (land). Ground that was written looking down is turned over
      const open = isOpen(geo) && !o.water, land = open && across >= LAND;
      const c = new THREE.Mesh(land && lean(geo, W) < 0 ? flipped(geo) : facing(geo), o.twoSided || open ? COLLIDE2 : COLLIDE); c.matrixAutoUpdate = false; c.matrix.copy(W); c.matrixWorld.copy(W);
      c.userData = { orb: o.orb, water: o.water, wall: o.wall, tag: o.tag, obj: this.cur.id }; if (land) c.userData.land = true; else if (open) c.userData.sheet = true;
      if (o.col && !o.water) { _c.set(o.col); const hi = Math.max(_c.r, _c.g, _c.b), lo = Math.min(_c.r, _c.g, _c.b); if (lo > 0.72 && hi - lo < 0.14) c.userData.white = true; }      // (painted white: in a winter town that is snow, see "winter" in src/main.js)
      this.colliders.push(c); return c;
    }
    return null;
  }

  // an invisible obstacle
  block(geo, m, data = {}) {
    const W = this.M.clone().multiply(m), open = isOpen(geo) && !data.water, c = new THREE.Mesh(facing(geo), open ? COLLIDE2 : COLLIDE);
    c.matrixAutoUpdate = false; c.matrix.copy(W); c.matrixWorld.copy(W); c.userData = data; if (open) data.sheet = true; this.colliders.push(c); return c;
  }

  // fill in where each piece's colour comes from and when, then build the meshes
  finish(scene) {
    for (const c of this.creatures || []) Builder.creature(scene, c);
    const out = {};
    for (const t of Object.values(tags)) {
      const n = t.pos.n / 3; if (!n) continue;
      const seed = new Float32Array(n * 3), ani = new Float32Array(n * 4), sway = t.sway.a;
      const all = new THREE.Box3(); for (const s of t.subs) all.union(s.box);
      const src = t.source || all.getCenter(new THREE.Vector3());
      // holdRest: the piece nearest the orb colours on its own first; everything else waits that long, then spreads from there
      const own = t.holdRest ? t.subs.reduce((a, s) => (s.box.getCenter(_v).distanceTo(src) < a.d ? { s, d: _v.distanceTo(src) } : a), { s: null, d: 1e9 }).s : null;
      for (const s of t.subs) {
        const c = s.box.getCenter(new THREE.Vector3()), rad = Math.max(0.5, s.box.getSize(_v).length() / 2), dist = c.distanceTo(src);
        let sd, radius, delay, dur;
        if (own === s) { sd = src; radius = rad + dist + 0.5; delay = 0; dur = 4.2; }
        else if (t.mode === 'one') { sd = src; radius = t.radius ?? 160; delay = t.holdRest || 0; dur = t.dur ?? 4.6; }
        else if (dist < rad + 2) { sd = src; radius = rad + dist + 0.5; delay = 0; dur = 4.2; }
        else { sd = c.clone().addScaledVector(_d.subVectors(src, c).normalize(), rad * 0.9); radius = rad * 2; delay = t.waveDelay + Math.min(dist, 150) / 150 * 2.5; dur = 2.0; }
        for (const [v0, cnt] of s.ranges) for (let i = v0; i < v0 + cnt; i++) {
          seed[i * 3] = sd.x; seed[i * 3 + 1] = sd.y; seed[i * 3 + 2] = sd.z;
          ani[i * 4] = radius; ani[i * 4 + 1] = delay; ani[i * 4 + 2] = dur; ani[i * 4 + 3] = sway[i];
        }
        t.end = Math.max(t.end || 0, delay + dur);      // seconds after painting starts until the last of it is coloured
      }
      const g = new THREE.BufferGeometry(), F = (a, s) => new THREE.BufferAttribute(a, s);
      g.setAttribute('position', F(t.pos.done(), 3)); g.setAttribute('normal', F(t.nor.done(), 3)); g.setAttribute('uv', F(t.uv.done(), 2));
      g.setAttribute('aCol', F(t.col.done(), 3)); g.setAttribute('aBleed', F(t.bleed.done(), 3)); g.setAttribute('aPar', F(t.par.done(), 4));
      g.setAttribute('aSeed', F(seed, 3)); g.setAttribute('aAni', F(ani, 4)); g.setAttribute('aFace', F(t.face.done(), 2));
      const mesh = new THREE.Mesh(g, washMat(t.name, { side: t.side ?? THREE.DoubleSide, sheer: t.sheer, mirror: t.mirror })); mesh.frustumCulled = false; scene.add(mesh); t.mesh = mesh;      // (kept for src/ground.js, which cuts the bird's shadow and the landing ring out of it. So it is never moved)
      if (t.plain || t.mirror || t.name === 'sky' || t.name === 'sun') {
        // drawn as it was built: the sky (src/shade.js makes it over), an image in the water (the drawing moves it), and whatever a town says (plain: it shows and hides the mesh itself)
        const hx = []; for (const p of t.pieces) if (p.hull) for (let i = 0; i < p.n; i++) hx.push(p.v0 + i);
        if (hx.length) {
          const hg = new THREE.BufferGeometry(); for (const k of OUTLINE) hg.setAttribute(k, g.attributes[k]); hg.setIndex(hx);
          const hm = new THREE.Mesh(hg, hullMat(t.hullWidth)); hm.frustumCulled = false; scene.add(hm); t.hullMesh = hm;
        }
      } else { mesh.layers.set(UNSEEN); parts(t, g, n); }
      out[t.name] = mesh;
      if (t.fink?.length) {
        const fm = pen({ color: new THREE.Color(inkFor().color), linewidth: S.ink.lineWidth * inkFor().k, transparent: true }); fadeMats.push(fm);
        t.fadeLine = new LineSegments2(lines(t.fink, t.fpress), fm); t.fadeLine.frustumCulled = false; scene.add(t.fadeLine); t.fink = t.fpress = null;
      }
      for (const k in LISTS) t[k] = null; t.pieces = null;
    }
    // the ink too by the squares of the town, smaller ones (a stroke is drawn with eight corners, and there are tens of thousands of strokes);
    // the little there is in some of them goes together
    const cells = new Map(), rest = { ink: [], press: [] }, ink = this.ink, press = this.press, SQ = CELL / 2;
    for (let i = 0, k = 0; i < ink.length; i += 6, k += 4) {
      const key = Math.floor((ink[i] + ink[i + 3]) / 2 / SQ) + ' ' + Math.floor((ink[i + 2] + ink[i + 5]) / 2 / SQ); let c = cells.get(key); if (!c) cells.set(key, c = { ink: [], press: [] });
      c.ink.push(ink[i], ink[i + 1], ink[i + 2], ink[i + 3], ink[i + 4], ink[i + 5]); c.press.push(press[k], press[k + 1], press[k + 2], press[k + 3]);
    }
    for (const c of cells.values()) if (c.ink.length < 6 * 160) { for (const v of c.ink) rest.ink.push(v); for (const v of c.press) rest.press.push(v); c.ink.length = 0; }
    for (const c of [...cells.values(), rest]) if (c.ink.length) { const line = new LineSegments2(lines(c.ink, c.press), inkMaterial); line.matrixAutoUpdate = false; line.renderOrder = 2; line.userData.reach = 0; stage.add(line); }
    this.ink = this.press = null;
    return out;
  }
}

// ---- what is drawn ----
// The mesh of a tag is what the game measures and looks things up in (src/ground.js, src/arrive.js, the cameras of src/main.js): loose triangles in
// the order in which the town was built. What is drawn are parts made from it, which cost a weak phone a fraction of it:
//  - every corner once (weldOf(), above): about a third of them are left, and the outlines are drawn from the very same corners;
//  - by the squares of the town, CELL metres wide, so that what lies outside the picture is not sent to the graphics chip at all (in flight about
//    a third of a town is in the picture);
//  - the nearest first, so that what is hidden behind a house is not painted and then painted over.
// They stand in a scene of their own, `stage`, which is drawn first (src/look.js): whoever goes through `scene` finds only the game's own things there.
export const stage = new THREE.Scene(); stage.matrixWorldAutoUpdate = false;
export const CELL = 64, SPLIT = 3000, UNSEEN = 31; const OUTLINE = ['position', 'normal', 'aSeed', 'aAni'];      // metres; a tag with fewer corners than SPLIT stays whole (a part costs more to send than its few corners); the layer no camera looks at; what an outline needs of a corner
const fresh = [];      // (the times of the paint are changed in a mesh now and then, src/main.js: copied over into its parts by upToDate())
function parts(t, g, n) {
  const whole = n < SPLIT, c = new THREE.Vector3(), cells = new Map(), sway = t.sway.a;
  for (const p of t.pieces) {      // (the land and the water reach over many squares: they are a part of their own)
    let key = ''; if (!whole) { const b = p.sub.box; b.getSize(c); if (Math.max(c.x, c.z) > CELL * 1.5) key = 'wide'; else { b.getCenter(c); key = Math.floor(c.x / CELL) + ' ' + Math.floor(c.z / CELL); } }
    let cell = cells.get(key); if (!cell) cells.set(key, cell = []); cell.push(p);
  }
  // map: which corner of the part a corner of the mesh has become; ix, hx: the triangles of the paint and of the outlines
  const map = new Uint32Array(n), ix = new Uint32Array(n), hx = new Uint32Array(n), list = []; let U = 0, I = 0, H = 0;
  for (const cell of cells.values()) {
    const part = { at: I, hat: H, box: new THREE.Box3(), amp: 0 };
    for (const { v0, n: k, rep, hull, sub } of cell) {
      for (let i = 0; i < k; i++) {
        const r = rep[i], u = map[v0 + i] = r === i ? U++ : map[v0 + r], w = sway[v0 + i]; ix[I++] = u; if (hull) hx[H++] = u;
        if (w) part.amp = Math.max(part.amp, w >= 10 ? (w - 10) * 1.3 : w > 0 ? 0.15 : -w * 1.45);      // (how far the wind, the foam or a cloud's drift may carry it: SWAY)
      }
      part.box.union(sub.box);
    }
    part.n = I - part.at; part.hn = H - part.hat; list.push(part);
  }
  const A = g.attributes, own = {}, first = new Uint32Array(U); for (let v = n - 1; v >= 0; v--) first[map[v]] = v;      // (first: the corner of the mesh that a corner of the parts is taken from)
  for (const k in A) {
    const a = A[k], s = a.itemSize, from = a.array, to = new from.constructor(U * s);
    if (s === 3) for (let u = 0, c = 0; u < U; u++, c += 3) { const w = first[u] * 3; to[c] = from[w]; to[c + 1] = from[w + 1]; to[c + 2] = from[w + 2]; }
    else if (s === 4) for (let u = 0, c = 0; u < U; u++, c += 4) { const w = first[u] * 4; to[c] = from[w]; to[c + 1] = from[w + 1]; to[c + 2] = from[w + 2]; to[c + 3] = from[w + 3]; }
    else for (let u = 0, c = 0; u < U; u++, c += 2) { const w = first[u] * 2; to[c] = from[w]; to[c + 1] = from[w + 1]; }
    own[k] = new THREE.BufferAttribute(to, s);
  }
  const index = (a, len) => new THREE.BufferAttribute(U > 65535 ? a.slice(0, len) : Uint16Array.from(a.subarray(0, len)), 1);
  const make = (attrs, ix, at, count, part, mat, order) => {
    const pg = new THREE.BufferGeometry(); for (const k in attrs) pg.setAttribute(k, attrs[k]); pg.setIndex(ix); pg.setDrawRange(at, count);
    pg.boundingBox = part.box; pg.boundingSphere = part.box.getBoundingSphere(new THREE.Sphere()); pg.boundingSphere.radius += part.amp + 0.3;      // (0.3: an outline is drawn a little outside its shape)
    const m = new THREE.Mesh(pg, mat); m.matrixAutoUpdate = false; m.renderOrder = order; m.userData.reach = pg.boundingSphere.radius; stage.add(m); return m;
  };
  const wash = index(ix, I), line = H ? index(hx, H) : null, edge = {}; for (const k of OUTLINE) edge[k] = own[k];
  t.parts = list.map((p) => make(own, wash, p.at, p.n, p, t.mesh.material, 0));
  t.hulls = list.filter((p) => p.hn).map((p) => make(edge, line, p.hat, p.hn, p, hullMat(t.hullWidth), 1));      // (after the paint: most of an outline lies hidden behind its own shape)
  fresh.push({ from: A.aAni, to: own.aAni, map, seen: A.aAni.version });
}
// before a picture is drawn: what has been changed in a mesh since goes into its parts
export function upToDate() {
  for (const f of fresh) if (f.from.version !== f.seen) {
    f.seen = f.from.version; const a = f.from.array, b = f.to.array, map = f.map;
    for (let v = 0, n = map.length; v < n; v++) { const u = map[v] * 4, w = v * 4; b[u] = a[w]; b[u + 1] = a[w + 1]; b[u + 2] = a[w + 2]; b[u + 3] = a[w + 3]; }
    f.to.needsUpdate = true;
  }
}
// the order of the parts in a picture: paint, outlines, ink, and of each the nearest first (reach: the far side counts, so the land, which lies under everything, comes last)
export const nearFirst = (a, b) => (a.renderOrder - b.renderOrder) || ((a.z + a.object.userData.reach) - (b.z + b.object.userData.reach)) || (a.id - b.id);

// the pen follows the height of the picture (its usual width is meant for one 860 pixels high), so a phone gets as fine a drawing as a big screen
export function setResolution(w, h, px, pixels) {
  shared.uRes.value.set(w, h); shared.uPx.value = px; inkMaterial.resolution.set(w, h); for (const m of fadeMats) m.resolution.set(w, h);
  if (pixels) { shared.uPen.value = 1; shared.uNib.value.set(1.15, pixels * 1.1, 0.8, 1.6); return; }      // (pixel art, pixels: how big one is: its lines are never much thinner than one)
  const k = Math.min(1.8, Math.max(0.4, (h / 860) ** 0.75)), fine = INK[look.style] ? 0.7 : 0.58; shared.uPen.value = Math.max(0.8, k * px); shared.uNib.value.set(k, 1.05 / px, fine, 2.1);
}

applyInk();      // (the look chosen at the start)
