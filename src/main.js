import * as THREE from 'three';
import S from './settings.js';
import { shared, setResolution, tags, tag, SUN_DIR, paintGeo, washMat, addHull } from './paper.js';
import { BANK } from './world.js';
import M from './maps/current.js';
import { saveKey, picsKey, keep, makeRoom, mapUrl, MAPS, markFinished, waitsFor, progress, answered } from './maps/index.js';
import { createBird } from './bird.js';
import { createDiver } from './diver.js';
import { createPeople } from './people.js';
import { enliven } from './fauna.js';
import { rng } from './paper.js';
import { look as artLook, setStyle, STYLES, onStyle, stage as townParts } from './paper.js';
import { createDraw } from './look.js';
import { createLight } from './shade.js';
import { createCast } from './cast.js';
import { createPace, sharp } from './pace.js';
import { Flight } from './flight.js';
import { nearest, still } from './rays.js';
import * as audio from './audio.js';
import * as platform from './platform.js';
import * as cards from './cards.js';
import { swatch } from './swatches.js';
import { hint } from './hint.js';
import { reduced } from './sketch.js';
import { showGuide, hideGuide } from './guide.js';
import { createCoach } from './coach.js';
import { fadeCut } from './wipe.js';
import { xpNote } from './hud.js';
import { createEffects } from './fx.js';
import { along } from './arrive.js';
import { createLearn } from './learn.js';
import { isTouch, setupTouch } from './touch.js';

// a map still in development carries a notice that it is a pre-release
if (MAPS.find((m) => m.id === M.id)?.wip) { const b = document.createElement('div'); b.id = 'wip'; b.textContent = 'Work in progress · early pre-release, far from finished'; document.body.append(b); }
const { WORDS, ORDER, CULTURE, text: TEXT, finale: FIN, ambience: AMB = {} } = M;      // the map being played (src/maps/)
const GROUND = M.ground ?? BANK;
audio.loadMapSfx(M.id);
// the town's name where the page mentions it, the way back to the Bosnia map, and (after the finale) the way on to the next town
document.title = 'Slavuj · ' + M.name; for (const e of document.querySelectorAll('.town')) e.textContent = M.name;
document.getElementById('backMap').href = mapUrl(null);
document.getElementById('toMap').addEventListener('click', () => { location.href = mapUrl(null); });
// (the line is read once this town is finished: with the course's plan the next one then waits for nothing but, maybe, its level)
{ const i = MAPS.findIndex((m) => m.id === M.id), nx = MAPS.slice(i + 1).find((m) => m.season);      // (the planned towns, with no season yet, are only pins on the Bosnia map)
  if (nx) document.getElementById('nextMap').innerHTML = nx.soon ? `Next: ${nx.name}, still in development. Coming soon!`
    : waitsFor(MAPS.indexOf(nx))?.level ? `Next: ${nx.name}, which opens at level ${nx.level} of the course.` : `<a href="${mapUrl(nx.id)}">Fly on to ${nx.name} →</a>`; }

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const k = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });      // (a computer with two graphics chips takes the strong one)
renderer.setClearColor(S.colors.paper);
renderer.domElement.id = 'gl'; document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;
const brush = createDraw(renderer);      // (the pixel art trial draws small and scales up; every other look renders straight)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(S.camera.fov, 1, 0.2, 2000);
if (M.bounds) Object.assign(S.world, M.bounds);      // how far out and up this map lets the bird fly
const world = M.build(scene);
for (const b of world.birds || []) b.g.rotation.y = b.ry;      // (those that sit look their way from the start, not only when the town wakes and they turn their heads)
const bird = createBird(); scene.add(bird.root);
// Winter: a town that says where its snow lies (snow: 'white' for whatever is painted white, or a list of paint tags, or both in a list). There the bird
// shivers, its feet sink in where it lands on snow, and some snow comes away on its beak and claws (src/bird.js, "the cold")
const WINTER = !!M.snow, SNOWY = new Set(Array.isArray(M.snow) ? M.snow : []), WHITE = M.snow === 'white' || SNOWY.has('white');
const onSnow = () => { const u = flight.mode === 'perched' && flight.landedOn?.userData; return !!u && !u.person && ((WHITE && u.white) || SNOWY.has(u.tag)); };
const diver = world.diverPos ? createDiver(world.diverPos) : null; if (diver) scene.add(diver.root);      // (Mostar's diver)
const people = createPeople(scene, world, rng(41));
const flight = new Flight(world.colliders, bird);
if (M.swimClamp) flight.swimClamp = M.swimClamp;
people.onScatter = () => audio.flutter();
// the postman's knocks are heard only nearby
people.onKnock = (p) => { if (live) audio.knock(clamp(1 - flight.pos.distanceTo(p) / 22, 0, 1)); };
// animal sounds are quiet and only heard close to the animal: they fade out quickly with distance
const nearGain = (p, r) => clamp(1 - flight.pos.distanceTo(p) / r, 0, 1) ** 1.6;
people.onNeigh = (p) => { if (live) audio.neigh(nearGain(p, 22)); };
people.onMeow = (p) => { if (live) audio.meow(nearGain(p, 11)); };
people.onBark = (p) => { if (live) audio.bark(nearGain(p, 16)); };
// the spectators on the bridge: they keep applauding after the finale, heard from nearby
const crowd = (() => { const w = world.people.filter((p) => p.kind === 'watch'), c = V(0, 0, 0); for (const p of w) c.add(V(p.x, p.y, p.z)); return c.multiplyScalar(1 / Math.max(1, w.length)); })();
let wasDiving = false;
const fountainAt = world.fountain ? V(world.fountain.x, world.fountain.y + 1.4, world.fountain.z) : null;
const crowdN = world.people.filter((p) => p.kind === 'watch').length;
let live = false, behind = 0, nth = 0;      // (behind: how long the journal has been open)

// the canvas always fills the screen by its own style (index.html); the picture follows whatever size it actually has, so a phone
// browser changing its bars or the safe areas (as after the journal opens) never leaves empty strips at the sides
let viewW = 1, viewH = 1;
function resize() {
  const r = renderer.domElement.getBoundingClientRect(), w = Math.max(1, Math.round(r.width || innerWidth)), h = Math.max(1, Math.round(r.height || innerHeight)), px = sharp(Math.min(devicePixelRatio, 2));
  renderer.setPixelRatio(px); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix(); setResolution(w, h, px); brush.resize(w, h, px); viewW = w; viewH = h;
}
addEventListener('resize', resize); visualViewport?.addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
if (window.ResizeObserver) new ResizeObserver(resize).observe(renderer.domElement);
resize(); onStyle.push(() => resize());
const pace = createPace(resize);      // (a little less sharp when the device cannot keep up)

// is the bird standing in the way of a person, animal or moving vehicle heading towards it?
function inWay(b) {
  for (const list of [people.movers, world.movers]) for (const m of list || []) {
    const dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz);
    if (b.y < m.y - 0.3 || b.y > m.y + m.h) continue;
    if (d < m.r + 0.35 + m.v * 0.3 && dx * m.fx + dz * m.fz > -0.1) return true;      // close (sooner for something fast), and ahead of it or beside it
  }
  return false;
}

// ---------- progress (kept between visits) ----------
const params = new URLSearchParams(location.search), fresh = params.has('fresh');
const KEY = saveKey(M.id);   // ?slot=name keeps a separate save
let save = { done: [], finale: false };
try { if (!fresh) save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* no storage */ }
const RENAMED = { asikovanje: 'ljubav' };      // words renamed since a save was made: the save keeps them
const validOrbIds = new Set(world.orbs.map((o) => o.id));
const tidy = (list) => [...new Set((list || []).map((id) => RENAMED[id] || id).filter((id) => validOrbIds.has(id)))];
save.done = tidy(save.done);
// the words learned by answering: only these earn XP on the platform (src/platform.js)
save.learned = tidy(answered(save));
// the town may be open a second time, in another tab, with more learned there since this one was opened: that is never lost
const stored = () => (fresh ? {} : progress(M.id)), allLearned = () => tidy([...answered(stored()), ...save.learned]);
// tell: the player's account hears of it too. What the other tab has comes in as well: all of it, or, if only one of the two was
// started over or skipped to the finale, the words learned there by answering (into a town that was started over here only those it
// did not know by then). alone: they are only noted as learned
function store(tell = true, alone = false) {
  const had = alone ? {} : stored(), alike = !had.restarted === !save.restarted && !had.skipped === !save.skipped, there = tidy(answered(had));
  const more = alike ? had.done || [] : save.restarted ? there.filter((id) => !save.learned.includes(id)) : there;
  const kept = keep(KEY, JSON.stringify({ ...save, over: had.over, done: tidy([...more, ...save.done]), learned: allLearned(), finale: save.finale || (alike && !!had.finale) })); if (tell) platform.push(); return kept;
}
if (save.finale) markFinished(M.id);      // (a map finished before this mark existed)
const painting = new Set();
// journal photos: one frame grabbed from each word's own colouring scene, stored beside the save
const PICS = picsKey(M.id);
// the photos that ship with the game (taken with photos() in src/devcheck.js): shown for any word whose scene the player
// skipped or never saw (skip to the finale). The player's own photo wins, but not for the finale's word (picOf, below).
const BUNDLED = (() => {
  const root = import.meta.glob('../assets/photos/*.jpg', { eager: true, query: '?url', import: 'default' });
  const sub = import.meta.glob('../assets/photos/*/*.jpg', { eager: true, query: '?url', import: 'default' });
  const src = M.id === 'mostar' ? Object.entries(root) : Object.entries(sub).filter(([p]) => p.includes(`/photos/${M.id}/`));
  return Object.fromEntries(src.map(([p, u]) => [p.split('/').pop().slice(0, -4), u]));
})();
let pics = {}, snapId = null;
try { makeRoom(); if (!fresh) pics = JSON.parse(localStorage.getItem(PICS) || '{}') || {}; } catch (e) { /* no storage */ }
for (const [a, b] of Object.entries(RENAMED)) if (pics[a] && !pics[b]) { pics[b] = pics[a]; delete pics[a]; }
const photoQuery = (id) => (M.id === 'mostar' ? `/__photo?id=${id}` : `/__photo?map=${M.id}&id=${id}`);
function keepPic(id, data) {
  if (!data) return; pics[id] = data; keep(PICS, JSON.stringify(pics));      // (no room even so: the photo still shows this session)
}
function grabFrame() {
  const W = canvas.width, H = canvas.height; if (!(W > 0 && H > 0) || renderer.getContext().isContextLost()) return '';      // (nothing to be seen just now: better no photo than a black one)
  const cw = Math.min(W, H * 1.5), ch = cw / 1.5; let from = canvas, at = [(W - cw) / 2, (H - ch) / 2, cw, ch];
  // made smaller by halves: in one go the browser skips pixels, and the fine far lines would come out dotted
  for (let k = 2 ** Math.max(0, Math.floor(Math.log2(cw / 420))); ; k /= 2) {
    const c = document.createElement('canvas'), w = c.width = 420 * k, h = c.height = 280 * k;
    c.getContext('2d').drawImage(from, ...at, 0, 0, w, h); if (k === 1) return c.toDataURL('image/jpeg', 0.74);
    from = c; at = [0, 0, w, h];
  }
}
const paint = (name, instant, haste = 1) => { const t = tag(name); t.painted = true; t.haste = haste; if (instant) t.uT.value = 1e5; else { t.uT.value = 0; painting.add(t); } };
const unpaint = (name) => { const t = tag(name); t.painted = false; t.uT.value = -1e4; painting.delete(t); };

// ---------- orbs ----------
// (how they look, and the golden lily, the landing ring, the bird's shadow and all the drops and feathers: src/fx.js)
const effects = createEffects({ scene, camera, flight, bird, orbHere }); effects.onSnow = onSnow;
const orbs = world.orbs.map((def) => ({ def, id: def.id, w: WORDS[def.id], vis: effects.orb(def), alive: false, done: save.done.includes(def.id), struck: new Set(), grow: 0 }));
// the answers stand in a new order at every visit (in many of the word lists the right one comes first)
for (const { w: { choices: c } } of orbs) for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
const byId = Object.fromEntries(orbs.map((o) => [o.id, o])); effects.orbs = orbs;
// people and animals face somewhere: their scenes are filmed from in front of them (the way they face, averaged for a group)
for (const o of orbs) if (o.def.front === undefined) {
  const who = [...world.people, ...world.animals].filter((p) => o.def.tags.includes(p.tag)); let fx = 0, fz = 0;
  for (const p of who) { fx += Math.sin(p.ry || 0); fz += Math.cos(p.ry || 0); }
  if (who.length && Math.hypot(fx, fz) > who.length * 0.5) o.def.front = Math.atan2(fx, fz);
}
for (const o of orbs) { o.vis.position.copy(o.def.at); if (o.done) for (const t of o.def.tags) paint(t, true); }
const FIRST = orbs.find((o) => o.def.stage === 0);     // the one word to learn before the others appear
const available = (o) => !o.done && (o.def.stage === 0 || (FIRST.done && (o.def.requires || []).every((r) => byId[r].done) &&
  (o.def.stage === 1 || orbs.every((x) => x.done || x.def.stage === 2))));
// Not all in one place at once. Where words hang close together (a table with its cup, its pot and its sugar; a stall with its fruit) one of them
// is out, and the next appears when that one has been learned: so the orbs lie evenly over the town instead of in heaps, and yet every one of them
// comes, none is left out. (apart: no two orbs that are out are nearer to each other than this. An orb that is out stays out.)
const APART2 = S.orb.apart ** 2, crowded = (o) => orbs.some((x) => x !== o && x.alive && !x.done && x.def.at.distanceToSquared(o.def.at) < APART2);
function refreshOrbs(announce) {
  let n = 0;
  for (const o of orbs) if (available(o) && !o.alive && !crowded(o)) { o.alive = true; o.vis.visible = true; o.grow = -flight.pos.distanceTo(o.def.at) / 45; n++; }      // (the nearest first, the rest in a wave out over the town)
  if (announce && n) audio.orbsAppear();
  return n;
}
const allDone = () => orbs.every((o) => o.done);
function showFleur() { if (allDone() && !save.finale && !fleur.visible) { fleur.visible = true; audio.orbsAppear(); say(TEXT.fleur, 9); } }

