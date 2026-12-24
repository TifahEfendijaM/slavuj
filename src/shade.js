// Light and air: the shadows things throw, and what distance does to the drawing.
// The town stands still, so its shadows cost nothing while playing: once, when everything is built, it is drawn as the light sees it into a
// picture of distances (a depth map), and every painted surface only looks up in it whether the light reaches it (inShade() in src/paper.js).
// The light comes from where the sun is drawn (uLight, see prepare). There are two pictures of it: the day's, in which the people stand as
// still as the town, and the evening's of the finished town, in which they are not (they walk about: folk() in src/paper.js). The evening's is made
// when the finale begins (or at once in a town that is already finished), and the day's is let go when the evening has come everywhere.
import * as THREE from 'three';
import S from './settings.js';
import { shared, tags, look, PAT } from './paper.js';
import { tend, asleep, shadowsOf } from './still.js';

const SIZE = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;      // the picture's width and height (on a phone a quarter of the memory)
const FLIGHT = { near: 18, range: 170, focus: 18 }, MOST = [0.72, 0.6];      // in flight: how far away the air begins to show (m) and how gradually it thickens; how much of it there is at most over the paper, and under a painted sky
const CLEAR = { pencil: 0.85, crayon: 0.85, gouache: 0.75, spray: 0.65, pixel: 0.65, cel: 0.5, comic: 0.4 };      // (looks of flat, strong colour have clearer air)
const PIGMENT = { watercolor: 1.2, pencil: 1.35, crayon: 1.5 };      // how much stronger than its name a colour comes out in these (the end of the shader in src/paper.js)
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const LOW = 30 * Math.PI / 180;      // the lowest the light stands (see prepare). Under the true light of a sun 12 to 20 degrees up, as half the towns draw theirs, every shadow is three to five times as long as its thing is high: the bird's own lay metres away from it as a streak, and the streets lay in the shade of their houses

