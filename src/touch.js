// Phone and tablet controls. Only used on a touch-only device (no mouse); desktop is untouched.
//  - Steer: a floating joystick. Wherever a thumb lands (anywhere but a button) becomes its centre;
//    pushing sideways turns, up and down tilts. Let go and the bird flies level.
//  - Flap (Space) and Dive (hold the mouse button) as two big round buttons on the right, flap the biggest, in the corner.
//  - Small buttons for pause and sing, and a golden "Open" above the thumb when the bird is at an orb.
import S from './settings.js';

// phone or computer: decided by the page itself, at the very start (index.html)
export const isTouch = document.documentElement.classList.contains('touch');

const pic = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const ICON = {
  flap: '<svg viewBox="0 0 46 42" aria-hidden="true"><use href="#p-wing" x="2" y="12" width="42" height="30.5"/><path class="i-l" style="stroke-width:2.6" d="M23 12 V2.6 M17.6 7.4 L23 1.6 L28.4 7.4"/></svg>', dive: pic('p-dart'), walk: pic('p-feet'), paddle: pic('p-paddle'), sing: pic('p-notes'), orb: pic('p-orb'),
  pause: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M9.6 6 C 10 11 9.4 17 9.6 22.4 M18.6 6 C 18.2 11 18.8 17 18.6 22.4" fill="none" stroke="#3b352f" stroke-width="4.2" stroke-linecap="round"/></svg>',
};

