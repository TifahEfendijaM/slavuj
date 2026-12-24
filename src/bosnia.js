// The Bosnia map: where the player chooses which town to fly to. A sheet of the sketchbook with the country on it, a pin for every
// town along a dotted route, and a postcard of the town that is chosen. The nightingale sits on that town's pin.
// The ground is painted once (src/bosnia-ground.js), the bird is in src/bosnia-bird.js; no three.js here, so the page stays light.
import './bosnia.css';
import { MAPS, progress, unlocked, waitsFor, mapUrl, finished } from './maps/index.js';
import { WORD_COUNTS } from './maps/counts.js';
import { ring, brushBar, reduced, smoothPath, mayFocus } from './sketch.js';
import { at, dice, paintGround } from './bosnia-ground.js';
import { birdSketch, createMapBird } from './bosnia-bird.js';

const ART = Object.fromEntries(Object.entries(import.meta.glob('../assets/journal-*.webp', { eager: true, query: '?url', import: 'default' })).map(([p, u]) => [p.slice(p.lastIndexOf('-') + 1, -5), u]));
const SEASON_COL = { summer: '#f2b02a', autumn: '#d9612e', winter: '#5f9fd6', spring: '#6cb46a' }, TINT = { ...SEASON_COL, autumn: '#ee8438' };      // (TINT: thinned with water, inside a pin)
// Where a pin stands beside its real place (neighbours like Sarajevo and Trebević are too close for two pins), and the side of
// its name: r right, l left, b below. One set for easybosnian's ten towns, which have room, one for all twenty: in neither do
// two pins or names touch.
const TEN = { neum: [-10, 6, 'r'], blagaj: [20, 44, 'r'], mostar: [-27, -27, 'l'], konjic: [30, 22, 'r'], sarajevo: [22, -2, 'r'], visoko: [-23, 17, 'l'], travnik: [5, -37, 'r'], jajce: [-5, 1, 'l'], banjaluka: [-37, 5, 'r'], bihac: [3, 2, 'b'] };
const ALL = { neum: [0, 33, 'l'], trebinje: [-2, -2, 'r'], mostar: [3, -26, 'l'], blagaj: [-40, 30, 'l'], konjic: [-44, -6, 'l'], stolac: [32, 2, 'r'], sarajevo: [19, -8, 'r'], jahorina: [30, 68, 'r'], trebevic: [-44, 45, 'b'], vrelobosne: [-65, -15, 'l'], visegrad: [24, -22, 'b'], perucica: [-4, 14, 'r'], tuzla: [4, -4, 'r'], brcko: [22, -22, 'r'], travnik: [3, -7, 'l'], visoko: [-2, -29, 'l'], bijambare: [4, -30, 'r'], jajce: [10, -30, 'l'], banjaluka: [-25, 21, 'l'], bihac: [2, -1, 'b'], livno: [1, -1, 'l'] };
const SPOTS = MAPS.every((m) => TEN[m.id]) ? TEN : ALL, PIN = SPOTS === TEN ? 1 : 0.86;      // (PIN: how big the pins are drawn; twenty need a little more room)

