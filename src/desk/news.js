// The updates window: tells you that a new SOVRN is out, installs it, and shows what changed after an update.
// The first part is plain data and text handling, so it can be tested with node (see test/core.test.js).
(function () {
  // What changed in each version, newest first. Shown once after updating, and from Settings > About.
  const NEWS = [
    { v: '1.4.2', notes: [['Fixed', ['Songs no longer skip when YouTube hands out a link that does not work: SOVRN gets a new one and goes on at the same place', 'Windows: no more terminal windows opening while music plays', 'Progress bar: the part still to play stays visible on bright desktops, and the wave keeps its shape when animations are off in the system', 'Linux: many YouTube songs start sooner']]] },
    { v: '1.4.1', notes: [['New normal settings', ['Rounder corners, a slightly smaller size, a filled play button, a 10 second crossfade, the Bass equalizer and centred lyrics', 'Settings you changed yourself stay as they are']]] },
    { v: '1.4.0', notes: [
      ['Your account', ['Log in with an email and your playlists, likes, history and settings are the same on every PC', 'Changes save by themselves, also after you were offline', 'Songs from your PC, background pictures and window settings stay on that PC', 'Settings > Account: save now, change password, log out or delete everything']]] },
    { v: '1.3.1', notes: [['Fixed', ['If the next song could not be opened, SOVRN kept asking for it. Now it asks once', 'Crossfade no longer repeats the start of a song on sources that cannot jump']]] },
    { v: '1.3.0', notes: [
      ['A new look', ['The whole app now matches the Serpantinum desktop: colours, font, corners and motion', 'A loading shape that spins and turns into other shapes', 'A turning disc on Home and on the lyrics page that moves with the music', 'The first look is still there as the Classic theme']],
      ['Make it yours', ['Settings for nearly everything: colours, backgrounds, fonts, layout, player bar, lyrics, visualizers and motion', 'A Shape page: curve of the whole app, corner styles, spacing, outlines and loading animations', 'Pick and edit: point at any part and change it', 'Save your own themes and share them as a code']],
      ['Music', ['Local songs: play the music files on this PC and put them in playlists', 'Crossfade between songs, also when you skip', 'Reverb, 8D audio, volume boost, night mode and even loudness', 'A stats page about your own listening']],
      ['Handy', ['Keyboard shortcuts, and a command box on Ctrl+K', 'Mini player, tray menu and daily backups', 'This window, which tells you about updates']],
      ['Fixed', ['A search no longer replaces the queue', 'Jumping in a song no longer opens it again', 'The right-click menu opens at the mouse at every size']],
    ] },
    { v: '1.2.0', notes: [['', ['Redesigned playlist page', 'Aurora mode', 'Songs in a playlist stay on the playlist when you play them', 'Clearer search results']]] },
  ];
  /** Release notes from GitHub as [heading, lines] groups. Only text comes out: links keep their words, pictures and HTML go away. */
  function parse(text) {
    const out = []; let g = null, quote = false; const plain = s => s.replace(/<[^>]*>/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`)(.+?)\1/g, '$2').replace(/(^|\s)[*_](\S.*?\S|\S)[*_](?=\s|[.,!?]|$)/g, '$1$2').trim();
    for (const raw of String(text || '').split(/\r?\n/)) {
      if (/^\s*>/.test(raw)) { quote = true; continue; } if (!raw.trim()) { quote = false; continue; } if (quote || /^\s*(-{3,}|\*{3,}|\|.*\|)\s*$/.test(raw)) continue;
      const h = raw.match(/^\s*#{1,6}\s+(.*)$/), t = plain(h ? h[1] : raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')); if (!t) continue;
      if (h) { out.push(g = [/^what('s| is) new\b/i.test(t) ? '' : t.slice(0, 80), []]); continue; }
      if (!g) out.push(g = ['', []]); if (g[1].length < 40) g[1].push(t.slice(0, 400));
    }
    return out.filter(x => x[1].length).slice(0, 12);
  }
  /** Notes of version number i and everything newer than `from`, so nobody misses a version. */
  function since(i, from) { let j = NEWS.findIndex(n => n.v === from); if (j < 0) j = NEWS.findIndex(n => n.v === '1.2.0'); const L = NEWS.slice(i, j > i ? j : i + 1); return L.length < 2 ? L[0].notes : L.flatMap(n => n.notes.map(([h, t], k) => [k ? h : n.v + (h ? ', ' + h : ''), t])); }
  const size = n => n > 0 ? Math.round(n / 1048576) + ' MB' : '';
  if (typeof module !== 'undefined' && module.exports && typeof window === 'undefined') { module.exports = { NEWS, parse, size, since }; return; }
  if (process.platform === 'android' || !window.Studio) return;

  const { ipcRenderer } = require('electron'), St = window.Studio, mk = St.mk, root = document.documentElement, SEEN = 'sovrnUpdSeen', LAST = 'sovrnNews', $id = i => document.getElementById(i);
  const still = matchMedia('(prefers-reduced-motion: reduce)'), moving = () => !still.matches && !document.body.classList.contains('noanim');

  let box = null, back = null, found = null, working = false;

  function close() {
    if (!box || working) return; const b = box; box = null; b.classList.remove('on'); b.inert = true; setTimeout(() => b.remove(), moving() ? 340 : 0); if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  /** o: {title, v, old, groups, foot, buttons: [[name, action, main]]}. The big shape holds the version and turns into the loader while an update downloads. */
  function open(o) {
    if (box) { working = false; const b = box; box = null; b.remove(); } else back = document.activeElement;
    const b = box = mk('div', 'spnews'), card = mk('div', 'nwc'), hero = mk('div', 'nwh'), line = mk('div', 'nwt'), badge = mk('div', 'nwb'), num = mk('span', '', o.v), body = mk('div', 'nwn'), foot = mk('div', 'nwf'), say = mk('span', 'nws', o.foot || ''); say.setAttribute('role', 'status');
    b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', o.title + ', version ' + o.v);
    num.style.setProperty('--nv', (o.v.length < 6 ? 34 : o.v.length < 8 ? 27 : 21) + 'px'); badge.append(mk('i'), mk('i'), num); line.append(mk('b', '', o.title)); if (o.old) line.appendChild(mk('span', 'nwo', o.old)); hero.append(badge, line);
    o.groups.forEach(([h, L]) => { const g = mk('div', 'nwg'), u = mk('ul'); if (h) g.appendChild(mk('h4', '', h)); L.forEach(t => u.appendChild(mk('li', '', t))); g.appendChild(u); body.appendChild(g); }); if (!o.groups.length) body.appendChild(mk('p', '', 'No notes came with this version.')); body.tabIndex = 0;
    foot.appendChild(say); o.buttons.forEach(([n, f, pri]) => { const x = mk('button', 'stbt' + (pri ? ' pri' : ''), n); x.onclick = f; foot.appendChild(x); }); const bar = mk('div', 'nwp'); bar.appendChild(mk('i')); card.append(hero, body, bar, foot); b.appendChild(card); document.body.appendChild(b); b._say = say; b._bar = bar; b._foot = foot; b._num = num; b._v = o.v;
    b.addEventListener('pointerdown', e => { if (e.target === b) close(); }); b.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { const F = [body, ...foot.querySelectorAll('button')].filter(x => !x.disabled && x.offsetParent), i = F.indexOf(document.activeElement); e.preventDefault(); if (F.length) F[(i + (e.shiftKey ? -1 : 1) + F.length) % F.length].focus(); } });
    requestAnimationFrame(() => requestAnimationFrame(() => { if (box !== b) return; b.classList.add('on'); const m = foot.querySelector('.pri'); if (m) m.focus({ preventScroll: true, focusVisible: false }); })); return b;
  }

  const site = r => ipcRenderer.invoke('upd-open', r.url);
  function groups(r) { const L = r.notes || []; return L.length < 2 ? parse((L[0] || {}).text) : L.flatMap(n => parse(n.text).map(([h, t], i) => [i ? h : n.v + (h ? ', ' + h : ''), t])); }
  /** "An update is out." */
  function offer(r) {
    localStorage.setItem(SEEN, r.tag); const what = [size(r.size), r.self ? 'SOVRN restarts by itself' : ''].filter(Boolean).join(', ');
    open({ title: 'Update available', v: r.tag, old: 'You have ' + r.cur, groups: groups(r), foot: r.self ? what : 'This copy cannot update itself.', buttons: [['Later', close], r.self ? ['Update', () => install(r), true] : ['Open download page', () => { site(r); close(); }, true]] });
  }
  async function install(r) {
    const b = box; if (!b || working) return; working = true; b.classList.add('work'); b._foot.querySelectorAll('button').forEach(x => { x.disabled = true; }); b._say.textContent = 'Starting the download...';
    const a = await ipcRenderer.invoke('upd-install').catch(e => ({ err: String(e) })); if (a && a.ok) return; working = false; if (box !== b) return;
    b.classList.remove('work'); b._num.textContent = b._v; b._say.textContent = 'The update could not be installed here.'; const f = b._foot.querySelector('.pri'); b._foot.querySelectorAll('button').forEach(x => { x.disabled = false; }); f.textContent = 'Open download page'; f.onclick = () => { site(r); close(); };
  }
  ipcRenderer.on('upd-prog', (e, k, d) => { if (!box) return; if (k === 'p') { box._bar.style.setProperty('--p', d + '%'); box._say.textContent = 'Downloading, ' + d + '%'; box._num.textContent = d + '%'; } else { box._bar.style.setProperty('--p', '100%'); box._say.textContent = 'Installing. SOVRN restarts in a moment.'; } });

  /** "This is new." v: a version, or nothing for the newest one */
  function news(v) {
    const i = Math.max(0, NEWS.findIndex(n => n.v === v)), n = NEWS[i], from = localStorage.getItem('sovrnFrom') || (NEWS[i + 1] || {}).v;
    open({ title: "What's new", v: n.v, old: from && from !== n.v ? 'Before this: ' + from : '', groups: since(i, localStorage.getItem('sovrnFrom')), foot: '', buttons: [['Close', close, true]] });
  }

  const dot = y => { const g = $id('gear'); if (g) g.classList.toggle('upd', !!y); };
  window.SovrnNews = {
    NEWS, parse, news, close, offer,
    /** The answer of an update check: r when a newer version exists. */
    found(r, asked) {
      found = r; dot(r && St.S.upd !== 'off'); if (!r || asked || St.S.upd !== 'show' || localStorage.getItem(SEEN) === r.tag) return;
      if (document.hidden) { try { const n = new Notification('SOVRN ' + r.tag + ' is out', { body: 'Click to see what is new.' }); n.onclick = () => { ipcRenderer.invoke('win-show').catch(() => {}); offer(r); }; localStorage.setItem(SEEN, r.tag); } catch (e) {} } else if (!box) offer(r);
    },
    update(r) { St.show(false); offer(r || found); },
  };
  St.on(() => dot(found && St.S.upd !== 'off'));
  St.page('about:end', to => { const w = mk('div', 'stbtns'), b = mk('button', 'stbt', "What's new in " + NEWS[0].v); b.onclick = () => { St.show(false); news(); }; w.appendChild(b); const u = $id('updst'), r = u && to.contains(u) ? u.closest('.sr') : null; if (r) r.after(w); else to.appendChild(w); });

  // after an update: once, when the start-up animation is over
  ipcRenderer.invoke('app-version').then(a => {
    const v = a.built ? a.v : NEWS[0].v; // SOVRN started from its source folder is ahead of the released version
    const was = localStorage.getItem(LAST), known = was || localStorage.getItem('sovrnLog') || localStorage.getItem('sovrnPl'); if (was === v) return; localStorage.setItem(LAST, v); if (!known) return; // a fresh install has nothing "new"
    if (was) localStorage.setItem('sovrnFrom', was); else localStorage.removeItem('sovrnFrom'); if (NEWS.some(n => n.v === v) && St.S.upd !== 'off') setTimeout(() => { if (!box) news(v); }, 2400);
  }).catch(() => {});
})();
