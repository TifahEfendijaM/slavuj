// What the hint says while flying. Someone who has not flown yet is led one step at a time: take off, steer and climb, the
// golden orb (each town has its own sentence for it), come down beside it, open the word. A step shows only until it is
// done, and rests in between, so it never nags. After the first word only a few short reminders are left, and with the third
// word those end too.
const key = (s, cls = '') => `<kbd${cls && ` class="${cls}"`}>${s}</kbd>`;
const CLICK = '<svg class="cl" aria-hidden="true"><use href="#p-click"/></svg>click';
const COMPUTER = {
  up: `Press ${key('Space')} to take off`, steer: `Steer with the mouse or ${key('←')} ${key('→')}, hold ${key('Space')} to climb`,
  rise: `The orb is above you: hold ${key('Space')} to climb`, down: `Hold ${CLICK} to dive, and land by the orb`, water: `Hold ${CLICK} to dive, and land on the water by the orb`,
  walk: `Hold ${CLICK} to walk closer to the orb`, paddle: `Hold ${CLICK} to paddle closer to the orb`,
  open: `Press ${key('E')} to open the word`, stand: `${key('Space')} take off · hold ${CLICK} to walk`, float: `${key('Space')} take off · hold ${CLICK} to paddle`,
};
// for someone who steers with the keys
const KEYS = { ...COMPUTER,
  down: `Hold ${key('Shift')} to dive, and land by the orb`, water: `Hold ${key('Shift')} to dive, and land on the water by the orb`,
  walk: `Hold ${key('↑')} to walk closer to the orb`, paddle: `Hold ${key('Shift')} to paddle closer to the orb`,
  stand: `${key('Space')} take off · hold ${key('↑')} to walk`, float: `${key('Space')} take off · hold ${key('Shift')} to paddle`,
};
const PHONE = {
  up: `Tap ${key('flap')} to take off`, steer: `Drag to steer, hold ${key('flap')} to climb`,
  rise: `The orb is above you: hold ${key('flap')} to climb`, down: `Hold ${key('dive')}, and land by the orb`, water: `Hold ${key('dive')}, and land on the water by the orb`,
  walk: `Hold ${key('walk')} to go closer to the orb`, paddle: `Hold ${key('paddle')} to go closer to the orb`,
  open: `Tap ${key('Open', 'o')} for the word`, stand: `${key('flap')} take off · hold ${key('walk')}`, float: `${key('flap')} take off · hold ${key('paddle')}`,
};