// little drawings for each town's pin, in a 40 x 40 box
const ICON = {
  mostar: '<path d="M4 30 Q20 6 36 30" fill="none" stroke="#3b352f" stroke-width="2.4"/><path d="M2 30 H38" stroke="#3b352f" stroke-width="2.4"/><rect x="2" y="18" width="6" height="12" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.8"/><rect x="32" y="16" width="6" height="14" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.8"/><path d="M6 33 q4 3 8 0 t8 0 t8 0 t8 0" fill="none" stroke="#2f9a80" stroke-width="2"/>',
  sarajevo: '<path d="M8 32 V20 H32 V32 Z" fill="#e8dcc4" stroke="#3b352f" stroke-width="2"/><path d="M6 20 Q20 2 34 20 Z" fill="#7a9a7a" stroke="#3b352f" stroke-width="2"/><path d="M20 4 V0" stroke="#3b352f" stroke-width="2"/><path d="M14 32 V24 M20 32 V24 M26 32 V24" stroke="#3b352f" stroke-width="1.6"/><circle cx="31" cy="9" r="3.4" fill="#d9612e" stroke="#3b352f" stroke-width="1.2"/>',
  jahorina: '<path d="M2 34 L15 10 L22 20 L28 12 L38 34 Z" fill="#eef4fb" stroke="#3b352f" stroke-width="2"/><path d="M11 18 L15 10 L19 17 L16 15 L13 18 Z" fill="#fff" stroke="#3b352f" stroke-width="1.2"/><path d="M6 30 L9 24 L12 30 Z M28 31 L31 25 L34 31 Z" fill="#3f7a55" stroke="#3b352f" stroke-width="1.2"/>',
  jajce: '<path d="M6 8 H26 L26 30" fill="none" stroke="#3b352f" stroke-width="2"/><path d="M16 9 Q18 20 15 34 M21 9 Q23 20 21 34 M11 9 Q13 20 9 34" fill="none" stroke="#5fa8c8" stroke-width="2.4"/><path d="M26 6 l4 -4 l4 4 v8 h-8 z" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.6"/><path d="M4 35 q6 -4 12 0 t12 0 t12 0" fill="none" stroke="#6cb46a" stroke-width="2"/>',
  banjaluka: '<path d="M7 30 V24" stroke="#3b352f" stroke-width="2"/><circle cx="7" cy="18" r="6.5" fill="#6cb46a" stroke="#3b352f" stroke-width="1.6"/><rect x="14" y="20" width="14" height="10" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.8"/><path d="M15 20 Q21 12 27 20 Z" fill="#9ab0a0" stroke="#3b352f" stroke-width="1.6"/><path d="M30 30 V9 H34 V30 Z" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.8"/><path d="M29.5 9 L32 1 L34.5 9 Z" fill="#7a9a7a" stroke="#3b352f" stroke-width="1.4"/><path d="M2 35 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#3a8bc0" stroke-width="2.2"/>',
  bihac: '<path d="M6 30 V12 H18 V30 Z" fill="#e8dcc4" stroke="#3b352f" stroke-width="2"/><path d="M4 12 L12 3 L20 12 Z" fill="#b5654a" stroke="#3b352f" stroke-width="1.8"/><rect x="10" y="17" width="4" height="5" fill="#3b352f"/><path d="M2 31 q5 -4 10 0 t10 0 t10 0 t10 0 M2 37 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#2fa89a" stroke-width="2.2"/><path d="M23 25 H37 L34 29 H26 Z" fill="#c89a5a" stroke="#3b352f" stroke-width="1.6"/>',
  tuzla: '<ellipse cx="18" cy="28" rx="16" ry="7" fill="#bfe0ea" stroke="#3b352f" stroke-width="2"/><path d="M8 28 q3 -2 6 0 t6 0 t6 0" fill="none" stroke="#3a8bc0" stroke-width="1.8"/><path d="M26 9 L32 6 L38 9 V16 L32 19 L26 16 Z" fill="#fbfbf6" stroke="#3b352f" stroke-width="1.6"/><path d="M26 9 L32 12 L38 9 M32 12 V19" fill="none" stroke="#3b352f" stroke-width="1.3"/><circle cx="10" cy="10" r="4.5" fill="#f2c230" stroke="#3b352f" stroke-width="1.3"/>',
  travnik: '<path d="M2 36 Q20 14 38 36 Z" fill="#cfe0b8" stroke="#3b352f" stroke-width="2"/><path d="M14 26 V10 H26 V26 Z" fill="#e8dcc4" stroke="#3b352f" stroke-width="2"/><path d="M13 10 V6 H16 V8 H19 V6 H21 V8 H24 V6 H27 V10 Z" fill="#e8dcc4" stroke="#3b352f" stroke-width="1.6"/><path d="M20 26 V20 a2 2 0 0 1 4 0 V26" fill="#3b352f"/><path d="M20 6 V0 L26 2 L20 4" fill="#d9612e" stroke="#3b352f" stroke-width="1.2"/>',
  neum: '<circle cx="28" cy="10" r="5" fill="#f2c230" stroke="#3b352f" stroke-width="1.4"/><path d="M2 26 q5 -5 10 0 t10 0 t10 0 t10 0 M2 33 q5 -5 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#3a8bc0" stroke-width="2.2"/><path d="M8 20 L14 8 L14 20 Z" fill="#fff" stroke="#3b352f" stroke-width="1.4"/>',
  // the Tekija's white wall and dark bay window against the cliff, the cave and the spring
  blagaj: '<path d="M2 30 V6 Q10 2 20 4 Q30 2 38 7 V30 Z" fill="#e2dccd" stroke="#3b352f" stroke-width="1.8"/><path d="M6 30 V22 a6 6 0 0 1 12 0 V30 Z" fill="#3b352f"/><rect x="22" y="16" width="13" height="12" fill="#f6f1e4" stroke="#3b352f" stroke-width="1.6"/><path d="M20 16 L28.5 10 L37 16 Z" fill="#8f897d" stroke="#3b352f" stroke-width="1.4"/><rect x="19" y="19" width="4" height="5" fill="#7a5233" stroke="#3b352f" stroke-width="1.2"/><path d="M2 34 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#1a8f8a" stroke-width="2.4"/>',
  konjic: '<path d="M2 26 V18 H38 V26 H34 a3 5 0 0 0 -5 0 H27 a3 5 0 0 0 -5 0 H20 a3 5 0 0 0 -5 0 H13 a3 5 0 0 0 -5 0 H6 a3 5 0 0 0 -4 0 Z" fill="#e8dcc0" stroke="#3b352f" stroke-width="1.6"/><path d="M2 32 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#1f9c88" stroke-width="2.2"/><ellipse cx="24" cy="35" rx="7" ry="2.6" fill="#e0662a" stroke="#3b352f" stroke-width="1.4"/><path d="M28 6 L34 14 L22 14 Z M14 8 L19 14 L9 14 Z" fill="#f4f6fa" stroke="#3b352f" stroke-width="1.3"/>',
  brcko: '<rect x="6" y="12" width="28" height="18" fill="#f0d9a8" stroke="#3b352f" stroke-width="1.6"/><path d="M6 16 H34 M6 20 H34 M6 24 H34" stroke="#c2563a" stroke-width="1.6"/><path d="M4 12 h6 v-4 a3 3 0 0 1 -6 0 Z M30 12 h6 v-4 a3 3 0 0 1 -6 0 Z" fill="#6f9a8a" stroke="#3b352f" stroke-width="1.3"/><path d="M14 12 a6 6 0 0 1 12 0 Z" fill="#6f9a8a" stroke="#3b352f" stroke-width="1.4"/><path d="M2 36 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#5f8f84" stroke-width="2.2"/>',
  visoko: '<path d="M2 32 L20 6 L38 32 Z" fill="#8fae58" stroke="#3b352f" stroke-width="1.8"/><path d="M20 6 L26 32" stroke="#3b352f" stroke-width="1.2" opacity=".6"/><rect x="18.6" y="4" width="2.8" height="3" fill="#e3dac6" stroke="#3b352f" stroke-width="1"/><path d="M2 36 q5 -3 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#3f9c8a" stroke-width="2"/><circle cx="33" cy="12" r="3" fill="#f6d4e0" stroke="#3b352f" stroke-width="1"/>',
  stolac: '<path d="M2 26 L8 26 L8 18 L13 18 L13 26 L20 26" fill="none" stroke="#3b352f" stroke-width="1.4"/><rect x="22" y="14" width="13" height="12" fill="#d6cfbc" stroke="#3b352f" stroke-width="1.6"/><path d="M20 14 L28.5 6 L37 14 Z" fill="#d6cfbc" stroke="#3b352f" stroke-width="1.5"/><path d="M27 17 v6 M26 19 l2 -2" stroke="#3b352f" stroke-width="1.2"/><path d="M2 32 q4 -3 8 0 l3 3 q4 -3 8 0 l3 3 q4 -3 8 0" fill="none" stroke="#3fa894" stroke-width="2"/><rect x="4" y="12" width="6" height="6" fill="#d8d0bd" stroke="#3b352f" stroke-width="1.2"/>',
  trebevic: '<path d="M2 34 L16 10 L24 20 L30 12 L38 34 Z" fill="#eef4fb" stroke="#3b352f" stroke-width="1.8"/><path d="M4 8 L34 28" stroke="#3b352f" stroke-width="1.2"/><rect x="11" y="10" width="5" height="4" fill="#d8382c" stroke="#3b352f" stroke-width="1"/><path d="M8 32 q4 -6 10 -4 q6 2 4 -6 q-2 -6 8 -6" fill="none" stroke="#a8a49c" stroke-width="2.4"/><path d="M9 31 q4 -6 10 -4" fill="none" stroke="#e8473a" stroke-width="1"/>',
  // a swan on the emerald water under an autumn tree
  vrelobosne: '<path d="M27 16 V9" stroke="#3b352f" stroke-width="2"/><circle cx="27" cy="8" r="7.5" fill="#e3a436" stroke="#3b352f" stroke-width="1.6"/><circle cx="33" cy="12" r="4.5" fill="#d2602c" stroke="#3b352f" stroke-width="1.4"/><path d="M2 27 q5 -4 10 0 t10 0 t10 0 t10 0 M2 35 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#2f9a84" stroke-width="2.2"/><path d="M8 28 Q7 22 13 21 Q19 20 24 24 Q26 27 22 29 Q14 31 8 28 Z" fill="#fffdf6" stroke="#3b352f" stroke-width="1.5"/><path d="M11 23 Q5 20 6 14 Q7 9 11 10 L13.5 11.5" fill="none" stroke="#3b352f" stroke-width="3.6" stroke-linecap="round"/><path d="M11 23 Q5 20 6 14 Q7 9 11 10" fill="none" stroke="#fffdf6" stroke-width="2" stroke-linecap="round"/><path d="M11 10.2 L14.6 11.8" stroke="#e0762a" stroke-width="1.8" stroke-linecap="round"/>',
  bijambare: '<path d="M2 34 V14 Q8 6 16 9 Q24 4 32 10 Q38 12 38 18 V34 Z" fill="#d9d3c4" stroke="#3b352f" stroke-width="1.8"/><path d="M13 34 V26 Q13 19 20 19 Q27 19 27 26 V34 Z" fill="#3b352f"/><path d="M17 19 L18 23 L19 19 M22 19 L23 22 L24 19" fill="#efe9da" stroke="#3b352f" stroke-width="0.8"/><path d="M4 34 Q10 31 14 34 M27 34 Q32 31 37 34" fill="none" stroke="#5c9a3a" stroke-width="2"/>',
  perucica: '<path d="M2 34 L10 14 L14 20 L20 6 L26 18 L30 12 L38 34 Z" fill="#cfc9b8" stroke="#3b352f" stroke-width="1.6"/><path d="M17 11 L20 6 L23 12 Z" fill="#fff" stroke="#3b352f" stroke-width="1"/><circle cx="9" cy="28" r="5" fill="#e8b438" stroke="#3b352f" stroke-width="1.4"/><circle cx="31" cy="28" r="5" fill="#d8802c" stroke="#3b352f" stroke-width="1.4"/><path d="M19 34 L19 24 M15 29 L19 22 L23 29 Z" fill="#2f5a3c" stroke="#3b352f" stroke-width="1.2"/>',
  visegrad: '<path d="M2 28 V18 H38 V28 H32 a4 6 0 0 0 -8 0 H16 a4 6 0 0 0 -8 0 Z" fill="#e8dcc0" stroke="#3b352f" stroke-width="1.8"/><rect x="17" y="8" width="6" height="10" fill="#f2e8d0" stroke="#3b352f" stroke-width="1.6"/><path d="M2 33 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#1f9982" stroke-width="2.2"/>',
  trebinje: '<path d="M2 28 V20 Q12 10 22 20 Q30 14 38 22 V28 H31 a3.5 5 0 0 0 -7 0 H18 a4 5.5 0 0 0 -8 0 Z" fill="#efe2c4" stroke="#3b352f" stroke-width="1.8"/><circle cx="11" cy="18" r="6" fill="none" stroke="#9e6230" stroke-width="2"/><path d="M11 12 V24 M5 18 H17" stroke="#9e6230" stroke-width="1.4"/><path d="M2 34 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#24a498" stroke-width="2.2"/>',
  livno: '<path d="M2 32 L13 10 L21 20 L29 8 L38 32 Z" fill="#eef6ff" stroke="#3b352f" stroke-width="1.8"/><path d="M10 30 Q14 21 22 22 L27 17 L30 20 L26 24 L27 31 M14 27 L12 32 M22 26 L23 32" fill="none" stroke="#6e4222" stroke-width="2.4" stroke-linecap="round"/><path d="M4 35 q6 -3 12 0 t12 0 t10 0" fill="none" stroke="#28a8a8" stroke-width="2"/>',
};

