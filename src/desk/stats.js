// "Your stats" page: what was played, by whom and when. Everything is counted on this PC from the play history.
(function () {
  if (!window.Studio) return;
  const St = window.Studio, mk = St.mk, g = i => document.getElementById(i), NS = 'http://www.w3.org/2000/svg', DAY = 864e5;
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const num = n => n.toLocaleString(), plural = (n, w) => num(n) + ' ' + w + (n === 1 ? '' : 's');
  const dayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, nextDay = t => { const d = new Date(t); d.setDate(d.getDate() + 1); return d.getTime(); };
  const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['365', 'Last year'], ['all', 'All time']]; let range = localStorage.getItem('sovrnStatR') || '30', table = false, box = null;
  if (!RANGES.some(r => r[0] === range)) range = '30';

  const b = mk('button'); b.id = 'statbtn'; b.title = 'Your stats'; b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 20v-7M12 20V5M19 20v-10"/></svg>'; (g('ytrec') || g('locbtn') || g('pls')).insertAdjacentElement('afterend', b);

  // one hue for every chart: the theme's accent, moved until it stands out from the panel behind it
  function ink() {
    const L = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, sf = (getComputedStyle(document.documentElement).getPropertyValue('--sf').trim() || '14,14,22').split(',').map(Number), light = L(sf) > .4; let c = St.acNow();
    const cr = () => { const a = L(c), z = L(sf); return (Math.max(a, z) + .05) / (Math.min(a, z) + .05); }; for (let i = 0; i < 20 && cr() < 3.6; i++) c = c.map(v => light ? v * .9 : v + (255 - v) * .12); return c.map(Math.round).join(',');
  }

  const tip = mk('div', 'sttip'); document.body.appendChild(tip);
  const tipAt = (x, y, t) => { const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; tip.textContent = t; tip.classList.add('on'); const w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(innerWidth / z - w - 6, x / z - w / 2)) + 'px'; tip.style.top = Math.max(6, y / z - 42) + 'px'; }, tipOff = () => tip.classList.remove('on');
  const el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };

  function section(name, wide) { const s = mk('section', wide ? 'wide' : ''); s.appendChild(mk('h3', '', name)); return s; }
  // columns: [{label, tip, n, tick}]
  function columns(name, D, wide, unit) {
    const s = section(name, wide), max = Math.max(1, ...D.map(d => d.n));
    if (table) { const t = mk('table'); D.filter(d => d.n).forEach(d => { const r = mk('tr'); r.append(mk('td', '', d.tip), mk('td', '', num(d.n))); t.appendChild(r); }); s.appendChild(t); return s; }
    const hold = mk('div'); s.appendChild(hold);
    const draw = () => {
      const W = Math.max(220, hold.clientWidth || 300), H = 150, top = 18, base = H - 20, h = base - top, slot = W / D.length, bw = Math.max(1.5, Math.min(24, slot - 2)), v = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': name });
      v.appendChild(el('line', { x1: 0, x2: W, y1: base + .5, y2: base + .5, stroke: 'rgba(var(--fg,255,255,255),.22)' })); let said = false, last = -99;
      D.forEach((d, i) => {
        const x = i * slot + (slot - bw) / 2, bh = d.n ? Math.max(2, d.n / max * h) : 0, y = base - bh, r = Math.min(4, bw / 2, bh), G = el('g', { 'data-tip': 1, tabindex: d.n ? 0 : -1, 'aria-label': d.tip + ': ' + plural(d.n, unit || 'play') });
        if (bh) G.appendChild(el('path', { class: 'mk', fill: 'rgb(var(--ch))', d: 'M' + x + ' ' + base + 'V' + (y + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + base + 'z' }));
        G.appendChild(el('rect', { class: 'hit', x: i * slot, y: 0, width: slot, height: H }));
        const show = () => { const q = G.getBoundingClientRect(); tipAt(q.left + q.width / 2, q.top + y / H * q.height, plural(d.n, unit || 'play') + ', ' + d.tip); }; G.onpointerenter = G.onfocus = show; G.onpointerleave = G.onblur = tipOff; v.appendChild(G);
        if (d.n === max && !said) { said = true; v.appendChild(el('text', { x: Math.max(10, Math.min(W - 10, x + bw / 2)), y: y - 5, 'text-anchor': 'middle' }, num(d.n))); }
        if (d.tick) { const tx = x + bw / 2, need = d.tick.length * 6.4 + 8; if (tx - last > need || last < 0) { const a = tx < need / 2 ? 'start' : tx > W - need / 2 ? 'end' : 'middle'; v.appendChild(el('text', { x: a === 'start' ? 0 : a === 'end' ? W : tx, y: H - 4, 'text-anchor': a }, d.tick)); last = tx; } }
      });
      hold.replaceChildren(v);
    };
    let w0 = 0; new ResizeObserver(() => { const w = hold.clientWidth; if (Math.abs(w - w0) > 3) { w0 = w; draw(); } }).observe(hold); return s;
  }
  function ranking(name, L, round, go) {
    const s = section(name), max = L[0] ? L[0].n : 1;
    L.slice(0, 10).forEach((x, i) => { const r = mk('div', 'rk'), t = mk('div'), m = mk('div', 'm'); r.tabIndex = 0; r.setAttribute('role', 'button'); m.style.width = x.n / max * 100 + '%'; t.append(mk('div', '', x.name)); if (x.by) t.appendChild(mk('div', 'by', x.by)); t.appendChild(m); r.append(mk('i', '', i + 1), St.cover({ thumb: x.thumb }, round ? 'r' : ''), t, mk('em', '', num(x.n))); r.title = plural(x.n, 'play'); r.onclick = () => go(i, x); r.onkeydown = e => { if (e.key === 'Enter') go(i, x); }; s.appendChild(r); });
    return s;
  }

  function count() {
    const now = Date.now(), from = range === 'all' ? 0 : dayOf(now - (+range - 1) * DAY), log = rd('sovrnLog', []).filter(x => x && x.title && (range === 'all' || (x.ts && x.ts >= from))), dated = log.filter(x => x.ts > 1e12), songs = new Map(), artists = new Map();
    log.forEach(x => { const by = (x.artist || '').replace(/ - Topic$/, ''), k = (x.title + '|' + by).toLowerCase(), s = songs.get(k) || { name: x.title, by, n: 0, x }; s.n++; s.x = x; s.thumb = x.thumb || s.thumb; songs.set(k, s); if (by) { const a = artists.get(by.toLowerCase()) || { name: by, n: 0 }; a.n++; a.thumb = x.thumb || a.thumb; artists.set(by.toLowerCase(), a); } });
    const top = m => [...m.values()].sort((a, c) => c.n - a.n), days = new Map(), hour = Array(24).fill(0), week = Array(7).fill(0); dated.forEach(x => { const d = new Date(x.ts), k = dayOf(x.ts); days.set(k, (days.get(k) || 0) + 1); hour[d.getHours()]++; week[(d.getDay() + 6) % 7]++; });
    let best = 0, run = 0, prev = 0; [...days.keys()].sort((a, c) => a - c).forEach(k => { run = prev && nextDay(prev) === k ? run + 1 : 1; prev = k; best = Math.max(best, run); }); const live = prev && (prev === dayOf(now) || nextDay(prev) === dayOf(now)) ? run : 0;
    const T = rd('sovrnTime', {}); let secs = 0; const since = Object.keys(T).sort()[0]; for (const k in T) if (range === 'all' || k >= dkey(from)) secs += T[k];
    return { log, dated, songs: top(songs), artists: top(artists), days, hour, week, best, live, secs, since, from: from || (dated.length ? dayOf(Math.min(...dated.map(x => x.ts))) : dayOf(now)), now };
  }
  function overTime(c) {
    const span = Math.round((c.now - c.from) / DAY), D = [], f = (t, o) => new Date(t).toLocaleDateString([], o);
    if (span <= 62) for (let t = c.from; t <= c.now; t = nextDay(t)) D.push({ n: c.days.get(t) || 0, tip: f(t, { weekday: 'long', day: 'numeric', month: 'long' }), tick: span < 9 ? f(t, { weekday: 'short' }) : (D.length % 5 === 0 ? f(t, { day: 'numeric', month: 'short' }) : '') });
    else { const m = new Map(); c.days.forEach((n, t) => { const d = new Date(t), k = d.getFullYear() * 12 + d.getMonth(); m.set(k, (m.get(k) || 0) + n); }); const a = new Date(c.from), z = new Date(c.now); for (let k = a.getFullYear() * 12 + a.getMonth(); k <= z.getFullYear() * 12 + z.getMonth(); k++) { const t = new Date(Math.floor(k / 12), k % 12, 1); D.push({ n: m.get(k) || 0, tip: f(t, { month: 'long', year: 'numeric' }), tick: f(t, { month: 'short' }) }); } }
    return columns(span <= 62 ? 'Plays each day' : 'Plays each month', D, true);
  }
  const hourName = h => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !St.S.h24 });

  function draw() {
    if (!box || !box.isConnected) return; const c = count(); box.innerHTML = ''; box.style.setProperty('--ch', ink());
    const h = mk('header'); h.appendChild(mk('div', 'sth', 'Your stats')); RANGES.forEach(([k, n]) => { const r = mk('button', k === range ? 'on' : '', n); r.setAttribute('aria-pressed', k === range); r.onclick = () => { range = k; localStorage.setItem('sovrnStatR', k); draw(); }; h.appendChild(r); }); const nb = mk('button', table ? 'on' : '', 'Numbers'); nb.title = 'Show the charts as tables'; nb.setAttribute('aria-pressed', table); nb.onclick = () => { table = !table; draw(); }; h.appendChild(nb); box.appendChild(h);
    if (!c.log.length) { box.appendChild(mk('p', 'sum', 'Nothing played in this time. Play some songs and they show up here.' + (localStorage.getItem('sovrnPrivate') === '1' ? ' Private listening is on, so plays are not counted.' : ''))); return; }
    const s = c.songs[0], a = c.artists[0], when = range === 'all' ? 'So far' : 'In the ' + RANGES.find(r => r[0] === range)[1].toLowerCase();
    box.appendChild(mk('p', 'sum', when + ' you played ' + plural(c.songs.length, 'song') + (c.artists.length > 1 ? ' by ' + plural(c.artists.length, 'artist') : '') + ', ' + plural(c.log.length, 'play') + ' in all.' + (s.n > 1 ? ' You came back most to ' + s.name + (s.by ? ' by ' + s.by : '') + '.' : '') + (a && a.n > 2 && a.name !== s.by ? ' ' + a.name + ' was your top artist.' : '')));
    const bt = mk('div', 'stbtns'), B = (n, f) => { const x = mk('button', '', n); x.onclick = f; bt.appendChild(x); }, best = c.songs.slice(0, 50).map(x => x.x); bt.className = 'sttools'; B('Play your top ' + best.length, () => { list = best.map(x => Object.assign({}, x)); play(0); }); B('Save it as a playlist', () => St.ask('Save your top songs', 'My top ' + best.length, 'Save', n => { window.sovrnPlApi.mk(n, best.map(x => ({ title: x.title, artist: x.artist, thumb: x.thumb || '', url: x.url, source: x.source, album: x.album || '' }))); St.toast('Saved as ' + n); })); box.appendChild(bt);
    const two = mk('div', 'two'); box.appendChild(two); if (c.dated.length) two.appendChild(overTime(c));
    two.appendChild(ranking('Songs you played most', c.songs, false, i => { list = c.songs.slice(0, 50).map(x => Object.assign({}, x.x)); play(i); })); if (c.artists.length) two.appendChild(ranking('Artists you played most', c.artists, true, (i, x) => { const L = c.songs.filter(y => y.by.toLowerCase() === x.name.toLowerCase()).map(y => Object.assign({}, y.x)); if (L.length) { list = L; play(0); } }));
    if (c.dated.length) {
      two.appendChild(columns('Time of day', c.hour.map((n, i) => ({ n, tip: hourName(i) + ' to ' + hourName((i + 1) % 24), tick: i % 6 === 0 ? hourName(i) : '' })))); const mon = new Date(2024, 0, 1).getTime();
      two.appendChild(columns('Day of the week', c.week.map((n, i) => { const d = new Date(mon + i * DAY + 432e5); return { n, tip: d.toLocaleDateString([], { weekday: 'long' }), tick: d.toLocaleDateString([], { weekday: 'short' }) }; })));
      const m = section('Habits', true), P = t => m.appendChild(mk('p', '', t)), busy = [...c.days.entries()].sort((x, y) => y[1] - x[1])[0], once = c.songs.filter(x => x.n === 1).length, L = {}; c.dated.forEach(x => { const k = dayOf(x.ts) + '|' + x.title; L[k] = (L[k] || 0) + 1; }); const rep = Object.entries(L).sort((x, y) => y[1] - x[1])[0], date = t => new Date(+t).toLocaleDateString([], { day: 'numeric', month: 'long' });
      if (c.live > 1) P('You have listened ' + plural(c.live, 'day') + ' in a row' + (c.best > c.live ? '. Your longest run is ' + plural(c.best, 'day') + '.' : ', your longest run.')); else if (c.best > 1) P('Your longest run is ' + plural(c.best, 'day') + ' in a row.');
      P('Your busiest day was ' + date(busy[0]) + ', with ' + plural(busy[1], 'song') + '.'); if (rep && rep[1] > 2) P('On ' + date(rep[0].split('|')[0]) + ' you played ' + rep[0].slice(rep[0].indexOf('|') + 1) + ' ' + num(rep[1]) + ' times.'); if (once > 1) P(plural(once, 'song') + ' got one play and no more.');
      if (c.secs > 59) P('You listened for ' + St.long(c.secs) + ', counted since ' + new Date(c.since + 'T12:00').toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }) + '.'); else P('SOVRN counts listening time from now on.'); two.appendChild(m);
    }
  }
  b.onclick = () => { g('pls').click(); document.querySelectorAll('#side button.act').forEach(x => x.classList.remove('act')); b.classList.add('act'); const r = g('res'); r.innerHTML = ''; r.style.display = 'block'; r.scrollTop = 0; box = mk('div', 'sts'); r.appendChild(box); draw(); };
  St.on((s, ks) => { if (ks && ['acMode', 'ac', 'sfMode', 'sf', 'fg', 'h24'].some(k => ks.has(k))) draw(); });
})();
