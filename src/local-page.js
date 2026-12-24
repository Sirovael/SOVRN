// The "Local songs" page: the music files on this PC. The files are found and played by local.js.
(function () {
  if (process.platform === 'android') return;
  const { ipcRenderer } = require('electron');
  const g = id => document.getElementById(id), pls = g('pls'), res = g('res'); if (!pls || !res) return;
  const mk = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const css = mk('style'); css.textContent = `
.loc{padding-bottom:20px}
.loc .pl2-acts{flex-wrap:wrap;justify-content:flex-end}
.loc-f{display:flex;flex-wrap:wrap;gap:8px;margin:0 4px 14px;font-size:12px}
.loc-f span{display:flex;align-items:center;gap:8px;max-width:100%;padding:5px 6px 5px 12px;border-radius:99px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14)}
.loc-f b{font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.loc-f button{width:18px;height:18px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:11px;line-height:1;cursor:pointer}
.loc-f button:hover{background:rgba(255,255,255,.3)}
.loc .row{content-visibility:auto;contain-intrinsic-size:auto 74px}
.loc .row>.tx{flex:1;min-width:0}
.loc .row .n{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.loc .row .ph{width:52px;height:52px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.1);font-size:20px}
.loc .row .d{flex:none;display:block;font-size:12px;opacity:.65;font-variant-numeric:tabular-nums}
.loc .row .add{flex:none;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font-size:18px;line-height:1;cursor:pointer;transition:background .2s}
.loc .row .add:hover{background:rgba(var(--ac),.75)}
.loc .none{padding:30px 10px;text-align:center;opacity:.7;font-size:14px}`;
  document.head.appendChild(css);

  const b = mk('button'); b.id = 'locbtn'; b.title = 'Local songs';
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 7.500a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M11 15.500V11l3.500-.800v4.300"/><circle cx="9.900" cy="15.500" r="1.100"/><circle cx="13.400" cy="14.500" r="1.100"/></svg>';
  pls.insertAdjacentElement('afterend', b);

  let songs = [], folders = [], query = '', prog = null, error = '', busy = false, again = null, box = null;
  const isFile = x => !!x && /^file:/i.test(x.url || '');
  const time = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const shown = () => { const w = query.toLowerCase().split(/\s+/).filter(Boolean); return songs.filter(x => { const t = (x.title + ' ' + x.artist + ' ' + x.album).toLowerCase(); return w.every(k => t.includes(k)); }); };
  function start(i, mix) {
    const L = shown(); if (!L.length) return;
    const sh = g('shuf'); if (mix != null && sh && sh.classList.contains('on') !== mix) sh.click();
    window._plSrc = null; list = L; play(mix ? Math.floor(Math.random() * L.length) : i);
  }

  function rows() {
    const R = box.querySelector('.loc-l'), L = shown(); R.innerHTML = '';
    box.querySelector('.loc-n').textContent = busy ? (prog ? 'Reading ' + prog[0] + ' of ' + prog[1] : 'Looking for songs...') : error || (query ? L.length + ' of ' : '') + songs.length + (songs.length === 1 ? ' song' : ' songs');
    box.querySelectorAll('[data-need]').forEach(x => { x.disabled = !L.length; });
    if (!L.length) { if (!busy && !error) R.appendChild(mk('div', 'none', songs.length ? 'No local song matches that.' : folders.length ? 'No songs in these folders yet.' : 'Add a folder with music to see it here.')); return; }
    const frag = document.createDocumentFragment();
    L.forEach((x, i) => {
      const d = mk('div', 'row'); d._t = x;
      if (x.thumb) { const im = mk('img'); im.loading = 'lazy'; im.src = x.thumb; d.appendChild(im); } else d.appendChild(mk('div', 'ph', '♫'));
      const tx = mk('div', 'tx'); tx.append(mk('div', 'n', x.title), mk('small', '', [x.artist, x.album !== x.title && x.album].filter(Boolean).join(' – ') || 'Unknown artist'));
      const add = mk('button', 'add', '+'); add.title = 'Add to playlist';
      add.onclick = e => { e.stopPropagation(); window.sovrnPlMenu(x, e.clientX, e.clientY); };
      d.append(tx, mk('span', 'd', x.duration ? time(x.duration) : ''), add);
      d.onclick = () => start(i);
      frag.appendChild(d);
    });
    R.appendChild(frag);
  }
  function chips() {
    const F = box.querySelector('.loc-f'); F.innerHTML = '';
    folders.forEach(f => {
      const c = mk('span'), x = mk('button', '', '✕'); x.title = 'Remove folder from SOVRN (the files stay on this PC)';
      const n = mk('b', '', f); n.title = f; x.onclick = () => load('local-remove', f); c.append(n, x); F.appendChild(c);
    });
  }
  function draw() { if (box && box.isConnected) { chips(); rows(); } }
  async function load(what, arg) {
    if (busy) { again = [what, arg]; return; } // do it when the current one is done
    busy = true; prog = null; draw();
    try {
      const r = await ipcRenderer.invoke(what, arg);
      error = r.error ? 'Could not read the songs: ' + r.error : ''; if (!r.error) { songs = r.songs; folders = r.folders; }
    } catch (e) { error = 'Could not read the songs.'; }
    busy = false; draw();
    if (again) { const a = again; again = null; load(a[0], a[1]); }
  }
  ipcRenderer.on('local-prog', (e, n, all) => { prog = [n, all]; if (busy && box && box.isConnected) box.querySelector('.loc-n').textContent = 'Reading ' + n + ' of ' + all; });

  b.onclick = () => {
    pls.click(); // leaves the other pages the same way the Playlist button does
    document.querySelectorAll('#side button.act').forEach(x => x.classList.remove('act')); b.classList.add('act');
    res.innerHTML = ''; res.style.display = 'block'; res.scrollTop = 0;
    box = mk('div', 'pl2 loc'); res.appendChild(box);
    box.innerHTML = '<div class="pl2-hd"><div><div class="pl2-t">Local songs</div><div class="pl2-s loc-n"></div></div><div class="pl2-acts"><button class="pl2-b pri" data-a="play" data-need>Play</button><button class="pl2-b" data-a="mix" data-need>Shuffle</button><button class="pl2-b" data-a="all" data-need title="Adds the songs shown below">Add all to playlist</button><button class="pl2-b" data-a="add">+ Add folder</button></div></div>' +
      '<div class="yr-sf"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input placeholder="Search local songs" spellcheck="false"></div><div class="loc-f"></div><div class="loc-l"></div>';
    const q = box.querySelector('input'); q.value = query; q.oninput = () => { query = q.value; rows(); };
    box.onclick = e => {
      const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
      if (a === 'play') start(0, false); else if (a === 'mix') start(0, true);
      else if (a === 'add') ipcRenderer.invoke('local-add').then(ok => { if (ok) load('local-list'); }).catch(() => {}); else if (a === 'all') window.sovrnPlMenu(shown(), e.clientX, e.clientY);
    };
    draw(); load('local-list');
  };

  // A file on this PC can jump to any point by itself; streams have to be started again from there.
  const seek0 = seek;
  seek = function (t) {
    if (isFile(list[idx]) && direct && !au.error && isFinite(au.duration)) { au.currentTime = Math.max(0, Math.min(t, au.duration)); au.play().catch(() => {}); return; }
    return seek0(t);
  };
  // Tell the user when a file was moved or deleted; the player then goes on to the next song by itself.
  au.addEventListener('error', () => {
    const x = list[idx], t = g('ctxt'); if (!isFile(x) || !t) return;
    t.textContent = 'Cannot play the file for "' + x.title + '"'; t.classList.add('on'); clearTimeout(t._loc); t._loc = setTimeout(() => t.classList.remove('on'), 3500);
  });
})();