// a postage stamp with the season on it; an empty place for one while the town is locked, a golden postmark once it is finished
const teeth = (w, h, a, b) => { const side = (len, n, v) => { const s = len / n, r = Math.abs(s) * 0.27, e = s * 0.23, q = Math.sign(s) * r * 2; return (v ? `v${e}a${r} ${r} 0 0 0 0 ${q}v${e}` : `h${e}a${r} ${r} 0 0 0 ${q} 0h${e}`).repeat(n); }; return `M0 0${side(w, a)}${side(h, b, 1)}${side(-w, a)}${side(-h, b, 1)}Z`; };
const EMBLEM = {
  summer: '<circle r="8.5" fill="#ffe08a"/><path d="M0 -13 V-17.5 M0 13 V17.5 M-13 0 H-17.5 M13 0 H17.5 M-9.2 -9.2 L-12.4 -12.4 M9.2 -9.2 L12.4 -12.4 M-9.2 9.2 L-12.4 12.4 M9.2 9.2 L12.4 12.4"/>',
  autumn: '<path d="M0 13 C-13 9 -14 -3 -7 -9 C-5 -13 -1 -15 1 -18 C3 -13 9 -11 11 -4 C13 5 8 11 0 13 Z" fill="#f3b27a"/><path d="M1 -11 L0 18 M0.5 4 L-6 -2 M0.6 0 L6.5 -5 M0.2 9 L6 4.5" fill="none"/>',
  winter: '<path d="M0 -17 V17 M-14.7 -8.5 L14.7 8.5 M-14.7 8.5 L14.7 -8.5 M-4 -14.5 L0 -10.5 L4 -14.5 M-4 14.5 L0 10.5 L4 14.5 M-14.6 -3.8 L-9.1 -5.3 L-10.6 -10.8 M14.6 3.8 L9.1 5.3 L10.6 10.8 M-14.6 3.8 L-9.1 5.3 L-10.6 10.8 M14.6 -3.8 L9.1 -5.3 L10.6 -10.8" fill="none"/>',
  spring: `${[0, 72, 144, 216, 288].map((a) => `<path d="M0 -3 C-8 -8 -6 -17 0 -14.5 C6 -17 8 -8 0 -3 Z" transform="rotate(${a})" fill="#fbdbe4"/>`).join('')}<circle r="3.6" fill="#ffd34a"/>`,
};
const LILY = '<path d="M0 -21 C6.5 -13 7 -6 3.4 2 H-3.4 C-7 -6 -6.5 -13 0 -21 Z M-5 2 C-7 -6 -12 -11 -16.5 -8.5 C-21.5 -5 -18.5 3 -13.5 1.5 C-14.5 -1.5 -11.5 -3.5 -9.8 -1 C-8.8 1 -9.4 3 -9.6 4.6 H-4.6 Z M5 2 C7 -6 12 -11 16.5 -8.5 C21.5 -5 18.5 3 13.5 1.5 C14.5 -1.5 11.5 -3.5 9.8 -1 C8.8 1 9.4 3 9.6 4.6 H4.6 Z M-11 6.4 H11 V9.8 H-11 Z M-3 11.6 H3 C3 16 5.6 18.6 9 19.6 C5.6 21 2 20.4 0 17.6 C-2 20.4 -5.6 21 -9 19.6 C-5.6 18.6 -3 16 -3 11.6 Z"/>';
const LOCK = '<path d="M-5.4 -2 V-6.4 a5.4 5.4 0 0 1 10.8 0 V-2" fill="none"/><path d="M-8.6 -2.2 Q0 -3.2 8.6 -2.2 Q9.4 4 8.4 10.4 Q0 11.4 -8.4 10.4 Q-9.4 4 -8.6 -2.2 Z"/><path d="M0 2.4 V6" fill="none"/>';
const stamp = (t) => { const no = t.m.level || t.i + 1, shut = t.state === 'locked' || t.state === 'soon';
  return `<svg viewBox="-4 -4 72 86" aria-hidden="true">${shut
    ? `<path d="M2 3 Q32 1 62 2.4 Q64 38 62.4 75 Q32 77 1.6 75.4 Q0 38 2 3 Z" class="empty"/><g class="lk" transform="translate(32,31) scale(1.45)">${LOCK}</g>`
    : `<path d="${teeth(64, 78, 7, 9)}" class="back" transform="translate(2,3)"/><path d="${teeth(64, 78, 7, 9)}" class="face"/><path d="M6.5 6.5 Q32 5.4 57.6 6.4 Q58.4 39 57.4 71.6 Q32 72.4 6.4 71.4 Q5.6 39 6.5 6.5 Z" fill="${SEASON_COL[t.m.en]}" class="field"/><g transform="translate(32,28.5) scale(1.02)" class="em">${EMBLEM[t.m.en] || ''}</g>`}
    <text x="${t.state === 'done' ? 39 : 32}" y="68" text-anchor="middle">${no}</text>${t.state === 'done' ? `<g class="postmark" transform="translate(-7,56) rotate(-12)"><circle r="25"/><circle r="20.6" class="in"/><g class="lily" transform="translate(0,.5) scale(.78)">${LILY}</g></g>` : ''}</svg>`; };

