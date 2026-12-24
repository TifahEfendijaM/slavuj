// The maps, in the order they unlock on the Bosnia map (one per season), and which one is being played.
// ?map=<id> plays a map; without it the Bosnia map is shown (src/boot.js). ?slot=<name> keeps a separate set of saves.
// (soon: shown on the map but not playable yet; wip: see below)
// On easybosnian only the towns of the course's plan are shown, in its order (see PLAN below); MAPS is that list there.
const ALL = [
  { id: 'neum', name: 'Neum', season: 'Ljeto', en: 'summer', lat: 42.923, lon: 17.615 },
  { id: 'trebinje', name: 'Trebinje', season: 'Jesen', en: 'autumn', lat: 42.712, lon: 18.344 },
  { id: 'mostar', name: 'Mostar', season: 'Ljeto', en: 'summer', lat: 43.343, lon: 17.808 },
  { id: 'blagaj', name: 'Blagaj', season: 'Ljeto', en: 'summer', lat: 43.257, lon: 17.886 },
  { id: 'konjic', name: 'Konjic', season: 'Ljeto', en: 'summer', lat: 43.653, lon: 17.962 },
  { id: 'stolac', name: 'Stolac', season: 'Ljeto', en: 'summer', lat: 43.083, lon: 17.958 },
  { id: 'sarajevo', name: 'Sarajevo', season: 'Jesen', en: 'autumn', lat: 43.859, lon: 18.431 },
  { id: 'jahorina', name: 'Jahorina', season: 'Zima', en: 'winter', lat: 43.738, lon: 18.567 },
  { id: 'trebevic', name: 'Trebević', season: 'Zima', en: 'winter', lat: 43.833, lon: 18.433 },
  { id: 'vrelobosne', name: 'Vrelo Bosne', season: 'Jesen', en: 'autumn', lat: 43.819, lon: 18.268 },
  { id: 'visegrad', name: 'Višegrad', season: 'Jesen', en: 'autumn', lat: 43.782, lon: 19.292 },
  { id: 'perucica', name: 'Perućica', season: 'Jesen', en: 'autumn', lat: 43.300, lon: 18.720 },
  { id: 'tuzla', name: 'Tuzla', season: 'Ljeto', en: 'summer', lat: 44.538, lon: 18.676 },
  { id: 'brcko', name: 'Brčko', season: 'Jesen', en: 'autumn', lat: 44.872, lon: 18.810 },
  { id: 'travnik', name: 'Travnik', season: 'Ljeto', en: 'summer', lat: 44.226, lon: 17.666 },
  { id: 'visoko', name: 'Visoko', season: 'Proljeće', en: 'spring', lat: 43.989, lon: 18.178 },
  { id: 'bijambare', name: 'Bijambare', season: 'Proljeće', en: 'spring', lat: 44.060, lon: 18.490 },
  { id: 'jajce', name: 'Jajce', season: 'Proljeće', en: 'spring', lat: 44.342, lon: 17.270 },
  { id: 'banjaluka', name: 'Banja Luka', season: 'Proljeće', en: 'spring', lat: 44.772, lon: 17.191 },
  { id: 'bihac', name: 'Bihać', season: 'Proljeće', en: 'spring', lat: 44.817, lon: 15.871 },
  { id: 'livno', name: 'Livno', season: 'Zima', en: 'winter', lat: 43.827, lon: 17.008 },
];
// wip: still in development. Locally it can be played (with a pre-release notice); on the public site it is shown but locked.
for (const m of ALL) if (m.wip && import.meta.env.PROD) m.soon = true;

const params = new URLSearchParams(location.search);
const slot = params.get('slot') ? '-' + params.get('slot') : '';

// The course's plan (Fahrudin, for easybosnian): the page /slavuj passes ?plan=a1:neum.blagaj.mostar,a2:konjic.vrelobosne,...
// (the towns the course's journey visits, in its order, each under a level of the course) and ?open=a1.a2 (the levels this
// player has reached). Only those towns are shown, and they open one after the other, as far as the player's level goes
// (waitsFor, below). Kept for the whole visit.
const PLAN_KEY = 'slavuj-plan';
function readPlan() {
  let plan = params.get('plan'), open = params.get('open');
  try { if (plan === null) [plan, open] = JSON.parse(sessionStorage.getItem(PLAN_KEY) || '[null]'); else sessionStorage.setItem(PLAN_KEY, JSON.stringify([plan, open || ''])); } catch (e) { /* no storage */ }
  if (!plan) return null;
  const towns = [];
  for (const part of plan.split(',')) {
    const [level, ids = ''] = part.split(':');
    for (const id of ids.split('.')) { const m = ALL.find((x) => x.id === id); if (m && !towns.includes(m)) { m.level = level.toUpperCase(); towns.push(m); } }
  }
  return towns.length ? { towns, open: new Set((open || '').split('.').map((s) => s.toUpperCase())) } : null;
}
export const PLAN = readPlan();
export const MAPS = PLAN ? PLAN.towns : ALL;
const SAVE_VER = { sarajevo: 2, jahorina: 2, jajce: 2, neum: 2, travnik: 2, banjaluka: 2, tuzla: 2, bihac: 2, visegrad: 2, trebinje: 2, livno: 2, trebevic: 2 };
export const saveKey = (id) => `slavuj-${id}-${SAVE_VER[id] || 1}` + slot;      // (Mostar's key is the one it always had; Sarajevo uses -2 for a fresh save)

