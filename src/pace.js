// Keeps the flight smooth on a weak phone or an old computer: when the pictures come too slowly for a while, they are drawn with
// fewer points and scaled up. Lines and hatching keep their size on the screen, so the drawing only gets a little softer.
//  - It judges real frames only: while the player flies, and already while the first card lies over the town (there only what is
//    plainly too slow counts: the card takes its own time to draw). So a weak phone has mostly found its level before the first flight.
//  - A judgement takes a second and a half at most (or 48 pictures, if they come sooner): the mean of them without the slowest and the
//    quickest tenth, so a single hiccup says nothing. (Their mean, not the one in the middle: a screen of 60 pictures a second shows
//    each for 17, 33 or 50 ms, and the middle one often stays at 33.)
//  - It goes down by trying: a step softer (two at once where it is very slow), and the next judgement says whether that was worth it.
//    Only a picture that then comes clearly sooner is kept. If it does not while it is still very slow, one more step is tried; if
//    that brings nothing either, the graphics chip is not what is slow: back to where it was. After the second time that is that (once
//    can be something else on the device). And should all the softness of a visit together have brought less than a fifth, it is given back.
//  - Where even the last step is not enough for a smooth flight, the pictures are spaced evenly, thirty a second: a steady flight is
//    better than one that goes now quickly, now slowly (even()).
//  - What it found is kept for the visit, so the next town starts right, and for two weeks in this browser: the next visit begins one
//    step sharper than the last ended (it may have been a bad day for the phone) and is down again within seconds if that is too much.
//    The even spacing is found anew at every visit.
const STEPS = [1, 0.8, 0.64, 0.52, 0.42, 0.35], KEY = 'slavuj-pace', SLOW = 21.5, VERY = 30, MANY = 48, LONG = 1500, DAYS = 14 * 864e5;      // (ms between two pictures: over SLOW the flight is no longer smooth)
const top = STEPS.length - 1, within = (n) => Math.min(top, Math.max(0, n | 0));
let step = 0, found = false, half = false, missed = 0;      // (missed: how often a softer picture brought nothing)
try {
  const v = JSON.parse(sessionStorage.getItem(KEY)), m = v ? null : JSON.parse(localStorage.getItem(KEY));
  if (v) { step = within(v[0]); found = !!v[1]; half = !!v[2]; }
  else if (m && Date.now() - m[1] < DAYS) { step = within(m[0] - 1); missed = m[2] ? 1 : 0; }      // (it brought nothing last time: one try is enough this time)
} catch (e) { /* no storage */ }

// how sharp to draw now: a share of the screen's own points, but never under 0.7 per point of the page's size
const level = (px, n) => Math.max(Math.min(0.7, px), px * STEPS[n]); let screen = 1;
export const sharp = (px) => level((screen = px), step);
const last = (n = step) => n >= top || level(screen, n + 1) === level(screen, n);

// called once per picture with the time since the last one. judge: the player really flies; waiting: the first card lies over the town
export function createPace(changed) {
  // held: the step known to be worth it, and base: how long a picture took there; tried: how many steps below it the try now running is
  // (0: none), more: and one more after that; first: how long a picture took before anything was tried
  const T = [], from = step; let held = step, base = 0, tried = 0, more = 0, first = 0, slow = 0, rest = 600, sum = 0, drawn = 0, long = false;      // (from: the step this visit began with)
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify([held, found, half])); localStorage.setItem(KEY, JSON.stringify([held, Date.now(), +(missed > 1)])); } catch (e) { /* no storage */ } };
  const go = (n) => { step = within(n); T.length = 0; sum = 0; slow = 0; rest = 400; changed(); };
  // nothing more to be had from the sharpness. All that was given up for less than a fifth is taken back; under 38 pictures a second they are spaced evenly
  const steady = (mid) => { found = true; if (held > from && first && base > first * 0.8) { held = from; missed = 2; } if (mid > 26) half = true; keep(); if (step !== held) go(held); };
  const pace = (ms, judge, waiting) => {
    // (a pause, a scene, another tab: begin again. One picture that took over a second is a pause; the next one that does is the device itself)
    const pause = ms > 1000 && !long; long = ms > 1000;
    if (found || !(judge || waiting) || pause) { rest = Math.max(rest, 300); T.length = 0; sum = 0; return; }
    if (rest > 0) { rest -= ms; return; }
    T.push(ms); sum += ms; if (T.length < MANY && (sum < LONG || T.length < (sum > 4000 ? 3 : 8))) return;
    const cut = Math.floor(T.length / 10), mid = T.sort((a, b) => a - b).slice(cut, T.length - cut).reduce((s, x) => s + x, 0) / (T.length - 2 * cut); T.length = 0; sum = 0;
    if (tried) {      // a try is running: has the softer picture brought enough?
      if (mid < base * (tried + more > 1 ? 0.82 : 0.9)) { held = step; base = mid; tried = more = 0; keep(); }
      else if (mid > VERY && !more && !last()) { more = 1; return go(step + 1); }
      else { tried = more = 0; if (++missed > 1) return steady(mid); keep(); return go(held); }
    }
    if (waiting && !judge && mid <= VERY) { slow = 0; return; }
    slow = mid > SLOW ? slow + (mid > VERY ? 2 : 1) : 0;
    if (slow < 2) return;
    if (last()) return steady(mid);
    first ||= mid; base = mid; tried = mid > 45 && !last(step + 1) ? 2 : 1; go(step + tried);
  };
  // thirty pictures a second, evenly: is this one of the screen's turns to leave out? (now: the time the browser gives with every turn)
  pace.even = (now) => { if (!half) return false; if (now - drawn < 28) return true; drawn = now; return false; };
  return pace;
}