// the golden fleur-de-lis that starts the finale (src/lily.js)
const fleur = effects.lily(world.fleur);

// the hands of the clock tower: they appear once the clock has been coloured, showing half past eight
const hands = new THREE.Group(); hands.visible = !!byId.sat?.done; scene.add(hands);
if (byId.sat && byId.pola) {
  const mat = washMat('time'), f = byId.pola.def.focus, seed = [f.x, f.y, f.z];
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const g = new THREE.Group(); g.position.set(59.5, BANK + 18.5, -15); g.rotation.y = ry; hands.add(g);
    [[0.52, 0.15, (8.5 / 12) * Math.PI * 2, 2.42], [0.86, 0.1, Math.PI, 2.47]].forEach(([len, w, ang, z]) => {
      const m = new THREE.Mesh(paintGeo(new THREE.BoxGeometry(w, len, 0.05).translate(0, len / 2 - 0.07, 0), { col: '#2c2622', bleed: '#4a3a30', seed, radius: 7, dur: 2.6, hatch: 0 }), mat);
      m.rotation.z = -ang; m.position.z = z; addHull(m, 1.4); g.add(m);
    });
  }
  if (byId.pola.done) tag('time').uT.value = 1e5;
}

// ---------- state ----------
let state = 'play';           // play | cutscene (a word's scene) | words (the question in it) | journal | finale
let started = false, locked = false, noLock = false, paused = false, singing = false, time = 0, cut = null, fin = null;
let toast = '', toastT = 0, freeSingT = 0, singTok = 0, nextCheer = 0;
const inp = { dx: 0, dy: 0, turn: 0, tilt: 0, walk: 0, flap: false, dive: false, takeoff: false, pointer: null };
const STILL = { ...inp };      // (nothing is pressed)
const keys = new Set(), mouse = { x: innerWidth / 2, y: innerHeight / 2 };
const fx = [];

flight.placeAt(world.start.x, world.start.z, Math.atan2(FIRST.def.focus.x - world.start.x, FIRST.def.focus.z - world.start.z));

// which orb the bird has landed at: the object it stands on, or the nearest one it stands beside
// (at: the bird, or a place it might land on, for the ring that shows where to land: src/spots.js)
let afloatAt = null;      // the word it came down at on water: gliding out the last metre or two does not take that word away again
function orbHere(at = flight) {
  if (at === flight && at.mode !== 'swim') afloatAt = null;
  if (at.mode !== 'perched' && at.mode !== 'swim') return null;
  // something small it stands beside comes first, then the thing it stands on.
  // Water words (river, creek) open only while it floats on that water.
  let best = null, bd = 1e9;
  for (const o of orbs) if (o.alive) {
    const z = o.def.swim, n = o.def.near, more = at === flight && o === afloatAt ? 2 : 0;
    if (z) { if (at.mode !== 'swim') continue; const d = Math.hypot(at.pos.x - z.p[0], at.pos.z - z.p[2]); if (d < z.r + more && Math.abs(at.waterY - z.p[1]) < 1 && d + 3 < bd) { best = o; bd = d + 3; } }
    else if (n) { const d = n.p.isVector3 ? at.pos.distanceTo(n.p) : Math.hypot(at.pos.x - n.p[0], at.pos.y - n.p[1], at.pos.z - n.p[2]); if (d < n.r + more && d < bd) { best = o; bd = d; } }      // (some maps write the place as a vector, most as three numbers)
  }
  if (!best && at.mode === 'perched') best = [].concat(at.landedOn?.userData.orb || []).map((id) => byId[id]).find((o) => o?.alive) || null;
  // or: it stands on something of the word's own kind (the dome, the fortress...), close to that word's orb
  const t = at.landedOn?.userData.tag;
  if (!best && at.mode === 'perched' && t) for (const o of orbs) if (o.alive && !o.def.near && !o.def.swim && o.def.tags.includes(t)) {
    const d = Math.hypot(at.pos.x - o.def.at.x, at.pos.z - o.def.at.z);
    if (d < Math.max(6, o.def.size * 1.2) && d < bd) { best = o; bd = d; }
  }
  if (at === flight && at.mode === 'swim') afloatAt = best;
  return best;
}

// ---------- input ----------
function lock() {
  audio.unlock();
  if (noLock) return;
  // a refused lock (browsers refuse for a moment after Esc) just leaves the game paused: click or press a key again.
  // Only a browser without pointer lock at all steers with a free cursor (noLock).
  if (!canvas.requestPointerLock) { noLock = true; return; }
  try { const p = canvas.requestPointerLock(); p?.catch?.(refused); } catch (e) { refused(); }
}
let unlockedAt = -1e9, had = false;      // when the mouse was last let go: a refusal soon after is the browser's cooldown, not a missing feature. had: it was given before, so a refusal only means "not now"
let escAt = -1e9, loose = false, waiting = 0;      // when the player let the mouse go with Esc; flying on with a free mouse until the browser gives it back
let refusals = 0, refusedAt = -1e9;      // how often in a row it was refused. Once: back to the pause card, a click asks again. A browser that goes on refusing must not hold the player there: it is flown with a free mouse, and asked again at every click
function refused() {
  const now = performance.now(); if (now - refusedAt > 200) refusals++; refusedAt = now;      // (one refusal is told twice, by the promise and by the event)
  loose = false; clearTimeout(waiting); if (!had && now - unlockedAt > 2500) { noLock = true; paused = false; } else if (state === 'play') halt();
}
function halt() { if (refusals > 1 && !paused) loose = true; else paused = true; }      // (a pause of the player's own stays one)
// asks for the mouse and flies on with a free one until it comes: mostly that is at once, sometimes late, in a few browsers never
function take() {
  loose = !noLock; lock(); clearTimeout(waiting); if (noLock) { loose = false; return; }
  waiting = setTimeout(() => { if (locked || noLock) return; if (had) refused(); else { loose = false; noLock = true; } }, 1200);
}
// after Esc a browser refuses the mouse for over a second: flying goes on at once with a free cursor, and the mouse is taken as soon as it is given
function resume() {
  paused = false; clearTimeout(waiting); if (noLock) return;
  const wait = escAt + 1350 - performance.now();
  if (wait > 0 && canvas.requestPointerLock) { loose = true; waiting = setTimeout(() => { if (loose && state === 'play' && !paused) take(); else loose = false; }, wait); } else take();
}
// the first card: a click anywhere on it (but not on its links) or Enter flies off, once the town stands
function begin() {
  if (started || !cards.isReady()) return;
  started = true; cards.leaveStart(); $('hud').classList.remove('off'); touch?.enterFullscreen(); take(); refreshOrbs(false); showFleur();
  if (save.finale) audio.setLife({ wind: 1, water: 1, birds: true, city: true });
}
$('start').addEventListener('click', (e) => { const b = e.target.closest('a, button'); if (!b || b.classList.contains('go')) begin(); });
function reload() { if (!fresh) return location.reload(); params.delete('fresh'); const q = params.toString(); location.href = location.pathname + (q ? '?' + q : ''); }
// starting over: the town is empty again. What was learned here by answering stays noted beside it, or a signed-in player's
// account would fill it in again at once (src/platform.js), and so does that it was begun: such a town never locks again.
// over: the account has not been heard since
function restartLevel() {
  const known = allLearned(); try { localStorage.removeItem(PICS); localStorage.removeItem(KEY); } catch (e) { /* */ }
  save = { done: [], finale: false, learned: known, restarted: true, over: true }; keep(KEY, JSON.stringify(save)); reload();      // (what is still learned here until the new page comes goes into the empty town)
}
// skip to the finale (for players too): every word collected and coloured, only the fleur-de-lis and the finale left
function skipToFinale() {
  save = { done: orbs.map((o) => o.id), finale: false, skipped: true, learned: save.learned }; if (store(true, true)) return reload();
  // (a browser that keeps nothing has nothing to load again: the town is coloured as it stands)
  for (const o of orbs) if (!o.done) { for (const t of o.def.tags) paint(t, true); o.done = true; o.alive = o.vis.visible = false; }
  hands.visible = !!byId.sat; hideLearn(); learn.count(renderJournal()); audio.setMusic(0.8); showFleur(); resume();
}
cards.askTwice($('reset'), '', restartLevel, { ask: isTouch ? 'tap again' : 'click again' });
{ const b = $('mute'), show = () => { b.querySelector('.lb').textContent = audio.isMuted() ? 'Sound: off' : 'Sound: on'; b.classList.toggle('muted', audio.isMuted()); }; show();
  b.addEventListener('click', (e) => { e.stopPropagation(); audio.setMuted(!audio.isMuted()); show(); }); }
// A short wait that the player must be able to see: a note in the middle of the page with a brush stirring a pot of paint (index.html, #busy). It is
// there at once, turns while the wait lasts (also while the page itself is busy), and goes when the wait is over. wait(text, work): work is done
// while it shows, after it has had two pictures' time to appear
const busyEl = $('busy'); let waits = 0;
async function wait(text, work) {
  busyEl.querySelector('.lb').textContent = text; busyEl.classList.remove('off'); waits++;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try { return await work(); } finally { if (!--waits) busyEl.classList.add('off'); }
}
// Another look: its paints have to be made for the graphics chip, a handful of them, which used to hold the whole game still for as long as
// that took (on a phone, seconds, with nothing to be seen). Now they are made beside the game where the browser can do that (compileAsync),
// the picture stays as it was until they are ready, and the note says what is going on
let mixing = false;
async function chooseStyle(st) {
  if (mixing) return; mixing = true;
  await wait('Mixing the paints…', async () => {
    const rest = setStyle(st, true);      // (the paints know their new look now; nothing is drawn with them until they are ready)
    try { await Promise.race([Promise.all([renderer.compileAsync(townParts, camera, scene), renderer.compileAsync(scene, camera)]), new Promise((r) => setTimeout(r, 12000))]); } catch (e) { /* drawn as soon as may be */ }
    rest(); mixing = false; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));      // (the first picture in the new look is on the page)
  });
  mixing = false;
}
// the art style trials (the one chosen is remembered in this browser)
{ const NAMES = { watercolor: 'watercolour', pencil: 'coloured pencil', crayon: 'crayon', gouache: 'gouache', spray: 'spray paint', pixel: 'pixel art', cel: 'cel shading', comic: 'comic book', sepia: 'old postcard', blueprint: 'blueprint', pastel: 'pastel', dusk: 'evening', kilim: 'kilim' };
  // the Style button opens a scrollable list of every look; choosing one switches to it at once
  const b = $('style'), list = $('stylelist'), wrap = b.parentElement;
  const open = (on, focus) => {
    wrap.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
    if (on) {      // (below the button or above it, where there is room for it)
      wrap.style.removeProperty('--room'); const r = b.getBoundingClientRect(), below = innerHeight - r.bottom, up = below < list.getBoundingClientRect().height + 14 && r.top > below;
      wrap.classList.toggle('up', up); wrap.style.setProperty('--room', `${Math.round((up ? r.top : below) - 30)}px`);
    }
    if (on) { const o = list.querySelector('.on'); o?.scrollIntoView({ block: 'nearest' }); if (focus) o?.focus({ preventScroll: true }); } else if (focus) b.focus();
  };
  const show = () => { b.querySelector('.lb').innerHTML = '<span class="pre">Style: </span>' + NAMES[artLook.style]; b.setAttribute('aria-label', 'Art style: ' + NAMES[artLook.style]); for (const o of list.children) { const on = o.dataset.s === artLook.style; o.classList.toggle('on', on); o.setAttribute('aria-selected', on); } };
  for (const st of STYLES) { const o = document.createElement('button'); o.type = 'button'; o.dataset.s = st; o.role = 'option'; o.innerHTML = swatch(st) + (NAMES[st] || st); list.append(o); }
  show();
  b.addEventListener('click', (e) => { e.stopPropagation(); open(!wrap.classList.contains('open'), !e.detail); });      // (opened with the keyboard: the keys go on in the list)
  list.addEventListener('click', (e) => { e.stopPropagation(); const o = e.target.closest('button'); if (!o) return; if (o.dataset.s !== artLook.style) chooseStyle(o.dataset.s).then(show); open(false, true); });
  wrap.addEventListener('keydown', (e) => { if (e.code === 'Escape' && wrap.classList.contains('open')) { e.stopPropagation(); open(false, true); } });
  list.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  $('pause').addEventListener('click', (e) => { if (!wrap.classList.contains('open') || wrap.contains(e.target)) return; open(false); if (!e.target.closest('button, a')) e.stopPropagation(); }, true);      // (a click beside the open list only closes it)
  wrap.addEventListener('focusout', (e) => { if (e.relatedTarget && !wrap.contains(e.relatedTarget)) open(false); });      // (Tab leads on: it closes)
  addEventListener('unpaused', () => open(false)); }
{ const ask = { ask: 'Sure?', line: $('pause').querySelector('.what') }, again = isTouch ? 'Tap again' : 'Click again';      // (what cannot be undone is asked twice)
  cards.askTwice($('restart'), `${again} to clear all of ${M.name}'s colours and words.`, restartLevel, ask);
  cards.askTwice($('toFinale'), `${again} to colour everything and fill the journal without learning the words.`, skipToFinale, ask); }
