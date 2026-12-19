# Slavuj

A free mini game that promotes easybosnian.com (a site for learning Bosnian). You fly a small blue nightingale (*slavuj*) over a Bosnian town drawn as a colourless pencil sketch. Glowing orbs float over things in the town; opening one asks which Bosnian word names that thing (three choices). The right answer plays a short camera scene in which only that thing is painted in, the word is spoken, and it goes into the feather journal. When every orb is done, a golden fleur-de-lis appears; flying through it starts the finale: the whole town is coloured, people and animals come alive, and the town can then be explored freely.

Three.js + Vite, plain JavaScript (no framework). Live: https://tifahefendijam.github.io/slavuj/ (repo `TifahEfendijaM/slavuj`).

## Where it stands (2026-11-29)
- **Twenty finished towns**, all open from the Bosnia map (no unlocking order for finished maps). Mostar, Blagaj, Konjic, Brčko, Visoko, Stolac, Trebević, Bijambare and Peručica were built here; the other eleven were built by Fahrudin (GitHub `fahro`, owner of easybosnian, now a collaborator on this repo) and merged from his PRs #1 and #2 (Trebinje, Livno) on 2026-11-28. Built from zero, replacing the earlier rejected drafts.

  | Town | Season | Words | What it is |
  |---|---|---|---|
  | Neum | summer | 76 | the Adriatic coast: beach, harbour, sailboats, lighthouse, sunset finale |
  | Mostar | summer | 81 | the Neretva gorge, Stari Most and its diver, the bazaar |
  | Blagaj | summer | 69 | the Buna spring pouring out of the cave under the cliff, the Tekija with its bay window, the stalls, the terrace, the mills, the Velagić house, the Karađoz-beg bridge, Stjepan grad above (added 2026-11-28) |
  | Konjic | summer | 59 | the Neretva under the six-arched Old Bridge, rafting, the woodcarvers, the railway station, the river beach, Prenj, Tito's bunker (added 2026-11-28) |
  | Brčko | autumn | 53 | the Sava with its bridge and river port, the promenade and fishermen, the striped City Hall, the White Mosque, the market, a Posavina farm with a čardak and plum jam boiling (added 2026-11-28) |
  | Visoko | spring | 49 | Visočica, the "pyramid" hill (steps, lookout, summit, a dig at its foot), the Ravne tunnels you can fly into, the leather tannery and shops, the monastery, cherry blossom and a rainbow (added 2026-11-28) |
  | Stolac | summer | 45 | the Bregava's cascades, mill and pool, the stone old town and čaršija, the Begovina, Vidoški grad on the hill, Daorson's giant walls, the stećci of Radimlja, painters by the river (added 2026-11-28) |
  | Trebević | winter | 43 | the snowy mountain above Sarajevo: the cable car up from the city far below in the valley, the Olympic bobsleigh track of 1984 on its pillars with graffiti, the observatory ruins, a hut, a snowman, forest animals (added 2026-11-28) |
  | Bijambare | spring | 40 | the plateau north of Sarajevo: a limestone cliff with the cave you can fly into (entrance with helmets, the great hall with walkway, lamps, stalactites, stalagmites and a column, the flowstone chamber with bats and a caver, the farthest chamber with its little lake), a lake with reeds and lilies, a brook from a spring, a log cabin and picnic, free horses, spring flowers (added 2026-11-29) |
  | Peručica | autumn | 40 | Sutjeska National Park: the primeval forest of golden beeches, dark firs and giant trees (the great fir and its roots, the old beech with a dormouse, a fallen giant, mushrooms), a bear and cub, a stag, a wolf, the Skakavac waterfall from its crag into a pool and down a gorge, a chamois, an eagle, Maglić with the first snow, the Sutjeska with the Tjentište monument and a campsite (added 2026-11-29) |
  | Sarajevo | autumn | 79 | Baščaršija, the Sebilj, Vijećnica, trams, cable car, falling leaves |
  | Jahorina | winter | 76 | the Olympic ski mountain: slopes, chairlift, snow groomer, chalets, snowfall |
  | Višegrad | autumn | 68 | the Mehmed Paša Sokolović Bridge on the Drina, the old railway, autumn leaves |
  | Tuzla | summer | 76 | the city of salt: the Pannonian salt lakes, the mine, the salt train |
  | Travnik | summer | 69 | the viziers' town: Plava Voda, the trout stream, the fortress, shepherds |
  | Jajce | spring | 73 | the Pliva waterfall, the little watermills, the fortress, blossom |
  | Banja Luka | spring | 76 | the green city on the Vrbas: dajak boats, Kastel, parks and a concert |
  | Bihać | spring | 67 | the emerald Una: cascades, river islands, the lađa boat, Kapetanova kula |
  | Trebinje | autumn | (Fahrudin) | the Trebišnjica, plane trees, vineyards, a monastery, karst |
  | Livno | winter | (Fahrudin) | the Duman spring, wild horses, cheese dairy, the plateau in snow |