// hooks: { canPlay(), onPause(), onSing(), onOpen(), canOpen(), onTakeoff() }
export function setupTouch(inp, hooks) {
  document.body.classList.add('touch');
  const el = (tag, id, cls, html, name) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; if (name) e.setAttribute('aria-label', name); if (tag === 'button') e.type = 'button'; document.body.append(e); return e; };
  const zone = el('div', 'tzone'), ring = el('div', 'tring'), knob = el('div', 'tknob');
  const flapB = el('button', 'tflap', 'tbtn', ICON.flap + '<span>flap</span>', 'Flap: take off, climb');
  const diveB = el('button', 'tdive', 'tbtn', ICON.dive + '<span>dive</span>', 'Hold to dive');
  // the same button walks on the ground and paddles on the water: it shows what holding it does right now
  const HOLD = { flying: ['dive', ICON.dive], perched: ['walk', ICON.walk], swim: ['paddle', ICON.paddle] };
  let shown = 'flying';
  const openB = el('button', 'topen', 'tbtn off', ICON.orb + '<span>Open</span>', 'Open the word');
  const pauseB = el('button', 'tpause', 'tbtn small', ICON.pause, 'Pause');
  const singB = el('button', 'tsing', 'tbtn small', ICON.sing, 'Sing');

  const stick = { id: null, x0: 0, y0: 0 }, state = { flap: false, dive: false };
  inp.pointer = { x: 0, y: 0 };       // always there on a phone: a released stick means level flight
  const R = () => S.touch.stickRadius;
  const setStick = (dx, dy) => {
    const r = R(), d = Math.hypot(dx, dy), c = d > r ? r / d : 1, kx = dx * c, ky = dy * c;
    knob.style.transform = `translate(${kx}px, ${ky}px)`;
    const shape = (v) => { const a = Math.abs(v) / r, dz = S.touch.deadZone; return Math.sign(v) * (a < dz ? 0 : ((a - dz) / (1 - dz)) ** S.touch.curve); };
    inp.pointer.x = shape(kx) * S.touch.turn; inp.pointer.y = shape(ky);
  };
  const place = (x, y) => { for (const e of [ring, knob]) { e.style.left = x + 'px'; e.style.top = y + 'px'; } };
  const release = () => { stick.id = null; inp.pointer.x = inp.pointer.y = 0; ring.classList.remove('on'); knob.classList.remove('on'); knob.style.transform = ''; };

  zone.addEventListener('touchstart', (e) => {
    if (e.cancelable) e.preventDefault(); if (stick.id !== null || !hooks.canPlay()) return;
    const t = e.changedTouches[0]; stick.id = t.identifier; stick.x0 = t.clientX; stick.y0 = t.clientY; tried = true; demo(false);
    place(t.clientX, t.clientY); ring.classList.add('on'); knob.classList.add('on'); setStick(0, 0);
  }, { passive: false });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) if (t.identifier === stick.id) setStick(t.clientX - stick.x0, t.clientY - stick.y0);
  }, { passive: true });
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) release(); };
  addEventListener('touchend', end); addEventListener('touchcancel', end);

  // hold buttons: they stay pressed while the finger is on them, even if it slides a little
  // the finger holding each button is followed by its id over the whole page: the dive button swaps its icon while
  // held (dive / walk / paddle), and a phone sends the release to the element first touched, which may be gone by then
  const fingers = new Map();      // touch id -> [button, key]
  const hold = (b, key, down) => {
    b.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault(); if (!hooks.canPlay()) return;
      for (const t of e.changedTouches) fingers.set(t.identifier, [b, key]);
      state[key] = true; b.classList.add('down'); down?.();
    }, { passive: false });
    b.addEventListener('click', () => { if (!hooks.canPlay()) return; state[key] = true; down?.(); setTimeout(() => { state[key] = false; }, 350); });      // (a screen reader sends a click and no touches)
  };
  const lift = (e) => {
    for (const t of e.changedTouches) {
      const f = fingers.get(t.identifier); if (!f) continue; fingers.delete(t.identifier);
      if (![...fingers.values()].some(([, k]) => k === f[1])) { state[f[1]] = false; f[0].classList.remove('down'); }
    }
  };
  addEventListener('touchend', lift); addEventListener('touchcancel', lift);
  hold(flapB, 'flap', () => hooks.onTakeoff()); hold(diveB, 'dive');
  const over = (b, t, m = 12) => { const r = b.getBoundingClientRect(); return t.clientX > r.left - m && t.clientX < r.right + m && t.clientY > r.top - m && t.clientY < r.bottom + m; };
  // tapped buttons: pressed while the finger is on them, done when it lifts
  const tap = (b, fn) => {
    const up = () => b.classList.remove('down');
    b.addEventListener('touchstart', () => b.classList.add('down'), { passive: true }); b.addEventListener('touchcancel', up);
    b.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); up(); if (over(b, e.changedTouches[0])) fn(); }); b.addEventListener('click', fn);      // (sliding off it changes one's mind)
  };
  tap(pauseB, () => hooks.onPause()); tap(singB, () => hooks.onSing()); tap(openB, () => hooks.onOpen());

  // every other button waits for a click, and a browser sends none while another finger is down (a thumb resting on the stick):
  // such a tap is passed on by hand
  const pressed = new Map();      // touch id -> the button it began on, and whether it was ever one of several
  document.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) { const b = t.target.closest?.('button, a[href]'); if (b && !b.classList.contains('tbtn')) pressed.set(t.identifier, { b, x: t.clientX, y: t.clientY, many: false }); }
    if (e.touches.length > 1) for (const p of pressed.values()) p.many = true;
  }, { passive: true, capture: true });
  document.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) { const p = pressed.get(t.identifier); if (!p) continue; pressed.delete(t.identifier); if (p.many && Math.hypot(t.clientX - p.x, t.clientY - p.y) < 14 && over(p.b, t) && !p.b.closest('[inert], .off')) { if (e.cancelable) e.preventDefault(); p.b.click(); } }
  }, { passive: false });
  document.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) pressed.delete(t.identifier); });

  // the button (or the stick) the hint is speaking of gets a golden ring; the stick shows how it moves until it has been tried
  let pointed = null, tried = false;
  const demo = (on) => { for (const e of [ring, knob]) e.classList.toggle('demo', on); if (on) place(Math.round(innerWidth * 0.24), Math.round(innerHeight * 0.56)); };
  const point = (id) => {
    if (id === pointed) return; if (pointed && pointed !== 'stick') document.getElementById(pointed)?.classList.remove('point');
    if (pointed === 'stick') demo(false); pointed = id; if (id === 'stick') demo(!tried && stick.id === null); else if (id) document.getElementById(id)?.classList.add('point');
  };

  document.addEventListener('gesturestart', (e) => e.preventDefault());      // no pinch zoom (iOS)
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('a[href]')) e.preventDefault(); });      // (a long press on a picture of the album is no wish to download it)
  // the screen space really visible (phone browsers count their own bars into 100vh): the journal is sized from it
  const root = document.documentElement, setView = () => { root.style.setProperty('--vh', innerHeight + 'px'); root.style.setProperty('--vw', innerWidth + 'px') };
  setView(); addEventListener('resize', setView); addEventListener('orientationchange', () => setTimeout(setView, 300)); visualViewport?.addEventListener('resize', setView);
  let n = 0;
  return {
    get flap() { return state.flap; }, get dive() { return state.dive; }, point,
    // each frame: hide the controls when they can't be used, show Open at an orb
    update(show, mode) {
      const m = HOLD[mode] ? mode : 'flying';
      if (m !== shown) { shown = m; diveB.innerHTML = HOLD[m][1] + '<span>' + HOLD[m][0] + '</span>'; diveB.setAttribute('aria-label', 'Hold to ' + HOLD[m][0]); }
      document.body.classList.toggle('tidle', !show);
      if (!show) { if (stick.id !== null) release(); state.flap = state.dive = false; fingers.clear(); flapB.classList.remove('down'); diveB.classList.remove('down'); }
      if (++n % 6 === 0) openB.classList.toggle('off', !(show && hooks.canOpen()));
    },
    // ask for full screen and landscape where the phone allows it (Android; an iPhone keeps its browser bars)
    enterFullscreen() {
      const d = document.documentElement;
      (d.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.resolve()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    },
  };
}