$('toJournal').addEventListener('click', (e) => { e.stopPropagation(); paused = false; openJournal(); });
if (save.done.length) $('resetWrap').style.display = '';
canvas.addEventListener('click', () => { if (started && state === 'play' && !locked) resume(); });
// holding the mouse button tucks the wings for a dive
let mouseDown = false;
canvas.addEventListener('mousedown', (e) => { if (e.button === 0 && started && state === 'play' && !paused && (locked || noLock || loose)) mouseDown = true; });
addEventListener('mouseup', () => { mouseDown = false; }); addEventListener('blur', () => { mouseDown = false; });
$('pause').addEventListener('click', (e) => { if (!e.target.closest('.rare') && !cards.justShown()) resume(); });      // (a click anywhere flies on, but not one that just misses what is asked twice, nor the second of a double tap on the pause button)
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas; if (!locked) unlockedAt = performance.now();
  if (locked) { had = true; paused = false; loose = false; refusals = 0; clearTimeout(waiting); } else if (started && state === 'play' && !noLock) { paused = true; escAt = unlockedAt; }
  // Esc while the word is only being shown. (A moment later: whoever has gone to another window or tab, which the page hears a little after this, finds the question open.
  // refusals: if the browser will not give the mouse back so soon, it is flown on with a free one, and not to the pause card)
  else if (state === 'cutscene' && !cut?.open) { escAt = unlockedAt; refusals = 1; setTimeout(() => { if (document.hasFocus()) closeWords(); }, 50); }
});
document.addEventListener('pointerlockerror', refused);
document.addEventListener('mousemove', (e) => {
  if (locked || ((noLock || loose) && started && state === 'play' && !paused)) { inp.dx += e.movementX; inp.dy += e.movementY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 4) byKeys = false; }
  mouse.x = e.clientX; mouse.y = e.clientY;
});
let byKeys = false;      // steering with the keys rather than the mouse (the hints then speak of them)
addEventListener('keydown', (e) => {
  const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
  if (e.metaKey || e.ctrlKey || e.altKey) { if (e.metaKey) keys.clear(); return; }      // (a shortcut of the browser or the computer. On a Mac the letting go of other keys is never heard while Cmd is down)
  if (e.repeat && code === 'Enter') return e.preventDefault();      // (held a little long, it must not press the next thing as well)
  if (!started) { if (code === 'Enter' && !document.activeElement?.closest('a, button')) begin(); return; }      // (on the first card and the pause card the keys work as on any page)
  const onCard = state === 'play' && paused;
  if (!onCard && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (!onCard) keys.add(code);
  audio.unlock();
  if (state === 'play') {
    if (paused) { if (code === 'Escape' && noLock) resume(); return; }      // only a click or a button resumes (it is what takes the mouse back); with a free mouse Esc does too
    if (/^Arrow|^Key[WASD]$/.test(code)) byKeys = true;
    if (code === 'Escape') { paused = true; document.exitPointerLock?.(); return; }
    if (code === 'Space') inp.takeoff = true;
    if (code === 'KeyE') { const o = orbHere(); if (o) openWords(o); }
    if (code === 'KeyJ' || code === 'Tab') openJournal();
    if (code === 'KeyF') { audio.chirp(); freeSingT = 0.35; }
  } else if (state === 'words') {
    if (code === 'Escape' || (code === 'KeyE' && learn.readable())) closeWords();
    const n = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (n) pick(n[1] - 1);
  } else if (state === 'journal') {
    if ($('card').classList.contains('off') && ['Escape', 'KeyJ', 'Enter'].includes(code)) closeJournal();      // (the keys of the open book and of its pictures: src/learn.js)
  } else if (code === 'Enter' || (code === 'KeyE' && cut && !cut.won)) skipScene();
  else if (code === 'Escape' && !cut?.won && !locked) closeWords();
  else if (code === 'Space' && cut?.ending && !cut.won) hop = true;
});
// on a phone: the touch controls (src/touch.js) and the texts that name keys say what to tap instead
const touch = isTouch ? setupTouch(inp, {
  canPlay: () => started && state === 'play' && !paused,
  onTakeoff: () => { audio.unlock(); inp.takeoff = true; },
  onPause: () => { if (started && state === 'play') paused = true; },
  onSing: () => { if (started && state === 'play' && !paused) { audio.chirp(); freeSingT = 0.35; } },
  canOpen: () => !!orbHere(),
  onOpen: () => { const o = orbHere(); if (o && state === 'play' && !paused) openWords(o); },
}) : null;
if (touch) {
  noLock = true;
  $('skip').textContent = 'skip';
}
addEventListener('keyup', (e) => keys.delete(e.code === 'NumpadEnter' ? 'Enter' : e.code));
addEventListener('blur', () => keys.clear());

// ---------- word list ----------
let busy = false;
// a word's picture: the player's own, else the one that ships with the game, else (live) one taken now; the finale's is the same for everyone: the prepared one
const picOf = (id, live) => (id === FIN.word && BUNDLED[id]) || pics[id] || BUNDLED[id] || (live ? snapshot(id) : '');
// how all the learning moments look and move: src/learn.js
const learn = createLearn({ M, audio, touch: !!touch, picture: picOf, onPick: (i) => pick(i), onClose: () => { if (state === 'words') closeWords(); } });
async function pick(i) {
  if (busy || state !== 'words' || !cut) return; const o = cut.o; if (o.struck.has(i) || i >= o.w.choices.length) return;
  const word = o.w.choices[i], right = word === o.w.word;
  busy = singing = true; learn.sing(i); audio.unlock();
  if (right) { learned(o, false); if (!noLock) lock(); }      // (take the mouse back while we still have the click)
  await audio.speak(word);                       // the answer only shows once the bird has chirped it
  singing = false;
  if (right) { audio.underline(0.45); await learn.right(i); busy = false; finishScene(); }
  else { o.struck.add(i); audio.scribble(0.32); learn.wrong(i); busy = false; }
}

// ---------- cutscene cameras ----------
// Each orb has its own way of being filmed (close, wide, or close then wide). The distance is
// worked out so the whole object, and the bird perched on it, fit inside the picture.
const losRay = new THREE.Raycaster(), _box = new THREE.Box3();
const idsOf = (c) => [].concat(c.userData.orb || []);
function blocked(from, to, stop) {
  const d = to.clone().sub(from), len = d.length(); if (len - stop < 0.5) return false;
  losRay.set(from, d.normalize()); losRay.far = len - stop;
  return !!nearest(losRay, world.colliders);
}
const dirOf = (a, el = 0) => V(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
function fitDist(r) { const t = Math.tan(THREE.MathUtils.degToRad(S.cutscene.fov) / 2); return r / Math.sin(Math.min(Math.atan(t * 0.74), Math.atan(t * aspect() * 0.92))); }
const aspect = () => (camera.aspect > 0 ? camera.aspect : 1.6);
function ownSphere(o) {
  const d = o.def, box = new THREE.Box3();
  if (d.frame) return new THREE.Sphere(V(...d.frame.focus), d.frame.r);      // a set framing (the part that is solid is not all of the thing)
  for (const c of world.colliders) if (idsOf(c)[0] === o.id && !c.userData.person) { c.geometry.boundingBox || c.geometry.computeBoundingBox(); box.union(_box.copy(c.geometry.boundingBox).applyMatrix4(c.matrixWorld)); }
  const s = box.isEmpty() ? null : box.getBoundingSphere(new THREE.Sphere());
  return s && s.radius < d.size * 2.2 && s.radius > d.size * 0.35 ? s : new THREE.Sphere(d.focus.clone(), d.size);
}
const sideOf = (f) => (M.sideOf ? M.sideOf(f) : Math.abs(f.x) < 14 ? 0 : f.x < 0 ? Math.PI / 2 : -Math.PI / 2);     // look from the river side
// is any part of the thing (its middle, its sides, its top) hidden from this camera position?
const _r = V(0, 0, 0), _u = V(0, 1, 0), _t = V(0, 0, 0);
// rays only see the outside of things, so a camera standing inside a house sees "nothing in the way"
const _inv = new Map(), _lp = V(0, 0, 0), _bb = new THREE.Box3();
const bigs = new Set(), _up = V(0, 1, 0), upRay = new THREE.Raycaster();
// the big things (the cliffs, the ground) are not boxes: look straight up, and if the first thing above is the
// inside of a surface, the point is buried in it
function buried(p) {
  if (!bigs.size) for (const c of world.colliders) { const g = c.geometry; g.boundingBox || g.computeBoundingBox(); if (_bb.copy(g.boundingBox).applyMatrix4(c.matrixWorld).getSize(_lp).length() > 40 && !c.userData.water) bigs.add(c); }
  const list = [...bigs], mats = list.map((c) => c.material.side);
  for (const c of list) c.material.side = THREE.DoubleSide;
  upRay.set(p, _up); upRay.far = 400; const h = upRay.intersectObjects(list, false)[0];
  list.forEach((c, i) => { c.material.side = mats[i]; });
  return !!h && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0;
}
function inside(p, pad = 0.35) {
  if (buried(p)) return true;
  for (const c of world.colliders) {
    const g = c.geometry; g.boundingBox || g.computeBoundingBox();
    if (c.userData.water) continue;
    let m = c.userData.person ? null : _inv.get(c);
    if (!m) {
      m = c.matrixWorld.clone().invert();
      if (_bb.copy(g.boundingBox).applyMatrix4(c.matrixWorld).getSize(_lp).length() > 40) m.big = true;     // the cliffs, the ground: their box is mostly air
      if (!c.userData.person) _inv.set(c, m);
    }
    if (m.big) { bigs.add(c); continue; }
    _lp.copy(p).applyMatrix4(m); const sc = c.matrixWorld.getMaxScaleOnAxis() || 1;
    if (_bb.copy(g.boundingBox).expandByScalar(pad / sc).containsPoint(_lp)) return true;
  }
  return false;
}
function covered(from, c, r) {
  if (inside(from) || blocked(from, c, r)) return true;
  _r.subVectors(c, from).cross(_u).normalize(); const k2 = r * 0.6;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) { _t.copy(c).addScaledVector(_r, a * k2); _t.y += b * k2; if (blocked(from, _t, r * 0.75)) return true; }
  return false;
}
function closeShot(o, bird, dur) {
  const sp = ownSphere(o), c = sp.center.clone(); let r = sp.radius;
  if (bird) { const d = bird.distanceTo(c) + 0.9; if (d > r) { const nr = (r + d) / 2; c.add(bird.clone().sub(c).setLength(nr - r)); r = nr; } }
  // something with a front (a building's entrance, a face) is filmed from a front three-quarter view; the rest from the river side
  const front = o.def.front, dist = fitDist(r * 1.1), base = front ?? sideOf(o.def.focus), hid = (p) => covered(p, c, r) || (bird && blocked(p, bird, 0.7));
  const offs = front !== undefined ? [0.45, -0.45, 0, 0.9, -0.9, 1.35, -1.35, 1.9, -1.9, 2.5, -2.5, Math.PI] : [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI, 2.5, -2.5];
  const els = [0.3, 0.5, 0.75, 1.05], tries = front !== undefined ? offs.flatMap((off) => els.map((el) => [el, off])) : els.flatMap((el) => offs.map((off) => [el, off]));      // a front: stay near it, rise if needed
  for (const [el, off] of tries) {
    const a = base + off, from = c.clone().addScaledVector(dirOf(a, el), dist);
    if (hid(from)) continue;
    for (const turn of [0.4, -0.4, 0.15, -0.15]) {
      const to = c.clone().addScaledVector(dirOf(a + turn, el + 0.05), dist * 0.96);
      if (!hid(to) && [0.25, 0.5, 0.75].every((e) => !hid(from.clone().lerp(to, e)))) return { from, to, lookFrom: c, lookTo: c, dur, r, c };     // clear the whole way, not only at its ends
    }
  }
  return { from: c.clone().addScaledVector(dirOf(base, 1.2), dist), to: c.clone().addScaledVector(dirOf(base + 0.3, 1.2), dist * 0.96), lookFrom: c, lookTo: c, dur, r, c };
}
// ---------- a small thing in its scene ----------
// every piece of a word's colours round its place, as it is drawn: its box, how much of it there is to see (a quarter of its surface), and which
// way it faces; the nearest first. So a newspaper is measured, not its reader
const drawn = new Map(); let movers = null;
function piecesOf(o) {
  if (drawn.has(o.id)) return drawn.get(o.id);
  if (!movers) { movers = new Map(); const still = new Set(Object.values(tags).map((t) => t.mesh)); scene.traverse((m) => { const u = m.isMesh && !m.isInstancedMesh && !still.has(m) && m.material.uniforms?.uT; if (u) movers.set(u, [...(movers.get(u) || []), m]); }); }
  const d = o.def, reach = Math.max(1.2, d.size * 1.5), out = [], p = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  const take = (g, v0, n, m) => {
    const q = { box: new THREE.Box3(), mid: V(0, 0, 0), a: 0, n: [0, 0, 0, 0, 0, 0] };
    for (let i = v0; i < v0 + n; i += 3) {
      for (let j = 0; j < 3; j++) { p[j].fromBufferAttribute(g.attributes.position, g.index ? g.index.getX(i + j) : i + j); if (m) p[j].applyMatrix4(m); q.box.expandByPoint(p[j]); }
      const { x, y, z } = _t.subVectors(p[1], p[0]).cross(p[2].sub(p[0])), l = Math.hypot(x, y, z); if (!l) continue;
      q.a += l / 8; [x * x, y * y, z * z, x * y, y * z, x * z].forEach((v, k) => { q.n[k] += v / l / 8; });
    }
    if (q.a && q.box.distanceToPoint(d.focus) < reach) { q.box.getCenter(q.mid); out.push(q); }
  };
  for (const n of d.tags) {
    const t = tag(n); for (const s of t.subs) if (s.ranges.length && s.box.distanceToPoint(d.focus) < reach) for (const [v0, cnt] of s.ranges) take(t.mesh.geometry, v0, cnt);
    for (const m of movers.get(t.uT) || []) { m.updateWorldMatrix(true, false); take(m.geometry, 0, (m.geometry.index || m.geometry.attributes.position).count, m.matrixWorld); }
  }
  out.sort((x, y) => x.mid.distanceTo(d.focus) - y.mid.distanceTo(d.focus)); drawn.set(o.id, out); return out;
}
const shareOf = (a, dist) => a / ((dist * Math.tan(THREE.MathUtils.degToRad(S.cutscene.fov) / 2) * 2) ** 2 * aspect());      // (of the whole picture)
// what the camera goes up to. Pieces that touch are one thing (a stick with its handle); from the one at the orb on, as many of them as
// still show well from near (some leaves, not the whole avenue). crowd: so many at least, for a word that means more than one (tracks)
const NEAREST = 0.95, SMALL = 0.0095, WELL = 0.0095, together = new Map();
function thingOf(o) {
  const all = piecesOf(o); if (!all.length) return null;
  let list = together.get(o.id);
  if (!list) {
    list = []; const free = new Set(all), touch = all.length < 700;
    for (const q of all) {
      if (!free.delete(q)) continue; const one = { box: q.box.clone(), n: [...q.n], a: q.a, d: q.mid.distanceTo(all[0].mid) }, next = [q];
      while (touch && next.length) { _box.copy(next.pop().box).expandByScalar(0.03); for (const w of free) if (w.box.intersectsBox(_box)) { free.delete(w); next.push(w); one.box.union(w.box); one.a += w.a; w.n.forEach((v, k) => { one.n[k] += v; }); } }
      list.push(one);
    }
    list.sort((x, y) => x.d - y.d); together.set(o.id, list);
  }
  let best = null;
  for (const pad of [1.9, 1.5, 1.15]) {
    const box = new THREE.Box3(), n = [0, 0, 0, 0, 0, 0]; let a = 0;
    for (const [i, q] of list.entries()) {
      box.union(q.box); a += q.a; q.n.forEach((v, k) => { n[k] += v; }); if (i + 1 < Math.min(list.length, o.def.crowd || 1)) continue;
      const r = box.getSize(_t).length() / 2, dist = Math.max(NEAREST, fitDist(r * pad)), share = shareOf(a, dist), well = share >= WELL;
      if (!best || (well && (!best.well || i > best.i)) || (!best.well && share > best.share)) best = { c: box.getCenter(V(0, 0, 0)), r, dist, share, a, n: [...n], i, well };
    }
  }
  return best;
}
const birdIn = (p, c, bird) => { _r.subVectors(c, p); const t = _t.subVectors(bird, p).dot(_r) / _r.lengthSq(); return p.distanceTo(bird) < 0.75 || (t > 0 && (1 - t) * _r.length() > 0.12 && _t.copy(p).addScaledVector(_r, t).distanceTo(bird) < 0.42); };      // (in front of it; beside it or behind it a bird is welcome)
// Beside the bird a small thing (a cup, a bee) would be a speck. So its scene begins with both in one picture, and while the paint
// comes the camera goes up to the thing itself, to the side it is seen best from, by a way where nothing stands in between, the bird neither
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function goNear(o, s, birds) {
  const look = V(0, 0, 0).subVectors(s.lookTo, s.to).normalize(), k = Math.tan(THREE.MathUtils.degToRad(S.cutscene.fov) / 2) * Math.hypot(1, aspect()); let now = 0;
  for (const q of piecesOf(o)) {      // (a piece as big as half the picture is big enough, wherever its middle is)
    _t.subVectors(q.mid, s.to); const z = _t.dot(look), off = Math.sqrt(Math.max(0, _t.lengthSq() - z * z)), half = Math.max(z, 0.3) * k, R = q.box.getSize(_r).length() / 2;
    if (z + R > 0.3 && off < half + R) now += R > half * 0.5 ? SMALL : off < half ? shareOf(q.a, z) : 0;
  }
  const th = now < SMALL ? thingOf(o) : null; if (!th || th.share < now * 1.35 || th.dist > s.to.distanceTo(th.c) * 0.7) return s;
  const { c, r, dist } = th, a = Math.atan2(s.from.x - c.x, s.from.z - c.z), far = s.from.distanceTo(s.lookFrom);
  const held = world.colliders.find((w) => w.userData.person && _box.copy(w.geometry.boundingBox || (w.geometry.computeBoundingBox(), w.geometry.boundingBox)).applyMatrix4(w.matrixWorld).expandByScalar(0.3).containsPoint(c)), H = held?.matrixWorld.elements;
  const clear = (p, q, stop) => { const len = p.distanceTo(q); if (len <= stop) return true; losRay.set(p, V(0, 0, 0).subVectors(q, p).divideScalar(len)); losRay.far = len - stop; return !nearest(losRay, world.colliders, (w) => w !== held); };
  const body = (p) => { if (!H) return false; const x = c.x - p.x, z = c.z - p.z, t = clamp(((H[12] - p.x) * x + (H[14] - p.z) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(p.x + x * t - H[12], p.z + z * t - H[14]) < Math.min(0.24, Math.hypot(c.x - H[12], c.z - H[14]) * 0.8) && p.y + (c.y - p.y) * t < H[13] + Math.abs(H[5]) / 2 + 0.2; };      // (whoever holds it stands in front of it)
  const seen = (p) => clear(p, c, r + 0.05) && !body(p) && !birds.some((b) => birdIn(p, c, b)) && !inside(p, 0.15);
  // glasses, an owl: seen from in front of whoever wears it or is it, a little from the side
  const whose = [...world.people, ...world.animals].filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 0.9 && c.y > p.y - 0.2 && c.y < p.y + 2.3).sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z))[0];
  const at = (az, el, m) => c.clone().addScaledVector(dirOf(az, el), m), ways = [];
  for (const el of [0.2, 0.35, 0.5, 0.7, 0.9, 1.15]) for (const off of [0.2, 0.5, 0.8, 1.15, 1.5, 1.9, 2.3, 2.7, 3.1].flatMap((x) => [x, -x])) {
    const v = dirOf(a + off, el), n = th.n, faces = (n[0] * v.x * v.x + n[1] * v.y * v.y + n[2] * v.z * v.z + 2 * (n[3] * v.x * v.y + n[4] * v.y * v.z + n[5] * v.x * v.z)) / th.a;
    ways.push([1.3 * faces - 0.3 * Math.abs(off) - 0.75 * Math.abs(el - 0.4) + (whose ? 0.4 * Math.cos(Math.abs(turnOf(a + off - (whose.ry || 0))) - 0.7) : 0), off, el]);
  }
  for (const [, off, el] of ways.sort((x, y) => y[0] - x[0])) {
    const to = at(a + off, el, dist), drift = at(a + off + Math.sign(off) * 0.16, el + 0.03, dist * 0.97); if (!seen(to) || !seen(drift)) continue;
    const way = (from) => !inside(from, 0.15) && clear(from, to, 0) && [0.3, 0.6, 0.85].every((e) => !inside(from.clone().lerp(to, e), 0.15) && !birds.some((b) => from.clone().lerp(to, e).distanceTo(b) < 0.75));
    // from where the scene begins anyway; too far round for one sweep: it begins over there; nothing else free: straight up to it
    const over = s.lookFrom.clone().addScaledVector(dirOf(a + off, Math.max(el, 0.3)), far), start = [Math.abs(off) <= 1.2 && s.from, !s.set && !blocked(over, s.lookFrom, s.r) && !birds.some((b) => blocked(over, b, 0.7)) && over, at(a + off, el, dist * 3), at(a + off, el, dist * 2)].find((f, i) => f && way(f));
    const calm = reduced();      // (whoever wants less motion is there from the beginning, and only drifts a little)
    if (start) return { ...s, from: calm ? to : start, to, drift, lookFrom: !calm && (start === s.from || start === over) ? s.lookFrom : c, lookTo: c, near: true, thing: th };
  }
  return s;
}
function wideShot(o, dur) {
  const f = o.def.focus, pts = [];
  for (const t of o.def.tags) for (const s of tag(t).subs) { const p = s.box.getCenter(V(0, 0, 0)); if (p.distanceTo(f) < 105) pts.push(p); }
  let c, r;
  if (pts.length > 1) { c = V(0, 0, 0); for (const p of pts) c.add(p); c.multiplyScalar(1 / pts.length); r = Math.min(75, Math.max(...pts.map((p) => p.distanceTo(c))) + 4); }
  else { c = f.clone().lerp(V(0, GROUND, 0), 0.45); r = 34; }
  const dist = clamp(fitDist(r), 55, 150), dx = f.x - c.x, dz = f.z - c.z, sky = o.def.sky ?? (f.y > 40);
  const az = Math.hypot(dx, dz) > 6 ? Math.atan2(dx, dz) : sideOf(f) + 0.2, lookFrom = f.clone().lerp(c, 0.5);
  const make = (off, el) => ({ from: c.clone().addScaledVector(dirOf(az + off, el), dist), to: c.clone().addScaledVector(dirOf(az + off + 0.22, el + 0.07), dist * 1.08), lookFrom, lookTo: c, dur, pts, wide: true });
  if (sky) return make(0, 0.06);
  // no cloud between the camera and what is being coloured, and at least half of it not behind houses and hills
  const some = pts.filter((_, i) => i % Math.ceil(pts.length / 24) === 0); let clear = null;
  for (const el of [0.6, 0.45, 0.78, 0.32]) for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
    const sh = make(off, el); if (cloudHit(sh.from, lookFrom) || cloudHit(sh.to, c) || cloudHit(sh.from, f) || cloudHit(sh.to, f)) continue;
    if (some.filter((p) => blocked(sh.from, p, 2) || blocked(sh.to, p, 2)).length <= some.length / 2) return sh;
    clear ||= sh;
  }
  return clear || make(0, 0.6);
}
const _ab = V(0, 0, 0), _ac = V(0, 0, 0);
function cloudHit(a, b) {
  _ab.subVectors(b, a); const L = _ab.lengthSq();
  return world.clouds.some((cl) => { const t = clamp(_ac.subVectors(cl.c, a).dot(_ab) / L, 0, 1); return _ac.copy(a).addScaledVector(_ab, t).distanceTo(cl.c) < cl.r; });
}
// every word has one set camera: framed for the spot where the bird usually stands for it (the surface under
// its orb, or the spot it opens from), not for wherever the bird happens to be, so the scene is the same every time
const birdSpots = new Map();
function birdSpot(o) {
  if (!birdSpots.has(o.id)) {
    const d = o.def, h = flight.cast(d.at.clone(), V(0, -1, 0), 80);
    birdSpots.set(o.id, h && flight.landable(h) ? h.point.clone().setY(h.point.y + 0.5) : d.near ? V(...d.near.p) : d.swim ? V(...d.swim.p) : null);
  }
  return birdSpots.get(o.id);
}
const fixedShots = new Map();
function setShots(o, real) {      // (framed for the window's shape: worked out again if the window changes shape)
  let f = fixedShots.get(o.id); if (!f || Math.abs(f.aspect - aspect()) >= 0.01) fixedShots.set(o.id, f = { shots: shotsFor(o, birdSpot(o)), aspect: aspect() });
  const s = f.shots[0];      // (real: where the bird is now. Only if it sits in the way of a camera that comes near, another way is taken)
  return real && s.near && [0.5, 0.75, 1].some((e) => birdIn(s.from.clone().lerp(s.to, e), s.thing.c, real)) ? shotsFor(o, birdSpot(o), real) : f.shots;
}
// visibleFirst: everything of this word the first shot can see is coloured in that shot; a second shot is added only
// for what is left, framed on those (if nothing is left, it is one close shot)
const splits = new Map();
function visibleSplit(o, bird) {
  const d = o.def, C = S.cutscene, key = o.id + '|' + aspect().toFixed(2); if (splits.has(key)) return splits.get(key);
  const t = tag(d.tags[0]), s1 = closeShot(o, bird, 4), cam = new THREE.PerspectiveCamera(C.fov, aspect(), 0.2, 3000);
  cam.position.lerpVectors(s1.from, s1.to, 0.75); cam.lookAt(s1.lookFrom.clone().lerp(s1.lookTo, 0.75)); cam.updateMatrixWorld();
  const seen = (c) => { const q = c.clone().project(cam); return q.z < 1 && Math.abs(q.x) < 0.92 && Math.abs(q.y) < 0.85 && !blocked(cam.position, c, 0.35); };
  const vis = [], rest = [];
  for (const sub of t.subs) (seen(sub.box.getCenter(V(0, 0, 0))) ? vis : rest).push(sub);
  if (!t.split) {      // their colouring: the ones in view start at once, the rest just after the cut
    t.split = true; let mesh = null; scene.traverse((m) => { if (!mesh && m.isMesh && m.material?.uniforms?.uT === t.uT && m.geometry.attributes.aAni) mesh = m; });
    const an = mesh.geometry.attributes.aAni; let end = 0;
    for (const sub of t.subs) { const first = vis.includes(sub); for (const [v0, cnt] of sub.ranges) for (let i = v0; i < v0 + cnt; i++) { const dl = first ? Math.min(an.getY(i), 0.4) : Math.max(an.getY(i), 2.9); an.setY(i, dl); end = Math.max(end, dl + an.getZ(i)); } }
    an.needsUpdate = true; t.end = end;
  }
  let shots;
  if (!rest.length) shots = [closeShot(o, bird, C.closeDuration)];
  else {
    const c = V(0, 0, 0); for (const sub of rest) c.add(sub.box.getCenter(V(0, 0, 0))); c.multiplyScalar(1 / rest.length);
    const r = Math.max(...rest.map((sub) => sub.box.getCenter(V(0, 0, 0)).distanceTo(c) + sub.box.getSize(V(0, 0, 0)).length() / 2)) + 0.5;
    const sv = d.secondView;      // (a set view, where no automatic one can see them all: carpets facing each other across a street)
    shots = [s1, sv ? { from: V(...sv.from), to: V(...sv.to), lookFrom: V(...sv.look), lookTo: V(...sv.look), dur: C.wideDuration - 4, wide: true } : closeShot({ id: '', def: { ...d, focus: c, size: r } }, null, C.wideDuration - 4)];
  }
  splits.set(key, shots); return shots;
}
function shotsFor(o, bird, real) {
  const d = o.def, C = S.cutscene, wide = (v, dur) => (v ? { from: V(...v.from), to: V(...v.to), lookFrom: V(...v.look), lookTo: V(...(v.lookTo || v.look)), dur, wide: true } : wideShot(o, dur));
  if (d.visibleFirst) return visibleSplit(o, bird);
  // view: a set first shot (where the automatic camera's view would be blocked)
  const first = (dur) => goNear(o, d.view ? { from: V(...d.view.from), to: V(...d.view.to), lookFrom: V(...d.view.look), lookTo: V(...d.view.look), dur, c: V(...d.view.look), r: 0.5, set: true } : closeShot(o, bird, dur), [bird, real].filter(Boolean));
  if (d.groups) { if (d.groupPaint) groupPaint(o); return [first(4), ...d.groups.map((gr) => gr.view ? { from: V(...gr.view.from), to: V(...gr.view.to), lookFrom: V(...gr.view.look), lookTo: V(...gr.view.look), dur: 2.8, c: V(...gr.view.look), r: 0.5, set: true } : closeShot({ id: '', def: { ...d, focus: V(...gr.focus), size: gr.size, front: gr.front } }, null, 2.8))]; }      // a close look at each group
  if (M.id === 'mostar' && d.id === 'rijeka') return [{ from: V(7, 20, 70), to: V(-4, 32, 86), lookFrom: V(1, 1, 26), lookTo: V(0, 4, 0), dur: C.wideDuration, wide: true }];
  if (d.shot === 'bridge') return [{ from: V(8.5, 6.5, 52), to: V(-8, 12, 46), lookFrom: V(0, 13, 0), lookTo: V(0, 13.5, 0), dur: 9.5, wide: true }];
  if (d.shot === 'close') return [first(C.closeDuration)];
  if (d.shot === 'wide') return [wide(d.wideView, C.wideDuration)];      // (for a word that names a whole, like an orchard or a gorge: one near piece would show something else)
  // the rest is in one other small spot: a second close look there instead of a wide view from above
  if (d.second) { const s2 = d.second; return [first(4), s2.view ? { from: V(...s2.view.from), to: V(...s2.view.to), lookFrom: V(...s2.view.look), lookTo: V(...(s2.view.lookTo || s2.view.look)), dur: C.wideDuration - 4, c: V(...s2.view.look), r: 0.5, set: true } : closeShot({ id: '', def: { ...d, focus: V(...s2.focus), size: s2.size, front: s2.front } }, null, C.wideDuration - 4)]; }
  return [first(4), wide(d.wideView, C.wideDuration - 4)];      // (wideView: a set one, a pan across the whole town, for something that is everywhere)
}
// The question waits in the first picture. So whatever colours there gets the time to finish, and what the next picture shows holds back until then
// (at: seconds after the paint begins). A word with one wide picture has nothing to wait for
const HOLD = 4.4, retimed = new Set();
function retime(o, at) {
  if (retimed.has(o.id)) return; retimed.add(o.id);
  const of = new Map(); let least = 1e9; for (const n of o.def.tags) of.set(tag(n).uT, { t: tag(n), rest: false });
  const all = new Map(); scene.traverse((m) => { const a = m.isMesh && m.geometry.attributes.aAni, g = a && of.get(m.material?.uniforms?.uT); if (g) all.set(a, g); });
  for (const [a, g] of all) for (let i = 0; i < a.count; i++) if (a.getY(i) >= 1.6) { g.rest = true; least = Math.min(least, a.getY(i)); }      // (what colours at once begins within half a second, the rest after about two)
  if (least > 1e8) return;
  for (const [a, g] of all) if (g.rest) { for (let i = 0; i < a.count; i++) if (a.getY(i) >= 1.6) a.setY(i, a.getY(i) + at - least); a.needsUpdate = true; }
  for (const g of of.values()) if (g.rest) g.t.end += at - least;
}
// groupPaint: each piece colours while its own close shot is on screen (the one by the orb in the first shot)
function groupPaint(o) {
  const d = o.def, t = tag(d.tags[0]); if (t.grouped) return; t.grouped = true;
  let mesh = null; scene.traverse((m) => { if (!mesh && m.isMesh && m.material?.uniforms?.uT === t.uT && m.geometry.attributes.aAni) mesh = m; });
  const an = mesh.geometry.attributes.aAni, P = S.cutscene.paintDelay; let end = 0;
  for (const sub of t.subs) {
    const c = sub.box.getCenter(V(0, 0, 0)), k = d.groups.findIndex((gr) => Math.hypot(gr.focus[0] - c.x, gr.focus[2] - c.z) < gr.size + 2);
    for (const [v0, cnt] of sub.ranges) for (let i = v0; i < v0 + cnt; i++) {
      const dur = Math.min(an.getZ(i), 2), dl = k < 0 ? Math.min(an.getY(i), 0.4) : 4 - P + 2.8 * k + 0.3;
      an.setY(i, dl); an.setZ(i, k < 0 ? Math.min(an.getZ(i), 4 - P - 0.3) : dur);      // (each finishes before its shot ends)
      end = Math.max(end, dl + an.getZ(i));
    }
  }
  an.needsUpdate = true; t.end = end;
}
// used from the console to check every orb's camera without playing through it
function checkShots() {
  const cam = new THREE.PerspectiveCamera(S.cutscene.fov, aspect(), 0.1, 3000), out = {}, D = V(0, -1, 0);
  const inFrame = (p) => { const q = p.clone().project(cam); return q.z < 1 && Math.abs(q.x) < 0.96 && Math.abs(q.y) < 0.76; };
  for (const o of orbs) {
    const d = o.def, probs = [], bird = birdSpot(o);
    for (const [si, s] of shotsFor(o, bird).entries()) for (const e of [0, 0.25, 0.5, 0.75, 1]) {
      cam.position.lerpVectors(s.from, s.to, e); cam.lookAt(s.lookFrom.clone().lerp(s.lookTo, e)); cam.updateMatrixWorld();
      if (inside(cam.position, 0.1)) probs.push(`camera ${e} inside something`);
      if (s.set || (s.near && e)) continue;      // a view set by hand (checked by eye); a camera on its way to a small thing (goNear has looked)
      if (s.wide) { if (s.pts) { const n = s.pts.filter(inFrame).length; if (n < Math.min(s.pts.length, 2) || n / s.pts.length < 0.6) probs.push(`wide ${e}: only ${n}/${s.pts.length} in frame`); } continue; }
      const right = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inFrame(s.c.clone().addScaledVector(right, a * s.r).addScaledVector(up, b * s.r))) probs.push(`close ${e}: object cut off`);
      if (bird && si === 0 && !inFrame(bird)) probs.push(`close ${e}: bird cut off`);      // (only the first shot is where the bird is)
      if (covered(cam.position, s.c, s.r)) probs.push(`close ${e}: view blocked`);
      if (bird && si === 0 && blocked(cam.position, bird, 0.7)) probs.push(`close ${e}: bird hidden`);
      if (cam.position.y < 0.6) probs.push('camera under water');
    }
    if (probs.length) out[o.id] = [...new Set(probs)];
  }
  const fprobs = [];
  for (const [si, s] of (FIN.shots || []).entries()) for (const e of [0, 0.25, 0.5, 0.75, 1]) {
    cam.position.lerpVectors(s.from, s.to, e);
    if (inside(cam.position, 0.1)) fprobs.push(`finale shot ${si} at ${e} inside something`);
    if (cam.position.y < 0.6) fprobs.push(`finale shot ${si} at ${e} under water`);
  }
  if (FIN.photo) {
    if (inside(FIN.photo.from, 0.1)) fprobs.push('finale photo inside something');
    if (FIN.photo.from.y < 0.6) fprobs.push('finale photo under water');
  }
  if (fprobs.length) out[FIN.word] = [...new Set(fprobs)];
  return out;
}

