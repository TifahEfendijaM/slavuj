import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// The folders these write into are not watched (a new file there would reload every open page, the recorder
// too); instead the module that lists them is marked stale, so the game picks the new files up when it next loads.
const stale = (server, file) => { for (const m of server.moduleGraph.getModulesByFile(path.resolve(__dirname, file)) || []) server.moduleGraph.invalidateModule(m); };

// Dev only: lets src/devcheck.js save the journal photos it takes into assets/photos/, where they become the default
// photos for words a player skipped (see BUNDLED in src/main.js).
const savePhotos = {
  name: 'save-photos',
  configureServer(server) {
    server.middlewares.use('/__photo', (req, res) => {
      const sp = new URL(req.url, 'http://x').searchParams;
      const id = sp.get('id') || '', map = sp.get('map') || '';
      if (req.method !== 'POST' || !/^[a-z0-9]+$/.test(id) || (map && !/^[a-z0-9]+$/.test(map))) { res.statusCode = 400; return res.end('bad request'); }
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const m = /^data:image\/jpeg;base64,(.+)$/.exec(body);
        if (!m) { res.statusCode = 400; return res.end('not a jpeg'); }
        const dir = path.resolve(__dirname, map && map !== 'mostar' ? `assets/photos/${map}` : 'assets/photos');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, id + '.jpg'), Buffer.from(m[1], 'base64')); stale(server, 'src/main.js');
        res.end('ok');
      });
    });
  },
};

// Dev only: record.html saves a native speaker's recording of each word into assets/audio/words/<slug>.wav,
// where the game picks it up instead of the browser voice (see pronounce() in src/audio.js).
const saveWords = {
  name: 'save-words',
  configureServer(server) {
    server.middlewares.use('/__word', (req, res) => {
      const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      if (!/^[a-z0-9 -]{1,40}$/.test(id) || !['POST', 'DELETE'].includes(req.method)) { res.statusCode = 400; return res.end('bad request'); }
      const dir = path.resolve(__dirname, 'assets/audio/words'), file = path.join(dir, id + '.wav'), ttsFile = path.join(dir, '_tts.json');
      const dropFromTts = () => {
        if (!fs.existsSync(ttsFile)) return;
        try {
          const list = JSON.parse(fs.readFileSync(ttsFile, 'utf8')).filter((x) => x !== id);
          if (list.length) fs.writeFileSync(ttsFile, JSON.stringify(list, null, 2) + '\n');
          else fs.rmSync(ttsFile, { force: true });
        } catch (e) { /* ignore malformed _tts.json */ }
      };
      if (req.method === 'DELETE') { fs.rmSync(file, { force: true }); dropFromTts(); stale(server, 'src/audio.js'); return res.end('ok'); }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE' || buf.length > 3e6) { res.statusCode = 400; return res.end('not a wav'); }
        fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, buf); dropFromTts(); stale(server, 'src/audio.js'); res.end('ok');
      });
    });
  },
};

// The Bosnia map and the first card only need to know how many words each town has. In the built game the lists are counted
// here and just the numbers go in, so that the map need not wait for all the words of all the towns.
const countWords = {
  name: 'count-words', apply: 'build',
  async load(id) { if (path.resolve(id) === path.resolve(__dirname, 'src/maps/counts.js')) return 'export const WORD_COUNTS = ' + JSON.stringify((await import(pathToFileURL(id).href)).WORD_COUNTS); },
};

// public/early.js goes out as it is, with no number in its name as the other files have. A browser that still keeps the one of the
// last version must not run it in a new page, so the page asks for it with a number after all. (`main` has no such file: nothing to do there.)
const EARLY = path.resolve(__dirname, 'public/early.js'), stampEarly = {
  name: 'stamp-early', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => (fs.existsSync(EARLY) ? html.replace('./early.js"', './early.js?v=' + createHash('sha256').update(fs.readFileSync(EARLY)).digest('hex').slice(0, 8) + '"') : html) },
};

// base './': the built game uses relative paths, so it runs from any folder (itch.io serves it from a sub-folder)
// target: phones and computers a few years old too (without it the size rules for phones are written in a way they do not know)
export default defineConfig({ base: './', build: { target: ['chrome94', 'edge94', 'firefox93', 'safari15', 'ios15'] }, plugins: [savePhotos, saveWords, countWords, stampEarly], server: { watch: { ignored: ['**/assets/audio/words/**', '**/assets/photos/**'] } } });