export function progress(id) { try { return JSON.parse(localStorage.getItem(saveKey(id)) || '{}') || {}; } catch (e) { return {}; } }
// the words of a save that were learned by answering (a save from before this list: all of its words, unless it was skipped to the finale)
export const answered = (p) => p.learned ?? (p.skipped ? [] : p.done || []);
// Everything the game keeps goes through here. A browser gives a whole site about five million characters, and the player's own
// journal photos take over a million in every town. A word that was learned must never be lost because of them, and the site
// around the game needs room too: all photos together may take so much, then those of the other towns go (every word has a
// photo that comes with the game, which is shown instead).
export const picsKey = (id) => saveKey(id) + '-pics';
const PHOTO_ROOM = 3.4e6, albums = (but) => Object.keys(localStorage).filter((k) => /^slavuj-.+-pics$/.test(k) && k !== but);
export function keep(key, value) {
  const photos = key.endsWith('-pics'), full = () => { try { localStorage.setItem(key, value); return false; } catch (e) { return true; } };
  try {
    if (photos) makeRoom(key, value.length);
    if (!full()) return true;
    const mine = picsKey(MAP_ID); for (const k of [...albums(mine), mine]) if (k !== key) { localStorage.removeItem(k); if (!full()) return true; }      // (the photos of the town being played go last)
  } catch (e) { /* no storage */ }
  return false;
}
// the photos of other towns are let go until they and this town's fit together
export function makeRoom(key = picsKey(MAP_ID), size = (localStorage.getItem(key) || '').length) {
  for (const k of albums(key)) { const n = localStorage.getItem(k).length; if (size + n > PHOTO_ROOM) localStorage.removeItem(k); else size += n; }
}
// finishing a map is remembered on its own, so restarting it never locks the next one again
export const wonKey = (id) => saveKey(id) + '-finished';
export function markFinished(id) { keep(wonKey(id), '1'); }
export const finished = (id) => { try { if (localStorage.getItem(wonKey(id))) return true; } catch (e) { /* */ } return !!progress(id).finale; };
// finished maps (not wip/soon) are all open for now so players can fly straight to any ready town;
// wip maps stay behind the previous town locally (?unlock opens them too) and are marked soon in builds
// with a plan the towns are flown in its order: a town opens once the player has reached its level of the course and has
// finished the town before it (Fahrudin, 2026-12-25). A town the player has already started stays open (begun anew too)
const begun = (id) => finished(id) || (progress(id).done || []).length > 0 || !!progress(id).restarted;
const before = (i) => MAPS.slice(0, i).reverse().find((m) => !m.soon);      // (the town to finish first; the first one has none)
// what a town of the plan still waits for: { level } (the course has not come that far), { town } (the one before it is not
// finished), or null: nothing, it is open. The level comes first: until it is reached, finishing the town before opens nothing
export function waitsFor(i) {
  const m = MAPS[i]; if (!PLAN || begun(m.id)) return null;
  const prev = before(i); return !PLAN.open.has(m.level) ? { level: m.level } : prev && !finished(prev.id) ? { town: prev } : null;
}
export const unlocked = (i) => PLAN ? !MAPS[i].soon && !waitsFor(i)
  : (!MAPS[i].wip && !MAPS[i].soon) || params.has('unlock') || (i > 0 && finished(MAPS[i - 1].id));
const asked = MAPS.findIndex((m) => m.id === params.get('map'));
export const MAP_ID = asked >= 0 && !MAPS[asked].soon && (!PLAN || unlocked(asked)) ? MAPS[asked].id : null;

// the address of a map (or of the Bosnia map, with id null), keeping the save slot
export function mapUrl(id) {
  const q = new URLSearchParams(); if (id) q.set('map', id); if (params.get('slot')) q.set('slot', params.get('slot')); if (params.has('unlock')) q.set('unlock', '');
  const s = q.toString().replace(/=(&|$)/g, '$1'); return location.pathname + (s ? '?' + s : '');
}
// on easybosnian the game opened on its own (without the page's plan) goes to the page, which brings the plan
if (import.meta.env.MODE === 'platform' && !PLAN && window.parent === window) location.replace('/slavuj');