// ---------- a word's scene, and the question in it ----------
// First the thing itself: its orb bursts, the paint comes, the camera stays with it. Then the question opens beside it, and the picture
// moves over to make room. The right answer writes the word under its painting, and what else the word names is coloured. Whoever closes
// the question takes the colour away again: the word is still to be learned.
const look = new THREE.Vector3();
// also (on a map's orb): pieces of other words without which the picture would show something else, like the engine and the other wagons for "train".
// They colour along with it, twice as fast (their paint sets out late, for a scene of their own), and turn back to paper when its scene is over
const guestsOf = (o) => (o.def.also || []).filter((n) => !tag(n).painted), HASTE = 2;
// Enter does at once what is still to come: the thing is in colour and the question opens; after the answer the scene is over. The finale too
function skipScene() {
  if (state === 'cutscene' && cut && !cut.ending) {
    const c = cut, o = c.o; if (!c.started) audio.paintWash(1);
    for (const t of o.def.tags) { paint(t, c.won || !c.more); if (!c.won && c.more) tag(t).uT.value = c.hold; } for (const n of c.guests) paint(n, true);
    c.started = true; o.vis.visible = false; if (o.id === 'sat') hands.visible = true;
    if (!c.won) { c.t = Math.max(c.t, c.ask); c.aside = 1; }
    else { c.snapped = true; c.t = c.dur; audio.stopSong(); singTok++; singing = false; }
  } else if (state === 'finale' && fin && !fin.ending && fin.t < 25.5) {
    for (const n of ['sing', 'sky', 'photo', 'birds', 'city', 'murmur', 'jump']) fin.ev.add(n);
    fin.t = 26; audio.stopSong(); singing = false; audio.setLife({ wind: 1, water: 1, birds: true, city: true, murmur: 0.5 }); applyAlive();
  }
}
$('skip').addEventListener('click', skipScene);
// a word learned by answering. It is kept as soon as it is answered, so that closing the page in the middle loses nothing
// (tell: the account hears of it when the scene is over, and its golden note can be seen)
function learned(o, tell) { for (const list of [save.done, save.learned]) if (!list.includes(o.id)) list.push(o.id); store(tell); }
function openWords(o) {
  if (state !== 'play') return; state = 'cutscene'; hideLearn();
  fadeCut(() => {
    document.body.classList.add('cine'); learn.lay(o.w, o.struck);
    const shots = setShots(o, flight.pos), more = shots.length > 1, again = o.asked;      // (again: it was closed without an answer before. The orb has been seen bursting then)
    if (more) retime(o, HOLD); else if (o.def.shot === 'wide') retime(o, 0.3);
    // t: where the scene is, ask: when the question opens, dur: when all is over (once it is answered), late: how much longer than planned the first picture stood,
    // hold: how far the paint gets in the first picture, if another one follows
    cut = { o, shots, more, guests: guestsOf(o), haste: HASTE, hold: more ? HOLD - 0.02 : 0, length: shots.reduce((s, x) => s + x.dur, 0), t: again ? 1.2 : 0, ask: (again ? 2.6 : S.cutscene.ask) + (o.def.shot === 'wide' ? 0.8 : 0), dur: Infinity, late: 0, pace: 1, aside: 0, since: 0, home: o.def.at.clone() };
    audio.duckMusic(true); if (early) closeWords(); else if (!again) audio.orbRelease(); early = false;
  });
}
function ask() { cut.open = cut.o.asked = true; state = 'words'; document.exitPointerLock?.(); audio.uiOpen(); audio.duckMusic(false); learn.ask(); }
let early = false, hop = false;      // (closed again before its scene had begun, while the brush was over the page; and Space pressed while it closes: off it flies)
function closeWords() {
  const c = cut; if (!c && state === 'cutscene') early = true; if (busy || !c || c.won || c.ending) return;
  c.ending = true; state = 'cutscene'; learn.putAway(); audio.stopWash(); audio.uiClose();
  fadeCut(() => { leaveScene(); for (const t of c.o.def.tags) unpaint(t); if (c.o.id === 'sat') hands.visible = false; c.o.vis.visible = true; c.o.grow = 0; resume(); if (hop) inp.takeoff = true; hop = false; });
}
// the right answer has been given
function finishScene() {
  const c = cut; c.won = true; state = 'cutscene';
  if (c.more) { c.late = Math.max(0, c.t + 1.5 - c.shots[0].dur); c.dur = c.length + c.late; }
  else { c.snap = c.t + Math.max(0.9, paintEnd(c.o) + 0.4 - tag(c.o.def.tags[0]).uT.value); c.dur = Math.max(c.t + 3.6, c.snap + 1.4); }
  // (the word itself comes first: it is spoken while the pen writes it, src/learn.js title(). The bird's song sets in when it has been heard)
  audio.duckMusic(true); singing = true; c.songAt = SAID;
}
const SAID = 1.15;      // seconds from the right answer until the song: the pen sets out after 0.2, and a word takes up to a second to say
function leaveScene() { for (const n of cut.guests) if (!orbs.some((x) => x.done && x.def.tags.includes(n))) unpaint(n); cut = null; singing = false; document.body.classList.remove('cine'); audio.duckMusic(false); moveOver(null, 0); camera.fov = S.camera.fov; camera.updateProjectionMatrix(); camSnap = true; state = 'play'; }
function updateCutscene(dt) {
  const c = cut, o = c.o, first = c.shots[0], asking = c.open && !c.won, P = S.cutscene.paintDelay;
  // (while the question is open the camera only drifts on a little, and never to the end of its picture)
  c.pace += ((asking ? 0.06 : 1) - c.pace) * k(asking ? 1.6 : 5, dt); c.t += dt * c.pace; if (asking) c.t = Math.min(c.t, first.dur - (c.more ? 0.1 : 3.6));
  let seg = first, t0 = 0, end = first.dur + c.late; for (const s of c.shots.slice(1)) if (c.t >= end) { seg = s; t0 = end; end += s.dur; }
  c.seg = seg; along(seg, c.t - t0, camera.position, look); camera.lookAt(look);
  if (camera.fov !== S.cutscene.fov) { camera.fov = S.cutscene.fov; camera.updateProjectionMatrix(); }
  // the orb rises, trembles and bursts, its light brings the paint, and drops fly from the wet edge as it spreads (src/arrive.js)
  effects.colouring(c);
  if (!c.started && !c.ending && c.t >= P) { c.started = true; o.vis.visible = false; for (const t of o.def.tags) paint(t); for (const n of c.guests) paint(n, false, HASTE); audio.paintWash(4.5); if (o.id === 'sat') hands.visible = true; }
  if (c.more && seg === first) for (const n of o.def.tags) { const t = tag(n); t.uT.value = Math.min(t.uT.value, c.hold); }      // (what the next picture shows is not coloured behind the question)
  if (c.ending) return;
  if (!c.open && c.t >= c.ask) ask();
  if (reduced()) c.aside = +(seg === first); else c.aside = clamp(c.aside + (c.t >= c.ask - 0.2 && !c.won ? dt : -dt) / 0.7, 0, 1);      // (whoever wants less motion has the room for the question from the beginning)
  moveOver(c, smooth(c.aside)); if (!c.won) return;
  c.since += dt; learn.title(o.w, c.since - 0.2);      // the word is written under its painting, and spoken
  if (c.songAt !== undefined && c.since >= c.songAt && c.t < c.dur - 1.2) { c.songAt = undefined; const tk = ++singTok; audio.song(o.id, c.dur - c.t - 0.6).then(() => { if (tk === singTok) singing = false; }); }
  if (c.t >= c.snap && !c.snapped) { c.snapped = true; if (o.def.shot === 'combo') { /* (taken when all is over, below) */ } else if (c.aside) keepPic(o.id, snapshot(o.id)); else snapId = o.id; }
  if (c.t >= c.dur) { c.ending = true; fadeCut(() => { if (o.def.shot === 'combo') keepPic(o.id, snapshot(o.id)); leaveScene(); finishOrb(o); }); }      // (its photo while the neighbours that colour along are still in colour)
}
// The question's sheet takes a part of the window. So the picture moves over (n: how far, 0 to 1), until what the word colours lies well in the part
// that is left, and it gets a little smaller where that is not enough
function moveOver(c, n) {
  if (n > 0 && (c.room?.w !== viewW || c.room.h !== viewH)) c.room = roomFor(c);      // (worked out again if the window changes)
  if (n > 0 && c.room) { camera.zoom = 1 + (c.room.zoom - 1) * n; camera.setViewOffset(viewW, viewH, c.room.x * n, c.room.y * n, viewW, viewH); }
  else if (camera.view?.enabled) { camera.zoom = 1; camera.clearViewOffset(); }
}
const stage = new THREE.PerspectiveCamera(), join = (a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
// how far a piece of a word reaches in that picture (left, right, top, bottom, how much of it is in there): by its box, or exactly, to its very tips
const _vp = new THREE.Matrix4(), _h = new THREE.Vector4();
function reach(n, { box: { min: a, max: b }, ranges }, exact) {
  const pos = exact && ranges.length && tag(n).mesh.geometry.attributes.position, r = [1e9, -1e9, 1e9, -1e9, 0]; let all = 0;
  const add = (x, y, z) => { all++; const { w } = _h.set(x, y, z, 1).applyMatrix4(_vp); if (w < 0.2) return; x = _h.x / w; y = _h.y / w; if (Math.abs(x) < 1 && Math.abs(y) < 0.9) r[4]++; x = (1 + x) / 2 * viewW; y = (1 - y) / 2 * viewH; r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); r[2] = Math.min(r[2], y); r[3] = Math.max(r[3], y); };
  if (pos) for (const [v0, cnt] of ranges) for (let i = v0, by = Math.ceil(cnt / 900); i < v0 + cnt; i += by) add(pos.getX(i), pos.getY(i), pos.getZ(i)); else for (let i = 0; i < 8; i++) add(i & 1 ? a.x : b.x, i & 2 ? a.y : b.y, i & 4 ? a.z : b.z);      // (somebody who moves has only a box)
  r[4] /= all; return r;
}
function roomFor(c) {
  const s = c.shots[0], d = c.o.def, own = [[], []], every = [[], []], add = (p, guest) => { p.project(stage); if (p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 0.8) for (const l of guest ? [every] : [own, every]) { l[0].push((1 + p.x) / 2 * viewW); l[1].push((1 - p.y) / 2 * viewH); } };
  stage.fov = S.cutscene.fov; stage.aspect = viewW / viewH; stage.updateProjectionMatrix(); along(s, c.ask + 0.5, stage.position, _t); stage.lookAt(_t); stage.updateMatrixWorld(); _vp.multiplyMatrices(stage.projectionMatrix, stage.matrixWorldInverse);
  if (!effects.places(c, c.hold || 9, add)) return null;
  learn.fit(); const at = learn.place(), bar = viewH * 0.11, m = Math.min(viewW, viewH) * 0.04, right = at.beside ? at.left : viewW, low = at.beside ? viewH - bar : at.top;      // (free: from the left to right, from the upper bar to low)
  const W = right - 2 * m, H = low - bar - 2 * m, fit = (r) => Math.min(W / (r[1] - r[0]), H / (r[3] - r[2])), mid = [viewW * 0.35, viewW * 0.65, viewH * 0.35, viewH * 0.65];
  // what lies farthest out on each side does not count: a piece or two of it may stand far off
  const span = (l) => l.flatMap((v) => (v.sort((a, b) => a - b), [v[Math.floor(v.length * 0.05)], v[Math.floor(v.length * 0.95)]]));
  let it, all, least = !at.beside ? 0.5 : d.shot === 'wide' ? 0.6 : 0.72;
  if (s.near) { const f = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(stage.fov) / 2), r = s.thing.r / stage.position.distanceTo(s.thing.c) * f, q = s.thing.c.clone().project(stage), x = (1 + q.x) / 2 * viewW, y = (1 - q.y) / 2 * viewH; it = all = [x - r, x + r, y - r, y + r]; }      // (a small thing the camera has gone up to: just that)
  else {
    const pieces = d.tags.flatMap((n) => tag(n).subs.map((p) => ({ n, p }))), area = (r) => (r[1] - r[0]) * (r[3] - r[2]), core = own[0].length >= 8 && span(own);
    const partOf = (r) => { const w = Math.min(r[1], core[1]) - Math.max(r[0], core[0]), h = Math.min(r[3], core[3]) - Math.max(r[2], core[2]); return w > 0 && h > 0 && w * h > Math.min(area(r), area(core)) / 2; };
    if (/^How many/.test(c.o.w.q || c.o.w.prompt || '')) { it = pieces.map(({ n, p }) => reach(n, p, true)).reduce(join); least = 0.2; }      // (what is to be counted has to be in the picture to the last piece)
    else if (core) { it = core; for (const { n, p } of pieces) if (partOf(reach(n, p))) { const r = reach(n, p, true); if (r[4] > 0.5 && partOf(r)) it = join(it, r); } }      // (but a tower counts to the tip of its spire)
    // hardly any of it is to be seen: the window is narrower than the one its view was made for. Then what is nearest to it, and as many more as there is room for
    else for (const r of pieces.map(({ n, p }) => reach(n, p)).filter((r) => r[1] > r[0] && (r[4] > 0.5 || !at.beside)).sort((p, q) => Math.hypot(p[0] + p[1] - viewW, p[2] + p[3] - viewH) - Math.hypot(q[0] + q[1] - viewW, q[2] + q[3] - viewH))) { const both = it ? join(it, r) : r; if (it && fit(both) < 0.6) break; it = both; if (r[4] < 0.5) least = 0.2; }
    it ||= mid; all = d.also && every[0].length >= 8 ? join(it, span(every)) : it;
  }
  // The picture gets smaller for all that colours, but only so much. What still has no room then is left out: first of the other words' pieces, and of the
  // word's own as little as may be (two deckchairs far apart: one of them is shown, and not the sand between them)
  const zoom = clamp(fit(all), least, 1), hold = (k, room, v) => {
    const a = all[k], b = all[k + 1], p = it[k], q = it[k + 1]; if (b - a <= room) return [a, b]; if (q - p <= room) { const l = clamp((a + b - room) / 2, q - room, p); return [l, l + room]; }
    let l = (p + q - room) / 2, most = 0; for (const from of [l, ...v.map((x) => clamp(x - room * 0.04, p, q - room))]) { let n = 0; for (const x of v) if (x > from && x < from + room) n++; if (n > most * 1.1) { most = n; l = from; } }
    return [l, l + room];
  };
  const [x0, x1] = hold(0, W / zoom, own[0]), [y0, y1] = hold(2, H / zoom, own[1]), now = (a, b, full) => full / 2 + ((a + b - full) / 2) * zoom, x = now(x0, x1, viewW), y = now(y0, y1, viewH);
  const put = (half, a, b, wish) => (half * 2 > b - a - 2 * m + 1 ? (a + b) / 2 : clamp(wish, a + m + half, b - m - half));
  return { w: viewW, h: viewH, zoom, x: x - put((x1 - x0) / 2 * zoom, 0, right, at.beside ? Math.min(x, right * 0.6) : x), y: y - put((y1 - y0) / 2 * zoom, bar, low, at.beside ? y : (bar + low) / 2) };
}
// the journal photo is taken once everything this word colours has finished colouring. (Of a scene with more than one picture when all is over: updateCutscene)
const paintEnd = (o) => Math.max(0, ...o.def.tags.map((t) => tag(t).end || 4.6), ...(o.def.also || []).map((t) => (tag(t).end || 4.6) / HASTE));      // (the clock hands and the diver colour on their own, within 4.6 s)
function finishOrb(o) {
  o.done = true; o.alive = o.vis.visible = false; if (o.id === 'sat') hands.visible = true;
  audio.setMusic(0.2 + 0.6 * (save.done.length / orbs.length));      // (it grows richer as the town fills with colour)
  learned(o, true);
  showLearn(o.id, renderJournal(o.id));
  const n = refreshOrbs(true);
  const last = TEXT.last && byId[TEXT.last.id];
  if (o === FIRST && n) say(TEXT.first, 7);
  else if (n && last?.alive && !last.done && orbs.filter((x) => x.alive).length === 1) say(TEXT.last.msg, 7);
  else if (n) say('A new orb has appeared nearby.', 5);
  showFleur();
  if (!noLock && !locked) setTimeout(() => { if (!locked && !loose && state === 'play') halt(); }, 300);
}
function showLearn(id, count) { audio.learned(); learn.yours(id, count); }      // its picture lands, rests and flies into the counter, which changes then
function hideLearn() { learn.settle(); }
function say(text, seconds) { toast = text; toastT = seconds; }
platform.onXpAwarded(xpNote);      // (on the platform, signed in: a golden note beside the counter)