// first: the first orb, firstHint: the town's sentence about it, known(): words learned here, seasoned: has learned to fly in another town
// keys(): whether the player steers with the keys now
export function createCoach({ touch, keys, flight, orbs, first, firstHint, known, seasoned, orbHere }) {
  let T = touch ? PHONE : COMPUTER; const beats = {}, sentence = firstHint[0].toUpperCase() + firstHint.slice(1);
  let last = null, yaw = null, turned = 0, low = 1e9, climbed = false, air = 0, still = 0, walked = 0, steered = seasoned, close = false, under = false, circling = 0;
  // a line shows for so many seconds, then rests for so many (back: it shows at once when the player comes back to it)
  const beat = (name, t, show, rest, back) => { const b = (beats[name] ||= { from: -1e9, asked: t }); if (t - b.from > show + rest || (back && t - b.asked > 1.5)) b.from = t; b.asked = t; return t - b.from < show; };
  // where one stands (or floats) to open an orb, and how far that is
  const spot = (o) => { const d = o.def, p = d.swim?.p || d.near?.p; return p ? (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : p) : d.at; };
  const level = (o) => Math.abs(flight.pos.y - spot(o).y) < Math.max(1.2, (o.def.near?.r || 0) * 0.7);      // (from much lower or higher no walk leads there)
  const away = (o) => { const p = spot(o); return Math.hypot(flight.pos.x - p.x, flight.pos.z - p.z); };
  const below = (o) => flight.pos.y < spot(o).y && !level(o);      // (it has slipped off the roof or the bridge the orb is on)
  // the ground (or the water) one lands on there; and whether that is what lies below the bird now, or only the street beside the house, the river beside the bridge
  const down = flight.pos.clone().set(0, -1, 0), floor = (o) => { if (!o.floor) { const p = spot(o), h = flight.cast(flight.pos.clone().set(p.x, p.y + (o.def.near ? 2.5 : 0.1), p.z), down, 14); o.floor = { y: h ? h.point.y : p.y, wet: !!o.def.swim || !!(o.def.near && h?.object.userData.water) }; } return o.floor; };
  const wet = (o) => floor(o).wet;
  let looked = -1e9, seen = -1e9;
  const over = (o, t) => { if (t - looked > 0.1) { looked = t; const h = flight.cast(flight.pos, down, 90); if (!h || h.point.y > floor(o).y - 1.6) seen = t; } return t - seen < 0.7; };
  const shut = (o) => !!flight.cast(flight.pos, down.clone().negate(), Math.max(0.1, spot(o).y - flight.pos.y));      // (right below the bridge itself: no use climbing there)
  const nearest = (within) => { let best = null, bd = within; for (const o of orbs) if (o.alive) { const d = away(o); if (d < bd) { bd = d; best = o; } } return best; };

  // every frame while flying, standing or swimming: { html, gold, point } (point: the phone button it speaks of), or null for nothing
  return function coach(t) {
    if (!touch) T = keys() ? KEYS : COMPUTER;
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last)), flying = flight.mode === 'flying', swim = flight.mode === 'swim', n = known(); last = t;
    if (flying) { air += dt; still = walked = 0; if (yaw !== null) turned += Math.abs(Math.atan2(Math.sin(flight.camYaw - yaw), Math.cos(flight.camYaw - yaw))); yaw = flight.camYaw; low = Math.min(low, flight.pos.y); if (flight.pos.y - low > 2.5) climbed = true; }
    else { still += dt; if (flight.walk > 0.1 || flight.paddle > 0.1) walked += dt; yaw = null; low = 1e9; circling = 0; }
    if (!flying && orbHere()) return touch && n > 2 ? null : { html: T.open, gold: true, point: 'topen' };      // (on a phone the golden button soon says it alone)
    if (!n && first.alive && !first.done) {
      const d = away(first); close = d < (close ? 23 : 15); under = under ? flight.pos.y < spot(first).y - 0.2 : below(first);      // (once it is climbing, until it is up there)
      if (!flying) return still < (air ? 0.9 : 0) ? null : d < 11 && air && walked < 4 && level(first) ? { html: swim ? T.paddle : T.walk, point: 'tdive' } : { html: T.up, point: 'tflap' };
      if (!steered) { steered = (close && air > 4) || air > 14 || (climbed && turned > 0.7); if (!steered) return air > 0.7 ? { html: T.steer, point: climbed ? 'stick' : 'tflap' } : null; }
      if (close && under && !shut(first)) return beat('rise', t, 9, 5, true) ? { html: T.rise, point: 'tflap' } : null;
      if (close && !under && (d < 8 || over(first, t))) return beat('down', t, 9, 5, true) ? { html: wet(first) ? T.water : T.down, point: 'tdive' } : null;
      return beat('first', t, 9, 11, true) ? { html: sentence } : null;
    }
    if (!flying) return (n < 3 ? still > 1.4 : still > 9 && !(flight.walk > 0.1 || flight.paddle > 0.1)) && beat('stand', t, 6, n < 3 ? 20 : 60) ? { html: swim ? T.float : T.stand } : null;
    if (n > 2) return null;
    const o = nearest(24); circling = o ? circling + dt : 0;
    if (!o || circling < 8) return null; const deep = below(o); return (deep || over(o, t)) && beat('circle', t, 5, 30) ? (deep ? { html: T.rise, point: 'tflap' } : { html: wet(o) ? T.water : T.down, point: 'tdive' }) : null;
  };
}