- **Art style trials (on `dev` and the public `main`, since 2026-11-28):** coloured pencil, crayon, gouache, spray paint, pixel art, cel shading and comic book (the last two added 2026-11-28), beside the original watercolour (the default), switchable from the pause menu. See "Art style" below. Tried and dropped: oil paint and risograph print. The user hasn't chosen one yet.
- **Word audio:** `.wav` per word in `assets/audio/words/` (24 kHz mono, trimmed, about -16 LUFS). Three kinds: (1) the user's own recordings: 105 Mostar words, plus 11 newer ones (casa, dvorac, hrid, jezero, kisobran, mahala, peskir, rak, suncobran, trg, vijecnica), committed and published 2026-12-19. Never replace any of the user's own recordings. (2) ElevenLabs voice clone of the user ("TifahWords", voice id TEv6IGXuyrEFO8RCjn4B, built from the user's own word recordings; model eleven_v4, prompt = capitalised word + '.'), listed in `_clone.json`. The user picked v4 over Multilingual v2 and v3 (2026-12-17). (3) Azure TTS placeholders: anything in `_tts.json` that is not in `_clone.json` (none left). `_tts.json` lists exactly the clone words (record.html marks them "TTS" = not a native recording). Status: done (2026-12-18): all 1,140 placeholders are voiced by the clone (`_clone.json` lists them); no Azure placeholders are left anywhere. New words later: add them to that flow (a text list of up to 20 words wired 'each' into a new tts node with the clone voice and eleven_v4), run once, then process and copy the same way. Scripts and word list: ~/Documents/slavuj-voice/tools (fetch.py, process.sh, words.json). Method: ElevenLabs MCP flow "Slavuj words - TifahWords v4" (DniADdlBKJk8YaNW8b3u), a text list node of 20 words wired 'each' into a tts node; 20 per run (more is refused as too many queued; links come back for at most 20); download, then trim and level with ffmpeg (silenceremove, loudnorm I=-16 TP=-1, 24 kHz), check one segment and 0.3-1.6 s. Raw mp3s and wavs are kept in ~/Documents/slavuj-voice/gen and /wav. MCP speech is half price until 2026-12-31; Starter plan ($1 first month), the user should cancel the renewal. Slug clashes share one file: koš/kos, koža/koza, prodavač/prodavac (clone says koš, koza, prodavač). Later idea: a separate voice for easybosnian sentences/dialogue. **Experiment in progress (2026-12-19): words cut from clone-read sentences** (the user finds the clone sounds better in sentences). Only for the 684 clone words the 10 easybosnian towns use (list: ~/Documents/slavuj-voice/tools/eb-words.json). Each word ends its own sentence; ElevenLabs returns word timings with the run status, and tools/sentence_cut.py cuts with them (start at the quietest point near the timing, end found backwards from the next word). Tests in ~/Documents/slavuj-voice/sentence-test (long sentences: raw, raw2; short 'To je X.': raw3). Known problem: with short carriers the 'e' of 'je' (or 'm' of 'Volim') often stays at the word's start, much more with the second clone TifahSpeech (voice b0OlPbuMEmQnSRC0NuXW, from the user's 3-minute speech recording) than with TifahWords. Third test, a plain list as one text ('Galeb. Bumbar. …', raw4/cut4, ~4 credits a word): all cuts clean, and Antigravity judged them about equal to the current single-word files (slightly more even, short words a bit lighter). Nothing in the game uses these yet; the user hasn't chosen a voice or method.

## What's next
- Known problem: `koza.wav` serves both Jajce's *koza* (goat) and Visoko's *koža* (hide), since the audio file name drops diacritics; one of them is pronounced wrong. Fix by giving one of them its own file name (or renaming the word). Avoid new answer choices whose file name clashes.
1. The art style decision: keep the watercolour or switch to one of the trials (and tune it). The Style button is on the public game for now.
2. Polish the new towns from the user's feedback, to Mostar's standard (see the rules below).
3. Native recordings to replace the TTS placeholders (`record.html`).

## Rules from the user (important)
- **Where to publish:** each finished fix goes to this repo's `main` (the public game) and `dev`. Nothing goes to easybosnian (`fahro/bosanski-jezik`) unless the user says so, and there only to `develop`, never `main`.
- **Experiments** (like the art styles) stay on `dev`, never `main`, until the user approves them. Keep them easy to undo completely, so switching back gives exactly the old version ("revert exactly" means no difference at all).
- **A word colours only what it names.** Everything else stays a frozen sketch until the finale.
- **No clipping, ever:** people, animals, the bird, held objects and the cameras keep clear of solid things and of each other. Every solid thing has a collider, thin things too; the bird lands right on surfaces, no hovering. Check it in code (measure distances) and then look at it.
- Every orb is reachable and its scene frames the thing clearly. People look natural and varied; local details done properly (e.g. a proper hijab). Sounds quiet and local. No heavy full-screen effects. Desktop and phone (landscape).
- Before claiming something is done, say clearly what was checked in code, what was looked at in the game, and what is still unverified.
- The user reports issues with screenshots from the public site. Usually that means fix it, check it, publish it, and tell them to refresh.

## Art style
- Everything is drawn by one shader in `src/paper.js` (`FRAG`). Colours live in the geometry; all pieces with the same "paint tag" (house, tree, river...) are merged into one mesh, coloured in as a spreading wet front by moving one number (`uT`). Ink outlines are `LineSegments2` lines plus "hull" shells (inflated back faces) for round shapes. Pencil hatching and the drawn patterns (cobbles, roof slabs, planks, kilim, water streaks) are in the shader too.
- **Style switch:** the pause menu's "Style" button opens a scrollable list of all eight looks (watercolour, coloured pencil, crayon, gouache, spray paint, pixel art, cel shading, comic book); choosing one switches at once (remembered in the browser). The default is `style` in `src/settings.js` (`'watercolor'`). `?style=watercolor|pencil|crayon|gouache|spray|pixel|cel|comic` overrides both.
  - Each trial is a `#ifdef STYLE_…` part of `FRAG` (helper `lineCov`). Switching rebuilds the materials with that define (`setStyle()`; `onStyle` callbacks run after). The watercolour code runs when no style define is set.
  - Pencil, crayon, gouache and spray draw in each object's own coordinates (`vLocal`, `vLN`), so the pattern stays on moving things. Things drawn with `vivid` (the bird) are fully coloured in every style.
  - Cel shading (two hard light bands, a crisp highlight and rim) and comic book (halftone dots in the shadows and sky, ink hatching in the darkest shadows) also draw bolder, darker outlines (`INK` and `applyInk()` in `paper.js`).
  - Pixel art is drawn at two thirds of the screen size into a buffer and scaled up with sharp pixels (`src/look.js`), outlines about 1.5 of its pixels wide.
  - When the user chooses: drop the unused styles (and the button, if only one is left), on both branches.

## Engine-wide rules (fixed 2026-11-29, keep them)
- **No flicker:** `Builder.add` (paper.js) shifts every drawn piece by its own hair's breadth (at most 1 cm; colliders stay put), so coincident faces never fight for depth; the camera's near plane is 0.2. Don't remove either.
- **Sway** (`sway:` on a piece, the SWAY shader chunk): a breeze of at most 20 cm that varies with height, so crowns rustle instead of sliding. Values of 1 and up (some older towns used 5.5) are read as a gentle default; 10 + size is churning foam; negative is a slow cloud drift.
- **Clipping checks:** `devcheck.overlaps()` lists solid pieces of different objects sunk into each other (most hits are intended: things built into terrain, chimneys through roofs, tree crowns touching). For anything that moves along a path, sweep its box along the path against the colliders (done for Sarajevo's tram and cable car).
- **Moving vehicles:** Sarajevo's tram shuttles along the quay (the old town is too tight for an 18 m tram to loop: every loop clipped Vijećnica, the cathedral or the hillside); it is two-ended, waits at each terminus, and its collider moves with it (a wall, not a perch). Jahorina's chairlift is a real loop round two station wheels, and each skier rides one chair, timed so the run takes exactly as long as the chair's way back round: no one appears from nowhere. Its sledging child walks back up pulling the sled; the generic `ski` kind glides back along the side.

## Where things are
- `index.html`: the page, menus and HUD (CSS inline). It decides at the very start whether the device is touch-only (phone controls) and whether this is the platform build.
- `src/boot.js`: shows the Bosnia map (`src/bosnia.js`) or loads a map (`?map=<id>`). If an outdated cached page can't load its code, it reloads once.
- `src/maps/index.js`: the list of maps (order, season, position on the Bosnia map), unlocking and save keys (`SAVE_VER`). `src/maps/counts.js` and `current.js` help the Bosnia map and the loader.
- **Mostar:** `src/world.js` (the town) and `src/vocab.js` (its words, culture notes). Its people are in `src/people.js`, its photos in `assets/photos/*.jpg`.
- **The other towns**, each in `src/maps/`: `<id>.js` (the module: finale, moving things, ambient sounds, hooks like `onWake`), `<id>-world.js` (the town), `<id>-words.js` (words, order, culture notes). Their particles are separate files in `src/` (`autumn-leaves.js`, `winter-snow.js`, `spring-petals.js`, `summer-sparkles.js`, `summer-motes.js`, `bl-blossoms.js`, `tuzla-sparkles.js`, `una-spray.js`, `drina-leaves.js`); photos in `assets/photos/<id>/`, journal art `assets/journal-<id>.webp`, sounds `assets/audio/sfx/<id>/`. `src/kit.js` is left over from the old drafts and no longer used.
- **Enterable spaces** (Visoko's tunnels, Bijambare's cave): a solid block cut into boxes around open corridors and chambers (see `OPEN` in `visoko-world.js`); a dome or hill sits on top, never across a corridor. Colliders face outwards only, so nothing may cross the open space.
- **Hills you place things on** (Stolac's): use a fine dome (`HEMI_HI`, not `G.HEMI`) so the height formula matches the surface, and take the higher of the hill and the plain (`gy()`) where the hill flattens out.
- **Below y 0** (Trebević's valley at y -60): flying and landing work there; `checkShots()` still calls any camera under y 0.6 "under water", which is harmless where there is no water. Long sessions of reloads can exhaust the browser pane's WebGL context (black frames): open a fresh tab.
- **Newer towns (Konjic on) share building pieces:** `src/maps/townkit.js` (sky, houses, trees, roofs, arches, portals, orbs, the world object) and `src/maps/townmod.js` (the module from a short description: moving things, sounds, particles). `src/devcheck.js` (dev only, from the console) checks a town's cameras, landing spots, triggers and clipping, and renders its journal photos and painting.
- `src/main.js`: the game flow (orbs, quiz, colouring scenes and their cameras, journal, finale, saving, pause menu, HUD) and the test hooks. Maps can override it through their module (ground height, camera sides, water drift, shots).
- `src/flight.js`: flying, landing (perching), walking, hopping, swimming, and feeling for walls. `Builder.block()` adds invisible obstacles and perches; `twoSided` makes open rings solid from inside too.
- `src/people.js`: the people and animals (one shared rig), the flag, and what each does after the finale.
- `src/bird.js`: the nightingale. `src/diver.js`: Mostar's diver. `src/fall.js`: falling leaves and blossom. `src/touch.js`: phone controls. `src/audio.js`: sounds (synthesised plus `assets/audio/sfx`), music and word pronunciation.
- `src/platform.js` (dev only): the easybosnian build (`npm run build:platform` gives `dist-platform/`). It hides the site links, adds the site's menu, and syncs progress and XP with the signed-in account.
- `src/settings.js`: values worth tweaking (flight, camera, colours, sound, style).
- `record.html` (dev server only): record word audio, TTS placeholders first. `assets/CREDITS.md`: sources of downloaded assets.

## Working on it
- The dev server: `npm run dev` (port 5183; the launch config is named `slavuj`). Test with `?map=<id>&slot=test` (add `&fresh` for a new game), so the user's own save is untouched. `skipToFinale()` puts the test save back to everything coloured.
- `window.__game` test hooks:
  - Moving the bird and camera: `flight.placeAt(x, z, yaw)`, `view(camX, camY, camZ, lookX, lookY, lookZ)`.
  - Turning things on: `start()` and `shared.uLife.value = 1` (alive).
  - The data: `orbs`, `people.list`, `world.colliders`.
  - The finale: `skipToFinale()` (reloads), `startFinale()`. Also `checkShots()` (it checks the finale's shots too), `audio`.
- The start screen hides with `document.getElementById('start').style.display = 'none'`.
- A quick check of every town: open each `?map=<id>&slot=test&fresh`, `start()`, and look for errors and failed requests (`performance.getEntriesByType('resource')` with `responseStatus >= 400`).
- Positions, overlaps and poses are best checked with measurements in the browser (raycasts, distances). Split big searches into smaller ones, or the tool times out.
- `?unlock` opens every map. The `slavuj-public` launch config (port 5190) previews the built public version.

## Git and publishing
- **This repo:**
  - `main` = the public game. Every push publishes it to GitHub Pages (the "Publish" workflow, about 40 seconds).
  - `dev` = work in progress and experiments, plus the platform code. Pushing `dev` publishes nothing.
  - `main` is `dev`'s game without the platform code (`src/platform.js`, `public/early.js`, `build:platform`, their hooks in `index.html`, `boot.js`, `bosnia.js`, `main.js`). Everything else is the same (the art styles too). Never merge `dev` into `main` wholesale.
  - The local folder is normally on `dev`.
- **How a fix goes out:**
  1. Commit on `dev` and push.
  2. `git checkout main`, `git pull --ff-only`, cherry-pick the commit, push.
  3. `git checkout dev`, `git merge --no-edit main`, push.
  4. Check the run with `gh run list --branch main`.
- **Big changes from `dev`** (like Fahrudin's towns): apply `git diff <old dev> <new dev>` onto `main` with `git apply --3way`, resolve the conflicts by leaving out the platform code, check every town, push; then merge `main` into `dev`, keeping `dev`'s side where they clash (dev already has it all).
- **Fahrudin's work** comes in as pull requests into `dev`. Check every town before merging.

## easybosnian (`fahro/bosanski-jezik`, owner Fahrudin; the user has write access)
- **On its `develop` branch** (test site https://bosanski-test.up.railway.app):
  - The page `/slavuj` (full screen) and a home page band ("Fly over Bosnia and Herzegovina with Slavuj").
  - The nightingale mascot opens the game (PR #17, 2026-11-27): in the app's Practice tab (the app, or a phone browser signed in) and on a Slavuj card on the website dashboard. It glows (with a slight grow and shrink in step), and now and then flaps in place or winks. `frontend/src/components/SlavujMascot.jsx`, CSS in `frontend/src/index.css`, texts in `frontend/src/utils/slavujText.js`.
  - **Course plan** (Fahrudin, 2026-12-13, ported into this source in 4b6dc2b): the page `/slavuj` opens the game with `?plan=a1:neum.blagaj.mostar,a2:konjic.sarajevo,...&open=a1.a2` (built by EB's `frontend/src/utils/slavujPlan.js` from the course's journey; the server's `TOWN_LEVEL` in `slavuj.py` must match). Only those 10 towns show, each with a level badge, opening at its level; a town already started stays open. The plan is kept in sessionStorage for the visit. Opened on its own without a plan, the platform build redirects to `/slavuj`. Without a plan (the public game) nothing changes.
  - An arrow at the screen's edge points to the nearest orb (or the lily) with its distance, when no orb is in view within `guide.near` (all builds).
  - The game is free (no energy). XP is 2 per word learned and 20 per map finished, each once ever; skipping to the finale earns none. Guests save in the browser; signed-in players also on their account.
- **How it's built there:** the build lives in `frontend/public/games/slavuj/`, made with `npm run build:platform` from a clean copy of `dev` (so nothing uncommitted gets in). Also there: `pages/Slavuj.jsx`, `backend/app/routes/slavuj.py`. Local copy: `~/Documents/bosanski-jezik` (partial checkout; big checkouts are slow).
- **Updating it (only when the user says so):** first check `git log origin/develop -- frontend/public/games/slavuj` for commits since our last build (PR #28, 2026-12-18: clone voice for all words, course plan from source): Fahrudin sometimes commits a change there as a build only, and it must be ported into this repo's source first or the rebuild deletes it. Every town id must be in `MAPS` in `backend/app/routes/slavuj.py`, or signed-in players' progress for it is dropped. Then branch from the latest `develop`, replace the game folder with the new build, open a PR into `develop` and merge it. **Never touch their `main`** (it deploys easybosnian.com). Railway deploys `develop` to the test site; deploys of the user's own commits may wait until Fahrudin's next deploy or his approval.

## Controls
- **Desktop:** mouse steers, Space flaps or takes off, holding the mouse button dives (on the ground it walks, on water it paddles). Standing, ↑/↓ (or W/S) walk forward and back (Fahrudin's idea). E opens an orb, J the journal, F sings, Esc pauses. The pause menu has Sound on/off (on by default), Bosnia map, Restart and Skip to the finale.
- **Phone** (touch-only devices, landscape only): a floating joystick, flap and dive buttons, Open at an orb, pause and sing buttons. Known issue: Brave on iPhone leaves the notch areas empty in landscape; Safari is fine.