// ---------- feather journal ----------
// what the journal holds, the newest first (the album itself is made when the book is opened); returns how many words
function renderJournal(newId) {
  const ids = [FIN.word, ...save.done.slice().reverse()].filter((id) => ORDER.includes(id) && (id === FIN.word ? save.finale : byId[id]?.done));
  learn.keep(ids, save.finale, newId); return ids.length;
}
// fallback when a word has no stored photo (its scene was skipped): the same camera, taken now
function snapshot(id) {
  if (!(canvas.width > 0)) return '';
  const keep = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, zoom: camera.zoom, over: !!camera.view?.enabled }, vis = bird.root.visible;
  camera.zoom = 1; if (keep.over) camera.view.enabled = false;
  let from, to;
  if (id === FIN.word) { from = FIN.photo.from; to = FIN.photo.to; }
  else { const sh = setShots(byId[id])[0], e = sh.near ? 1 : 0.7; from = sh.from.clone().lerp(sh.to, e); to = sh.lookFrom.clone().lerp(sh.lookTo, e); }
  camera.position.copy(from); camera.lookAt(to); camera.fov = S.cutscene.fov; camera.updateProjectionMatrix(); bird.root.visible = false;
  light.air(from.distanceTo(to), true, 0); airShot = null;
  const shown = orbs.filter((o) => o.vis.visible); for (const o of shown) o.vis.visible = false; effects.show(false);
  brush.draw(scene, camera);
  for (const o of shown) o.vis.visible = true; effects.show(true);
  const data = grabFrame();
  camera.position.copy(keep.p); camera.quaternion.copy(keep.q); camera.fov = keep.fov; camera.zoom = keep.zoom; if (keep.over) camera.view.enabled = true; camera.updateProjectionMatrix(); bird.root.visible = vis;
  return data;
}
const showCard = learn.card;
function openJournal(newId) { if (state !== 'play') return; state = 'journal'; openedAt = performance.now(); document.exitPointerLock?.(); hideLearn(); learn.count(renderJournal(newId)); learn.openBook(newId === FIN.word); audio.page(); }
let awakeNote = false;      // after the finale's journal page: tell the player the town is theirs to explore
let shutAt = -1e9, openedAt = -1e9;
function closeJournal() { shutAt = performance.now(); if (awakeNote) { awakeNote = false; say(TEXT.awake, 8); } state = 'play'; learn.closeBook(); audio.page(); resume(); }
$('hud').addEventListener('click', () => { if (started && !paused && state === 'play' && performance.now() - shutAt > 350) openJournal(); });      // ("close" lies over the counter: a double tap on it must not open the journal again)
$('journal').addEventListener('click', (e) => { if (performance.now() - openedAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);      // (the second tap of a hasty double one: it would close the book again, or press what lies under the finger)
$('jclose').addEventListener('click', closeJournal);
$('journal').addEventListener('click', (e) => { if (e.target === $('journal')) closeJournal(); });
learn.count(renderJournal());

// ---------- the finale ----------
const dropBlock = (test) => { const i = world.colliders.findIndex(test); if (i >= 0) world.colliders.splice(i, 1); };
function wake() { dropBlock((c) => c.userData.diver); M.onWake?.(ctx()); flight.invalidateColliders(); _inv.clear(); bigs.clear(); }
let swimBlock = null;
function diverInWater() {   // the bird cannot swim or fly through him
  const p = diver.splashPos;
  if (!swimBlock) { swimBlock = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); swimBlock.matrixAutoUpdate = false; swimBlock.userData = { wall: true, swimmer: true }; world.colliders.push(swimBlock); }
  swimBlock.matrix.compose(V(p.x, 0.2, p.z + 1.2), new THREE.Quaternion(), V(1.1, 2, 1.1)); swimBlock.matrixWorld.copy(swimBlock.matrix);
}
function applyAlive() { paint('sky', true); paint('sun', true); for (const t of FIN.paints || []) paint(t, true); shared.uSun.value = 1; shared.uLife.value = 1; audio.setMusic(0.9, true); if (diver) { diver.swimAt(V(0, 0, 10.2)); diverInWater(); } wake(); people.applaud(); M.onAlive?.(ctx()); }
// what a map's own finale and awakening code gets to work with
const ctx = () => ({ scene, world, people, audio, fx, splashFx, time, paint, flight, camera, V, running: live, nearGain, asked: cut && !cut.won ? cut.o : null });      // (asked: the orb whose word is shown and not yet answered)
if (save.finale) applyAlive();
const FIN_SHOTS = FIN.shots;
// The bird's way through the finale: a smooth line through the points its town gives, from wherever it flew into the lily. Such a line
// swings out between its points, and the first of them is a new one every time, so it is looked along before it is flown: wherever
// something solid stands in it (a minaret, a roof, the ground, the water), a point is added that leads round it or over it, by the
// shortest way that is free. (mend: false only looks, also at a line that is `given`; met: what stood in the way)
const wayRay = new THREE.Raycaster(), WING = 0.55;
function finaleWay(from, mend = true, given = null) { return still(world.colliders, () => wayThrough(from, mend, given)); }      // (thousands of looks, and nothing moves meanwhile: the colliders are compared once for all of them)
function wayThrough(from, mend, given) {
  let P = given ? given.map((p) => [...p]) : [[0, from.x, from.y, from.z], ...FIN.P.map((p) => [...p])], curve = null; const met = [], a = V(0, 0, 0), b = V(0, 0, 0), tan = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), o = V(0, 0, 0);
  const solidAt = (c) => !c.userData.person && !c.userData.swimmer && !c.userData.diver;
  const hits = (p, q) => { const d = o.subVectors(q, p), len = d.length(); if (len < 1e-4) return null; wayRay.set(p, d.divideScalar(len)); wayRay.far = len; return nearest(wayRay, world.colliders, solidAt); };
  // is the air free round this point, a wing's length to every side, and is it no place behind the land?
  const free = (p) => !flight.behind(p, true) && [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7]].every(([x, y, z]) => { wayRay.set(p, o.set(x, y, z).normalize()); wayRay.far = WING + 0.5; return !nearest(wayRay, world.colliders, solidAt); });
  for (let pass = 0; pass < 24; pass++) {
    curve = new THREE.CatmullRomCurve3(P.map((p) => V(p[1], p[2], p[3])));
    const n = (P.length - 1) * 20, when = (u) => { const f = u * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)); return P[k][0] + (P[k + 1][0] - P[k][0]) * (f - k); }; let bad = null;
    for (let i = 0; i < n && !bad; i++) {
      curve.getPoint(i / n, a); curve.getPoint((i + 1) / n, b); tan.subVectors(b, a).normalize(); side.set(tan.z, 0, -tan.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(tan, side);
      // the line itself, and its wing tips, belly and back beside it
      for (const [sx, sy] of [[0, 0], [WING, 0], [-WING, 0], [0, 0.3], [0, -0.3]]) {
        const h = hits(a.clone().addScaledVector(side, sx).addScaledVector(up, sy), b.clone().addScaledVector(side, sx).addScaledVector(up, sy)); if (!h) continue;
        const what = h.object.userData.tag || (h.object.userData.water ? 'water' : '?'), at = a.clone().lerp(b, 0.5), u = (i + 0.5) / n, said = `${what} at ${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)} (${when(u).toFixed(1)} s)`;
        if (!mend) { if (!met.some((m) => m.startsWith(what + ' at') && Math.abs(parseFloat(m.split('(')[1]) - when(u)) < 1.5)) met.push(said); break; }      // (only looking: on to the next)
        met.push(said); bad = { u, at, side: side.clone() }; break;
      }
    }
    if (!bad) return { P, curve, met };
    // the nearest free place beside it or over it: a little way first, then further
    let to = null;
    search: for (const far of [1.5, 2.5, 3.5, 5, 7, 9, 12, 16, 22, 30]) for (const [x, y] of [[0, 1], [1, 0.5], [-1, 0.5], [1, 0], [-1, 0], [0.5, 1], [-0.5, 1]]) {
      const c = bad.at.clone().addScaledVector(bad.side, x * far).setY(bad.at.y + y * far); if (free(c)) { to = c; break search; }
    }
    if (!to) to = bad.at.clone().setY(bad.at.y + 35);
    // (where on the line, and when: between the two points it lies between)
    const f = bad.u * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), time = P[k][0] + (P[k + 1][0] - P[k][0]) * (f - k);
    // a point that already stands right there is moved instead (or the line would knot itself)
    const nearK = [k, k + 1].find((j) => j > 0 && V(P[j][1], P[j][2], P[j][3]).distanceTo(bad.at) < 2.5);
    if (nearK !== undefined) { P[nearK][1] = to.x; P[nearK][2] = to.y; P[nearK][3] = to.z; } else P.splice(k + 1, 0, [time, to.x, to.y, to.z]);
  }
  return { P, curve, met };
}
function startFinale() {
  state = 'finale'; hideLearn(); learn.prepare(); toastT = 0; document.body.classList.add('cine'); audio.pickup(); audio.duckMusic(true);
  const { P, curve } = finaleWay(flight.pos);
  fin = { t: 0, P, curve, ev: new Set(), wind: 0, water: 0 };
  flight.mode = 'script'; flight.feet = null; flight.flare = 0; flight.diving = false; flight.clearL = flight.clearR = 1;
  if (diver) {
    diver.onSplash = (p) => { audio.splash(); splashFx(p, 1); audio.setMusic(0.9, true); setTimeout(() => { people.applaud(); audio.applause(8); }, 600); };
    diver.onSurface = (p) => { splashFx(V(p.x, 0, p.z + 1.2), 0.35); audio.birdSplash(0.3); diverInWater(); };
  }
}
function updateFinale(dt) {
  const f = fin; f.t += dt; const t = f.t;
  const once = (name, at, fn) => { if (t >= at && !f.ev.has(name)) { f.ev.add(name); fn(); } };
  once('sing', 0.4, () => { singing = true; audio.speak(FIN.word).then(() => { singing = false; }); });
  once('sky', 1.2, () => { paint('sky'); paint('sun'); for (const t of FIN.paints || []) paint(t);      // (and whatever in this map has no word of its own)
 audio.swell(true, 7); audio.paintWash(6); });
  once('photo', 11, () => { if (import.meta.env.DEV || !BUNDLED[FIN.word]) keepPic(FIN.word, snapshot(FIN.word)); });      // the finale's word, framed on what it names (the sun, the season), once it is coloured
  once('birds', 11, () => audio.setLife({ birds: true })); once('city', 12.5, () => audio.setLife({ city: true }));
  once('murmur', 12.5, () => audio.setLife({ murmur: 0.5 }));
  learn.title(WORDS[FIN.word], t - 1.3, 6.5);      // the finale's word, while the sky colours
  once('jump', 15, () => { diver?.jump(); people.fishJumpAt(time + 4.3); wake(); FIN.climax?.(ctx()); singing = true; audio.song(FIN.word, 7.3, 1).then(() => { singing = false; }); });   // the whole melody, once; the fish leaps just after the diver's splash, while the camera looks down at the water
  shared.uSun.value = smooth((t - 3) / 7); shared.uLife.value = smooth((t - 8.5) / 3);
  f.wind = smooth((t - 6) / 4); f.water = smooth((t - 9.5) / 3); audio.setLife({ wind: f.wind, water: f.water });
  // the bird flies itself through the scene
  let i = 0; while (i < f.P.length - 2 && t > f.P[i + 1][0]) i++;
  const u = clamp((i + clamp((t - f.P[i][0]) / (f.P[i + 1][0] - f.P[i][0]), 0, 1)) / (f.P.length - 1), 0, 1);
  const p = f.curve.getPoint(u), tan = f.curve.getTangent(u);
  const yaw = Math.atan2(tan.x, tan.z), dy = Math.atan2(Math.sin(yaw - flight.yaw), Math.cos(yaw - flight.yaw));
  flight.pos.copy(p); flight.yaw += dy * k(8, dt); flight.camYaw = flight.yaw; flight.pitch = Math.asin(clamp(tan.y, -1, 1));
  flight.roll += (clamp(-dy * 3, -0.8, 0.8) - flight.roll) * k(6, dt); flight.speed = 14; flight.power = tan.y > 0.05;
  // the camera
  const s = FIN_SHOTS.find((x) => t < x.t1) || FIN_SHOTS[FIN_SHOTS.length - 1], e = smooth((t - s.t0) / (s.t1 - s.t0));
  if (f.shot !== s) f.shot = s;      // a straight cut between the finale's shots
  camera.position.lerpVectors(s.from, s.to, e);
  FIN.step?.(t, dt, ctx());      // the map's own moving parts in its finale
  if (s.diver && diver) {      // the diver's shot: the camera turns with him, aimed a little ahead along his leap and fall, so it never trails him
    const d = diver.state === 'jump' ? diver.root.position : diver.state === 'stand' ? world.diverPos : diver.splashPos, aim = V(d.x, d.y + (diver.state === 'jump' || diver.state === 'stand' ? 1 : 0.4), d.z);
    if (diver.state === 'jump' && f.lastD && dt > 0) aim.addScaledVector(V(d.x - f.lastD.x, d.y - f.lastD.y, d.z - f.lastD.z), 0.25 / dt);
    f.lastD = diver.state === 'jump' ? d.clone() : null;
    if (diver.state !== 'stand' && aim.y < 1.4) aim.y = 0.4 + Math.exp(aim.y - 1.4);      // eased onto the water, never below it, so at the splash the look slows to a stop instead of jerking back up
    // a spring with no overshoot: the look speeds up and slows down smoothly, never stopping dead
    if (!f.look) { f.look = world.diverPos.clone(); f.lookV = V(0, 0, 0); }
    const w = 9, h = Math.min(dt, 1 / 30);
    f.lookV.addScaledVector(aim.clone().sub(f.look), w * w * h).multiplyScalar(Math.max(0, 1 - 2 * w * h)); f.look.addScaledVector(f.lookV, h); camera.lookAt(f.look);
  }
  else camera.lookAt(look.lerpVectors(s.lookFrom, s.lookTo, e));
  if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); }
  if (t >= 26 && !f.ending) {
    f.ending = true;
    fadeCut(() => {
      fin = null; save.finale = true; store(); markFinished(M.id); document.body.classList.remove('cine'); audio.swell(false, 9); audio.setMusic(0.9, true); audio.duckMusic(false);
      camera.fov = S.camera.fov; camera.updateProjectionMatrix(); camSnap = true;
      flight.mode = 'flying'; flight.mousePitch = 0; flight.grace = 0.5; fleur.visible = false;
      state = 'play'; awakeNote = true; openJournal(FIN.word);
    });
  }
}
function splashFx(p, power = 1) { effects.splash(p, power); }      // (drops thrown up and rings running out: the bird, Mostar's diver)