export function createLight(renderer, scene, camera, world, people) {
  // ---- shadows ----
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, uniforms: { uAll: { value: 0 } },
    vertexShader: 'attribute vec2 aFace; uniform float uAll; void main(){ gl_Position = uAll > 0.5 || mod(aFace.x, 2.0) > 0.5 ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }',      // (the pieces that throw no shadow fall outside the picture)
    fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
  const matAll = mat.clone(); matAll.uniforms.uAll.value = 1;
  const maps = { day: null, eve: null };
  let eye = 1, seek = 1, next = 0, roofs = null;      // how strong the shadows are (see eyes())

  // a camera looking the light's way that holds everything throwing a shadow within the bird's reach, turned so that the picture is as small as it can be
  function lightCamera(dir) {
    const reach = S.world.boundsRadius + 12, z = dir.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), P = [], c = new THREE.Vector3();
    for (const t of Object.values(tags)) for (const { throws: b } of t.subs) {
      if (!b || Math.hypot(b.getCenter(c).x, c.z) > reach) continue;
      for (let i = 0; i < 8; i++) { c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); P.push(c.dot(x), c.dot(y), c.dot(z)); }
    }
    if (!P.length) return null;
    let best = null;
    for (let deg = 0; deg < 90; deg += 6) {
      const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), f = { a, l: 1e9, r: -1e9, b: 1e9, t: -1e9, n: 1e9, f: -1e9 };
      for (let i = 0; i < P.length; i += 3) {
        const u = P[i] * ca + P[i + 1] * sa, v = P[i + 1] * ca - P[i] * sa, w = P[i + 2];
        if (u < f.l) f.l = u; if (u > f.r) f.r = u; if (v < f.b) f.b = v; if (v > f.t) f.t = v; if (w < f.n) f.n = w; if (w > f.f) f.f = w;
      }
      f.area = (f.r - f.l) * (f.t - f.b); if (!best || f.area < best.area) best = f;
    }
    const X = x.clone().multiplyScalar(Math.cos(best.a)).addScaledVector(y, Math.sin(best.a)), Y = z.clone().cross(X);
    const cam = new THREE.OrthographicCamera(best.l - 1, best.r + 1, best.t + 1, best.b - 1, -best.f - 2, -best.n + 2);
    cam.matrixAutoUpdate = false; cam.matrix.makeBasis(X, Y, z); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); return cam;
  }

  function draw(which, dir) {
    const cam = lightCamera(dir); if (!cam) return;
    const all = new THREE.Scene(); all.matrixWorldAutoUpdate = false;
    const put = (m, how) => { const p = new THREE.Mesh(m.geometry, how); p.frustumCulled = false; p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false; p.matrixWorld.copy(m.matrixWorld); all.add(p); };
    for (const t of Object.values(tags)) if (t.mesh && t.subs.some((s) => s.throws)) for (const m of t.parts || [t.mesh]) put(m, mat);      // (what is drawn of it: src/paper.js)
    // people, animals and all that will move in the living town stand still in the sketch, so there they throw a shadow too
    if (which === 'day') {
      const not = new Set(['sky', 'sun', 'cloud', 'bird'].map((n) => tags[n]?.uT)); tend(scene);      // (where everybody is now, and who stands still: src/still.js)
      const throws = (m) => {
        const u = m.isMesh && m.material.uniforms; if (!u?.uT || not.has(u.uT) || m.geometry.attributes.aFace) return false;
        const g = m.geometry, k = m.matrixWorld.getMaxScaleOnAxis(); if (!g.boundingSphere) g.computeBoundingSphere();
        return g.boundingSphere.radius * k < 7 && ![PAT.water, PAT.fall].includes(g.attributes.aPar?.getY(0));
      };
      scene.traverseVisible((m) => { if (throws(m) && !asleep(m)) put(m, matAll); });
      for (const m of shadowsOf(throws)) put(m, matAll);      // (those that are drawn together while they stand still: src/still.js)
    }
    let rt = maps[which];
    if (!rt) {
      rt = maps[which] = new THREE.WebGLRenderTarget(SIZE, SIZE, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
      const d = rt.depthTexture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;      // (16 bits are a step of 5 mm in the biggest town, and half the memory of 32. The graphics chip compares and softens by itself)
    }
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(all, cam); renderer.setRenderTarget(was);
    const w = cam.right - cam.left, h = cam.top - cam.bottom, texel = Math.max(w, h) / SIZE, day = which === 'day';
    const M = (day ? shared.uShDayM : shared.uShEveM).value; M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    (day ? shared.uShDay : shared.uShEve).value = rt.depthTexture;
    const on = shared.uSh.value, soft = shared.uShR.value, off = Math.max(0.09, texel), r = Math.max(0.09, texel * 0.85);
    if (day) { on.x = eye; on.z = off; soft.x = r / w; soft.y = r / h; } else { on.y = eye; on.w = off; soft.z = r / w; soft.w = r / h; }
  }
  function drop(which) { if (!maps[which]) return; const day = which === 'day'; shared.uSh.value[day ? 'x' : 'y'] = 0; (day ? shared.uShDay : shared.uShEve).value = null; maps[which].dispose(); maps[which] = null; }
  const evening = () => shared.uLight.value.clone();      // (the evening's light is the day's: there is one sun. Its picture is another, for by then nobody stands still)
  // the browser took the graphics chip away and gave it back (a phone asleep for long): the pictures are gone with it, draw them again
  renderer.domElement.addEventListener('webglcontextrestored', () => { maps.day = maps.eve = shared.uShDay.value = shared.uShEve.value = null; shared.uSh.value.x = shared.uSh.value.y = 0; });

  // ---- eyes get used to the shade ----
  // In a cave or under a wide roof nothing lies in the light: there the shadows are only half as strong, so that the walls show their shapes and
  // nothing is gloomy. Four times a second five rays go up from the camera: how many of them end at something wide?
  const ray = new THREE.Raycaster(), UPS = [[0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]].map((a) => new THREE.Vector3(...a).normalize()), hits = []; ray.far = 45;
  function eyes(cut, dt) {
    if ((next -= dt) <= 0 || cut) {
      next = 0.25; roofs ||= world.colliders.filter((c) => { const g = c.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return !c.userData.water && !c.userData.person && g.boundingSphere.radius * c.matrixWorld.getMaxScaleOnAxis() > 3; });
      let n = 0; for (const u of UPS) { ray.set(camera.position, u); hits.length = 0; if (ray.intersectObjects(roofs, false, hits).length) n++; else if (u === UPS[0]) break; }
      seek = 1 - 0.5 * smooth((n - 1) / 4);
    }
    eye += (seek - eye) * (cut ? 1 : 1 - Math.exp(-2 * dt)); const on = shared.uSh.value; if (maps.day) on.x = eye; if (maps.eve) on.y = eye;
  }

  // ---- who walks about in the evening ----
  // people and animals are in no picture of the evening light, for they do not stand still. The shader works their shadows out from where they stand and
  // how tall they are (folk() in src/paper.js): those of the six nearest to the camera, the last of them fading, so that none comes or goes with a jump
  const NEAR = 42, at = shared.uFolk.value, N = at.length / 4, ds = new Float64Array(N + 1), near = Array(N + 1).fill(null), _p = new THREE.Vector3(); let folk = null;
  function walkers() {
    at.fill(0); if (!people || !(shared.uSun.value > 0)) return;
    folk ||= [...people.list.filter((p) => !/swimmer|driver/i.test(p.o.kind)).flatMap((p) => [{ p }, ...(p.dogBlock ? [{ dog: p.dogBlock }] : [])]), ...people.animals.map((a) => ({ a })), ...(people.cat.parent ? [{ cat: people.cat }] : [])];
    ds.fill(NEAR); near.fill(null);
    for (const f of folk) {
      if (f.dog) _p.setFromMatrixPosition(f.dog.matrixWorld); else _p.copy((f.p || f.a)?.root.position || f.cat.position);
      const d = _p.distanceTo(camera.position); if (d >= ds[N]) continue;
      let i = N; while (i > 0 && ds[i - 1] > d) { ds[i] = ds[i - 1]; near[i] = near[i - 1]; i--; } ds[i] = d; near[i] = f;
    }
    for (let i = 0; i < N && near[i]; i++) {
      const f = near[i], clear = Math.min(0.97, 4 * (1 - ds[i] / ds[N])); if (clear < 0.02) break;
      if (f.dog) { _p.setFromMatrixPosition(f.dog.matrixWorld); _p.y -= 0.4; } else _p.copy((f.p || f.a)?.root.position || f.cat.position);
      const tall = f.p ? (f.p.hips.position.y + 1) * f.p.root.scale.y : f.a ? 0.35 + f.a.size * 1.15 : 0.55;
      at[i * 4] = _p.x; at[i * 4 + 1] = _p.y; at[i * 4 + 2] = _p.z; at[i * 4 + 3] = (f.p ? 1 : -1) * (Math.floor(tall * 100) + clear);
    }
  }

  // ---- the air ----
  const paper = new THREE.Color(S.colors.paper), low = new THREE.Color(), glow = new THREE.Color(), gold = new THREE.Color(...shared.uSkyGlow.value.toArray()), cream = new THREE.Color(1, 0.94, 0.8), now = { ...FLIGHT };
  let ready = false, horizon = null;
  // the colour of the sky at the horizon, and where the sun stands. Four towns made their sky by hand, as a plain coloured ball: here it becomes a real one,
  // clear above and pale at the horizon
  function prepare() {
    ready = true; const sun = tags.sun?.source; if (sun) shared.uSunDir.value.copy(sun).normalize();
    // The light that throws the shadows comes from where the sun is drawn, by day as in the evening: every shadow points straight away from it. (It used
    // to come from one fixed side in every town: in Mostar a quarter turn away from the sun in the sky, in Jajce more than that.) It stands as high as
    // the sun does; only under a sun that is very low it is taken a little higher (LOW), or the shadows of the houses would lie over the whole drawing
    if (sun) { const d = shared.uSunDir.value, flat = Math.hypot(d.x, d.z) || 1, el = Math.max(Math.asin(Math.min(1, Math.max(-1, d.y))), LOW); shared.uLight.value.set(d.x / flat * Math.cos(el), Math.sin(el), d.z / flat * Math.cos(el)); }
    scene.traverse((m) => {
      const g = m.geometry, a = g?.attributes; if (horizon || !m.isMesh || !tags.sky || m.material.uniforms?.uT !== tags.sky.uT || !a.aPar) return;
      if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius < 150) return;
      if (a.aPar.getY(0) < 8.5) {
        const blue = new THREE.Color().fromBufferAttribute(a.aCol, 0), pale = blue.clone().lerp(new THREE.Color('#f6fbff'), 0.5);
        for (let i = 0; i < a.aPar.count; i++) { a.aPar.setY(i, PAT.sky); a.aCol.setXYZ(i, pale.r, pale.g, pale.b); a.aBleed.setXYZ(i, blue.r, blue.g, blue.b); }
      }
      // (Perućica names its two colours the other way round: warm belongs at the horizon, blue above)
      const { aCol: low, aBleed: high } = a; if (low.getZ(0) > low.getX(0) && high.getX(0) > high.getZ(0)) { g.setAttribute('aCol', high); g.setAttribute('aBleed', low); }
      horizon = new THREE.Color().fromBufferAttribute(a.aCol, 0); m.renderOrder = 1;      // (drawn last: most of it is hidden behind the town)
    });
  }
  // what a colour looks like as this style paints the sky with it
  function asPainted(c, out) {
    const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11, st = look.style, sat = PIGMENT[st];
    if (!sat) return out.copy(c);
    const f = (v, p, w) => { const b = Math.min(1, Math.max(0.012, l + (v - l) * sat)); return st === 'watercolor' ? (p * 0.9825 * 0.25 + w * 0.985 * 0.75) * b ** 0.956 : p * 0.98 * (1 + (b - 1) * 0.75); };
    return out.setRGB(f(c.r, paper.r, 1), f(c.g, paper.g, 0.99), f(c.b, paper.b, 0.96));
  }
  // which way the hand draws: the page's right in the town, to the nearest eighth of a turn; as the camera turns on, the next eighth fades in
  function hold() {
    const q = camera.quaternion, t = Math.atan2(2 * (q.x * q.z - q.w * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)) / (Math.PI / 4), i = Math.floor(t), a = i * Math.PI / 4;
    shared.uHand.value.set(Math.cos(a), Math.sin(a), smooth((t - i - 0.38) / 0.24));
  }
  return {
    maps,
    // once a frame, after the camera has moved. at: how far away the thing being shown is (0: the bird is just flying), cut: the picture has jumped, so the air does too
    air(at, cut, dt) {
      if (!ready) prepare();
      const sunny = shared.uSun.value; if (!maps.day && sunny < 1) draw('day', shared.uLight.value); if (sunny > 0 && !maps.eve) draw('eve', evening()); if (sunny >= 1 && maps.day) drop('day');
      const to = at ? { near: Math.max(14, at * 1.05), range: 110 + at * 0.8, focus: Math.max(18, 10 + at * 0.33) } : FLIGHT, k = cut ? 1 : 1 - Math.exp(-2.5 * dt);
      for (const n in now) now[n] += (to[n] - now[n]) * k;
      shared.uFocus.value = now.focus; shared.uZoom.value = Math.tan(camera.fov * Math.PI / 360) / 0.6; hold(); eyes(cut, dt); walkers();
      const up = horizon ? smooth((tags.sky.uT.value - 0.8) / 2) : 0;      // (the sky arrives as a wave of its own)
      shared.uAir.value.set(now.near, 1 / now.range, (MOST[0] + (MOST[1] - MOST[0]) * up) * (CLEAR[look.style] || 1), up); if (up) { asPainted(horizon, low); asPainted(gold, glow); low.lerp(cream, 0.35); }      // (light air: orange laid over green would be khaki)
      shared.uAirCol.value.copy(paper).lerp(low, up); shared.uAirGlow.value.copy(paper).lerp(glow, up);
    },
    evening() { if (!ready) prepare(); if (!maps.eve) draw('eve', evening()); },
  };
}