// what one pin looks like: the town's drawing on a disc of paper, a painted ring for the words learned, its level (or its number)
function pinSvg(t, side) {
  const r = dice(t.i * 7 + 3), wheel = (R, j) => smoothPath(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2 + 0.2, q = R + (r() - 0.5) * j; return [Math.cos(a) * q, Math.sin(a) * q]; })), rim = wheel(37.5, 1.8), shut = t.state === 'locked' || t.state === 'soon', no = String(t.m.level || t.i + 1), bw = no.length > 1 ? 38 : 28;
  const [tx, ty, an] = { r: [55, 13, 'start'], l: [-55, 13, 'end'], b: [0, 84, 'middle'] }[side];
  return `<svg viewBox="-48 -48 96 96" aria-hidden="true"><g class="pop"><path d="${wheel(47, 2)}" class="under" transform="translate(3,5)"/><path d="${wheel(47, 2)}" class="paper"/><path d="${rim}" class="disc"/>${shut ? '' : `<path d="${wheel(36, 3)}" class="tint" fill="${TINT[t.m.en]}"/>`}
    <g transform="translate(-25,-27) scale(1.25)" class="ic">${ICON[t.m.id]}</g>${shut ? '' : ring(t.i + 2, t.part, t.done ? '#dca01c' : SEASON_COL[t.m.en], 42.6, 6.6)}<path d="${rim}" class="rim"/>
    ${shut ? `<g class="lk" transform="translate(30,29) scale(1.2)">${LOCK}</g>` : ''}${t.done ? '<g class="tick" transform="translate(31,29)"><path d="M0 -13 Q12.6 -12.6 13 0 Q12.4 13 0 13 Q-12.8 12.4 -13 0 Q-12.4 -13 0 -13 Z"/><path d="M-6 0.5 L-1.6 5.4 L6.6 -5" class="in"/></g>' : ''}
    ${t.fresh ? '<g class="new" transform="translate(33,-32) rotate(8)"><path d="M-26 -9 Q-12 -14 2 -12.6 T27 -11 L24.4 -5 L28 0 L24 5.6 L26.4 11 Q6 13.8 -8 12.4 T-27 11.6 L-24 5 L-28 0.4 L-24.4 -4 Z"/><text y="7" text-anchor="middle">new</text></g>' : ''}
    <g class="lvl" transform="translate(-31,-33)"><path d="M${-bw / 2 + 7} -14 Q0 -15.4 ${bw / 2 - 7} -14 Q${bw / 2 + 1} -13 ${bw / 2} 0 Q${bw / 2} 13.6 ${bw / 2 - 7} 14 Q0 15 ${-bw / 2 + 7} 14 Q${-bw / 2 - 1} 13 ${-bw / 2} 0 Q${-bw / 2} -13.4 ${-bw / 2 + 7} -14 Z"/><text y="7.4" text-anchor="middle">${no}</text></g></g>
    <text x="${tx}" y="${ty}" text-anchor="${an}" class="pname">${t.m.name}</text></svg>`;
}
// the next town is circled on the map with a brush in the bird's blue: once round and a little further
const LOOP = (() => { const r = dice(21), turn = (R0, R1, j) => smoothPath(Array.from({ length: 21 }, (_, i) => { const a = -2.2 + (i / 20) * 6.9, R = R0 + ((R1 - R0) * i) / 20 + (r() - 0.5) * j; return [Math.cos(a) * R * 1.02, Math.sin(a) * R * 0.98]; }), false);
  return `<svg class="loop" viewBox="-70 -70 140 140" aria-hidden="true"><path pathLength="1" d="${turn(52, 58, 1.6)}"/><path pathLength="1" class="thin" d="${turn(54.6, 61, 1.8)}"/></svg>`; })();
const CLOUD = '<svg viewBox="0 0 220 104" aria-hidden="true"><path d="M26 88 C8 88 4 66 22 60 C18 42 42 32 56 42 C62 16 100 8 118 30 C136 14 168 24 168 48 C190 42 212 58 204 76 C200 88 186 90 174 88 Z" class="puff"/><path d="M60 78 Q72 66 88 70 M104 80 Q120 68 138 74 M70 44 Q76 34 88 34 M130 42 Q140 36 150 42 M34 76 Q40 70 50 72" class="str"/></svg>';
const WAVES = [[60, 640], [186, 741], [-30, 760], [282, 884], [95, 862]];      // (map units: open water, clear of the pins)