// ---------- camera ----------
const camPos = V(0, 0, 0), camWant = V(0, 0, 0), camLook = V(0, 0, 0), tmp = V(0, 0, 0);
const camRay = new THREE.Raycaster();
let camSnap = true, dbg = null, camDist = S.camera.distance;
const camOff = V(0, 0, 0), camFocus = V(0, 0, 0);
function updateCamera(dt) {
  const perched = flight.mode === 'perched' || flight.mode === 'swim';
  const elev = perched ? flight.camElev : 0.22 - flight.pitch * 0.55;
  camDist += ((perched ? S.camera.distance : S.camera.flightDistance) - camDist) * k(2.5, dt);
  const dist = camDist, ce = Math.cos(elev);
  const lift = 0.15 + 0.37 * S.bird.scale;
  if (camSnap) camFocus.copy(flight.pos); else camFocus.lerp(flight.pos, k(perched ? 5 : 80, dt));
  camLook.copy(camFocus); camLook.y += lift;
  camWant.set(flight.pos.x - Math.sin(flight.camYaw) * ce * dist, flight.pos.y + lift + Math.sin(elev) * dist, flight.pos.z - Math.cos(flight.camYaw) * ce * dist);
  // the offset from the bird is what eases, not the position, so the camera does not fall behind at speed
  camWant.sub(flight.pos);
  if (camSnap) { camOff.copy(camWant); camSnap = false; } else camOff.lerp(camWant, k(S.camera.smooth, dt));
  camPos.copy(camFocus).add(camOff);
  camera.position.copy(camPos);
  tmp.subVectors(camPos, camLook); const len = tmp.length(); tmp.normalize();
  camRay.set(camLook, tmp); camRay.far = len;
  const hit = nearest(camRay, world.colliders);
  if (hit && !hit.object.userData.diver && !hit.object.userData.swimmer) camera.position.copy(camLook).addScaledVector(tmp, Math.max(0.35, hit.distance - 0.25));
  camera.lookAt(camLook);
  const f = S.flight, boost = perched ? 0 : clamp((flight.speed - f.cruiseSpeed) / (f.maxSpeed - f.cruiseSpeed), 0, 1);
  const fov = S.camera.fov + boost * S.camera.diveFovBoost;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * k(4, dt); camera.updateProjectionMatrix(); }
}

