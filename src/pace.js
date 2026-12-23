// Keeps the flight smooth on a weak phone or an old computer: when the pictures come too slowly for a while, they are drawn with
// fewer points and scaled up. Lines and hatching keep their size on the screen, so the drawing only gets a little softer.
//  - It judges real frames only, while the player flies: the middle 48 of 60 together, so a single hiccup says nothing. (Their mean, not
//    the one in the middle: a screen of 60 pictures a second shows each for 17, 33 or 50 ms, and the middle one often stays at 33.)
//  - It goes down in steps. If a step brings nothing while it is still very slow, it tries one more; if that brings nothing either, the
//    graphics chip was not what is slow: back to sharp. After the second time that is that (once can be something else on the device).
//  - What it found is kept for the visit, so the next town starts right.
const STEPS = [1, 0.8, 0.64, 0.52], KEY = 'slavuj-pace', SLOW = 21.5, MANY = 60;      // (ms between two pictures: over it the flight is no longer smooth)
let step = 0, found = false; try { const v = JSON.parse(sessionStorage.getItem(KEY)); if (v) { step = Math.min(STEPS.length - 1, Math.max(0, v[0] | 0)); found = !!v[1]; } } catch (e) { /* no storage */ }
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify([step, found])); } catch (e) { /* no storage */ } };

// how sharp to draw now: a share of the screen's own points, but never under 0.7 per point of the page's size
const level = (px, n) => Math.max(Math.min(0.7, px), px * STEPS[n]); let screen = 1;
export const sharp = (px) => level((screen = px), step);
const last = () => step === STEPS.length - 1 || level(screen, step + 1) === level(screen, step);

// called once per picture with the time since the last one; `judge` only while the player really flies
export function createPace(changed) {
  const T = []; let before = 0, slow = 0, rest = 40, more = 0, missed = 0;
  const go = (n) => { step = n; keep(); T.length = 0; slow = 0; rest = 30; changed(); };
  return (ms, judge) => {
    if (found || !judge || ms > 250) { rest = Math.max(rest, 20); T.length = 0; return; }      // (a pause, a scene, another tab: begin again)
    if (rest > 0) { rest--; return; }
    T.push(ms); if (T.length < MANY) return;
    const mid = T.sort((a, b) => a - b).slice(6, MANY - 6).reduce((s, x) => s + x, 0) / (MANY - 12); T.length = 0;
    if (before && mid > before * 0.93) {      // (the last step changed nothing)
      if (mid > 30 && !more && !last()) { more = 1; return go(step + 1); }
      const back = step - 1 - more; found = ++missed > 1; before = more = 0; return go(back);
    }
    before = more = 0; slow = mid > SLOW ? slow + (mid > 30 ? 2 : 1) : 0;
    if (slow < 2 || last()) return;
    before = mid; go(step + 1);
  };
}
