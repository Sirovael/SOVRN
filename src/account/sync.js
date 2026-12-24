// What an account keeps, and how two devices are put together. No network and no page in here, so it can be tested with node.
// Every merge gets three versions: the one both sides last agreed on (base), this device (mine) and the account (theirs).
// Whatever only one side changed is taken from that side, so nobody's playlists get overwritten.
(function () {
  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v : [];
  const isLocal = x => /^file:/i.test((x && x.url) || '');
  const SECTIONS = { lib: ['pl', 'fav', 'mixes'], log: ['log', 'vid', 'time'], set: ['studio', 'themes', 'now', 'recent', 'keys', 'x', 'eq', 'cfg', 'lyr', 'lo', 'flags'] };
  const KEYS = { pl: 'sovrnPl', fav: 'sovrnFav', mixes: 'sovrnSavedMixes', log: 'sovrnLog', vid: 'sovrnVidHist', time: 'sovrnTime', studio: 'sovrnStudio', themes: 'sovrnThemes', now: 'sovrnThemeNow', recent: 'sovrnRecent', keys: 'sovrnKeys', x: 'sovrnX', eq: 'sovrnEq', cfg: 'sovrnCfg', lyr: 'sovrnLyr', lo: 'sovrnLo' };
  const FLAGS = { vs: 'sovrnVs', aurora: 'sovrnAurora' }, OTHERS = 'sovrnTimeOthers';
  const LATE = ['keys', 'x', 'eq', 'cfg', 'lyr', 'lo', 'flags']; // the app reads these only when it starts
  const HERE = { studio: ['zoom', 'bgImg', 'bgVid', 'close', 'remember', 'onTop', 'boot', 'hidden'], x: ['scale', 'vol'] }; // belongs to this screen or this PC
  const MAXLOG = 6000, MAXVID = 500;

  // ---------- cleaning: what comes from the internet is never trusted ----------
  const okUrl = u => typeof u === 'string' && u.length < 4000 && /^https?:\/\/[^\s"'<>\\]+$/.test(u), str = (v, n) => typeof v === 'string' ? v.slice(0, n || 400) : '';
  const song = x => { if (!x || !okUrl(x.url)) return null; const o = { title: str(x.title), artist: str(x.artist), thumb: okUrl(x.thumb) ? x.thumb : '', url: x.url, source: str(x.source, 60) }; if (x.album) o.album = str(x.album); if (+x.duration > 0) o.duration = +x.duration; if (+x.ts > 0) o.ts = +x.ts; if (x.rec) o.rec = 1; return o; };
  const songs = (L, n) => arr(L).map(song).filter(Boolean).slice(-(n || 20000)), photo = p => okUrl(p) || typeof p === 'string' && p.length < 4e5 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p) ? p : '';
  const list = p => p && str(p.name) ? { id: /^[\w-]{1,40}$/.test(p.id) ? p.id : 'n' + str(p.name).replace(/\W/g, '').slice(0, 20) + str(p.name).length, name: str(p.name, 80), photo: photo(p.photo), tracks: songs(p.tracks), ...(p.pin === true ? { pin: true } : {}) } : null;
  const stays = x => isLocal(x) || !song(x), ownOnly = p => !list(p) || arr(p.tracks).length > 0 && p.tracks.every(stays); // what cannot travel is never dropped, it just stays on this PC
  const BAD = /^(__proto__|constructor|prototype)$/;
  /** Small settings: numbers, switches and harmless short texts only. */
  function plain(v, d) {
    if (typeof v === 'number') return isFinite(v) ? v : undefined; if (typeof v === 'boolean') return v; if (typeof v === 'string') return v.length <= 200 && !/[<>"'`\\{};\u0000-\u001f]/.test(v) ? v : undefined; if (!v || typeof v !== 'object' || d > 3) return undefined;
    if (Array.isArray(v)) return v.slice(0, 200).map(x => plain(x, (d || 0) + 1)).filter(x => x !== undefined);
    const o = {}; Object.keys(v).slice(0, 4000).forEach(k => { if (BAD.test(k) || /[<>"'`\\{}\u0000-\u001f]/.test(k) || k.length > 400) return; const x = plain(v[k], (d || 0) + 1); if (x !== undefined) o[k] = x; }); return o;
  }
  const days = m => { const o = {}; for (const k in obj(m)) if (/^\d{4}-\d\d-\d\d$/.test(k) && +m[k] > 0) o[k] = Math.min(86400, Math.round(+m[k])); return o; };
  const without = (o, L) => { const r = Object.assign({}, o); L.forEach(k => delete r[k]); return r; };
  /** C is the settings core (desk/core.js): it knows which values each setting may have. */
  function clean(s, C) {
    s = obj(s); const o = { pl: arr(s.pl).map(list).filter(Boolean).slice(0, 1000), fav: songs(s.fav), mixes: arr(s.mixes).filter(m => m && str(m.name)).map(m => ({ name: str(m.name, 80), songs: songs(m.songs, 300) })).slice(0, 200), log: songs(s.log, MAXLOG).filter(x => x.ts), vid: songs(s.vid, MAXVID).filter(x => x.ts), time: {}, recent: arr(s.recent).filter(x => typeof x === 'string').map(x => x.slice(0, 200)).slice(0, 20) };
    for (const d in obj(s.time)) if (/^[a-z0-9]{6,20}$/.test(d)) o.time[d] = days(s.time[d]);
    const st = obj(s.studio); o.studio = {}; if (Object.keys(st).length) { const c = C.clean(st); for (const k in st) if (C.BY[k] && !HERE.studio.includes(k)) o.studio[k] = c[k]; }
    const look = l => C.diff(C.clean(obj(l)), C.LOOK.filter(k => k !== 'bgImg' && k !== 'bgVid')); o.themes = arr(s.themes).filter(t => t && str(t.name)).map(t => ({ name: str(t.name, 40), look: look(t.look) })).slice(0, 200); o.now = obj(s.now).name ? { name: str(s.now.name, 40), look: look(s.now.look) } : {};
    ['keys', 'x', 'eq', 'cfg', 'lyr', 'lo', 'flags'].forEach(k => { o[k] = without(obj(plain(obj(s[k]))), HERE[k] || []); }); return o;
  }

  // ---------- this device's data as one object ----------
  /** Very old history has no date. A made-up one at the very beginning keeps its order and lets it travel. */
  const dated = L => { let n = 0; return arr(L).map(x => x && !(+x.ts > 0) ? Object.assign({}, x, { ts: ++n }) : x); };
  const read = (get, k, d) => { try { const v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } };
  /** get: reads one stored value. dev: this device's name in the listening time. Songs that are files on this PC stay out. */
  function collect(get, dev, C) {
    const s = {}, web = L => arr(L).filter(x => x && !stays(x)); for (const k in KEYS) s[k] = read(get, KEYS[k], ['pl', 'fav', 'mixes', 'log', 'vid', 'themes', 'recent'].includes(k) ? [] : {});
    s.pl = arr(s.pl).filter(p => p && !ownOnly(p)).map(p => Object.assign({}, p, { tracks: web(p.tracks) })); s.fav = web(s.fav); s.log = web(dated(s.log)); s.mixes = arr(s.mixes).map(m => Object.assign({}, m, { songs: web(m && m.songs) }));
    const others = obj(read(get, OTHERS, {})), mine = {}; for (const d in obj(s.time)) { let n = +s.time[d] || 0; for (const o in others) if (o !== dev) n -= +obj(others[o])[d] || 0; if (n > 0) mine[d] = n; } s.time = Object.assign({}, others, { [dev]: mine });
    const S = C.clean(C.upgrade ? C.upgrade(obj(s.studio)) : obj(s.studio)); s.studio = without(S, HERE.studio.concat(S.bg === 'image' || S.bg === 'video' ? ['bg'] : [])); // pictures and videos are files on this PC
    s.flags = {}; for (const f in FLAGS) { const v = get(FLAGS[f]); if (v != null) s.flags[f] = v; } return clean(s, C);
  }

  // ---------- merging ----------
  /** first: the two sides never met, so on a clash the account wins. */
  const pick = (b, m, t, first) => same(m, t) ? m : first ? t : same(m, b) ? t : m;
  function map3(b, m, t, first) {
    b = obj(b); m = obj(m); t = obj(t); const o = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const M = k in m, T = k in t, B = k in b; if (M && T) o[k] = pick(b[k], m[k], t[k], first); else if (M) { if (!B || !same(m[k], b[k])) o[k] = m[k]; } else if (!B || !same(t[k], b[k])) o[k] = t[k]; } return o;
  }
  function index(L, key) { const M = new Map(), n = new Map(); L.forEach(x => { const k = String(key(x)), c = (n.get(k) || 0) + 1; n.set(k, c); M.set(c > 1 ? k + '\n' + c : k, x); }); return M; }
  /** Lists: new entries of both sides stay, removed ones go (unless the other side changed them), and the order comes from the side that moved something. */
  function list3(b, m, t, key, item) {
    const B = index(arr(b), key), M = index(arr(m), key), T = index(arr(t), key), V = new Map();
    for (const k of new Set([...M.keys(), ...T.keys()])) { const x = M.get(k), y = T.get(k), z = B.get(k); if (x && y) V.set(k, item(z, x, y)); else if (!z || !same(x || y, z)) V.set(k, x || y); }
    const moved = [...M.keys()].filter(k => B.has(k)).join('\0') !== [...B.keys()].filter(k => M.has(k)).join('\0'), [P, Q] = moved ? [M, T] : [T, M], out = [...P.keys()].filter(k => V.has(k)); let at = 0;
    const spot = new Map(); for (const k of Q.keys()) { if (!V.has(k)) continue; if (P.has(k)) { at = k; continue; } spot.set(at, (spot.get(at) || []).concat(k)); }
    const r = (spot.get(0) || []).slice(); out.forEach(k => { r.push(k); if (spot.has(k)) r.push(...spot.get(k)); }); return r.map(k => V.get(k));
  }
  const byTime = (b, m, t, max) => { const K = x => x.ts + '|' + x.url, B = new Set(arr(b).map(K)), M = new Map(arr(m).map(x => [K(x), x])), T = new Map(arr(t).map(x => [K(x), x])), o = []; for (const [k, x] of new Map([...T, ...M])) if (!B.has(k) || M.has(k) && T.has(k)) o.push(x); return o.sort((x, y) => x.ts - y.ts).slice(-max); };
  function merge(base, m, t) {
    const first = !base, b = base || {}, tracks = (x, y, z) => list3(x, y, z, s => s.url, (p, q, r) => pick(p, q, r, first)), o = {};
    let mp = arr(m.pl); if (first) { const names = new Map(arr(t.pl).map(p => [p.name, p.id])), ids = new Set(arr(t.pl).map(p => p.id)), used = new Set(mp.map(p => p.id)); mp = mp.map(p => !ids.has(p.id) && names.has(p.name) && !used.has(names.get(p.name)) ? (used.add(names.get(p.name)), Object.assign({}, p, { id: names.get(p.name) })) : p); } // the same playlist made on two devices before the first login
    o.pl = list3(b.pl, mp, t.pl, p => p.id, (x, y, z) => { x = x || {}; const p = { id: y.id, name: pick(x.name, y.name, z.name, first), photo: pick(x.photo, y.photo, z.photo, first), tracks: tracks(x.tracks, y.tracks, z.tracks) }; if (pick(!!x.pin, !!y.pin, !!z.pin, first)) p.pin = true; return p; });
    o.fav = tracks(b.fav, m.fav, t.fav); o.mixes = list3(b.mixes, m.mixes, t.mixes, x => x.name, (x, y, z) => pick(x, y, z, first)); o.themes = list3(b.themes, m.themes, t.themes, x => x.name, (x, y, z) => pick(x, y, z, first));
    o.log = byTime(b.log, m.log, t.log, MAXLOG); o.vid = byTime(b.vid, m.vid, t.vid, MAXVID); o.recent = list3(b.recent, m.recent, t.recent, x => x, (x, y) => y).slice(0, 12);
    o.time = {}; for (const d of new Set([...Object.keys(obj(m.time)), ...Object.keys(obj(t.time))])) { const x = obj(obj(m.time)[d]), y = obj(obj(t.time)[d]); o.time[d] = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) o.time[d][k] = Math.max(x[k] || 0, y[k] || 0); }
    ['studio', 'keys', 'x', 'eq', 'cfg', 'lyr', 'lo', 'flags'].forEach(k => { o[k] = map3(b[k], m[k], t[k], first); }); const now = pick(b.now, obj(m.now), obj(t.now), first && !!obj(t.now).name); o.now = now; return o;
  }

  // ---------- back into this device ----------
  /** Puts this PC's own files back where they stood between the songs from the internet. */
  function weave(L, full) { const out = L.slice(); let prev = null; arr(full).forEach(x => { if (!x) return; if (stays(x)) out.splice(prev === null ? 0 : out.findIndex(y => y.url === prev) + 1, 0, x); if (stays(x) || out.some(y => y.url === x.url)) prev = x.url; }); return out; }
  /** The stored texts for state s, as [part, key, text]. get reads what is stored now, so everything that belongs to this PC stays. */
  function store(s, get, dev, C) {
    const out = [], put = (p, k, v) => out.push([p, k, typeof v === 'string' ? v : JSON.stringify(v)]), full = read(get, KEYS.pl, []), old = new Map(arr(full).filter(p => p && list(p)).map(p => [list(p).id, p]));
    const pl = s.pl.map(p => { const w = old.get(p.id) || {}, n = Object.assign({}, w, p, { photo: p.photo || (photo(w.photo) ? '' : w.photo || ''), tracks: weave(p.tracks, w.tracks) }); if (!p.pin) delete n.pin; return n; }); arr(full).forEach((p, i) => { if (p && ownOnly(p) && !pl.some(q => q.id === p.id)) pl.splice(Math.min(i, pl.length), 0, p); }); put('pl', KEYS.pl, pl);
    put('fav', KEYS.fav, weave(s.fav, read(get, KEYS.fav, []))); const M = new Map(arr(read(get, KEYS.mixes, [])).filter(Boolean).map(m => [m.name, m.songs])); put('mixes', KEYS.mixes, s.mixes.map(m => ({ name: m.name, songs: weave(m.songs, M.get(m.name)) }))); put('vid', KEYS.vid, s.vid);
    put('log', KEYS.log, s.log.concat(dated(read(get, KEYS.log, [])).filter(x => x && stays(x))).sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-MAXLOG));
    const T = {}, others = without(s.time, [dev]); for (const d in s.time) for (const k in s.time[d]) T[k] = (T[k] || 0) + s.time[d][k]; put('time', KEYS.time, T); put('time', OTHERS, others);
    const st = Object.assign({}, C.clean(C.upgrade ? C.upgrade(obj(read(get, KEYS.studio, {}))) : read(get, KEYS.studio, {}))); const own = st.bg === 'image' || st.bg === 'video' ? { bg: st.bg } : {}; put('studio', KEYS.studio, C.clean(Object.assign(st, s.studio, own))); put('themes', KEYS.themes, s.themes); if (s.now.name) put('now', KEYS.now, s.now); put('recent', KEYS.recent, s.recent);
    ['keys', 'x', 'eq', 'cfg', 'lyr', 'lo'].forEach(k => { const h = obj(read(get, KEYS[k], {})), keep = {}; (HERE[k] || []).forEach(q => { if (q in h) keep[q] = h[q]; }); if (Object.keys(s[k]).length || Object.keys(h).length) put(k, KEYS[k], Object.assign({}, s[k], keep)); }); for (const f in FLAGS) if (s.flags[f] !== undefined) put('flags', FLAGS[f], String(s.flags[f])); return out;
  }
  const split = s => { const o = {}; for (const n in SECTIONS) { o[n] = {}; SECTIONS[n].forEach(k => { o[n][k] = s[k]; }); } return o; }, join = p => Object.assign({}, ...Object.keys(SECTIONS).map(n => obj(p[n])));
  const empty = s => !s.pl.length && !s.fav.length && !s.log.length;
  const api = { collect, dated, clean, merge, store, split, join, same, empty, weave, SECTIONS, KEYS, FLAGS, LATE, OTHERS, isLocal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; if (typeof window !== 'undefined') window.SovrnSync = api;
})();