// ---------- the air between ----------
// what distance does to the drawing: called once a frame, after the camera has moved
// (in a filmed scene it only lies behind the thing being shown, src/shade.js; a cut from one shot to the next changes it at once)
const light = createLight(renderer, scene, camera, world, people), cast = createCast(renderer, bird);
let airShot = null;
function air(dt) {
  const shot = dbg || cut?.seg || (fin && (fin.t < 1.05 ? fleur : fin.shot)) || flight, to = dbg ? tmp.set(dbg[3], dbg[4], dbg[5]) : fin?.shot?.diver ? fin.look : look;
  if (fin) light.evening();
  light.air(shot === flight || !to ? 0 : camera.position.distanceTo(to), shot !== airShot, dt); airShot = shot;
}

// ---------- hints ----------
// what to say when (src/coach.js), and the strip of paper it is written on (src/hint.js); a passing message (say) comes first
const coach = createCoach({ touch: !!touch, keys: () => byKeys, flight, orbs, first: FIRST, firstHint: TEXT.firstHint, orbHere, known: () => (save.finale ? 99 : save.done.length),
  seasoned: MAPS.some((m) => m.id !== M.id && (progress(m.id).done || []).length > 2) });
let hintOver = 0, saying = false;      // whether an orb lies behind the hint's place at the bottom (1) or at the top (2) (updateGuide finds out, while there is something to say)
function updateHint() {
  const flying = started && state === 'play' && !paused, c = !flying ? null : toastT > 0 ? { html: toast } : coach(time);
  cards.showPause(started && paused && state === 'play'); saying = !!c;
  hint(c?.html || '', { gold: !!c?.gold, over: hintOver, now: !flying }); touch?.point(c?.point || null);
}