export function showBosnia() {
  const html = document.documentElement, el = document.createElement('div'); el.id = 'bosnia'; document.body.append(el); html.classList.add('onmap');
  const off = new AbortController(), on = (t, type, fn, o) => t?.addEventListener(type, fn, { ...o, signal: off.signal }), q = (s) => el.querySelector(s);
  const calm = reduced(), touch = html.classList.contains('touch');
  // what this browser remembers of the map itself: the last town flown to (last) and how much of each town was painted when the map
  // was last open (seen); and, only until this tab is closed, that the player has just flown off to a town (out)
  const slot = new URLSearchParams(location.search).get('slot'), MEM = 'slavuj-map' + (slot ? '-' + slot : '');
  let mem = {}, out = false; try { mem = JSON.parse(localStorage.getItem(MEM) || '{}') || {}; out = !!sessionStorage.getItem(MEM); sessionStorage.removeItem(MEM); } catch (e) { /* no storage */ }
  if (typeof mem !== 'object') mem = {}; if (typeof mem.seen !== 'object') mem.seen = null;
  const keep = () => { try { localStorage.setItem(MEM, JSON.stringify(mem)); } catch (e) { /* no storage */ } };

  const towns = MAPS.map((m, i) => {
    const [rx, ry] = at(m.lon, m.lat), [nx, ny, side] = SPOTS[m.id] || [0, 0, 'b'], p = progress(m.id) || {}, open = !m.soon && unlocked(i), done = finished(m.id), n = WORD_COUNTS[m.id] || 0;
    const words = p.finale ? n : Math.min(n, (p.done || []).length), state = m.soon ? 'soon' : done ? 'done' : open ? 'open' : 'locked';
    return { m, i, rx, ry, x: rx + nx, y: ry + ny, side, open: open || (done && !m.soon), done, state, words, n, part: done ? 1 : n ? words / n : 0, season: m.en };
  });
  // a town that has opened since the map was last looked at (the course has moved on, or the game has grown)
  if (mem.seen) for (const t of towns) t.fresh = t.open && !t.words && !(t.m.id in mem.seen);
  // why a town is shut. With the course's plan: its level is not reached yet, or (the level is) the town before it is not finished
  const why = (t) => { const w = waitsFor(t.i); return t.state === 'soon' ? 'Still in the making. Coming soon!' : w?.level ? `Opens at level ${w.level} of the course` : `Opens when ${(w?.town || towns[t.i - 1]?.m)?.name} is finished`; };
  const counted = (t) => (t.done && t.words >= t.n ? `all ${t.n} words` : `${t.words} of ${t.n} words`);
  const spoken = (t) => [t.m.name, t.m.level ? `level ${t.m.level}` : `town ${t.i + 1} of ${towns.length}`, t.m.en, ...(t.state === 'locked' || t.state === 'soon' ? ['locked', why(t)[0].toLowerCase() + why(t).slice(1).replace('!', '')] : [counted(t), t.done ? 'finished' : t.fresh ? 'open, new' : 'open'])].join(', ');
  // where to begin: the town flown to last, if it is not finished; then the next open one after it. Without a memory: a town already begun, then the first open one
  const last = towns.find((t) => t.m.id === mem.last && t.open), todo = (list) => list.find((t) => t.open && !t.done);
  const begun = [...towns].reverse().find((t) => t.open && !t.done && t.words > 0), next = last ? (last.done ? todo([...towns.slice(last.i + 1), ...towns]) : last) : begun || todo(towns);
  // under the title: what the game is about, and later what the player has made of it
  const sum = towns.reduce((s, t) => s + t.words, 0), ended = towns.filter((t) => t.done).length, got = `${sum} ${sum === 1 ? 'word' : 'words'}`;
  const said = ended === towns.length ? 'The whole map is painted. Bravo!' : ended ? `${got} · ${ended} of ${towns.length} towns finished` : sum ? `${got} learned, and the map takes colour` : 'Learn a word, paint a piece of the map.';
  let now = next || last || towns.find((t) => t.open) || towns[0], cam = null, ground = null, dots = [], going = false, live = true;
  // straight back from a town: the bird comes home to it, and what was learned there is painted before the player's eyes
  const home = out && last, was = home ? mem.seen?.[last.m.id] ?? 0 : 0; let grown = home && last.part > was + 0.002 ? last : null;
  mem.seen = Object.fromEntries(towns.filter((t) => t.open).map((t) => [t.m.id, +t.part.toFixed(3)])); keep();

  el.innerHTML = `
    <div class="bview"><div class="bworld">
      <div class="bedge"></div><div class="bland"><canvas></canvas><svg class="bnames" aria-hidden="true"><text class="country">Bosna i Hercegovina</text><text class="sea">Jadransko more</text></svg>${calm ? '' : `${WAVES.map(() => '<svg class="bwave" viewBox="0 0 64 20" aria-hidden="true"><path d="M3 12 Q10 3 18 11 Q26 3 34 11 Q42 3 51 11 M22 18 Q28 13 34 17 Q40 13 47 17"/></svg>').join('')}<div class="bcloud a">${CLOUD}</div><div class="bcloud b">${CLOUD}</div>`}</div>
      <i class="btape one"></i><i class="btape two"></i>
      <div class="bpins" role="group" aria-label="Map of Bosnia and Herzegovina: choose a town">${towns.map((t) => `<button type="button" class="pin ${t.state} ${t.side}${t === next ? ' next' : ''}" data-i="${t.i}" aria-label="${spoken(t)}">${t === next ? LOOP : ''}${pinSvg(t, t.side)}<span class="ptag" aria-hidden="true">${t.state === 'locked' || t.state === 'soon' ? why(t) : `<b>${t.m.season}</b> ${t.m.en} · ${t.words || t.done ? counted(t) : `${t.n} words to learn`}`}</span></button>`).join('')}</div>
    </div></div>
    <div class="bside">
      <header class="bhead"><h1 aria-label="Slavuj"><span aria-hidden="true">Slavu\u0237${birdSketch()}</span></h1><p class="bsub">${said}</p></header>
      <section class="bcard" aria-label="The chosen town"><i class="btape"></i>
        <div class="bpic"><div class="bart"></div><div class="bstamp"></div></div>
        <div class="bbody2"><div class="brow"><h2></h2><div class="bwalk"><button type="button" class="bprev" aria-label="Previous town"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12.4 Q12 11.4 4.6 12 M10.4 5.4 Q7.4 9.4 4.4 12 Q8 14.8 10.8 18.8"/></svg></button><button type="button" class="bnext" aria-label="Next town"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.6 Q12 12.6 19.4 12 M13.6 5.4 Q16.6 9.4 19.6 12 Q16 14.8 13.2 18.8"/></svg></button></div></div>
        <p class="bmeta" id="bmeta"></p><div class="bbar"></div><p class="bcount" id="bcount"></p>
        <button type="button" class="btn go bfly" aria-describedby="bmeta bcount"></button></div>
      </section>
      <div class="bunder"><p class="bkeys pc"><kbd>←</kbd><kbd>→</kbd> along the route</p>
        <div class="bfoot eb"><a href="https://easybosnian.com" target="_blank" rel="noopener">easybosnian.com</a></div>
        <div class="bfoot pf"><a href="" class="ebmenu">EasyBosnian menu</a></div>
      </div>
    </div>
    <div class="bsay" aria-live="polite"></div><div class="bwipe" aria-hidden="true"></div>`;
  const view = q('.bview'), world = q('.bworld'), land = q('.bland'), card = q('.bcard'), fly = q('.bfly'), pins = [...el.querySelectorAll('.pin')], bird = createMapBird(world);
  const px = (t) => [(t.x - cam.x) * cam.u, (t.y - cam.y) * cam.u], perch = (t) => { const [x, y] = px(t); return [x + 15 * cam.k, y - 45 * cam.k]; };

  // ---------- the postcard ----------
  function write(t, from = 0) {
    const shut = t.state === 'locked' || t.state === 'soon'; card.classList.toggle('shut', shut); card.classList.toggle('done', t.done);
    const art = q('.bart'), src = ART[t.m.id]; art.style.clipPath = brushFrame(t.i); art.innerHTML = src ? `<img class="pencil" alt="" src="${src}">${t.part > 0 ? `<div class="paint" style="--p:${from}"><img alt="" src="${src}"></div>` : ''}` : '';
    // the neighbours' paintings follow when this one is there, so they are ready when the player walks on
    const near = () => { if (now === t && !navigator.connection?.saveData) for (const o of [towns[t.i + 1], towns[t.i - 1]]) if (o && ART[o.m.id]) new Image().src = ART[o.m.id]; };
    const run = (e) => { if (e && t.part !== from) requestAnimationFrame(() => requestAnimationFrame(() => e.style.setProperty('--p', t.part))); };      // (the paint follows a moment after the pencil)
    const im = art.querySelector('img'), seen = () => { if (now !== t) return; art.classList.add('in'); run(art.querySelector('.paint')); (window.requestIdleCallback || setTimeout)(near); }; art.classList.remove('in'); if (!im || im.complete) seen(); else im.addEventListener('load', seen);
    q('.bstamp').innerHTML = stamp(t); q('h2').textContent = t.m.name;
    q('.bmeta').innerHTML = `${t.m.season ? `<b>${t.m.season}</b> ${t.m.en}` : ''}${t.m.level ? ` · level ${t.m.level}` : ` · town ${t.i + 1} of ${towns.length}`}`;
    q('.bbar').innerHTML = brushBar(t.i + 5, t.done ? '#dca01c' : SEASON_COL[t.m.en], from || -0.03); q('.bcount').textContent = shut ? `${t.n} words are waiting here` : t.done && t.words < t.n ? `finished · ${t.words} of ${t.n} words this time` : t.done ? `finished · all ${t.n} words learned` : t.words ? `${t.words} of ${t.n} words` : `${t.n} words to learn`;
    fly.classList.toggle('shut', shut); fly.setAttribute('aria-disabled', shut); fly.innerHTML = shut ? `<svg viewBox="-12 -15 24 28" class="lk" aria-hidden="true">${LOCK}</svg><span>${why(t)}</span>` : `<span>${t.words && (!t.done || t.words < t.n) ? 'Keep flying' : t.done ? 'Fly again' : `Fly to ${t.m.name}`}</span><kbd class="pc" aria-hidden="true">Enter</kbd>`;
    q('.bprev').setAttribute('aria-disabled', !t.i); q('.bnext').setAttribute('aria-disabled', t.i === towns.length - 1);
    run(q('.bbar .brush'));
  }

  // ---------- choosing a town ----------
  function mark(t) { for (const b of pins) { const on = +b.dataset.i === t.i; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); } }
  function choose(t, say = true) {
    if (!t || t === now || going) return; const back = t.i < now.i; now = t; settle(); mark(t); write(t);
    if (say) q('.bsay').textContent = `${spoken(t)}.`;
    if (!calm) card.animate([{ transform: `translate(${back ? -26 : 26}px, 6px) rotate(${back ? -3 : 3}deg)`, opacity: 0.35 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    clearTimeout(start); bird.fly(...perch(t), cam.k); glide(t);
  }
  const walk = (d) => { const t = towns[now.i + d]; if (t) choose(t); };
  // on a phone the window on the map follows the chosen town
  function glide(t, jump) { if (!cam.pan) return; const [x, y] = px(t); view.scrollTo({ left: x - cam.mid[0], top: y - cam.mid[1], behavior: jump || calm ? 'auto' : 'smooth' }); }

  // ---------- off to the town ----------
  function leave() {
    if (going) return; if (now.state === 'locked' || now.state === 'soon') { if (!calm) fly.animate([{ transform: 'none' }, { transform: 'translateX(-4px) rotate(-1deg)' }, { transform: 'translateX(4px) rotate(1deg)' }, { transform: 'none' }], { duration: 220 }); return; }
    going = true; clearTimeout(start); mem.last = now.m.id; keep(); try { sessionStorage.setItem(MEM, '1'); } catch (e) { /* no storage */ } const go = () => { location.href = mapUrl(now.m.id); };
    setTimeout(stay, 9000);      // (the page never came: the map is there again)
    if (calm) { go(); return; }
    const [x, y] = perch(now); bird.fly(x + 520 * cam.k, y - 420 * cam.k, cam.k, null, 420); q('.bwipe').classList.add('on'); setTimeout(go, 270);
  }
  function stay() { if (!live) return; going = false; q('.bwipe').classList.remove('on'); bird.sit(...perch(now)); }

  // ---------- the page, for the size of the window ----------
  const words = () => towns.map((t, i) => { const b = pins[i].querySelector('.pname').getBBox(); return [t.x + b.x * PIN, t.y + (b.y + 8) * PIN, t.x + (b.x + b.width) * PIN, t.y + (b.y + b.height - 6) * PIN]; });      // (where the names are, in map units; true when a pin is as big as the map: smaller pins only take less room)
  function layout() {
    const W = el.clientWidth, H = innerHeight; el.style.height = H + 'px'; const short = H <= 570 && W > H, tall = !short && W < H * 1.08; el.classList.toggle('short', short); el.classList.toggle('tall', tall); el.classList.toggle('beside', !short && !tall);
    const c = card.getBoundingClientRect(), head = q('.bhead').getBoundingClientRect(), m = Math.max(10, Math.min(20, W * 0.012));
    // the country with its pins, and the room for it
    const box = towns.reduce((b, t) => ({ x0: Math.min(b.x0, t.x - 52), y0: Math.min(b.y0, t.y - 60), x1: Math.max(b.x1, t.x + 52), y1: Math.max(b.y1, t.y + (t.side === 'b' ? 92 : 52)) }), { x0: 34, y0: 14, x1: 950, y1: 908 }), bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    const sheet = short ? [0, 0, W, H] : tall ? [m, head.bottom + 4, W - 2 * m, c.top + 26 - head.bottom - 4] : [m, m, c.left + 30 - m, H - 2 * m];
    let [, , w, h] = sheet, pad = short ? 8 : 30, u = Math.min((w - 2 * pad - (tall || short ? 0 : 26)) / bw, (h - 2 * pad) / bh);
    const pan = short || u * PIN < 0.47; if (pan) u = short ? 0.66 : 0.6;      // (a pin is never smaller than a fingertip, 44 px: where the whole country does not fit, the map is dragged)
    const room = [0, short ? c.left - 8 : w];
    if (pan) {
      const ww = Math.max(w, (bw + 70) * u + (w - room[1])), hh = Math.max(h, (bh + 60) * u), gap = room[1] - (bw + 60) * u; cam = { u, w: ww, h: hh, x: box.x0 - 30, y: box.y0 - 30, bleed: true, pan }; if (hh === h) cam.y -= (h / u - bh - 60) / 2;
      if (ww === w) cam.x -= Math.max(gap / 2, short ? Math.min(gap * 0.9, head.right + 8 - 30 * u) : 0) / u;      // (in the middle of what the card leaves free, or nearer to the card, out from under the title)
    }
    else { const sx = w / u - bw, sy = h / u - bh; cam = { u, w, h, x: box.x0 - sx * (tall ? 0.5 : 0.62), y: box.y0 - sy / 2, bleed: false, pan: false }; }
    cam.k = Math.min(u, 1.06) * PIN * (u > 0.8 && PIN === 1 ? 0.9 : 1); cam.mid = [(room[0] + room[1]) / 2, h / 2 + 14]; cam.px = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(7e6 / (cam.w * cam.h)));
    el.classList.toggle('pan', pan); view.style.cssText = `left:${sheet[0]}px;top:${sheet[1]}px;width:${w}px;height:${h}px`; world.style.cssText = `width:${cam.w}px;height:${cam.h}px;--u:${u};--k:${cam.k}`;
    const paper = pan ? 'none' : tornSheet(w, h); land.style.clipPath = q('.bedge').style.clipPath = paper;
    const tags = pins.map((b) => b.querySelector('.ptag')), half = tags.map((g) => g.offsetWidth / 2 + 8), right = short || tall ? W : c.left;
    towns.forEach((t, i) => { const [x, y] = px(t), X = x + sheet[0]; pins[i].style.left = x + 'px'; pins[i].style.top = y + 'px'; tags[i].style.setProperty('--dx', (pan ? 0 : Math.max(0, half[i] - X) - Math.max(0, X + half[i] - right)).toFixed(1) + 'px'); });      // (the little label of a pin near the edge moves in)
    const names = q('.bnames'); names.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w / u} ${cam.h / u}`); const [cx, cy] = at(17.72, 44.93); q('.country').setAttribute('transform', `translate(${cx + 45},${cy + 1})`); q('.sea').setAttribute('transform', `translate(${pan ? 28 : Math.max(28, cam.x + 48 / u)},812) rotate(24)`);      // (clear of the bare edge of the paper, and so are the waves)
    el.querySelectorAll('.bwave').forEach((s, i) => { const x = (WAVES[i][0] - cam.x) * u; s.style.left = x + 'px'; s.style.top = (WAVES[i][1] - cam.y) * u + 'px'; s.style.display = pan || x > 42 ? '' : 'none'; });
    const canvas = land.querySelector('canvas'); canvas.style.width = cam.w + 'px'; canvas.style.height = cam.h + 'px';
    clearTimeout(start); ground?.done(); ground = paintGround(canvas, cam, towns.map((t) => ({ rx: t.rx, ry: t.ry, season: t.season, r: reach(t === grown ? was : t.part, t) })), !grown && towns.every((t) => t.done)); if (!grown) ground.done();
    dots = route(); bird.sit(...perch(now)); glide(now, true);
  }
  const reach = (p, t) => (t.open ? 58 + (towns.length > 12 ? 74 : 112) * Math.sqrt(p) : 0);      // how far a town's paint has spread

  // the dotted route, dot by dot, leaving out what pins and names cover; lines to the real places of the pins that stand beside them
  function route() {
    const boxes = words(), pts = towns.map((t) => [t.x, t.y]), out = [], r = dice(9); let len = 0, left = 0;
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; let [ox, oy] = b;
      for (let k = 1; k <= 60; k++) { const t = k / 60, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t), x = f(0), y = f(1), s = Math.hypot(x - ox, y - oy); len += s; left -= s; [ox, oy] = [x, y];
        if (left <= 0) { left += 12.5; if (!towns.some((n) => Math.hypot(n.x - x, n.y - y) < 53 * PIN) && !boxes.some((n) => x > n[0] - 6 && x < n[2] + 6 && y > n[1] - 4 && y < n[3] + 4)) out.push({ x: x + (r() - 0.5) * 1.6, y: y + (r() - 0.5) * 1.6, r: 2.1 + r() * 0.9, at: len }); } }
      towns[i + 1].at = len; }
    towns[0].at = 0; for (const d of out) d.at /= len; for (const t of towns) t.at /= len; return out;
  }
  function ink(a, b) {      // draws the part of the route between a and b (0 to 1)
    const { ctx } = ground; ground.units(); ctx.fillStyle = ctx.strokeStyle = '#5d554a';
    for (const d of dots) if (d.at > a && d.at <= b) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); }
    for (const t of towns) if (t.at > a && t.at <= b) { const D = Math.hypot(t.x - t.rx, t.y - t.ry), P = 47 * (cam.k / cam.u), e = (P - 2) / D; if (D < P + 11) continue; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(t.rx, t.ry); ctx.quadraticCurveTo((t.rx + t.x) / 2 + 3, (t.ry + t.y) / 2 - 4, t.x + (t.rx - t.x) * e, t.y + (t.ry - t.y) * e); ctx.stroke(); ctx.beginPath(); ctx.arc(t.rx, t.ry, 4.6, 0, 7); ctx.fill(); }
  }

  // ---------- arriving ----------
  // the route draws itself and the pins pop up along it, in less than a second, while the bird leaves the title for the town that
  // is chosen. Anything the player does ends it at once
  let stage = 'wait', arriveAt = -1, start = 0, later = 0;      // (stage: wait, for the lettering to load; run; set, everything stands. start: the bird is about to take off; later: the paint is about to run)
  function settle() { if (stage === 'set') return; if (stage === 'run') ink(arriveAt, 1); stage = 'set'; for (const b of pins) b.classList.add('up'); }
  function arrive() {
    stage = 'run'; const t0 = performance.now(), T = 860;
    const step = () => { if (stage !== 'run' || !live) return; const p = Math.min(1, (performance.now() - t0) / T); ink(arriveAt, p); towns.forEach((t, i) => { if (t.at <= p) pins[i].classList.add('up'); }); arriveAt = p; if (p < 1) requestAnimationFrame(step); else settle(); };
    requestAnimationFrame(step);
    onTitle(); start = setTimeout(() => bird.fly(...perch(now), cam.k), Math.max(240, now.at * T - 460));
  }
  function onTitle() { const s = q('.bsketch').getBoundingClientRect(), w = world.getBoundingClientRect(); bird.sit(s.left + s.width / 2 - w.left, s.top + s.height * 0.833 - w.top, 1, s.width / (82 * cam.k)); }
  // home from a town: everything is in its place already
  function comeHome() {
    settle(); ink(-1, 1); glide(last, true);
    const [x, y] = perch(last); bird.sit(x + 420 * cam.k, y - 340 * cam.k, -1); bird.fly(x, y, cam.k, null, 620); later = setTimeout(grow, 620);
    if (now !== last) start = setTimeout(() => { bird.fly(...perch(now), cam.k); glide(now); }, grown ? 1720 : 760);
  }
  // the paint of the town runs further while its ring fills up; when the last town is finished the whole country fills with paint
  function grow() {
    if (!grown || !live) return; const t = grown, all = towns.every((o) => o.done), a = reach(was, t), b = all ? 1000 : reach(t.part, t), t0 = performance.now(), T = all ? 2200 : 950, pin = pins[t.i];
    grown = null; pin.classList.remove('waits'); if (t.done) pin.classList.add('won');
    const step = () => { if (!live) return; const p = Math.min(1, (performance.now() - t0) / T); ground.spread(t.i, a + (b - a) * (all ? p * p : 1 - (1 - p) ** 3), p === 1); ink(-1, 1); if (p < 1) requestAnimationFrame(step); else ground.done(); };
    requestAnimationFrame(step);
  }

  // ---------- hands ----------
  let first = { at: -1e6 };      // (the press that chose a town)
  pins.forEach((b, i) => { const t = towns[i];
    on(b, 'click', (e) => {      // (the second press of a double one is meant for the same town, though the map may have moved another one under the hand by then)
      const twice = e.timeStamp - first.at < 450 && e.clientX > 0 && Math.hypot(e.clientX - first.x, e.clientY - first.y) < 20;
      if (t === now || twice) leave(); else { first = { at: e.timeStamp, x: e.clientX, y: e.clientY }; choose(t, false); }
    });
    on(b, 'pointerenter', (e) => { if (e.pointerType === 'mouse') bird.look(px(t)[0]); }); });
  for (const [b, d] of [['.bprev', -1], ['.bnext', 1]]) on(q(b), 'click', (e) => { walk(d); if (e.detail) fly.focus({ preventScroll: true }); });      // (clicked with the mouse: Enter then flies there, as the big button says)
  on(fly, 'click', leave);
  on(document, 'pointerdown', settle, { capture: true });
  on(document, 'keydown', (e) => {
    el.classList.remove('fresh'); if (e.ctrlKey || e.metaKey || e.altKey) return; settle(); if (e.key === 'Enter' && e.repeat) { e.preventDefault(); return; }      // (a key still held down from the page before)
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], end = { Home: towns[0], End: towns[towns.length - 1] }[e.key];
    if (d || end) { e.preventDefault(); const t = end || towns[now.i + d], f = document.activeElement?.closest?.('.pin'); if (!t) return; choose(t, !f); if (f) pins[t.i].focus({ preventScroll: true }); }
    else if (e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); leave(); }
  });
  let rt = 0; const resized = () => { clearTimeout(rt); rt = setTimeout(() => { settle(); layout(); ink(-1, 1); }, 90); }; on(window, 'resize', resized); on(window.visualViewport, 'resize', resized);
  // where the map is larger than its window a mouse can drag it too (a finger does that by itself)
  let drag = null;
  on(view, 'pointerdown', (e) => { if (cam.pan && e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop, far: false }; });
  on(window, 'pointermove', (e) => {
    if (!drag || drag.off || e.pointerType !== 'mouse') return; if (e.buttons === 0) { drag.off = true; el.classList.remove('drag'); return; }      // (let go where the page could not hear it, as over the browser's own menu)
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.far && Math.hypot(dx, dy) < 6) return; drag.far = true; el.classList.add('drag'); view.scrollLeft = drag.l - dx; view.scrollTop = drag.t - dy;
  });
  on(window, 'pointerup', () => { el.classList.remove('drag'); if (drag?.far) setTimeout(() => { drag = null; }); else drag = null; });
  on(view, 'click', (e) => { if (drag?.far && (e.detail || !drag.off)) { e.stopPropagation(); e.preventDefault(); } }, { capture: true });      // (no detail: a key was pressed, long after a drag that was let go unheard)
  // back from a town with the browser's back button: the page is as it was left, so it is made anew (more words may be learned by now)
  on(window, 'pagehide', () => { q('.bwipe').classList.remove('on'); });
  on(window, 'pageshow', (e) => { if (!e.persisted) return; live = false; bird.gone(); for (const id of [start, later, rt]) clearTimeout(id); off.abort(); el.remove(); showBosnia(); });

  if (calm) grown = null; if (grown) { const b = pins[grown.i]; b.classList.add('waits'); b.style.setProperty('--w', (was / grown.part).toFixed(3)); }
  if (home || calm) el.classList.add('still');
  mark(now); write(now, now === grown ? was : 0); layout(); if (!home && !calm) onTitle();
  if (!touch) { if (mayFocus()) fly.focus({ preventScroll: true }); el.classList.add('fresh'); }      // (fresh: no frame round the button until a key is used, its little Enter key says enough)
  // the route keeps clear of the names, so it is drawn when their lettering is there (it is not waited for long)
  const type = document.fonts?.load ? Promise.all(['700 40px Caveat', "400 16px 'Patrick Hand'"].map((f) => document.fonts.load(f, 'Slavu\u0237 \u010d'))).catch(() => {}) : Promise.resolve();
  Promise.race([type, new Promise((r) => { setTimeout(r, 450, 'late'); })]).then((r) => {
    if (!live) return; if (r === 'late') type.then(() => { if (live) { settle(); layout(); ink(-1, 1); } });
    dots = route(); if (calm || stage === 'set') { settle(); ink(-1, 1); } else if (home) comeHome(); else arrive();
  });
}

// the sheet's outline: torn off along its left edge, where the book's rings held it, and a little uneven elsewhere
function tornSheet(w, h) {
  const r = dice(6), p = [], n = (x) => x.toFixed(1), add = (x, y) => p.push(`${n(x)}px ${n(y)}px`), gap = 30;
  for (let x = 6; x < w; x += 22) add(x, r() * 2.4); add(w - r() * 2, 0);
  for (let y = 14; y < h; y += 20) add(w - r() * 3.4, y); add(w, h - r() * 2);
  for (let x = w - 16; x > 6; x -= 22) add(x, h - r() * 2.6); add(5, h);
  for (let y = h - 18; y > 24; y -= gap) { add(4 + r() * 3, y + 10); add(4 + r() * 3, y + 5); add(10 + r() * 2, y + 4); add(12 + r() * 2, y); add(10 + r() * 2, y - 4); add(3 + r() * 3, y - 5); add(5 + r() * 3, y - 11); }
  return `polygon(${p.join(',')})`;
}

// the edge of a painting: strokes of a broad brush that end where they like at the left and the right
function brushFrame(seed) {
  const r = dice(seed * 17 + 5), n = 7, L = [], R = [], pc = (x, y) => `${x.toFixed(1)}% ${y.toFixed(1)}%`;
  for (let i = 0; i < n; i++) { const a = 1.5 + (i / n) * 97, b = 1.5 + ((i + 1) / n) * 97, x = 0.6 + r() * 4.4, z = 99.4 - r() * 4.4, h = b - a;
    R.push(pc(z - 1.6, a + 0.4), pc(z - 0.3, a + h * 0.2), pc(z, a + h * 0.5), pc(z - 0.5, a + h * 0.82), pc(z - 2.2, b - 0.2)); L.unshift(pc(x + 1.8, a + 0.3), pc(x + 0.4, a + h * 0.2), pc(x, a + h * 0.55), pc(x + 0.3, a + h * 0.8), pc(x + 1.7, b - 0.4)); L.splice(0, 5, ...L.slice(0, 5).reverse()); }
  const top = Array.from({ length: 6 }, (_, i) => pc(8 + i * 17, r() * 2.2)), low = Array.from({ length: 6 }, (_, i) => pc(92 - i * 17, 100 - r() * 2.4));
  return `polygon(${[...top, ...R, ...low, ...L].join(',')})`;
}
