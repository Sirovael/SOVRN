// Local songs: finds the audio files in the folders the user picked, reads their tags and covers
// with ffmpeg, and plays them to the page. Nothing here changes or moves the user's files.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { pathToFileURL, fileURLToPath } = require('url');

const MIME = { '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav' };
const CONVERT = new Set(['.wma', '.aif', '.aiff']); // Chromium cannot play these, ffmpeg converts them while they play
const ext = p => path.extname(p).toLowerCase();
const isAudio = p => ext(p) in MIME || CONVERT.has(ext(p));
const isLocal = u => /^file:/i.test(u || '');
// The page takes any link with "youtube" in it for a video, so a file name must not look like one.
const toUrl = p => pathToFileURL(p).href.replace(/youtu/gi, m => '%' + m.charCodeAt(0).toString(16) + m.slice(1));
const toPath = u => { try { const p = fileURLToPath(u); return isAudio(p) ? p : null; } catch (e) { return null; } };

/** Reads what `ffmpeg -i` prints about a file. Song tags sit on the file, or on the audio stream for ogg and opus. */
function parseInfo(text) {
  const o = { duration: 0, codec: '', pic: false }, tags = {};
  let at = 'file';
  for (const l of String(text).split(/\r?\n/)) {
    let m;
    if ((m = l.match(/^\s*Duration: (\d+):(\d+):([\d.]+)/))) { o.duration = +m[1] * 3600 + +m[2] * 60 + +m[3]; continue; }
    if (/^\s*Chapters?( #.*)?:/.test(l)) { at = 'other'; continue; }
    if ((m = l.match(/^\s*Stream #.*?: (\w+): (\w+)/))) {
      at = m[1] === 'Audio' && !o.codec ? 'file' : 'other';
      if (at === 'file') o.codec = m[2];
      if (m[1] === 'Video') o.pic = true;
      continue;
    }
    if (at === 'file' && (m = l.match(/^\s+(title|artist|album_artist|album|track)\s*: (.*)$/i))) { const k = m[1].toLowerCase(); if (!tags[k]) tags[k] = m[2].trim(); }
  }
  return Object.assign(o, { title: tags.title || '', artist: tags.artist || tags.album_artist || '', album: tags.album || '', track: parseInt(tags.track) || 0 });
}

/** Files without tags are usually called "Artist - Title". */
function fromName(p) {
  const n = path.basename(p, path.extname(p)).replace(/_/g, ' ').trim(), m = n.match(/^(.+?) - (.+)$/);
  return m && !/^\d+$/.test(m[1]) ? { artist: m[1].trim(), title: m[2].trim() } : { artist: '', title: n.replace(/^\d+\s*[-.]\s*/, '') || n };
}

async function walk(dir, out, seen) {
  let real; try { real = await fs.promises.realpath(dir); } catch (e) { return; }
  if (seen.has(real)) return; seen.add(real);
  let list; try { list = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of list) {
    if (d.name.startsWith('.')) continue;
    const p = path.join(dir, d.name);
    let isDir = d.isDirectory(), isFile = d.isFile();
    if (d.isSymbolicLink()) { try { const s = await fs.promises.stat(p); isDir = s.isDirectory(); isFile = s.isFile(); } catch (e) { continue; } }
    if (isDir) await walk(p, out, seen); else if (isFile && isAudio(p)) out.add(p);
  }
}

function create({ dir, musicDir, ffmpeg, coverBase }) {
  const DB = path.join(dir, 'local-music.json'), COVERS = path.join(dir, 'local-covers');
  let db = {}; try { db = JSON.parse(fs.readFileSync(DB, 'utf8')) || {}; } catch (e) {}
  if (!Array.isArray(db.folders)) db.folders = musicDir ? [musicDir] : [];
  if (!db.files || typeof db.files !== 'object') db.files = {};
  const save = () => { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(DB + '.tmp', JSON.stringify(db)); fs.renameSync(DB + '.tmp', DB); } catch (e) { console.error('local-music.json not saved:', e.message); } };
  const run = args => new Promise(ok => execFile(ffmpeg, ['-nostdin', '-hide_banner', ...args], { maxBuffer: 8 * 1024 * 1024, timeout: 30000, windowsHide: true }, (err, out, se) => ok({ err, text: String(se || '') })));

  /** Tags of one file, from memory when the file has not changed. */
  async function read(p) {
    const s = await fs.promises.stat(p), old = db.files[p];
    if (old && old.m === s.mtimeMs && old.s === s.size) return old;
    const { err, text } = await run(['-i', p]);
    if (err && err.code === 'ENOENT') throw new Error('ffmpeg is missing');
    const i = parseInfo(text), n = fromName(p);
    let cover = '';
    if (i.pic) {
      const id = crypto.createHash('sha1').update(p).digest('hex'), f = path.join(COVERS, id + '.jpg');
      await fs.promises.mkdir(COVERS, { recursive: true });
      const c = await run(['-v', 'error', '-y', '-i', p, '-an', '-frames:v', '1', '-vf', 'scale=320:320:force_original_aspect_ratio=increase,crop=320:320', '-q:v', '4', f]);
      if (!c.err) cover = id;
    }
    return (db.files[p] = { m: s.mtimeMs, s: s.size, title: i.title || n.title, artist: i.artist || (i.title ? '' : n.artist), album: i.album, track: i.track, duration: i.duration, codec: i.codec, cover });
  }

  const song = (p, f) => ({ title: f.title, artist: f.artist, album: f.album, track: f.track, duration: Math.round(f.duration), thumb: f.cover ? coverBase + f.cover + '.jpg' : '', url: toUrl(p), source: 'Local' });

  /** All songs in the chosen folders. `progress(done, total)` is called while new files are read. */
  let last = Promise.resolve();
  const scan = progress => (last = last.catch(() => {}).then(() => scanNow(progress))); // one at a time
  async function scanNow(progress) {
    const found = new Set(), seen = new Set(), out = [];
    for (const d of db.folders) await walk(d, found, seen);
    const all = [...found]; let next = 0, done = 0, fatal = null;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < all.length && !fatal) {
        const p = all[next++];
        try { const f = await read(p); if (f.codec) out.push(song(p, f)); } catch (e) { if (/ffmpeg/.test(e.message)) fatal = e; }
        done++; if (progress) progress(done, all.length);
      }
    }));
    if (fatal) throw fatal;
    // Files that are gone, or whose folder was removed, only leave the memory; playlists keep their own copy of the song.
    for (const p of Object.keys(db.files)) if (!found.has(p)) delete db.files[p];
    save();
    const by = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
    out.sort((a, b) => by(a.artist || '\uffff', b.artist || '\uffff') || by(a.album, b.album) || a.track - b.track || by(a.title, b.title));
    return { folders: db.folders.slice(), songs: out };
  }

  /** Songs for single files, for example ones dropped on the window. Folders are searched. Nothing is added to the library. */
  async function files(paths) {
    const found = new Set(), seen = new Set(), out = [];
    for (const p of paths) { try { const s = await fs.promises.stat(p); if (s.isDirectory()) await walk(p, found, seen); else if (isAudio(p)) found.add(p); } catch (e) {} }
    for (const p of [...found].slice(0, 2000)) { try { const f = await read(p); if (f.codec) out.push(song(p, f)); } catch (e) {} }
    return out;
  }

  function addFolder(d) { if (d && !db.folders.includes(d)) { db.folders.push(d); save(); } }
  function removeFolder(d) { db.folders = db.folders.filter(x => x !== d); save(); }

  /** GET /cover/<id>.jpg */
  function cover(name, res) {
    const s = /^[0-9a-f]{40}\.jpg$/.test(name) ? fs.createReadStream(path.join(COVERS, name)) : null;
    if (!s) { res.writeHead(404); return res.end(); }
    s.once('open', () => { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache' }); s.pipe(res); });
    s.once('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    res.on('close', () => s.destroy());
  }

  /** GET /i (length of the song) and GET / (the sound) for a file: link. */
  async function serve(req, res, url) {
    const p = toPath(url.searchParams.get('u'));
    let st, f;
    try { if (!p) throw 0; st = await fs.promises.stat(p); if (!st.isFile() || !st.size) throw 0; f = await read(p); } catch (e) { res.writeHead(404); return res.end(); }
    if (url.pathname === '/i') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ duration: f.duration, direct: true })); }
    if (url.pathname !== '/') { res.writeHead(404); return res.end(); }
    const t = Math.max(0, Number(url.searchParams.get('t')) || 0);
    if (t || CONVERT.has(ext(p)) || f.codec === 'alac') {
      const c = spawn(ffmpeg, ['-nostdin', '-loglevel', 'quiet', '-ss', String(t), '-i', p, '-vn', '-c:a', 'libopus', '-b:a', '192k', '-f', 'webm', 'pipe:1'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
      res.writeHead(200, { 'Content-Type': 'audio/webm' });
      c.stdout.pipe(res); c.on('error', () => res.end()); res.on('close', () => c.kill());
      return;
    }
    const h = { 'Content-Type': MIME[ext(p)], 'Accept-Ranges': 'bytes' };
    let a = 0, b = st.size - 1, code = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(+m[2], b); } else a = Math.max(0, st.size - +m[2]);
      if (a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end(); }
      code = 206; h['Content-Range'] = 'bytes ' + a + '-' + b + '/' + st.size;
    }
    h['Content-Length'] = b - a + 1;
    const s = fs.createReadStream(p, { start: a, end: b });
    s.once('open', () => { res.writeHead(code, h); s.pipe(res); });
    s.once('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    res.on('close', () => s.destroy());
  }

  return { scan, files, addFolder, removeFolder, cover, serve };
}

module.exports = { create, isLocal, toUrl, toPath, parseInfo, fromName };