// the arrow at the screen's edge towards the nearest orb when none is in view within S.guide.near (Fahrudin's idea),
// and towards the lily once it is out; with how far it is
const gv = new THREE.Vector3();
const inView = (p) => (gv.copy(p).project(camera), gv.z < 1 && Math.abs(gv.x) < 1.02 && Math.abs(gv.y) < 1.02);      // (until it has left the picture: never two suns side by side)
let guideT = 0;
// does the player see an orb that is in the hint's way, or is it behind a wall or under the ground? (looked up twice a second at most)
const shows = (o, p) => { if (!(time < o.lookAgain)) { o.lookAgain = time + 0.5; o.shows = !blocked(camera.position, p, 0.6); } return o.shows; };
function updateGuide(on) {
  let target = null, over = 0; const dt = Math.min(0.1, time - guideT); guideT = time;
  if (on) {
    let best = 1e9, seen = false; const lily = fleur.visible;
    for (const o of lily ? [fleur] : orbs) if (lily || o.alive) {
      const p = lily ? o.position : o.def.at, d = flight.pos.distanceTo(p), here = inView(p);
      // is it behind the hint? (a strip in the middle, at the bottom or at the top)
      if (saying && gv.z < 1 && d < 60) { const r = 0.9 / Math.max(0.5, d) * innerHeight, y = (1 + gv.y) / 2 * innerHeight, at = Math.abs(gv.x) * innerWidth / 2 < 330 + r ? (y < 90 + r ? 1 : 0) | (y > innerHeight - 70 - r ? 2 : 0) : 0; if (at && (lily || shows(o, p))) over |= at; }
      if (here && (lily || d < S.guide.near)) seen = true;
      if (d < best) { best = d; target = p; }
    }
    if (seen || best < 7) target = null;      // (in view, or right beside it)
  }
  hintOver = over;
  if (!target) return hideGuide();
  gv.copy(target).applyMatrix4(camera.matrixWorldInverse);
  showGuide(gv.x, gv.y, flight.pos.distanceTo(target), dt);
}

// ---------- loop ----------
const clock = new THREE.Clock();
function frame(now) {
  if (pace.even(now)) return requestAnimationFrame(frame);      // (a weak device, thirty pictures a second: not this turn of the screen)
  const dt = clock.getDelta(); pace(dt * 1000, live && !document.hidden, !started && cards.isReady() && !document.hidden); tick(Math.min(dt, 0.05)); requestAnimationFrame(frame);
}
function tick(dt) {
  time += dt; shared.uTime.value = time; shared.uFlow.value += dt * shared.uLife.value;
  for (const t of painting) t.uT.value += dt * t.haste;
  for (const n in tags) { const t = tags[n]; if (t.fadeLine) { const op = clamp(1 - (t.uT.value - 2.5) / 3, 0, 1); t.fadeLine.visible = op > 0.01; t.fadeLine.material.opacity = op; } }
  inp.turn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  inp.tilt = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  inp.walk = touch ? 0 : (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);      // (only used while standing)
  inp.flap = keys.has('Space') || !!touch?.flap; inp.dive = mouseDown || keys.has('ShiftLeft') || keys.has('ShiftRight') || !!touch?.dive;
  touch?.update(started && state === 'play' && !paused, flight.mode);
  // without mouse capture the cursor can run out of room: resting it on the very edge of the window keeps turning
  if (noLock && !locked && !touch && innerWidth > 0 && !inp.turn) inp.turn = (mouse.x > innerWidth - 14 ? 1 : mouse.x < 14 ? -1 : 0) * S.flight.edgeTurnRate / S.flight.keyTurnRate;

  const running = started && !paused && state === 'play' && (locked || noLock || loose); live = running;
  if (running) {
    if ((flight.mode === 'perched' || flight.mode === 'swim') && inWay(flight.pos)) inp.takeoff = true;      // something walking straight at the bird: it hops up and flies off
    flight.update(dt, inp);
    if (flight.diving && !wasDiving) audio.cancelTakeoff();      // diving straight after taking off: the take-off wingbeats stop
    wasDiving = flight.diving;
    for (const ev of flight.events) { effects.event(ev); if (ev === 'splash') { splashFx(V(flight.pos.x, flight.waterY + 0.05, flight.pos.z), flight.splashPower); audio.birdSplash(flight.splashPower); } else audio[ev]?.(); }
    if (M.waterDrift) { const [dx, dz] = M.waterDrift(flight.pos, flight.waterY, shared.uLife.value); flight.driftX = dx; flight.drift = dz; }
    else { flight.driftX = 0; flight.drift = flight.waterY < 1 ? 0.5 * shared.uLife.value : 0; }
    if (fleur.visible && flight.mode === 'flying' && flight.pos.distanceTo(fleur.position) < 3.6) startFinale();
    toastT -= dt;
  } else if (started && state !== 'finale' && flight.mode === 'perched' && (flight.hop || flight.walk > 0.01)) flight.update(dt, STILL);      // (asked a word in the middle of a hop or a step: that is finished first)
  flight.events.length = 0; inp.dx = inp.dy = 0; inp.takeoff = false;
  if (fin) updateFinale(dt);
  M.update?.(dt, time, shared.uLife.value, ctx());      // the map's own moving parts
  diver?.update(dt, time); people.update(dt, time, shared.uLife.value, flight); enliven(time, dt, shared.uLife.value);      // (enliven: every animal breathes and stirs once the town is alive, src/fauna.js)
  audio.setTownPaused(!running && !fin);
  audio.updateTracked(flight.pos);
  if (shared.uLife.value > 0 && !fin) { // the living town is heard from where the bird is
    const p = flight.pos, low = clamp(1 - (p.y - GROUND) / 50, 0.15, 1), near = (x, z, r) => clamp(1 - Math.hypot(p.x - x, p.z - z) / r, 0, 1) * low;
    const water = AMB.water ? AMB.water(p) : clamp(1 - (Math.abs(p.x) - 8) / 42, 0.08, 1) * clamp(1 - p.y / 70, 0.2, 1);      // (Mostar: the Neretva runs along x = 0)
    audio.setLife({ wind: 0.45 + 0.55 * clamp((p.y - GROUND) / 40, 0, 1), water, birds: true,
      city: AMB.city ? near(...AMB.city) : 0, murmur: Math.max(0, ...(AMB.murmur || []).map((m) => near(...m))) });
  }

  // the sheep bleat now and then, heard only when the bird is close to the meadow
  audio.setApplause(crowdN && running && shared.uLife.value > 0.5 && !fin ? nearGain(crowd, 32) : 0);      // the bridge crowd claps on and on, heard close by
  audio.setFountain(fountainAt && running && shared.uLife.value > 0.5 ? nearGain(fountainAt, 16) : 0);      // the šadrvan, heard close by
  if (AMB.sheep && running && shared.uLife.value > 0.5) { const sd = Math.hypot(flight.pos.x - AMB.sheep[0], flight.pos.z - AMB.sheep[1]) + Math.max(0, flight.pos.y - GROUND - 6); if (sd < 18 && Math.random() < dt * 0.25) audio.baa((1 - sd / 18) ** 1.6); }
  freeSingT -= dt;
  bird.root.position.copy(flight.pos);
  bird.root.rotation.set(-flight.pitch, flight.yaw, flight.roll);
  bird.update(dt, { cold: WINTER, snow: WINTER && onSnow(),      // (winter: it shivers, sinks into the snow a little, and carries some of it off on its beak and claws)
    walk: flight.walk / S.flight.runSpeed, hop: !!flight.hop, gap: flight.mode === 'flying' ? flight.gapBelow ?? 9 : 0, landHit: flight.landHit || 0, paddle: flight.paddle, mode: flight.mode === 'perched' || flight.mode === 'swim' ? flight.mode : 'flying', power: flight.power, diving: flight.diving, speed: flight.speed, flare: flight.flare, turn: flight.roll,
    clearL: flight.clearL, clearR: flight.clearR, sing: singing || freeSingT > 0, feet: flight.feet, yaw: flight.yaw, camYaw: flight.camYaw, live: running });
  if (bird.shed.length) { for (let i = 0; i < bird.shed.length; i += 3) effects.shed(bird.shed[i], bird.shed[i + 1], bird.shed[i + 2], 3); bird.shed.length = 0; }
  if (bird.downstroke) { if (running || fin) audio.flap(bird.downstroke, fin ? S.audio.finaleFlap : 1); bird.downstroke = 0; }
  audio.setRush(flight.speed, flight.mode === 'flying' && running, dt);

  for (const o of orbs) if (o.alive && !(cut && cut.o === o)) {
    o.vis.visible = !cut;      // the other orbs stay out of the colouring scenes (and their photos)
    o.grow = Math.min(1, o.grow + dt * 1.4); o.vis.position.y = o.def.at.y + Math.sin(time * 1.8 + o.def.at.z) * 0.25;
  }
  if (fleur.visible) {
    fleur.position.y = world.fleur.y + Math.sin(time * 1.3) * 0.5;
    if (fin) { if (fin.t < 1.05) effects.watchLily(fin.t); else fleur.visible = false; }      // (flown through, it bursts: the camera watches that first, then comes the finale's own first picture)
  }
  for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; e.step(dt); if (e.t >= e.life) { e.end(); fx.splice(i, 1); } }

  if (cut) updateCutscene(dt); else if (!fin) updateCamera(dt);
  if (dbg) { camera.position.set(dbg[0], dbg[1], dbg[2]); camera.lookAt(dbg[3], dbg[4], dbg[5]); }

  air(dt);

  effects.update(dt);

  updateHint(); updateGuide(running && !cut && !fin && !save.finale); $('skip').classList.toggle('off', !((cut && !cut.ending && state === 'cutscene') || (fin && !fin.ending && fin.t < 25.5)));
  if (mixing) return;      // (another look is being mixed: the picture stays as it is until its paints are ready)
  cast.update(flight.pos, bird.root.visible, dt);      // (the bird's shadow, as the light sees the bird just now)
  behind = state === 'journal' ? behind + dt : 0; if (behind < 0.7 || !(++nth & 3)) brush.draw(scene, camera);      // (hardly any of the town shows beside the open journal: every fourth picture is enough)
  if (snapId) { keepPic(snapId, grabFrame()); snapId = null; }
}
audio.setMusic(0.2 + 0.6 * (save.done.length / orbs.length), save.finale);
renderer.compile(effects.root, camera, scene); frame();      // (what the effects are drawn with is prepared now, so that the first turn or dive never waits for it)
requestAnimationFrame(() => requestAnimationFrame(cards.ready));      // the town has been drawn: the first card can be left

// for testing from the console
window.__game = { renderer, scene, stage: townParts, flight, inp, keys, mouse, bird, orbs, byId, world, camera, S, tags, shared, diver, fleur, audio,
  get state() { return state; }, get paused() { return paused; }, get noLock() { return noLock; }, get cut() { return cut; },
  start() { started = true; noLock = true; cards.leaveStart(); $('hud').classList.remove('off'); refreshOrbs(false); showFleur(); },
  view(...a) { dbg = a.length ? a : null; },
  draw(cam = camera) { brush.draw(scene, cam); },
  step(seconds, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) tick(dt); },
  // writes this save's own journal photos into assets/photos/ (dev server only); returns the ids saved
  async exportPhotos() { const ids = []; for (const [id, d] of Object.entries(pics)) if ((await fetch(photoQuery(id), { method: 'POST', body: d })).ok) ids.push(id); return ids; },
  finaleWay, wakeUp: applyAlive, setStyle, chooseStyle, checkShots, shotsFor, thingOf, piecesOf, inside, blocked, people, skipScene, snapshot, showCard, skipToFinale, restartLevel, closeWords, openWords, pick, orbHere, openJournal, closeJournal, startFinale,
  finish(id) { const o = byId[id]; for (const t of o.def.tags) paint(t, true); finishOrb(o); },
  unpainted() { const used = new Set(orbs.flatMap((o) => o.def.tags)); return Object.keys(tags).filter((t) => !used.has(t) && !['bird', 'sky', 'sun'].includes(t)); },
};

// Dev only: open http://localhost:5183/?exportPhotos after a full play-through (in the same browser) to copy this
// save's journal photos into assets/photos/, where they become the default photos for players who skip a scene.
if (import.meta.env.DEV && params.has('exportPhotos')) {
  (async () => {
    const ids = await window.__game.exportPhotos(), missing = ORDER.filter((id) => !ids.includes(id));
    document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:20% 10% auto;z-index:99;background:#fffaf0;border:3px solid #3b352f;border-radius:14px;padding:20px 26px;font-size:22px;line-height:1.4">
      Saved ${ids.length} journal photos into assets/photos/.${missing.length ? `<br>No photo yet for: ${missing.join(', ')}` : '<br>Every word has one.'}</div>`);
  })();
}
