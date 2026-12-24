// Desktop extras: shortcuts, command box, queue, session, mini player link, playlist tools, dropped files, backups and small helpers.
(function () {
  if (!window.Studio) return;
  const St = window.Studio, C = St.C, mk = St.mk, toast = St.toast, song = St.song, { ipcRenderer, webUtils } = require('electron');
  const g = i => document.getElementById(i), root = document.documentElement, S = () => St.S;
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const pick = x => ({ title: x.title, artist: x.artist, thumb: x.thumb || '', url: x.url, source: x.source, album: x.album || '', duration: x.duration || 0 });
  const at = () => (typeof off === 'number' ? off : 0) + au.currentTime, total = () => (direct && isFinite(au.duration)) ? au.duration : dur;
  const time = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  const long = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? h + ' h ' + m + ' min' : Math.max(1, m) + ' min'; };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const click = id => { const e = g(id); if (e) e.click(); };
  const ytId = u => (/(?:youtube\.com|youtu\.be)/.test(u || '') && (String(u).match(/(?:[?&]v=|youtu\.be\/)([\w-]{11})/) || [])[1]) || '';

  // ---------- jumping inside a song: the stream itself can do it, so it no longer has to start again ----------
  const seek0 = seek; let sk = 0;
  seek = function (t) {
    const x = song(); if (!x || !direct || au.error || !isFinite(au.duration) || !au.seekable.length || t > au.seekable.end(au.seekable.length - 1) + .5) return seek0(t);
    t = Math.max(0, Math.min(t, au.duration - .2)); clearTimeout(sk); au.currentTime = t; au.play().catch(() => {});
    if (/^https?:/.test(x.url)) sk = setTimeout(() => { if (song() === x && direct && !au.paused && au.seeking) seek0(t); }, 9000); // some sites refuse it: use the old way
  };

  // ---------- sharper covers ----------
  const hq = u => /googleusercontent\.com|ggpht\.com/.test(u) ? u.replace(/=w\d+-h\d+/, '=w544-h544') : /i\.ytimg\.com\/vi/.test(u) ? u.replace(/\/(default|mqdefault|hqdefault|sddefault)\.jpg.*$/, '/hq720.jpg') : /sndcdn\.com/.test(u) ? u.replace(/-(large|t\d+x\d+|original|badge|small)\.(jpg|png)/, '-t500x500.$2') : /mzstatic\.com/.test(u) ? u.replace(/\/\d+x\d+bb/, '/600x600bb') : /dzcdn\.net|deezer/.test(u) ? u.replace(/\/\d+x\d+-/, '/500x500-') : u;
  function sharp(x) { if (!x || !x.thumb) return; const u = hq(x.thumb); if (u === x.thumb) return; const im = new Image(); im.onload = () => { if (im.naturalWidth > 200 && song() === x) g('art').style.backgroundImage = St.cssUrl(u); }; im.src = u; }

  // ---------- queue ----------
  const Q = mk('div'); Q.id = 'stq'; Q.setAttribute('role', 'dialog'); Q.setAttribute('aria-label', 'Queue'); Q.inert = true;
  Q.innerHTML = '<header><b class="sth">Queue</b><button data-a="save">Save as playlist</button><button data-a="x" aria-label="Close">✕</button></header><div class="inf"></div><div class="L"></div><footer><button data-a="mix">Shuffle the rest</button><button data-a="clear">Clear the rest</button></footer>'; document.body.appendChild(Q);
  const QL = Q.querySelector('.L'); let qopen = false, qsig = '';
  const cover = (x, c) => { const i = mk('div', 'im' + (c ? ' ' + c : '')); if (x.thumb) i.style.backgroundImage = St.cssUrl(x.thumb); else i.textContent = '♫'; return i; };
  function qdraw(force) {
    if (!qopen) return; const L = list || [], sig = L.length + '|' + idx + '|' + L.map(x => x.url).join('').length + '|' + (L[idx + 1] || {}).url; if (!force && sig === qsig) return; qsig = sig;
    const rest = L.slice(idx + 1), secs = rest.reduce((a, x) => a + (x.duration || 0), 0), known = rest.length && rest.every(x => x.duration); Q.querySelector('.inf').textContent = !L.length ? 'Nothing queued. Right-click a song and choose "Play next".' : rest.length ? plural(rest.length, 'song') + ' to come' + (known ? ', ' + long(secs) : '') : 'This is the last song.';
    const y = QL.scrollTop; QL.innerHTML = ''; const f = document.createDocumentFragment();
    L.forEach((x, i) => {
      const d = mk('div', 'qx' + (i === idx ? ' on' : i < idx ? ' past' : '')); d._t = x; d.draggable = true; d.dataset.i = i; const t = mk('div', 'tx'); t.append(mk('div', '', x.title || 'Song'), mk('div', '', x.artist || '')); d.append(cover(x), t);
      if (i !== idx) { const b = mk('button', '', '✕'); b.title = 'Remove from queue'; b.setAttribute('aria-label', 'Remove from queue'); b.onclick = e => { e.stopPropagation(); list.splice(i, 1); if (i < idx) idx--; qdraw(true); }; d.appendChild(b); }
      d.onclick = () => { if (i === idx) click('pp'); else play(i); }; f.appendChild(d);
    });
    QL.appendChild(f); if (force === 'open') { const o = QL.querySelector('.on'); if (o) o.scrollIntoView({ block: 'center' }); } else QL.scrollTop = y;
  }
  let qf = -1; QL.addEventListener('dragstart', e => { const d = e.target.closest('.qx'); if (!d) return; qf = +d.dataset.i; e.dataTransfer.setData('text/x-st', '1'); d.classList.add('drag'); }); QL.addEventListener('dragend', () => { qf = -1; QL.querySelectorAll('.drag,.ov').forEach(x => x.classList.remove('drag', 'ov')); });
  QL.addEventListener('dragover', e => { const d = e.target.closest('.qx'); if (qf < 0 || !d) return; e.preventDefault(); QL.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); d.classList.add('ov'); });
  QL.addEventListener('drop', e => { const d = e.target.closest('.qx'); if (qf < 0 || !d) return; e.preventDefault(); e.stopPropagation(); const a = qf, b = +d.dataset.i; qf = -1; if (a === b) return; const [m] = list.splice(a, 1); list.splice(b, 0, m); if (a === idx) idx = b; else if (a < idx && b >= idx) idx--; else if (a > idx && b <= idx) idx++; qdraw(true); });
  function queue(on) { qopen = on === undefined ? !qopen : on; Q.classList.toggle('on', qopen); Q.inert = !qopen; qb.classList.toggle('on', qopen); if (qopen) { if (St.isOpen()) St.show(false); qdraw('open'); } }
  Q.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === 'x') queue(false);
    else if (a === 'save') { if (!list.length) return toast('The queue is empty'); St.ask('Save queue as playlist', 'My queue', 'Save', n => { window.sovrnPlApi.mk(n, list.map(pick)); toast('Saved as ' + n); }); }
    else if (a === 'mix') { const r = list.splice(idx + 1); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } list.push(...r); qdraw(true); }
    else if (a === 'clear') { const r = list.splice(idx + 1); qdraw(true); if (r.length) toast('Queue cleared', 'Undo', () => { list.push(...r); qdraw(true); }); }
  });
  const qb = mk('button'); qb.id = 'qbtn'; qb.title = 'Queue'; qb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h10M18 12v7M18 12l3 1.500"/><circle cx="16.500" cy="19" r="1.500"/></svg>'; qb.onclick = e => { e.stopPropagation(); queue(); }; const vol = g('vol'); if (vol) vol.insertBefore(qb, vol.firstChild);
  setInterval(() => qdraw(), 700);
  function own() { if (!Array.isArray(list)) list = []; } // the queue is always its own list, never the playlist itself
  function addNext(xs) { own(); xs = [].concat(xs).map(pick); if (!list.length || !song()) { list = xs; play(0); return; } list.splice(idx + 1, 0, ...xs); toast(xs.length > 1 ? plural(xs.length, 'song') + ' play next' : 'Plays next'); qdraw(true); }
  function addLast(xs) { own(); xs = [].concat(xs).map(pick); if (!list.length || !song()) { list = xs; play(0); return; } list.push(...xs); toast('Added to queue'); qdraw(true); }

  // ---------- similar songs ----------
  async function similar(x) {
    let id = ytId(x.url); if (!id || x.source === 'YouTube') { const r = await ipcRenderer.invoke('search', ((x.artist || '') + ' ' + x.title).trim(), 'YouTube Music').catch(() => []); id = ytId((r && r[0] || {}).url) || id; } if (!id) return [];
    const L = await ipcRenderer.invoke('radio', id).catch(() => []), T = (x.title || '').toLowerCase(); return (L || []).filter(y => y && y.url && y.url !== x.url && (y.title || '').toLowerCase() !== T);
  }
  async function radio(x) { toast('Finding songs like this...'); const L = await similar(x); if (!L.length) return toast('No similar songs found'); if (song() && song().url === x.url) { list.splice(0, list.length, song(), ...L); idx = 0; } else { list = [pick(x), ...L]; play(0); } toast('Radio started: ' + plural(L.length, 'song') + ' to come'); qdraw(true); }
  let more = null; async function topUp() { const x = song(); if (!S().radio || !x || more || idx + 1 < list.length || g('rep').classList.contains('on')) return false; more = similar(x); const L = await more; more = null; if (song() !== x || !L.length) return false; const have = new Set(list.map(y => y.url)); const n = L.filter(y => !have.has(y.url)).slice(0, 20); list.push(...n); qdraw(true); return n.length > 0; }
  St.onSong(x => { sharp(x); setTimeout(() => { if (song() === x) topUp(); }, 6000); });
  const end0 = au.onended; au.onended = function () { if (St.stopAfter) { St.stopAfter = false; St.draw(); toast('Stopped after that song'); return; } const i = idx, L = list; end0.apply(this, arguments); if (S().radio && idx === i && list === L && i + 1 >= list.length) topUp().then(ok => { if (ok && idx === i) play(i + 1); }); };

  window._ctxMore = (x, item, close) => {
    if (!x.url) return; item('Play next', () => { close(); addNext(x); }); item('Add to queue', () => { close(); addLast(x); }); item('Start radio', () => { close(); radio(x); });
  };
  St.page('play:end', to => { const r = mk('div', 'str'), l = mk('div', 'stx'), w = mk('div', 'stc'); l.append(mk('div', 'stl2', 'Stop after this song')); const [b, sy] = St.sw(!!St.stopAfter, v => { St.stopAfter = v; sy(v); }, 'Stop after this song'); w.appendChild(b); r.append(l, w);
    const r2 = mk('div', 'str'), l2 = mk('div', 'stx'), w2 = mk('div', 'stc'), i2 = mk('input', 'stnum'), b2 = mk('button', 'stbt', 'Start'); l2.append(mk('div', 'stl2', 'Sleep timer, your own minutes')); i2.value = localStorage.getItem('sovrnSleepMin') || 45; i2.setAttribute('aria-label', 'Minutes'); i2.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') b2.click(); }; b2.onclick = () => { const m = parseFloat(i2.value); if (!(m > 0 && m <= 1440)) return toast('Type a number of minutes, up to 1440'); localStorage.setItem('sovrnSleepMin', m); window._sleep(m); }; w2.append(i2, b2); r2.append(l2, w2); to.append(r2, r); });

  // ---------- picking a search result ----------
  g('res').addEventListener('click', e => {
    const r = e.target.closest('#res>.row'); if (!r || e.target.closest('small,button')) return; const L0 = list, i0 = idx, y = g('res').scrollTop;
    setTimeout(() => { if (list === L0 && idx === i0 && !song()) return; const a = S().after; if (a === 'stay') { g('res').style.display = 'block'; g('lyr').style.display = 'none'; g('res').scrollTop = y; } else if (a === 'home') click('home'); else { click('home'); window.lyricsView && window.lyricsView(true); } }, 0);
  });

  // ---------- recent searches ----------
  const RK = 'sovrnRecent', rec = mk('div'); rec.id = 'strec'; g('top').after(rec);
  const drawRec = () => { const q = g('q').value.trim(), on = S().recent && !q && !document.body.classList.contains('nosrch') && g('res').style.display !== 'block', L = on ? rd(RK, []) : [], sig = L.join('|') + on; if (rec.dataset.s === sig) return; rec.dataset.s = sig; rec.innerHTML = ''; rec.style.display = L.length ? '' : 'none'; L.forEach(t => { const b = mk('button', '', t); b.onclick = () => { g('q').value = t; go(); }; rec.appendChild(b); }); if (L.length) { const b = mk('button', 'clr', 'Clear'); b.onclick = () => { localStorage.removeItem(RK); drawRec(); }; rec.appendChild(b); } };
  const go0 = go; go = function () { const q = g('q').value.trim(); if (q && S().recent) localStorage.setItem(RK, JSON.stringify([q, ...rd(RK, []).filter(t => t.toLowerCase() !== q.toLowerCase())].slice(0, 14))); const r = go0.apply(this, arguments); drawRec(); return r; };
  setInterval(drawRec, 400); St.on((s, ks) => { if (ks && ks.has('recent') && !s.recent) localStorage.removeItem(RK); });

  // ---------- volume ----------
  const v = g('v'); function volume(d) { v.value = Math.max(0, Math.min(100, +v.value + d)); v.oninput(); v.dispatchEvent(new Event('input')); toast('Volume ' + v.value + '%'); }
  g('left').addEventListener('wheel', e => { if (!S().wheel || !e.deltaY) return; e.preventDefault(); volume(e.deltaY < 0 ? 4 : -4); }, { passive: false }); v.addEventListener('pointerup', () => v.blur());
  let mut = 0; const mute = () => { if (+v.value > 0) { mut = +v.value; v.value = 0; toast('Muted'); } else { v.value = mut || 60; toast('Volume ' + v.value + '%'); } v.oninput(); v.dispatchEvent(new Event('input')); };

  // ---------- hearts ----------
  const fav = g('fav'); fav.addEventListener('click', () => { if (!S().mHeart || !song()) return; setTimeout(() => { if (!fav.classList.contains('on') || document.body.classList.contains('noanim')) return; const r = fav.getBoundingClientRect(), z = parseFloat(getComputedStyle(root).zoom) || 1; for (let i = 0; i < 9; i++) { const h = mk('div', 'sthrt', '♥'), a = -Math.PI / 2 + (i - 4) * .42; h.style.left = (r.left + r.width / 2) / z + 'px'; h.style.top = (r.top + r.height / 2) / z + 'px'; h.style.setProperty('--x', Math.cos(a) * (40 + Math.random() * 45) + 'px'); h.style.setProperty('--y', Math.sin(a) * (45 + Math.random() * 55) + 'px'); h.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg'); h.addEventListener('animationend', () => h.remove()); setTimeout(() => h.remove(), 4000); document.body.appendChild(h); } }, 0); });
  const liked = x => !!x && rd('sovrnFav', []).some(f => f.url === x.url);

  // ---------- full-window visualizer ----------
  const sh = mk('div'); sh.id = 'stshow'; sh.innerHTML = '<div class="gb"></div><div class="n"><div class="a"></div><div class="b"></div><div class="c"></div></div><div class="hint">Arrow keys change the shape. F11 is full screen. Esc closes.</div>'; document.body.appendChild(sh); let home0 = null, idle = 0;
  function show(on) { const hv = g('hv'); on = on === undefined ? !window._show : on; if (!hv || on === !!window._show) return; window._show = on; sh.classList.toggle('on', on); if (on) { St.show(false); queue(false); window.lyricsView && window.lyricsView(false); home0 = hv.nextSibling; sh.querySelector('.gb').after(hv); wake(); } else g('homepg').insertBefore(hv, home0); }
  const wake = () => { sh.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => sh.classList.add('idle'), 2500); }; sh.addEventListener('mousemove', wake); sh.addEventListener('dblclick', () => ipcRenderer.invoke('win-full'));
  function shape(d) { const L = C.VIS.map(x => x[0]), i = L.indexOf(window._vs), n = L[(i + d + L.length) % L.length]; St.set('vis', n); toast(C.VIS.find(x => x[0] === n)[1]); }
  St.page('vis:end', to => { const w = mk('div', 'stbtns'), b = mk('button', 'stbt pri', 'Fill the window'); b.onclick = () => show(true); w.appendChild(b); to.prepend(w); });

  // ---------- what can be done from the keyboard, the command box and the tray ----------
  const jump = d => { if (!song()) return; const t = Math.max(0, at() + d); seek(t); toast(time(t)); }, side = id => () => { show(false); window.lyricsView && window.lyricsView(false); click(id); };
  const zoom = d => { St.set('zoom', d ? S().zoom + d : 100); toast('Size ' + S().zoom + '%'); };
  function nextTheme() { const L = St.themes(), i = L.findIndex(t => t.name === rd('sovrnThemeNow', {}).name); St.useTheme(L[(i + 1) % L.length]); }
  const A = {
    pp: ['Play or pause', 'Space', () => { if (au.src) click('pp'); }], next: ['Next song', 'Ctrl+Right', () => click('next')], prev: ['Previous song', 'Ctrl+Left', () => click('prev')], fwd: ['Forward 5 seconds', 'Right', () => jump(5)], back: ['Back 5 seconds', 'Left', () => jump(-5)],
    volup: ['Louder', 'Up', () => volume(5)], voldown: ['Quieter', 'Down', () => volume(-5)], mute: ['Mute', 'M', mute], like: ['Like this song', 'F', () => { if (!song()) return; click('fav'); toast(liked(song()) ? 'Liked' : 'Removed from Liked songs'); }], add: ['Add this song to a playlist', 'P', () => { if (song()) { const r = g('art').getBoundingClientRect(); window.sovrnPlMenu(song(), r.right, r.top); } }],
    shuf: ['Shuffle on or off', 'S', () => { click('shuf'); toast('Shuffle ' + (g('shuf').classList.contains('on') ? 'on' : 'off')); }], rep: ['Repeat', 'R', () => { click('rep'); toast(g('rep').title); }], radio: ['Start radio from this song', 'Ctrl+R', () => { if (song()) radio(song()); }], stop: ['Stop after this song', '', () => { St.stopAfter = !St.stopAfter; toast(St.stopAfter ? 'Stops after this song' : 'Keeps playing'); }],
    find: ['Search', 'Ctrl+F', () => { side('srchbtn')(); setTimeout(() => g('q').select(), 30); }], box: ['Command box', 'Ctrl+K', () => box()], home: ['Home', 'Ctrl+1', side('home')], pls: ['Playlists', 'Ctrl+2', side('pls')], loc: ['Local songs', 'Ctrl+3', side('locbtn')], stat: ['Your stats', 'Ctrl+4', side('statbtn')],
    lyrics: ['Lyrics', 'L', () => { show(false); window.lyricsView && window.lyricsView(); }], queue: ['Queue', 'Q', () => queue()], show: ['Full-window visualizer', 'V', () => show()], eq: ['Equalizer', 'E', () => click('eqbtn')], video: ['Video', 'Shift+V', () => { if (g('vbtn').style.display !== 'none') click('vbtn'); else toast('This song has no video'); }], mini: ['Mini player', 'Ctrl+M', () => ipcRenderer.invoke('mini-open')], full: ['Full screen', 'F11', () => ipcRenderer.invoke('win-full')],
    set: ['Settings', 'Ctrl+,', () => St.show()], edit: ['Pick a part of SOVRN to change', 'Ctrl+E', () => St.startPick()], theme: ['Next theme', 'Ctrl+T', nextTheme], shape: ['Next visualizer shape', 'Shift+S', () => shape(1)], zin: ['Everything bigger', 'Ctrl+=', () => zoom(5)], zout: ['Everything smaller', 'Ctrl+-', () => zoom(-5)], z0: ['Normal size', 'Ctrl+0', () => zoom(0)], quit: ['Quit SOVRN', 'Ctrl+Q', () => ipcRenderer.invoke('win-quit')],
  };
  const KK = 'sovrnKeys', mine = () => rd(KK, {}), keyOf = id => { const m = mine(); return typeof m[id] === 'string' ? m[id] : A[id][1]; }, LEG = ['Space', 'Ctrl+Right', 'Ctrl+Left', 'Up', 'Down', 'Left', 'Right', 'M', 'F', 'L'];
  let map = {}; const remap = () => { map = {}; for (const id in A) { const k = keyOf(id); if (k) map[k] = id; } }; remap();
  const enabled = () => rd('sovrnX', {}).keys !== false;
  let grab = null;
  addEventListener('keydown', e => {
    if (e.isComposing || St.picking()) return; const k = C.combo(e);
    if (grab) { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Escape') return grab(null); if (e.key === 'Backspace' && !e.ctrlKey) return grab(''); if (k) grab(k); return; }
    if (bx.classList.contains('on')) return; const t = e.target, tag = t && t.tagName, typing = tag === 'TEXTAREA' || (t && t.isContentEditable) || (tag === 'INPUT' && !/range|color|checkbox/.test(t.type));
    if (window._show && !typing) { if (e.key === 'Escape') { e.stopImmediatePropagation(); return show(false); } if (['Up', 'Down', 'Left', 'Right'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); return shape(k === 'Up' || k === 'Left' ? -1 : 1); } }
    if (e.key === 'Escape' && g('vid').classList.contains('show') && !document.fullscreenElement && !St.isOpen()) { e.stopImmediatePropagation(); return click('vx'); }
    if (e.key === 'Escape' && qopen && !typing && !St.isOpen()) { e.stopImmediatePropagation(); return queue(false); }
    if (!enabled() || g('vid').classList.contains('show') || document.querySelector('.pl2-ov')) return; const big = /^(Ctrl|Alt|Super)\+|^F\d/.test(k), id = map[k];
    if (typing && !(big && id)) return; if (tag === 'INPUT' && /^(Up|Down|Left|Right)$/.test(k)) return; if (/BUTTON|SELECT/.test(tag) && t.matches(':focus-visible') && /^(Space|Enter|Up|Down)$/.test(k)) { e.stopImmediatePropagation(); return; }
    if (typing && /^Ctrl\+(A|C|V|X|Z|Left|Right)$/.test(k)) return;
    if (id) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat || ['volup', 'voldown', 'fwd', 'back', 'zin', 'zout'].includes(id)) A[id][2](); } else if (LEG.includes(k)) e.stopImmediatePropagation();
  }, true);
  St.page('keys', to => {
    to.appendChild(mk('div', 'stin2', 'Click a shortcut, then press the new keys. Backspace removes it, Esc keeps the old one.'));
    for (const id in A) {
      const r = mk('div', 'str' + (keyOf(id) !== A[id][1] ? ' mod' : '')), l = mk('div', 'stx'), n = mk('div', 'stl2', A[id][0]), rs = mk('button', 'strs', 'Reset'), w = mk('div', 'stc'), b = mk('button', 'stkey', keyOf(id) || 'None');
      const put = k => { const m = mine(); if (k) for (const o in A) if (o !== id && keyOf(o) === k) { m[o] = ''; toast('"' + A[o][0] + '" no longer has a shortcut'); } if (k === A[id][1]) delete m[id]; else m[id] = k; localStorage.setItem(KK, JSON.stringify(m)); remap(); St.draw(); };
      rs.onclick = () => put(A[id][1]); b.onclick = () => { if (grab) grab(null); b.classList.add('rec'); b.textContent = 'Press keys'; const stop = () => { grab = null; removeEventListener('pointerdown', off2, true); b.classList.remove('rec'); b.textContent = keyOf(id) || 'None'; }, off2 = ev => { if (ev.target !== b) stop(); }; addEventListener('pointerdown', off2, true); grab = k => { stop(); if (k !== null) put(k); }; };
      n.appendChild(rs); l.appendChild(n); w.appendChild(b); r.append(l, w); to.appendChild(r);
    }
    const w = mk('div', 'stbtns'), z = mk('button', 'stbt', 'Reset all shortcuts'); z.onclick = () => { const was = localStorage.getItem(KK); localStorage.removeItem(KK); remap(); St.draw(); toast('Shortcuts are back to the original', 'Undo', () => { if (was) localStorage.setItem(KK, was); remap(); St.draw(); }); }; w.appendChild(z); w.style.marginTop = '14px'; to.appendChild(w);
    to.appendChild(mk('div', 'stg', 'From outside SOVRN')); to.appendChild(mk('div', 'stin2', 'Start SOVRN again with one of these words and the running copy obeys. You can tie them to keys in your desktop settings: --play-pause, --next, --previous, --like, --mute, --volume-up, --volume-down, --mini'));
  });

  // ---------- command box ----------
  const bx = mk('div'); bx.id = 'stk'; bx.innerHTML = '<div class="bx" role="dialog" aria-label="Command box"><input placeholder="Type a song, playlist, theme or command" spellcheck="false" aria-label="Command"><div class="L"></div></div>'; document.body.appendChild(bx);
  const bi = bx.querySelector('input'), bl = bx.querySelector('.L'); let hits = [], sel = 0, lib = null;
  function library() { const m = new Map(), put = (x, s) => { if (x && x.url && x.title && !m.has(x.url)) m.set(x.url, [x, s]); }; rd('sovrnFav', []).forEach(x => put(x, 'Liked')); window.sovrnPlApi.get().forEach(p => p.tracks.forEach(x => put(x, p.name))); rd('sovrnLog', []).slice().reverse().forEach(x => put(x, 'Played before')); return [...m.values()]; }
  function box(on) { on = on === undefined ? !bx.classList.contains('on') : on; bx.classList.toggle('on', on); if (on) { lib = library(); bi.value = ''; look(); bi.focus(); } else { lib = null; bi.blur(); } }
  const score = (t, w) => { t = t.toLowerCase(); let s = 0; for (const k of w) { const i = t.indexOf(k); if (i < 0) return 0; s += i === 0 ? 4 : /[\s(\-&'"]/.test(t[i - 1]) ? 3 : 1; } return s + 1 / (1 + t.length / 40); };
  function look() {
    const q = bi.value.trim().toLowerCase(), w = q.split(/\s+/).filter(Boolean), H = []; const put = (n, note, f, im, plus) => { const s = w.length ? score(n + ' ' + (im ? note : ''), w) : 1; if (s) H.push({ n, note, f, im, s: s + (plus || 0) }); };
    for (const id in A) if (id !== 'box') put(A[id][0], keyOf(id), A[id][2], null, .6);
    if (w.length) { C.TABS.forEach(([t, n]) => put('Settings: ' + n, '', () => St.show(true, t), null, -.5)); St.themes().forEach(t => put('Theme: ' + t.name, '', () => St.useTheme(t), null, .3)); window.sovrnPlApi.get().forEach(p => put(p.name, plural(p.tracks.length, 'song'), () => { click('pls'); window.sovrnPlApi.open(p); }, { thumb: p.photo || (p.tracks[0] || {}).thumb }, .8)); lib.forEach(([x, from]) => put(x.title, (x.artist ? x.artist + ', ' : '') + from, e => { if (e && e.shiftKey) addNext(x); else { list = [pick(x)]; play(0); } }, x)); }
    H.sort((a, b) => b.s - a.s); hits = H.slice(0, w.length ? 40 : 60); if (q) hits.push({ n: 'Search for "' + bi.value.trim() + '"', note: 'All sources', f: () => { side('srchbtn')(); g('q').value = q; go(); } });
    sel = 0; bl.innerHTML = ''; hits.forEach((h, i) => { const d = mk('div', 'kx' + (i === sel ? ' on' : '')); if (h.im) d.appendChild(cover(h.im)); d.append(mk('span', '', h.n), mk('small', h.im || !h.note || /sources/.test(h.note) ? '' : 'kk', h.note)); d.onmousemove = () => mark(i); d.onclick = e => run(e); bl.appendChild(d); }); bl.scrollTop = 0;
  }
  const mark = i => { if (i === sel) return; const k = bl.children; if (k[sel]) k[sel].classList.remove('on'); sel = i; if (k[sel]) k[sel].classList.add('on'); }, run = e => { const h = hits[sel]; box(false); if (h) h.f(e); };
  bi.oninput = look; bx.onclick = e => { if (e.target === bx) box(false); };
  bx.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') box(false); else if (e.key === 'Enter') { e.preventDefault(); run(e); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { mark((sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length); bl.children[sel].scrollIntoView({ block: 'nearest' }); } } else if (C.combo(e) === keyOf('box')) { e.preventDefault(); box(false); } });

  // ---------- tray, mini player and command line ----------
  let miniOn = false, sent = '';
  ipcRenderer.on('tray', (e, c) => { if (['like', 'volup', 'voldown'].includes(c)) A[c][2](); else if (c === 'mini') ipcRenderer.invoke('mini-open'); });
  ipcRenderer.on('mini', (e, on) => { miniOn = on; sent = ''; tell(); }); ipcRenderer.on('mini-seek', (e, f) => { const d = total(); if (d) seek(f * d); });
  function tell() {
    const x = song(), d = total(), cs = getComputedStyle(root), n = { title: x ? x.title : '', artist: x ? x.artist : '', playing: !au.paused, liked: liked(x) }; if (miniOn) Object.assign(n, { thumb: x ? hq(x.thumb || '') : '', at: d ? Math.round(at() / d * 400) / 400 : 0, line: S().miniLine === false ? '' : (lines[li] || {}).s || '', ac: cs.getPropertyValue('--ac').trim(), sf: cs.getPropertyValue('--sf').trim(), fg: cs.getPropertyValue('--fg').trim() }, S().skin !== 'classic' && { serp: 1, on: cs.getPropertyValue('--on').trim(), s0: cs.getPropertyValue('--s0').trim(), r: (S().rPan >= 0 ? S().rPan : Math.round((parseFloat(cs.getPropertyValue('--r')) || 0) * S().round / 100)) + 'px', cs: S().cs, ff: cs.getPropertyValue('--ff').trim() });
    const k = JSON.stringify(n); if (k !== sent) { sent = k; ipcRenderer.send('now', n); }
  }
  setInterval(tell, 500);
  St.page('app:end', to => { const w = mk('div', 'stbtns'), b = mk('button', 'stbt pri', 'Open the mini player'); b.onclick = () => ipcRenderer.invoke('mini-open'); w.appendChild(b); to.prepend(w); });

  // ---------- notification ----------
  let nt = null; St.onSong(x => { if (!S().note || !x || document.hasFocus()) return; try { if (nt) nt.close(); nt = new Notification(x.title || 'Song', { body: x.artist || '', icon: x.thumb || undefined, silent: true }); nt.onclick = () => window.focus(); } catch (e) {} });

  // ---------- carry on where you left off ----------
  const SK = 'sovrnSession'; let ready = false, from = 0;
  function keep() { if (!ready || S().resume === 'off') return; const x = song(); if (!x) return; const a = Math.max(0, idx - 60); try { localStorage.setItem(SK, JSON.stringify({ list: list.slice(a, a + 400).map(y => Object.assign(pick(y), y.rec ? { rec: 1 } : {})), idx: idx - a, at: from || Math.floor(at()), shuf: g('shuf').classList.contains('on'), rep: g('rep').classList.contains('one') ? 2 : g('rep').classList.contains('on') ? 1 : 0 })); } catch (e) {} }
  setInterval(() => { if (!au.paused) keep(); }, 5000); au.addEventListener('pause', keep); addEventListener('beforeunload', keep); St.onSong(() => { from = 0; setTimeout(keep, 300); }); St.on((s, ks) => { if (ks && ks.has('resume') && s.resume === 'off') localStorage.removeItem(SK); });
  function resume() {
    const s = rd(SK, null), how = S().resume; ready = true; if (how === 'off' || !s || !Array.isArray(s.list) || !s.list[s.idx] || song()) return;
    if (s.shuf && !g('shuf').classList.contains('on')) click('shuf'); for (let i = 0; i < 2 && (s.rep || 0) !== (g('rep').classList.contains('one') ? 2 : g('rep').classList.contains('on') ? 1 : 0); i++) click('rep');
    const p0 = au.play; if (how === 'pause') au.play = () => Promise.resolve(); window._noLog = true; list = s.list; try { play(s.idx); } finally { window._noLog = false; if (how === 'pause') au.play = p0; }
    const x = song(), t = +s.at || 0; if (t < 4) return; from = t; const put = () => { if (song() === x && from) { const w = from; if (direct && isFinite(au.duration) && w < au.duration - 3) { au.currentTime = w; from = 0; } } }; au.addEventListener('loadedmetadata', put, { once: true }); au.addEventListener('play', () => { if (song() === x && from) { const w = from; from = 0; seek0(w); } }, { once: true });
  }
  setTimeout(() => { resume(); const p = S().start; if (p !== 'home') click(p); }, 50);

  // ---------- skip parts of YouTube videos that are not music ----------
  let seg = [], segU = ''; St.onSong(async x => {
    seg = []; segU = x ? x.url : ''; const id = x && ytId(x.url); if (!S().sponsor || !id) return;
    try { const h = require('crypto').createHash('sha256').update(id).digest('hex').slice(0, 4), r = await fetch('https://sponsor.ajay.app/api/skipSegments/' + h + '?category=music_offtopic&category=sponsor&category=intro&category=outro', { signal: AbortSignal.timeout(8000) }); if (!r.ok) return; const m = (await r.json()).find(v => v.videoID === id); if (m && segU === x.url) seg = m.segments.filter(s => s.actionType === 'skip').map(s => s.segment); } catch (e) {}
  });
  au.addEventListener('timeupdate', () => { if (!seg.length || !song() || song().url !== segU || au.seeking) return; const t = at(), s = seg.find(q => t >= q[0] && t < q[1] - .8); if (!s) return; seg = seg.filter(q => q !== s); const d = total(); if (d && s[1] > d - 2) return au.onended(); seek(s[1]); toast('Skipped ' + plural(Math.round(s[1] - t), 'second') + ' that is not music'); });

  // ---------- files dropped on the window ----------
  const dz = mk('div', '', 'Drop songs to play them, or a picture to use it as background'); dz.id = 'stdrop'; document.body.appendChild(dz); const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files'); let dt = 0;
  addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); dz.classList.add('on'); clearTimeout(dt); dt = setTimeout(() => dz.classList.remove('on'), 250); }, true);
  addEventListener('drop', async e => {
    if (!files(e)) return; e.preventDefault(); e.stopPropagation(); dz.classList.remove('on'); const P = [...e.dataTransfer.files].map(f => { try { return webUtils.getPathForFile(f); } catch (x) { return ''; } }).filter(Boolean); if (!P.length) return;
    if (P.length === 1) { if (/\.sovrntheme$/i.test(P[0])) { const t = C.fromCode(await e.dataTransfer.files[0]?.text?.().catch(() => '') || require('fs').readFileSync(P[0], 'utf8')); if (!t) return toast('That theme file cannot be read'); const L = rd('sovrnThemes', []); L.push(t); localStorage.setItem('sovrnThemes', JSON.stringify(L)); St.useTheme(t); return; } const b = await ipcRenderer.invoke('drop-bg', P[0]).catch(() => null); if (b && b.file) { St.setMany(b.kind === 'image' ? { bg: 'image', bgImg: b.file } : { bg: 'video', bgVid: b.file }); return toast('New background', 'Undo', St.undo); } }
    toast('Reading files...'); const L = await ipcRenderer.invoke('local-files', P).catch(() => []); if (!L.length) return toast('No songs in there that SOVRN can play'); list = L; play(0); toast('Playing ' + plural(L.length, 'file'));
  }, true);

  // ---------- playlist tools ----------
  window._pdMore = ({ w, p, isFav, tr, sv, redraw, main }) => {
    const bar = mk('div', 'sttools'), f = mk('input'); f.placeholder = 'Find in this list'; f.spellcheck = false; bar.appendChild(f); if (!tr().length) return;
    f.oninput = () => { const q = f.value.toLowerCase().split(/\s+/).filter(Boolean); w.querySelectorAll('.pd-r').forEach(r => { const x = r._t || {}, t = (x.title + ' ' + x.artist).toLowerCase(); r.style.display = q.every(k => t.includes(k)) ? '' : 'none'; }); };
    const B = (n, fn) => { const b = mk('button', '', n); b.onclick = e => fn(e); bar.appendChild(b); return b; }, commit = L => { const was = tr().slice(), put = N => { if (isFav) localStorage.setItem('sovrnFav', JSON.stringify(N)); else { p.tracks.splice(0, p.tracks.length, ...N); sv(); } redraw(); f.oninput(); }; put(L); return () => put(was); };
    const ways = [['title', (a, b) => (a.title || '').localeCompare(b.title || '')], ['artist', (a, b) => (a.artist || '').localeCompare(b.artist || '') || (a.title || '').localeCompare(b.title || '')], ['source', (a, b) => (a.source || '').localeCompare(b.source || '')], ['newest first', null]]; let k = 0;
    B('Sort', () => { const [n, c] = ways[k++ % ways.length], un = commit(c ? tr().slice().sort(c) : tr().slice().reverse()); toast(c ? 'Sorted by ' + n : 'Turned upside down', 'Undo', un); }).title = 'Click again for another order';
    B('Remove doubles', () => { const s = new Set(), key = x => ((x.title || '') + '|' + (x.artist || '')).toLowerCase().replace(/\s*[([][^)\]]*[)\]]/g, '').trim(), L = tr().filter(x => { const a = x.url, b = key(x); if (s.has(a) || s.has(b)) return false; s.add(a); s.add(b); return true; }), n = tr().length - L.length; if (!n) return toast('No doubles in here'); toast(plural(n, 'double') + ' removed', 'Undo', commit(L)); });
    B('Play next', () => addNext(tr())); B('Copy to...', e => window.sovrnPlMenu(tr(), e.clientX, e.clientY));
    B('Export', () => { const n = isFav ? 'Liked songs' : p.name, one = s => String(s || '').replace(/[\r\n]+/g, ' '); ipcRenderer.invoke('save-as', n + '.m3u8', '#EXTM3U\n#PLAYLIST:' + one(n) + '\n' + tr().map(x => '#EXTINF:' + Math.round(x.duration || -1) + ',' + one(x.artist) + ' - ' + one(x.title) + '\n' + x.url).join('\n') + '\n', 'm3u').then(r => { if (r.ok) toast('Playlist saved as a file'); else if (r.error) toast('Could not save: ' + r.error); }); });
    if (!isFav) { const pin = B(p.pin ? 'Unpin' : 'Pin to Home', () => { p.pin = !p.pin; sv(); pin.textContent = p.pin ? 'Unpin' : 'Pin to Home'; const h = g('hsP'); if (h) h.dataset.sig = ''; toast(p.pin ? 'First on Home now' : 'Unpinned'); }); }
    w.querySelector('.pd-lh').before(bar);
  };

  // ---------- backups: same file as the phone app, so libraries can move between the two ----------
  const all = () => { const d = {}; Object.keys(localStorage).filter(k => /^sovrn/.test(k) && !['sovrnSession', 'sovrnStudioCss', 'sovrnDisc2', 'sovrnUpdSeen', 'sovrnDev', 'sovrnAcct', 'sovrnAcctLater', 'sovrnTimeOthers'].includes(k)).forEach(k => { d[k] = localStorage.getItem(k); }); return JSON.stringify({ app: 'SOVRN', format: 1, version: 'pc', date: new Date().toISOString(), data: d }); };
  const okUrl = u => typeof u === 'string' && u.length < 4000 && /^(https?|file):\/\/[^\s"'<>\\]+$/.test(u), cs = v => typeof v === 'string' ? v.slice(0, 400) : '';
  const okSong = x => x && okUrl(x.url) ? { title: cs(x.title), artist: cs(x.artist), thumb: okUrl(x.thumb) ? x.thumb : '', url: x.url, source: cs(x.source), album: cs(x.album) } : null;
  const okSongs = L => (Array.isArray(L) ? L : []).map(okSong).filter(Boolean), plus = (a, b) => { const s = new Set(a.map(x => x.url)); return a.concat(b.filter(x => !s.has(x.url) && s.add(x.url))); };
  function parse(t) { let j; try { j = JSON.parse(t); } catch (e) {} if (!j || j.app !== 'SOVRN' || !j.data || typeof j.data !== 'object') return null; const part = k => { try { return JSON.parse(j.data[k]); } catch (e) { return null; } }; const pl = part('sovrnPl'); return { part, fav: okSongs(part('sovrnFav')), date: cs(j.date).slice(0, 10), full: !!j.data.sovrnStudio || !!j.data.sovrnLog, pl: (Array.isArray(pl) ? pl : []).filter(p => p && p.name).map((p, i) => ({ id: cs(String(p.id || '')) || Date.now() + '' + i, name: cs(p.name).slice(0, 60), photo: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo || '') || okUrl(p.photo) ? p.photo : '', tracks: okSongs(p.tracks), ...(p.pin === true ? { pin: true } : {}) })) }; }
  async function load(text) {
    const b = parse(text); if (!b) return toast('That is not a SOVRN backup'); await ipcRenderer.invoke('backup-before', all());
    window.sovrnPlApi.dlg('Load this backup?', (d, cl) => {
      d.innerHTML = '<div class="pl2-hint"></div><div class="pl2-ft"><button class="pl2-b" data-x>Cancel</button><button class="pl2-b" data-m>Add to mine</button><button class="pl2-b pri" data-r>Replace mine</button></div>'; d.querySelector('.pl2-hint').textContent = (b.date ? 'From ' + b.date + ': ' : '') + plural(b.pl.length, 'playlist') + ' and ' + plural(b.fav.length, 'liked song') + (b.full ? ', plus settings and history' : '') + '. "Add to mine" keeps everything you have. "Replace mine" swaps it all; a copy of what you have now stays in the backups folder.';
      const done = () => { cl(); ready = false; toast('Backup loaded'); setTimeout(() => ipcRenderer.invoke('win-reload'), 500); }; d.querySelector('[data-x]').onclick = cl;
      d.querySelector('[data-m]').onclick = () => { const L = window.sovrnPlApi.get(); b.pl.forEach(p => { const m = L.find(q => q.name === p.name); if (m) m.tracks = plus(m.tracks, p.tracks); else L.push(p); }); window.sovrnPlApi.sv(); localStorage.setItem('sovrnFav', JSON.stringify(plus(rd('sovrnFav', []), b.fav))); done(); };
      d.querySelector('[data-r]').onclick = () => { localStorage.setItem('sovrnPl', JSON.stringify(b.pl)); localStorage.setItem('sovrnFav', JSON.stringify(b.fav)); if (b.full) { const s = b.part('sovrnStudio'); if (s) localStorage.setItem('sovrnStudio', JSON.stringify(C.clean(s))); const L = b.part('sovrnLog'); if (Array.isArray(L)) localStorage.setItem('sovrnLog', JSON.stringify(L.map(x => { const y = okSong(x); return y && (+x.ts ? Object.assign({ ts: +x.ts }, y) : y); }).filter(Boolean))); const T = b.part('sovrnThemes'); if (Array.isArray(T)) localStorage.setItem('sovrnThemes', JSON.stringify(T.filter(t => t && t.name && t.look).map(t => ({ name: cs(t.name).slice(0, 40), look: C.diff(C.clean(t.look), C.LOOK) })))); ['sovrnEq', 'sovrnLyr', 'sovrnLo', 'sovrnKeys', 'sovrnCfg', 'sovrnX', 'sovrnTime'].forEach(k => { const v2 = b.part(k); if (v2 && typeof v2 === 'object') localStorage.setItem(k, JSON.stringify(v2)); }); } done(); };
    });
  }
  St.backup = all; let autos = []; setTimeout(() => ipcRenderer.invoke('backup-auto', all()).then(L => { autos = L || []; }).catch(() => {}), 8000);
  St.page('backup', to => {
    to.appendChild(mk('div', 'stin2', (window.SovrnAccount && window.SovrnAccount.on ? 'Besides your account, SOVRN' : 'Playlists, likes, history and settings live only on this PC. SOVRN') + ' saves a copy once a day and keeps the last 10.')); const w = mk('div', 'stbtns'), B = (n, f, c) => { const b = mk('button', 'stbt' + (c || ''), n); b.onclick = f; w.appendChild(b); };
    B('Save a backup file', () => ipcRenderer.invoke('save-as', 'SOVRN-library-' + new Date().toISOString().slice(0, 10) + '.json', all(), 'json').then(r => { if (r.ok) toast('Backup saved'); else if (r.error) toast('Could not save: ' + r.error); }), ' pri'); B('Load a backup file', () => ipcRenderer.invoke('open-text', 'json').then(t => { if (t) load(t); })); B('Open backups folder', () => ipcRenderer.invoke('open-folder', 'backups')); to.appendChild(w);
    to.appendChild(mk('div', 'stin2', 'The SOVRN phone app reads the same files, so you can move playlists between phone and PC.'));
    if (autos.length) { to.appendChild(mk('div', 'stg', 'Daily copies')); autos.forEach(n => { const r = mk('div', 'str'), l = mk('div', 'stx'), c = mk('div', 'stc'), b = mk('button', 'stbt', 'Load'); l.appendChild(mk('div', 'stl2', new Date(n.slice(6, 16) + 'T12:00').toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }))); b.onclick = () => ipcRenderer.invoke('backup-read', n).then(t => { if (t) load(t); }); c.appendChild(b); r.append(l, c); to.appendChild(r); }); }
    to.appendChild(mk('div', 'stg', 'Tidy up')); const w2 = mk('div', 'stbtns'), z = mk('button', 'stbt', 'Forget saved song links'), h = mk('button', 'stbt', 'Clear listening history'), o = mk('button', 'stbt', 'Open data folder');
    ipcRenderer.invoke('cache-stats').then(s => { z.textContent = 'Forget ' + plural(s.n, 'saved song link'); }).catch(() => {}); z.title = 'They make songs start faster and are found again when needed'; z.onclick = () => ipcRenderer.invoke('cache-clear').then(() => { toast('Done'); St.draw(); });
    h.onclick = () => { const was = localStorage.getItem('sovrnLog'); localStorage.setItem('sovrnLog', '[]'); toast('History cleared', 'Undo', () => localStorage.setItem('sovrnLog', was)); }; o.onclick = () => ipcRenderer.invoke('open-folder', 'data'); w2.append(z, h, o); to.appendChild(w2);
  });

  // seconds really listened, per day, for the stats page
  let secs = 0; setInterval(() => { if (!au.paused && !au.seeking && au.readyState > 2) secs++; if (secs >= 20) { const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), t = rd('sovrnTime', {}); t[k] = (t[k] || 0) + secs; secs = 0; localStorage.setItem('sovrnTime', JSON.stringify(t)); } }, 1000);
  Object.assign(St, { addNext, addLast, radio, queue, showMode: show, box, actions: A, time, long, plural, cover });
})();
