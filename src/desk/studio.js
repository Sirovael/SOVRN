// SOVRN Studio: keeps the customise settings, applies them live, and draws the Settings panel.
// What each setting does lives in core.js. Other desk/ files add their own pages with Studio.page().
(function () {
  if (process.platform === 'android') return;
  const { ipcRenderer } = require('electron'), C = require('./desk/core.js');
  const root = document.documentElement, $id = i => document.getElementById(i);
  const KEY = 'sovrnStudio', TKEY = 'sovrnThemes', NKEY = 'sovrnThemeNow';
  const mk = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const song = () => (typeof list !== 'undefined' && list && list[idx]) || null;
  const cssUrl = u => u && !/["\\\n]/.test(u) ? 'url("' + u + '")' : 'none';

  // ---------- settings ----------
  const stored = rd(KEY, null); let S = C.clean(C.upgrade(stored));
  if (!stored) { // first start with the studio: keep what was already chosen in the old settings
    const x = rd('sovrnX', {}); if (x.scale) S.zoom = C.clean1(C.BY.zoom, x.scale);
    if (localStorage.getItem('sovrnAurora') === '1') S.bg = 'aurora';
  }
  let cover = '', undo = [], redo = [], lastK = '', lastT = 0; const subs = [];
  const sheet = mk('style'); sheet.id = 'stcss'; document.body.appendChild(sheet); root.classList.add('st');
  let raf = 0, dirty = new Set();
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
  function mark(k) { if (k != null && k === lastK && Date.now() - lastT < 900) { lastT = Date.now(); return; } lastK = k; lastT = Date.now(); undo.push(JSON.stringify(S)); if (undo.length > 80) undo.shift(); redo = []; }
  let late = 0; // a covered or hidden window draws no frames, so a timer makes sure the change still happens
  const flush = () => { cancelAnimationFrame(raf); clearTimeout(late); raf = 0; const d = dirty; dirty = new Set(); apply(d); };
  function changed(keys) { keys.forEach(k => dirty.add(k)); if (!raf) { raf = requestAnimationFrame(flush); clearTimeout(late); late = setTimeout(flush, 120); } }
  function set(k, v, quiet) { const n = C.clean1(C.BY[k], v); if (C.same(n, S[k])) return; if (k === 'skin') return setMany(C.reskin(S, n)); if (!quiet) mark(k); S[k] = n; save(); changed([k]); foot(); }
  function setMany(o) { mark(null); for (const k in o) if (C.BY[k]) S[k] = C.clean1(C.BY[k], o[k]); save(); changed(Object.keys(o)); draw(); }
  function restore(t, from, to) { to.push(JSON.stringify(S)); const n = C.clean(C.upgrade(JSON.parse(t))), ks = Object.keys(n).filter(k => !C.same(n[k], S[k])); S = n; lastK = ''; save(); changed(ks); draw(); }
  const doUndo = () => { if (undo.length) restore(undo.pop(), undo, redo); }, doRedo = () => { if (redo.length) restore(redo.pop(), redo, undo); };

  // ---------- applying ----------
  function recolour() { // white text and dark panels are written out all over the app; swap them for variables once they are needed
    if (S.skin === 'classic' && S.fg === '#ffffff' && S.sfMode === 'auto') return;
    document.querySelectorAll('style:not(#stcss):not([id^=sp]):not([data-fg])').forEach(e => {
      e.dataset.fg = 1; const t = e.textContent;
      const n = t.replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,/g, 'rgba(var(--fg,255,255,255),').replace(/#fff(?:fff)?(?![\w-])/gi, 'rgb(var(--fg,255,255,255))')
        .replace(/rgba\(\s*(\d{1,2})\s*,\s*(\d{1,2})\s*,\s*(\d{1,2})\s*,/g, (m, r, g, b) => (Math.max(r, g, b) <= 46 && Math.max(r, g, b) >= 10) ? 'rgba(var(--sf,' + r + ',' + g + ',' + b + '),' : m);
      if (n !== t) e.textContent = n;
    });
  }
  // behind the page, from back to front: the background, darkening, film grain, dark edges, particles
  const bg = mk('div'); bg.id = 'stbg'; bg.append(mk('div', 'b1'), mk('div', 'bd'), mk('div', 'bn'), mk('div', 'bv'));
  const fxc = mk('canvas'); fxc.id = 'stfx'; root.append(bg, fxc);
  let bgSig = '';
  function backdrop() {
    const x = song(), th = x && x.thumb || '', src = S.bg === 'cover' ? th : S.bg === 'image' ? S.bgImg : S.bg === 'video' ? S.bgVid : '';
    const sig = S.bg + '|' + src; root.style.setProperty('--stcover', cssUrl(th)); if (sig === bgSig) return; bgSig = sig;
    const url = src && /^https?:/.test(src) ? src : src ? require('url').pathToFileURL(src).href : '';
    const old = [...bg.querySelectorAll('.b1')], n = mk(S.bg === 'video' && url ? 'video' : 'div', 'b1 new');
    if (n.tagName === 'VIDEO') { n.muted = n.loop = n.autoplay = n.playsInline = true; n.src = url; n.play().catch(() => {}); } else if (url) n.style.backgroundImage = cssUrl(url);
    bg.insertBefore(n, bg.querySelector('.bd')); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.remove('new')));
    setTimeout(() => n.classList.remove('new'), 200);
    old.forEach(o => { o.classList.add('old'); setTimeout(() => { if (o.tagName === 'VIDEO') { o.pause(); o.removeAttribute('src'); } o.remove(); }, 1100); });
  }

  // colour of the current cover, read with node because the page itself may not read images from other sites
  const cols = new Map();
  function getBytes(u, n) {
    return new Promise((ok, bad) => { const m = require(/^https:/.test(u) ? 'https' : 'http'); const q = m.get(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 10000 }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && n < 4) { r.resume(); return ok(getBytes(new URL(r.headers.location, u).href, n + 1)); }
      if (r.statusCode !== 200) { r.resume(); return bad(new Error('status ' + r.statusCode)); }
      const p = []; let z = 0; r.on('data', d => { p.push(d); if ((z += d.length) > 2e7) r.destroy(new Error('too big')); }); r.on('end', () => ok(Buffer.concat(p))); r.on('error', bad); });
      q.on('error', bad); q.on('timeout', () => q.destroy(new Error('timeout'))); });
  }
  async function coverColours(u) {
    if (cols.has(u)) return cols.get(u);
    const im = await createImageBitmap(new Blob([await getBytes(u, 0)])), N = 40, c = new OffscreenCanvas(N, N), x = c.getContext('2d'); x.drawImage(im, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data, B = {};
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, w = sat * sat * (mx / 255) + .004; let h = 0; if (mx !== mn) h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; const k = mx - mn < 18 ? 'g' : Math.floor(h * 2); const e = B[k] || (B[k] = [0, 0, 0, 0]); e[0] += r * w; e[1] += g * w; e[2] += b * w; e[3] += w; }
    const top = Object.values(B).sort((a, b) => b[3] - a[3]).slice(0, 2).map(e => { let q = e.slice(0, 3).map(v => v / e[3]); const m = Math.max(...q) || 1; if (m < 150) q = q.map(v => v * 150 / m); return q.map(v => Math.round(Math.min(235, v))); });
    const out = [top[0], top[1] || top[0].map(v => Math.min(255, v + 50))]; cols.set(u, out); if (cols.size > 300) cols.delete(cols.keys().next().value); return out;
  }
  let c2 = null;
  function coverNow() {
    if (S.acMode !== 'cover' && S.vCol !== 'cover') return; const x = song(), u = x && x.thumb; if (!u) return;
    coverColours(u).then(c => { const y = song(); if (!y || y.thumb !== u) return; c2 = c; const n = c[0].join(','); if (n !== cover) { cover = n; if (S.acMode === 'cover') paintCss(); } }).catch(() => {});
  }
  function paintCss() { const t = C.css(S, { cover }); if (t !== sheet.textContent) { sheet.textContent = t; localStorage.setItem('sovrnStudioCss', t); } }

  // visualizer colours
  const acNow = () => (getComputedStyle(root).getPropertyValue('--ac') || '139,124,246').split(',').map(v => parseInt(v)); let acC = [139, 124, 246];
  function visual() {
    const V = window._vz; if (!V) return; if (S.vis !== 99) window._vs = S.vis; if (C.VIS.slice(1, 8).some(v => v[0] === S.vis)) localStorage.setItem('sovrnVs', S.vis);
    [V.cols, V.rows] = { low: [96, 30], norm: [210, 66], high: [320, 100] }[S.vRes]; V.fps = S.vFps; V.sens = S.vSens / 100; V.speed = S.vSpd / 100; V.dot = S.vDot / 100; V.off = !S.vOn || S.vis === 99; acC = acNow();
    const two = (x, W, a, b) => { const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(.1, a); g.addColorStop(.9, b); return g; }, rgb = a => 'rgb(' + a.join(',') + ')';
    V.paint = S.vCol === 'ac' ? () => rgb(acC.map(v => Math.min(255, v + 40))) : S.vCol === 'mix' ? (x, W) => two(x, W, S.v1, S.v2) : S.vCol === 'cover' ? (x, W) => c2 ? two(x, W, rgb(c2[0].map(v => Math.min(255, v + 45))), rgb(c2[1].map(v => Math.min(255, v + 45)))) : '#fff'
      : S.vCol === 'rain' ? (x, W, H, t) => { const g = x.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'hsl(' + ((i * 60 + t * 40) % 360) + ' 95% 70%)'); return g; } : S.fg !== '#ffffff' ? () => S.fg : null;
  }

  // music level for particles and the pulsing background
  let bd = null, bass = 0;
  const level = () => { const a = window._an; if (!a || typeof au === 'undefined' || au.paused) return (bass *= .9); if (!bd) bd = new Uint8Array(a.frequencyBinCount); a.getByteFrequencyData(bd); let b = 0; for (let i = 0; i < 5; i++) b += bd[i]; b = Math.max(0, b / 1275 - .35) * 1.5; return (bass += (b - bass) * (b > bass ? .6 : .12)); };
  const P = []; let W = 0, H = 0, lt = 0, loop = 0;
  const x2 = fxc.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
  function spawn(p, first) {
    const f = S.fx, up = f === 'bubble' || f === 'ember';
    p.x = R(-.05, 1.05); p.y = first ? R(0, 1) : up ? 1.06 : -.06; p.z = R(.35, 1); p.s = R(.6, 1.4); p.a = R(0, 6.3); p.w = R(.4, 1.6); p.v = R(.7, 1.3); p.h = Math.random();
    if (f === 'stars' || f === 'fire') p.y = R(0, 1);
    return p;
  }
  // small snakes that wander around behind the app
  const SN = [];
  function snakes(dt, k, m, v, col, T) {
    const n = Math.max(1, Math.min(6, Math.round(S.fxN / 40))), step = 6 * k; while (SN.length < n) SN.push({ x: R(0, W), y: R(0, H), a: R(0, 6.3), s: R(0, 99), z: R(.7, 1.15), t: [], rest: 0 }); SN.length = n;
    for (const q of SN) {
      const far = Math.hypot(q.x - W / 2, q.y - H / 2) > Math.min(W, H) * .46, home = Math.atan2(H / 2 - q.y, W / 2 - q.x); q.a += (Math.sin(T * 1.9 + q.s) * 1.5 + Math.sin(T * .6 + q.s * 2) * .9) * dt * v; if (far) q.a += Math.sin(home - q.a) * dt * 1.6 * v;
      const go = 70 * k * v * dt * (1 + m); q.x += Math.cos(q.a) * go; q.y += Math.sin(q.a) * go; q.rest += go; while (q.rest >= step) { q.rest -= step; q.t.unshift([q.x, q.y]); } if (q.t.length > 44) q.t.length = 44; if (q.t.length < 3) continue;
      const w = 7 * k * q.z * (1 + m * .5), L = q.t.length; x2.globalAlpha = .75; x2.fillStyle = col; const P1 = [], P2 = []; for (let i = 0; i < L; i++) { const a = q.t[Math.max(0, i - 1)], b = q.t[Math.min(L - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / d, ny = (a[0] - b[0]) / d, u = i / (L - 1), r = w * Math.min(1, .72 + i * .06) * Math.pow(1 - u, .55); P1.push([q.t[i][0] + nx * r, q.t[i][1] + ny * r]); P2.unshift([q.t[i][0] - nx * r, q.t[i][1] - ny * r]); }
      x2.beginPath(); [...P1, ...P2].forEach((p, i) => i ? x2.lineTo(p[0], p[1]) : x2.moveTo(p[0], p[1])); x2.closePath(); x2.fill();
      x2.save(); x2.translate(q.x, q.y); x2.rotate(q.a); if (Math.sin(T * 2.3 + q.s) > .72) { x2.strokeStyle = '#ff8d85'; x2.lineWidth = 1.4 * k; x2.beginPath(); x2.moveTo(w, 0); x2.lineTo(w * 2.1, 0); x2.lineTo(w * 2.6, -w * .3); x2.moveTo(w * 2.1, 0); x2.lineTo(w * 2.6, w * .3); x2.stroke(); }
      x2.globalAlpha = .95; x2.beginPath(); x2.ellipse(0, 0, w * 1.35, w * 1.02, 0, 0, 6.3); x2.fill(); x2.fillStyle = '#0b0d10'; for (const e of [-1, 1]) { x2.beginPath(); x2.arc(w * .5, e * w * .45, w * .2, 0, 6.3); x2.fill(); } x2.restore();
    }
    x2.globalAlpha = 1;
  }
  function particles(now) {
    loop = 0; const need = S.fx !== 'none', beat = S.bgBeat && ['solid', 'grad', 'cover', 'image', 'video'].includes(S.bg);
    if (!need && !beat) { x2.clearRect(0, 0, W, H); bg.style.scale = ''; bg.style.filter = ''; return; }
    loop = requestAnimationFrame(particles); if (document.hidden || now - lt < 15) return; const dt = Math.min(.05, (now - lt) / 1000); lt = now; const b = level();
    if (beat) { bg.style.scale = (1 + b * .045).toFixed(4); bg.style.filter = 'brightness(' + (1 + b * .35).toFixed(3) + ')'; } else if (bg.style.scale) { bg.style.scale = ''; bg.style.filter = ''; }
    if (!need) return;
    const z = parseFloat(getComputedStyle(root).zoom) || 1, w = innerWidth, h = innerHeight; if (w !== W || h !== H) { W = fxc.width = w; H = fxc.height = h; } fxc.style.width = w / z + 'px'; fxc.style.height = h / z + 'px';
    if (S.fx === 'snake') { x2.clearRect(0, 0, W, H); return snakes(dt, S.fxS / 100, S.fxBeat ? b : 0, S.fxV / 100, S.fxCol === 'fg' ? S.fg : 'rgb(' + acC.join(',') + ')', now / 1000); }
    while (P.length < S.fxN) P.push(spawn({}, true)); P.length = S.fxN; x2.clearRect(0, 0, W, H);
    const f = S.fx, k = S.fxS / 100, m = S.fxBeat ? b : 0, v = S.fxV / 100 * (1 + m * 1.6), fixed = S.fxCol === 'ac' ? 'rgb(' + acC.map(q => Math.min(255, q + 50)).join(',') + ')' : S.fxCol === 'fg' ? S.fg : '', T = now / 1000;
    for (const p of P) {
      p.a += dt * p.w * (1 + m); let X = p.x * W, Y = p.y * H; x2.globalAlpha = p.z * .85;
      if (f === 'snow') { p.y += dt * .05 * v * p.z * p.v; p.x += Math.sin(p.a) * dt * .012; x2.fillStyle = fixed || '#fff'; x2.beginPath(); x2.arc(X, Y, 2.6 * p.z * p.s * k, 0, 6.3); x2.fill(); }
      else if (f === 'stars') { const tw = .35 + .65 * Math.abs(Math.sin(p.a * .8)); x2.globalAlpha = Math.min(1, tw * p.z * (1 + m)); x2.fillStyle = fixed || (p.h > .8 ? '#ffe3b8' : p.h > .6 ? '#bcd4ff' : '#fff'); const r = 1.3 * p.z * p.s * k * (1 + m * .8); x2.beginPath(); x2.arc(X, Y, r, 0, 6.3); x2.fill(); p.x += dt * .002 * v; }
      else if (f === 'fire') { p.x += Math.cos(p.a * .7) * dt * .02 * v; p.y += Math.sin(p.a * .9) * dt * .025 * v; const g = .15 + .85 * Math.pow(Math.max(0, Math.sin(p.a * 1.3)), 2), r = 9 * p.z * p.s * k * (1 + m); const q = x2.createRadialGradient(X, Y, 0, X, Y, r); const c = fixed || '#ffe680'; q.addColorStop(0, '#fff'); q.addColorStop(.18, c); q.addColorStop(1, 'transparent'); x2.globalAlpha = g; x2.fillStyle = q; x2.beginPath(); x2.arc(X, Y, r, 0, 6.3); x2.fill(); }
      else if (f === 'bubble') { p.y -= dt * .045 * v * p.v * p.z; p.x += Math.sin(p.a) * dt * .01; const r = 9 * p.z * p.s * k * (1 + m * .5); x2.globalAlpha = .4 * p.z; x2.strokeStyle = fixed || '#fff'; x2.lineWidth = 1.2; x2.beginPath(); x2.arc(X, Y, r, 0, 6.3); x2.stroke(); x2.beginPath(); x2.arc(X - r * .3, Y - r * .3, r * .45, 3.4, 4.6); x2.stroke(); }
      else if (f === 'rain') { p.y += dt * .95 * v * p.v * p.z; p.x -= dt * .05 * v; x2.globalAlpha = .4 * p.z; x2.strokeStyle = fixed || '#cfe3ff'; x2.lineWidth = 1.1 * k; x2.beginPath(); x2.moveTo(X, Y); x2.lineTo(X + 1.6, Y - 20 * p.z * k); x2.stroke(); }
      else if (f === 'sakura') { p.y += dt * .05 * v * p.v * p.z; p.x += (.02 + Math.sin(p.a) * .025) * dt * v; x2.save(); x2.translate(X, Y); x2.rotate(p.a); x2.scale(1, .55 + .45 * Math.sin(p.a * 1.7)); x2.fillStyle = fixed || (p.h > .5 ? '#ffc4d6' : '#ffe1ea'); const r = 6.5 * p.z * p.s * k; x2.beginPath(); x2.moveTo(0, -r); x2.quadraticCurveTo(r, -r * .3, 0, r); x2.quadraticCurveTo(-r, -r * .3, 0, -r); x2.fill(); x2.restore(); }
      else if (f === 'note') { p.y -= dt * .04 * v * p.v * p.z; p.x += Math.sin(p.a) * dt * .02; x2.globalAlpha = .55 * p.z; x2.fillStyle = fixed || 'hsl(' + p.h * 360 + ' 80% 78%)'; x2.font = Math.round(20 * p.z * p.s * k * (1 + m * .5)) + 'px sans-serif'; x2.fillText(p.h > .5 ? '♪' : '♫', X, Y); }
      else if (f === 'ember') { p.y -= dt * .07 * v * p.v * p.z; p.x += Math.sin(p.a * 1.4) * dt * .025; x2.globalAlpha = p.z * (.4 + .6 * Math.abs(Math.sin(p.a * 3 + T))); x2.fillStyle = fixed || (p.h > .6 ? '#ffd27a' : p.h > .25 ? '#ff9a4d' : '#ff6a3a'); x2.beginPath(); x2.arc(X, Y, 1.9 * p.z * p.s * k * (1 + m), 0, 6.3); x2.fill(); }
      if (p.y > 1.08 || p.y < -.08 || p.x > 1.08 || p.x < -.08) { const e = f === 'stars' || f === 'fire'; if (e) { p.x = ((p.x % 1) + 1) % 1; p.y = ((p.y % 1) + 1) % 1; } else if (p.x > 1.08 || p.x < -.08) p.x = p.x > 1 ? -.05 : 1.05; else spawn(p); }
    }
    x2.globalAlpha = 1;
  }

  // home: title, order of the sections, and a row with your playlists
  const hp = $id('homepg'), h1 = hp && hp.querySelector('h1');
  function title() {
    if (!h1 || document.body.classList.contains('qview')) return; const h = new Date().getHours(), name = S.hName.trim();
    const t = S.hTitle === 'hello' ? (h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + (name ? ', ' + name : '') : S.hTitle === 'clock' ? new Date().toLocaleTimeString([], { hour: S.h24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !S.h24 }) : S.hTitle === 'text' ? S.hText.trim() || 'Your SOVRN' : 'Your SOVRN';
    if (h1.textContent !== t) h1.textContent = t;
  }
  function homePlaylists() {
    const A = window.sovrnPlApi; if (!hp || !A) return; let el = $id('hsP');
    if (!el) { const h = mk('h2', '', 'Your playlists'); el = mk('div', 'hs'); el.id = 'hsP'; hp.insertBefore(h, hp.querySelector('h2')); h.after(el); }
    const L = A.get(), sig = L.map(p => p.id + p.name + p.tracks.length + (p.photo || '').length).join('|'); if (el.dataset.sig === sig) return; el.dataset.sig = sig; el.innerHTML = '';
    if (!L.length) { el.appendChild(mk('div', 'hnote', 'Playlists you make will show here.')); return; }
    const r = mk('div', 'hrow'); el.appendChild(r);
    L.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0)).slice(0, 30).forEach(p => { const d = mk('div', 'hc'), cv = mk('div', 'cv'), im = p.photo || (p.tracks[0] || {}).thumb; if (im) cv.style.backgroundImage = cssUrl(im); else cv.textContent = '♫'; d.append(cv, mk('div', 'nm', p.name), mk('div', 'sb', p.tracks.length + (p.tracks.length === 1 ? ' song' : ' songs'))); d.onclick = e => { e.stopPropagation(); $id('pls').click(); A.open(p); }; d.oncontextmenu = e => e.stopPropagation(); r.appendChild(d); });
  }
  function homeOrder() { if (!hp) return; homePlaylists(); const ids = S.homeIt.map(x => x.replace(/^-/, '')), have = [...hp.querySelectorAll('.hs')].map(e => e.id).filter(i => ids.includes(i)); if (C.same(have, ids.filter(i => have.includes(i)))) return; ids.forEach(i => { const e = $id(i); if (!e) return; const h = e.previousElementSibling; if (h && h.tagName === 'H2') hp.append(h, e); else hp.append(e); }); }
  if (h1) new MutationObserver(title).observe(h1, { childList: true }); new MutationObserver(title).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { title(); homePlaylists(); nameSide(); }, 1000);
  function nameSide() { C.SIDE.forEach(([id, n]) => { const b = $id(id); if (b && b.dataset.name !== n) b.dataset.name = n; }); }

  // headings that are scrolled out of view do not need to wave
  if (hp) { const io = new IntersectionObserver(L => L.forEach(e => e.target.classList.toggle('stoff', !e.isIntersecting))), look = () => hp.querySelectorAll('h2').forEach(h => { if (!h._io) { h._io = 1; io.observe(h); } }); look(); setInterval(look, 3000); }

  // animation speed
  const pace = e => { if (S.spd === 100 || !e.target.getAnimations) return; e.target.getAnimations({ subtree: !!e.pseudoElement }).forEach(a => { if (a instanceof CSSAnimation || a instanceof CSSTransition) a.playbackRate = S.spd / 100; }); };
  document.addEventListener('animationstart', pace, true); document.addEventListener('transitionrun', pace, true);

  // side buttons and player bar that hide until the mouse is near
  let hideT = 0;
  addEventListener('mousemove', e => {
    if (!S.sideAuto && !S.barAuto) return; const w = innerWidth, h = innerHeight, near = S.side === 'right' ? e.clientX > w - 90 : S.side === 'top' ? e.clientY < 80 : e.clientX < 90;
    if (S.sideAuto) root.classList.toggle('stside', near || (S.sideLab && root.classList.contains('stside') && !!e.target.closest && !!e.target.closest('#side')));
    if (S.barAuto) { const b = S.barPos === 'top' ? e.clientY < (root.classList.contains('stbar') ? 150 : 40) : e.clientY > h - (root.classList.contains('stbar') ? 150 : 40); clearTimeout(hideT); if (b) root.classList.add('stbar'); else hideT = setTimeout(() => root.classList.remove('stbar'), 400); }
  }, { passive: true });
  document.addEventListener('mouseleave', () => root.classList.remove('stside', 'stbar'));

  // a small player bar keeps the song name and drops the least used buttons
  const barEl = $id('left'); new ResizeObserver(() => { root.classList.toggle('stnarrow', barEl.clientWidth < 900); root.classList.toggle('stslim', barEl.clientWidth < 640); }).observe(barEl);

  function apply(ks) {
    root.classList.toggle('serp', S.skin !== 'classic');
    recolour(); if (S.bg === 'aurora' !== (localStorage.getItem('sovrnAurora') === '1')) localStorage.setItem('sovrnAurora', S.bg === 'aurora' ? '1' : '0'); root.classList.toggle('aurora', S.bg === 'aurora');
    if (S.acMode === 'cover' || S.vCol === 'cover') coverNow(); paintCss(); backdrop(); visual(); title(); homeOrder(); nameSide(); if (!loop) loop = requestAnimationFrame(particles);
    if (ks && ks.has('fx')) P.length = SN.length = 0; if (ks && ks.has('spd')) document.getAnimations().forEach(a => { if (a instanceof CSSAnimation) a.playbackRate = S.spd / 100; });
    if (!ks || ['close', 'remember', 'onTop', 'boot', 'hidden'].some(k => ks.has(k))) ipcRenderer.invoke('desk-conf', { closeQuit: S.close === 'quit', remember: S.remember, onTop: S.onTop, boot: S.boot, hidden: S.hidden }).then(r => { if (r && r.error) toast('Could not save that: ' + r.error); else if (r && r.note) toast(r.note, 'OK', () => {}); }).catch(() => {});
    if (ks && ['sched', 'schDH', 'schNH'].some(k => ks.has(k))) { localStorage.removeItem('sovrnSched'); setTimeout(schedule, 0); }
    subs.forEach(f => { try { f(S, ks); } catch (e) { console.error(e); } });
  }
  setInterval(() => { acC = acNow(); }, 2000);
  const play0 = window.play; window.play = function () { const r = play0.apply(this, arguments); backdrop(); coverNow(); songSubs.forEach(f => { try { f(song()); } catch (e) { console.error(e); } }); return r; }; const songSubs = [];
  const pz = () => root.classList.toggle('stpaused', au.paused); au.addEventListener('play', pz); au.addEventListener('pause', pz); pz();

  // ---------- themes ----------
  const saved = () => rd(TKEY, []).filter(t => t && t.name && t.look).map(t => Object.assign({}, t, { look: C.oldLook(t.look) }));
  const themeByName = n => n === 'Desktop' ? themeByName('Serpantinum') : saved().find(t => t.name === n) || C.PRESETS.find(t => t.name === n);
  function useTheme(t, quiet) {
    const isPreset = C.PRESETS.includes(t), was = rd(NKEY, {}), now = C.clean(Object.assign({}, S)), skin = isPreset && t.look.skin || S.skin, o = isPreset ? C.reskin(S, skin) : {};
    if (isPreset) { // a preset changes colours and background, and puts back what the preset before it changed; your own layout stays
      C.DEFS.filter(d => !d.beh && (d.tab === 'colour' || (d.tab === 'bg' && d.t !== 'file'))).forEach(d => { o[d.k] = C.base(d.k, skin); });
      if (was.look) for (const k in was.look) if (k !== 'skin' && C.BY[k] && C.same(now[k], C.clean1(C.BY[k], was.look[k]))) o[k] = C.base(k, skin);
    } else C.LOOK.forEach(k => { if (k !== 'bgImg' && k !== 'bgVid') o[k] = C.BY[k].d; });
    Object.assign(o, t.look); localStorage.setItem(NKEY, JSON.stringify({ name: t.name, look: isPreset ? t.look : {} })); setMany(o); if (!quiet) toast(t.name + ' is on');
  }
  function schedule() { if (!S.sched) return; const h = new Date().getHours(), a = S.schDH, b = S.schNH, day = a <= b ? h >= a && h < b : h >= a || h < b, n = day ? S.schD : S.schN; if ((rd(NKEY, {}).name || 'Serpantinum') === n || localStorage.getItem('sovrnSched') === (day ? 'd' : 'n') + n) return; const t = themeByName(n); if (t) { localStorage.setItem('sovrnSched', (day ? 'd' : 'n') + n); useTheme(t, true); } }
  setInterval(schedule, 30000);

  // ---------- toast ----------
  const tst = mk('div'); tst.id = 'sttoast'; tst.setAttribute('role', 'status'); document.body.appendChild(tst); let tt = 0;
  function toast(m, act, f) { tst.textContent = m; if (act) { const b = mk('button', '', act); b.onclick = () => { tst.classList.remove('on'); f(); }; tst.appendChild(b); } tst.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => tst.classList.remove('on'), act ? 6000 : 2200); }

  // ---------- panel ----------
  const st = mk('div'); st.id = 'st'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-label', 'Settings'); st.inert = true;
  st.innerHTML = '<div class="stn"><div class="sth">Settings</div><input class="stq" type="search" placeholder="Find a setting" spellcheck="false" aria-label="Find a setting"><div class="stt"></div></div><div class="stm"><div class="sttop"><b class="sth"></b><span></span><button data-a="eye" title="Hold to see SOVRN">See behind</button><button data-a="flip" title="Move this panel to the other side">Other side</button><button data-a="x" title="Close" aria-label="Close">✕</button></div><div class="stb"></div><div class="stf"><button data-a="undo">Undo</button><button data-a="redo">Redo</button><span></span><button data-a="page">Reset this page</button></div></div>';
  document.body.appendChild(st);
  const body = st.querySelector('.stb'), rail = st.querySelector('.stt'), qi = st.querySelector('.stq'), pages = {}; let tab = 'themes', open = false;
  const ICO = {'acct': 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 20.5c.8-3.6 4-5.5 8-5.5s7.2 1.9 8 5.5', 'themes': 'M12 3a9 9 0 1 0 0 18c1.7 0 2-1.2 1.4-2.300c-.7-1.3 0-2.7 1.6-2.700h2.500A3.5 3.5 0 0 0 21 12.500C21 7 17 3 12 3zM7.5 12h.01M10 7.500h.01M15 7.500h.01', 'shape': 'M20 20V12a8 8 0 0 0-8-8H4M4 20h.01M4 14h.01M10 20h.01', 'colour': 'M12 3s6.5 6.6 6.5 11.300A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1-6.5-6.700C5.5 9.6 12 3 12 3z', 'bg': 'M4 5h16v14H4zM4 16l4.5-4.500l4 4l2.5-2.500l5 5M15.5 9h.01', 'text': 'M5 7V5h14v2M12 5v14M9 19h6', 'layout': 'M4 5h16v14H4zM9 5v14M9 11h11', 'bar': 'M4 5h16v14H4zM4 14.500h16', 'home': 'M4 11l8-7l8 7v9h-5.500v-5.500h-5V20H4z', 'lyrics': 'M5 6h14M5 10.500h9M5 15h14M5 19.500h7', 'vis': 'M5 10v4M9 6.500v11M13 9v6M17 4.500v15M21 10.500v3', 'motion': 'M3 9h10a3 3 0 1 0-3-3M3 13.500h15a2.8 2.8 0 1 1-2.8 2.800M3 18h7', 'edit': 'M5 4l14 6.500l-6 2l-2 6zM14 14l5 5', 'sound': 'M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', 'play': 'M7 4.500l12 7.500l-12 7.500z', 'keys': 'M3.5 7h17v10.500h-17zM7 10.500h.01M10.5 10.500h.01M14 10.500h.01M17 10.500h.01M8 14h8', 'app': 'M4 5h16v14H4zM4 9h16', 'backup': 'M12 4v11M7.5 10.500L12 15l4.5-4.500M4.5 19.500h15', 'about': 'M12 3.500a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM12 11v5.500M12 7.500h.01'};
  C.TABS.forEach(([id, n]) => { const b = mk('button', id === 'sound' || id === 'acct' ? 'gap' : '', n); b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICO[id] + '"/></svg>'); b.dataset.t = id; b.onclick = () => { qi.value = ''; go(id); }; rail.appendChild(b); });
  if (localStorage.getItem('sovrnPanelLeft') === '1') st.classList.add('left');

  // rows the older settings made: shown on the page they belong to, and handed back afterwards
  const OLD = { 'Animations': 'motion', 'Default source': 'play', 'Lyrics alignment': 'lyrics', 'Lyrics spacing': 'lyrics', 'Auto-follow current line': 'lyrics', 'Blur inactive lines': 'lyrics', 'Glow on current line': 'lyrics', 'Glass blur': 'colour', 'Song in window title': 'app', 'Show remaining time': 'bar', 'Sleep timer': 'play', 'Keyboard shortcuts': 'keys', 'Private listening': 'app' };
  const SKIP = ['Lyrics size', 'UI size', 'Visualizer style', 'Aurora mode'], sp = $id('sp'), lent = [];
  const oldRows = () => [...sp.querySelectorAll(':scope>.sr')].map(r => ({ r, n: r.querySelector('#updst') ? 'Updates' : (r.firstElementChild || r).textContent.trim() })).filter(x => !SKIP.includes(x.n)).map(x => Object.assign(x, { t: x.n === 'Updates' ? 'about' : OLD[x.n] || 'app' }));
  const lend = (n, to) => { lent.push(n); to.appendChild(n); }, giveBack = () => { while (lent.length) sp.appendChild(lent.pop()); };

  let cur = [];
  function draw() { if (open) go(tab, true); foot(); }
  function go(t, keep) {
    const y = keep ? body.scrollTop : 0; tab = t; giveBack(); body.innerHTML = ''; cur = [];
    st.querySelector('.sttop .sth').textContent = qi.value.trim() ? 'Found' : (C.TABS.find(x => x[0] === t) || [])[1];
    rail.querySelectorAll('button').forEach(b => { const on = !qi.value.trim() && b.dataset.t === t; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (qi.value.trim()) return found(qi.value.trim().toLowerCase());
    if (pages[t]) pages[t](body); let head = '';
    C.DEFS.filter(d => d.tab === t && !d.hide).forEach(d => { if (d.head !== head) { head = d.head; const h = mk('div', 'stg', head); h._auto = true; body.appendChild(h); } row(d, body); });
    const o = oldRows().filter(x => x.t === t); if (o.length && t !== 'about') { body.appendChild(mk('div', 'stg', t === 'keys' ? 'All shortcuts' : 'More')); } if (t !== 'keys') o.forEach(x => lend(x.r, body)); else o.reverse().forEach(x => { lent.push(x.r); body.prepend(x.r); });
    if (pages[t + ':end']) pages[t + ':end'](body);
    ends(); body.scrollTop = y; foot();
  }
  /** Marks the first and last row of every group, for the round ends, and hides headings with nothing below them. */
  function ends() {
    let was = null, h = null; for (const e of body.children) { if (e.matches('.stg')) { h = e._auto ? e : null; if (h) h.style.display = 'none'; } else if (h && e.matches('.str') && e.style.display !== 'none') { h.style.display = ''; h = null; } }
    for (const e of [...body.children, null]) { const r = e && e.matches('.str,.sr'); if (r && e.style.display === 'none') continue; if (r) { e.classList.toggle('fst', !was); e.classList.remove('lst'); was = e; } else if (was) { was.classList.add('lst'); was = null; } } }
  function found(q) {
    const w = q.split(/\s+/), hit = s => w.every(k => s.toLowerCase().includes(k)); let n = 0, head = '';
    C.DEFS.filter(d => !d.hide).forEach(d => { const tn = C.TABS.find(x => x[0] === d.tab)[1]; if (!hit([d.n, d.h || '', d.head, tn, ...(d.o || []).map(o => o[1])].join(' '))) return; if (tn !== head) { head = tn; const h = mk('button', 'stg stl', tn); h.onclick = () => { qi.value = ''; go(d.tab); }; body.appendChild(h); } row(d, body, true); n++; });
    oldRows().forEach(x => { if (hit(x.n + ' ' + (C.TABS.find(y => y[0] === x.t) || [])[1])) { lend(x.r, body); n++; } });
    if (!n) body.appendChild(mk('div', 'ste', 'Nothing is called that. Try "colour", "cover" or "lyrics".')); ends(); foot();
  }
  function foot() { const u = st.querySelector('[data-a=undo]'), r = st.querySelector('[data-a=redo]'), p = st.querySelector('[data-a=page]'); u.disabled = !undo.length; r.disabled = !redo.length; const ks = pageKeys(); p.style.display = ks.length ? '' : 'none'; p.disabled = !ks.some(k => !C.same(S[k], C.base(k, S.skin))); }
  const pageKeys = () => qi.value.trim() ? [] : tab === 'edit' ? ['els', 'css'] : C.DEFS.filter(d => d.tab === tab && !d.hide).map(d => d.k);
  function refresh() { cur.forEach(c => { const v = C.shown(c.d, S) || c.force; c.el.style.display = v ? '' : 'none'; c.el.classList.toggle('mod', !C.same(S[c.d.k], C.base(c.d.k, S.skin))); if (c.sync) c.sync(S[c.d.k]); }); ends(); }
  subs.push(() => { if (open) refresh(); });

  function row(d, to, force) {
    const r = mk('div', 'str t-' + d.t), l = mk('div', 'stx'), c = { d, el: r, force: false }; const n = mk('div', 'stl2', d.n), rs = mk('button', 'strs', 'Reset'); rs.title = 'Back to the original'; rs.onclick = () => set(d.k, C.base(d.k, S.skin));
    n.appendChild(rs); l.appendChild(n); if (d.h) l.appendChild(mk('div', 'sthi', d.h)); r.appendChild(l); const w = mk('div', 'stc'); r.appendChild(w);
    CTRL[d.t](d, w, c); to.appendChild(r); cur.push(c); const v = C.shown(d, S); r.style.display = v ? '' : 'none'; r.classList.toggle('mod', !C.same(S[d.k], C.base(d.k, S.skin))); if (c.sync) c.sync(S[d.k]);
  }
  const sw = (on, f, label) => { const b = mk('button', 'stsw'); b.setAttribute('role', 'switch'); b.setAttribute('aria-label', label || ''); const sy = v => { b.classList.toggle('on', v); b.setAttribute('aria-checked', v); }; sy(on); b.onclick = () => f(!b.classList.contains('on')); return [b, sy]; };
  const slider = (o, v, f, label) => {
    const w = mk('div', 'stsl'), i = mk('input'), t = mk('input', 'stnum'); i.type = 'range'; i.min = o.a; i.max = o.z; i.step = o.s || 1; i.setAttribute('aria-label', label || ''); t.setAttribute('aria-label', (label || '') + ' value'); t.spellcheck = false;
    const say = x => (o.zero && +x === (o.a < 0 && o.d === o.a ? o.a : 0) ? o.zero : (Math.round(x * 10) / 10) + (o.u || '')), sy = x => { i.value = x; i.style.setProperty('--p', (x - o.a) / (o.z - o.a) * 100 + '%'); if (document.activeElement !== t) t.value = say(x); };
    i.oninput = () => { sy(+i.value); f(+i.value); }; i.ondblclick = () => { if (o.d !== undefined) f(o.d); }; t.onfocus = () => { t.value = i.value; t.select(); }; const done = () => { const x = parseFloat(t.value.replace(',', '.')); if (Number.isFinite(x)) f(Math.max(o.a, Math.min(o.z, x))); t.blur(); sy(+i.value); }; t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(); else if (e.key === 'Escape') { t.value = i.value; t.blur(); } }; t.onblur = () => { const x = parseFloat(t.value.replace(',', '.')); if (Number.isFinite(x) && x !== +i.value) f(Math.max(o.a, Math.min(o.z, x))); sy(+i.value); };
    sy(v); w.append(i, t); return [w, sy];
  };
  const colourIn = (v, f, label) => { const w = mk('div', 'stco'), i = mk('input'), t = mk('input', 'sthex'); i.type = 'color'; i.setAttribute('aria-label', label); t.maxLength = 7; t.spellcheck = false; t.setAttribute('aria-label', label + ' code'); const sy = x => { i.value = x; if (document.activeElement !== t) t.value = x; }; i.oninput = () => { t.value = i.value; f(i.value); }; t.oninput = () => { const x = t.value.trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/i.test(x)) f(x); }; t.onblur = () => { t.value = i.value; }; t.onkeydown = e => e.stopPropagation(); sy(v); w.append(i, t); return [w, sy]; };
  const CTRL = {
    toggle: (d, w, c) => { const [b, sy] = sw(S[d.k], v => set(d.k, v), d.n); w.appendChild(b); c.sync = sy; },
    range: (d, w, c) => { const [b, sy] = slider(d, S[d.k], v => set(d.k, v), d.n); w.appendChild(b); c.sync = sy; },
    colour: (d, w, c) => { const [b, sy] = colourIn(S[d.k], v => set(d.k, v), d.n); w.appendChild(b); c.sync = sy; },
    pick: (d, w, c) => { const g = mk('div', 'stp'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', d.n); d.o.forEach(([v, n]) => { const b = mk('button', '', n); b.setAttribute('role', 'radio'); b.onclick = () => set(d.k, v); b._v = v; g.appendChild(b); }); w.appendChild(g); if (d.o.length > 3 || d.n.length + d.o.map(o => o[1]).join('').length > 34) w.parentNode.classList.add('tall'); c.sync = v => { [...g.children].forEach(b => { b.classList.toggle('on', b._v === v); b.setAttribute('aria-checked', b._v === v); }); }; },
    words: (d, w, c) => { const i = mk('input', 'stin'); i.placeholder = d.ph || ''; i.maxLength = d.max || 60; i.setAttribute('aria-label', d.n); i.oninput = () => set(d.k, i.value); i.onkeydown = e => e.stopPropagation(); w.appendChild(i); c.sync = v => { if (document.activeElement !== i) i.value = v; }; },
    theme: (d, w, c) => { const s = mk('select', 'stin'); s.setAttribute('aria-label', d.n); const fill = () => { s.innerHTML = ''; [...saved(), ...C.PRESETS].forEach(t => { const o = mk('option', '', t.name); o.value = t.name; s.appendChild(o); }); }; fill(); s.onchange = () => { localStorage.removeItem('sovrnSched'); set(d.k, s.value); schedule(); }; w.appendChild(s); c.sync = v => { s.value = v; }; },
    file: (d, w, c) => { const b = mk('button', 'stbt', 'Choose'), p = mk('div', 'stth'); b.onclick = async () => { const f = await ipcRenderer.invoke('pick-bg', d.kind).catch(() => ''); if (f) set(d.k, f); }; p.title = 'You can also drop a file anywhere on the window'; w.append(p, b); c.sync = v => { b.textContent = v ? 'Change' : 'Choose'; p.style.display = v && d.kind === 'image' ? '' : 'none'; p.style.backgroundImage = v && d.kind === 'image' ? cssUrl(require('url').pathToFileURL(v).href) : ''; }; },
    font: (d, w, c) => {
      const i = mk('input', 'stin'), m = mk('div', 'stfo'); i.placeholder = 'Original'; i.setAttribute('aria-label', d.n); w.append(i, m); w.classList.add('rel'); let all = null, sel = -1;
      const show = async q => { all = all || ['monospace', 'serif', 'cursive', ...await ipcRenderer.invoke('fonts').catch(() => [])]; m.innerHTML = ''; sel = -1; const L = [''].concat(all.filter(f => f.toLowerCase().includes(q.toLowerCase()))).slice(0, 80); L.forEach(f => { const b = mk('div', '', f || 'Original'); if (f) b.style.fontFamily = '"' + f + '",' + (['monospace', 'serif', 'cursive'].includes(f) ? f : 'system-ui'); b.onmousedown = e => { e.preventDefault(); set(d.k, f); i.value = f; m.classList.remove('on'); i.blur(); }; m.appendChild(b); }); m.classList.add('on'); };
      i.onfocus = () => { i.select(); show(''); }; i.oninput = () => show(i.value); i.onblur = () => { m.classList.remove('on'); i.value = S[d.k]; };
      i.onkeydown = e => { e.stopPropagation(); const k = [...m.children]; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(k.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); k.forEach((x, n) => x.classList.toggle('on', n === sel)); if (k[sel]) { k[sel].scrollIntoView({ block: 'nearest' }); set(d.k, sel ? k[sel].textContent : ''); } } else if (e.key === 'Enter') { const f = sel >= 0 ? S[d.k] : (k[1] || {}).textContent; if (f !== undefined) set(d.k, f); i.blur(); } else if (e.key === 'Escape') i.blur(); };
      c.sync = v => { if (document.activeElement !== i) i.value = v; };
    },
    items: (d, w, c) => {
      const g = mk('div', 'stit'); w.appendChild(g); w.parentNode.classList.add('tall'); let from = -1; const name = id => (d.o.find(o => o[0] === id) || [])[1];
      const move = (a, b) => { const v = S[d.k].slice(); if (b < 0 || b >= v.length) return; const [m] = v.splice(a, 1); v.splice(b, 0, m); set(d.k, v); };
      c.sync = v => {
        const foc = document.activeElement && g.contains(document.activeElement) ? document.activeElement.dataset.f : ''; g.innerHTML = '';
        v.forEach((x, i) => {
          const id = x.replace(/^-/, ''), off = x[0] === '-', r = mk('div', off ? 'off' : ''); r.draggable = true; r.append(mk('i', '', '⠿'), mk('span', '', name(id)));
          const u = mk('button', '', '↑'), n = mk('button', '', '↓'); u.title = 'Move earlier'; n.title = 'Move later'; u.dataset.f = id + 'u'; n.dataset.f = id + 'n'; u.disabled = !i; n.disabled = i === v.length - 1; u.onclick = () => move(i, i - 1); n.onclick = () => move(i, i + 1); r.append(u, n);
          if (!(d.keep || []).includes(id)) { const [b] = sw(!off, on => { const q = S[d.k].slice(); q[i] = on ? id : '-' + id; set(d.k, q); }, name(id)); b.dataset.f = id + 's'; r.appendChild(b); } else r.appendChild(mk('em', '', 'Always on'));
          r.ondragstart = e => { from = i; e.dataTransfer.setData('text/x-st', '1'); r.classList.add('drag'); }; r.ondragend = () => { from = -1; r.classList.remove('drag'); }; r.ondragover = e => { if (from >= 0) { e.preventDefault(); r.classList.add('ov'); } }; r.ondragleave = () => r.classList.remove('ov'); r.ondrop = e => { e.preventDefault(); e.stopPropagation(); if (from >= 0 && from !== i) move(from, i); };
          g.appendChild(r);
        });
        if (foc) { const f = g.querySelector('[data-f="' + foc + '"]'); if (f) f.focus(); }
      };
    },
  };

  function show(on, t) {
    if (on === undefined) on = !open; if (t) { qi.value = ''; tab = t; } if (on === open && !t) return; open = on; st.classList.toggle('on', on); st.inert = !on; root.classList.toggle('stopen', on); if (!on) { giveBack(); body.innerHTML = ''; cur = []; $id('gear').focus({ preventScroll: true }); $id('gear').blur(); } else { stopPick(); go(tab); }
  }
  $id('gear').onclick = e => { e.stopPropagation(); show(); };
  qi.oninput = () => go(tab); qi.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { if (qi.value) { qi.value = ''; go(tab); } else show(false); } };
  st.addEventListener('click', e => {
    const b = e.target.closest('.sttop [data-a],.stf [data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'x') show(false); else if (a === 'undo') doUndo(); else if (a === 'redo') doRedo(); else if (a === 'flip') { const l = st.classList.toggle('left'); localStorage.setItem('sovrnPanelLeft', l ? '1' : '0'); }
    else if (a === 'page') { const o = {}; pageKeys().forEach(k => { if (k !== 'skin') o[k] = C.base(k, S.skin); }); setMany(o); toast('This page is back to the original', 'Undo', doUndo); }
  });
  const eye = st.querySelector('[data-a=eye]'); eye.onpointerdown = e => { eye.setPointerCapture(e.pointerId); st.classList.add('peek'); }; eye.onpointerup = eye.onpointercancel = () => st.classList.remove('peek');
  ['wheel', 'contextmenu'].forEach(n => st.addEventListener(n, e => e.stopPropagation()));
  document.addEventListener('keydown', e => { if (!open || pick) return; if (e.key === 'Escape') { e.stopPropagation(); show(false); } else if ((e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName) && e.code === 'KeyZ') { e.preventDefault(); e.stopPropagation(); e.shiftKey ? doRedo() : doUndo(); } }, true);

  // themes page
  function mini(look) {
    const s = C.clean(look), serp = s.skin !== 'classic' && (look.skin || S.skin !== 'classic'), d = mk('div', 'stmi'), ac = s.acMode === 'custom' ? s.ac : 'rgb(var(--ac))', auto = s.bg === 'glass' || s.bg === 'aurora';
    d.style.background = s.bg === 'solid' ? s.bgCol : s.bg === 'grad' ? 'linear-gradient(' + s.gAng + 'deg,' + s.g1 + ',' + s.g2 + ',' + s.g3 + ')' : s.bg === 'cover' ? 'conic-gradient(from 40deg,#d96a8b,#7a5cff,#35b6c9,#e8b45a,#d96a8b)' : s.bg === 'aurora' ? 'linear-gradient(#040b16,#1d6b5c 60%,#123150)' : serp ? 'rgb(var(--sf))' : 'rgba(var(--ac),.35)';
    const c = (cls, col, r) => { const e = mk('i', cls); e.style.background = col; if (r !== undefined) e.style.borderRadius = r; d.appendChild(e); return e; }, q = s.round / 100, t1 = s.ttMode === 'custom' ? s.tt1 : s.ttMode === 'fg' ? s.fg : s.ttMode === 'ac' ? ac : 'rgb(var(--tc1,255,255,255))', t2 = s.ttMode === 'custom' ? s.tt2 : t1;
    c('a', t1); c('b', t2); const cr = s.cardSh === 'disc' ? '50%' : s.cardSh === 'sq' ? '0' : 6 * q + 'px'; for (let k = 0; k < 3; k++) c('c c' + k, k === 1 ? ac : s.fg + '44', cr); const p = c('p', s.barLook === 'line' || s.barLook === 'clear' ? 'transparent' : s.barLook === 'solid' ? (s.sfMode === 'custom' ? s.sf : '#0e0e16') : serp ? 'color-mix(in srgb,' + s.fg + ' 14%,transparent)' : 'color-mix(in srgb,' + ac + ' 50%,transparent)', s.barDock ? '0' : Math.min(12, s.barR / 3) + 'px'); if (s.barDock) p.classList.add('dock'); if (s.barLook === 'line') p.style.border = '1px solid ' + ac; c('g', s.pgCol === 'custom' ? s.pgC : s.pgCol === 'ac' ? ac : s.fg); if (s.fx !== 'none') { const e = mk('em', '', { snow: '❄ · ❅', stars: '✦ · ✧', fire: '• ·  •', bubble: '○ ◦ ○', rain: '╱ ╱ ╱', sakura: '❀ · ❀', note: '♪ ♫', ember: '• · ˙', snake: '〰' }[s.fx]); e.style.color = s.fg; d.appendChild(e); }
    return d;
  }
  function ask(title, val, ok, go2) { window.sovrnPlApi.dlg(title, (b, cl) => { b.innerHTML = '<input class="pl2-in" maxlength="40"><div class="pl2-ft"><button class="pl2-b" data-x>Cancel</button><button class="pl2-b pri" data-ok></button></div>'; const i = b.querySelector('input'), k = b.querySelector('[data-ok]'); k.textContent = ok; i.value = val; const f = () => { const v = i.value.trim(); if (!v) return i.focus(); cl(); go2(v); }; k.onclick = f; b.querySelector('[data-x]').onclick = cl; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') f(); if (e.key === 'Escape') cl(); }; setTimeout(() => i.select(), 80); }); }
  const putSaved = L => localStorage.setItem(TKEY, JSON.stringify(L));
  function addSaved(name, look) { const L = saved(); let n = name, i = 2; while (themeByName(n)) n = name + ' ' + i++; L.push({ name: n, look }); putSaved(L); return n; }
  async function takeTheme(text) { const t = C.fromCode(text); if (!t) return toast('That is not a SOVRN theme.'); const n = addSaved(t.name, t.look); useTheme(themeByName(n)); draw(); }
  pages.themes = to => {
    const bar = mk('div', 'stbtns'), B = (n, f, cls) => { const b = mk('button', 'stbt' + (cls ? ' ' + cls : ''), n); b.onclick = f; bar.appendChild(b); };
    B('Save this look', () => ask('Save this look', 'My theme', 'Save', n => { const k = addSaved(n, C.lookOf(S)); localStorage.setItem(NKEY, JSON.stringify({ name: k, look: {} })); toast(k + ' saved'); draw(); }), 'pri');
    B('Surprise me', () => { localStorage.setItem(NKEY, JSON.stringify({ name: '', look: {} })); setMany(C.random()); toast('Not your thing?', 'Undo', doUndo); });
    B('Copy theme code', () => ipcRenderer.invoke('copy', C.toCode(S, rd(NKEY, {}).name || 'My theme')).then(() => toast('Code copied. Send it to a friend.')));
    B('Paste theme code', () => ipcRenderer.invoke('paste').then(takeTheme)); B('Open theme file', () => ipcRenderer.invoke('open-text', 'theme').then(t => { if (t) takeTheme(t); }));
    B('Save theme file', () => { const n = rd(NKEY, {}).name || 'My theme'; ipcRenderer.invoke('save-as', n + '.sovrntheme', JSON.stringify(C.pack(S, n), null, 1), 'theme').then(r => { if (r.ok) toast('Theme saved'); else if (r.error) toast('Could not save: ' + r.error); }); });
    to.appendChild(bar); const now = rd(NKEY, {}).name || 'Serpantinum';
    const grid = (h, L, own) => { if (!L.length) return; to.appendChild(mk('div', 'stg', h)); const g = mk('div', 'stgr'); to.appendChild(g); L.forEach(t => { const c = mk('div', 'stcd' + (t.name === now ? ' on' : '')), b = mk('button', 'stcb'); b.append(mini(t.look), mk('b', '', t.name)); if (t.note) b.appendChild(mk('small', '', t.note)); b.onclick = () => useTheme(t); c.appendChild(b); if (own) { const x = mk('div', 'stcx'), r = mk('button', '', 'Update'), z = mk('button', '', 'Delete'); r.title = 'Save the current look under this name'; r.onclick = () => { putSaved(saved().map(q => q.name === t.name ? { name: t.name, look: C.lookOf(S) } : q)); toast(t.name + ' updated'); draw(); }; z.onclick = () => { const was = saved(); putSaved(was.filter(q => q.name !== t.name)); draw(); toast(t.name + ' deleted', 'Undo', () => { putSaved(was); draw(); }); }; x.append(r, z); c.appendChild(x); } g.appendChild(c); }); };
    grid('Your themes', saved(), true); grid('Ready made', C.PRESETS);
  };

  // pick and edit page: point at any part of SOVRN and change it
  const NAMES = { '#left': 'Player bar', '#art': 'Song cover', '#t': 'Song name', '#a': 'Artist name', '#side': 'Side buttons', '#gear': 'Settings button', '#hv': 'Visualizer', '#homepg h1': 'Home title', '#homepg > h1': 'Home title', '#q': 'Search box', '#bar': 'Progress line', '#vol': 'Volume', '#ctl': 'Middle buttons', '#cur': 'Time played', '#dur': 'Song length', '#sblogo': 'Logo', '#fav': 'Like button', '#addpl': 'Add to playlist button', '#lvb': 'Lyrics button', '#vbtn': 'Video button', '#eqbtn': 'Equalizer button', '#pp': 'Play button', '#next': 'Next button', '#prev': 'Previous button', '#shuf': 'Shuffle button', '#rep': 'Repeat button', '#lvart': 'Lyrics page cover', '#ni': 'Song name area', '#sk': 'Progress line and times', '#eqp': 'Equalizer', '.row': 'Song rows', '#qbtn': 'Queue button' };
  const STATE = /^(on|act|in|rv|playing|drag|dov|mq|show|live|paused|open|lvnew|dmx|smx|wl|c1|c2|ic|mode|stuck|fav|new|old|gone|ov|empty|pop)$/;
  function selOf(el) {
    const svg = el.closest('svg'); if (svg && svg.parentElement) el = svg.parentElement; const h = el.closest('h2'); if (h) el = h; if (el.closest('#homepg h1')) return '#homepg h1';
    if (!el || el === document.body || el === root || el.id === 'win' || el.id === 'right' || el.id === 'homepg') return ''; const one = e => e.id && /^[a-z][\w-]*$/i.test(e.id) ? '#' + e.id : (c => c ? '.' + c : '')([...e.classList].find(c => !STATE.test(c) && /^[a-z][\w-]*$/i.test(c)));
    let s = one(el); if (s[0] === '#' || s === '.row') return s; let p = el.parentElement; while (p && p !== document.body && !one(p)) p = p.parentElement; const ps = p && p !== document.body ? one(p) : '';
    s = s ? (ps ? ps + ' ' + s : s) : (ps ? ps + ' ' : '') + el.tagName.toLowerCase(); try { return C.validSel(s) && el.matches(s) ? s : ''; } catch (e) { return ''; }
  }
  const nm = s => NAMES[s] || ((/h2$/.test(s) ? 'Section headings' : '') || s);
  const hov = mk('div'); hov.id = 'stpick'; hov.innerHTML = '<b></b>'; document.body.appendChild(hov); const ban = mk('div'); ban.id = 'stban'; ban.textContent = 'Click the part you want to change. Esc stops.'; document.body.appendChild(ban);
  let pick = false, chosen = '';
  function stopPick() { if (!pick) return; pick = false; root.classList.remove('stpicking'); }
  function startPick() { show(false); pick = true; root.classList.add('stpicking'); }
  const zf = () => parseFloat(getComputedStyle(root).zoom) || 1;
  const under = e => { hov.style.display = 'none'; const t = document.elementFromPoint(e.clientX, e.clientY); hov.style.display = ''; return t && !t.closest('#st,#stban,#sttoast') ? t : null; };
  addEventListener('mousemove', e => { if (!pick) return; const t = under(e), s = t && selOf(t), el = s && t.closest(s); if (!el) { hov.style.opacity = 0; return; } const r = el.getBoundingClientRect(), z = zf(); hov.style.cssText = 'opacity:1;left:' + r.left / z + 'px;top:' + r.top / z + 'px;width:' + r.width / z + 'px;height:' + r.height / z + 'px'; const n = document.querySelectorAll(s).length; hov.firstChild.textContent = nm(s) + (n > 1 ? ' (' + n + ')' : ''); }, true);
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'contextmenu'].forEach(n => addEventListener(n, e => { if (pick) { e.preventDefault(); e.stopImmediatePropagation(); } }, true));
  addEventListener('click', e => { if (!pick) return; e.preventDefault(); e.stopImmediatePropagation(); const t = under(e), s = t && selOf(t); if (!s) return; chosen = s; stopPick(); show(true, 'edit'); }, true);
  addEventListener('keydown', e => { if (pick) { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Escape') { stopPick(); show(true, 'edit'); } } }, true);
  function setEl(s, k, v) { const o = JSON.parse(JSON.stringify(S.els)); const e = o[s] = o[s] || {}; if (v === undefined) delete e[k]; else e[k] = v; set('els', o); }
  pages.edit = to => {
    const bar = mk('div', 'stbtns'), b = mk('button', 'stbt pri', 'Pick something'); b.onclick = startPick; bar.appendChild(b); to.append(mk('div', 'stin2', 'Point at any part of SOVRN and change its size, place, colours and shape, or hide it.'), bar);
    if (chosen) {
      const e = S.els[chosen] || {}; to.appendChild(mk('div', 'stg', nm(chosen))); const R2 = (n, node, mod) => { const r = mk('div', 'str' + (mod ? ' mod' : '')), l = mk('div', 'stx'); l.appendChild(mk('div', 'stl2', n)); const w = mk('div', 'stc'); w.appendChild(node); r.append(l, w); to.appendChild(r); };
      R2('Hide it', sw(!!e.hide, v => { setEl(chosen, 'hide', v || undefined); draw(); }, 'Hide it')[0], e.hide);
      [['sc', 'Size', '%'], ['op', 'Visibility', '%'], ['x', 'Move sideways', 'px'], ['y', 'Move up and down', 'px'], ['rot', 'Turn', '°'], ['fs', 'Letter size', 'px', 'Original'], ['rad', 'Corners', 'px', 'Original'], ['blur', 'Blur', 'px', 'Off']].forEach(([k, n, u, zero]) => { const d = C.EL[k]; const c = chosen, [w, sy] = slider({ a: d.a, z: d.z, d: d.d, u, zero }, e[k] === undefined ? d.d : e[k], v => { setEl(c, k, v === d.d ? undefined : v); sy(v); }, n); R2(n, w, e[k] !== undefined); });
      [['col', 'Text colour'], ['bg', 'Fill colour']].forEach(([k, n]) => { const c = chosen, w = mk('div', 'stco'), [i] = colourIn(e[k] || '#ffffff', v => setEl(c, k, v), n), z = mk('button', 'stbt', 'Original'); z.onclick = () => { setEl(c, k, undefined); if (k === 'bg') setEl(c, 'bgo', undefined); draw(); }; w.append(i, z); R2(n, w, !!e[k]); });
      { const c = chosen, [w, sy] = slider({ a: 0, z: 100, d: 100, u: '%' }, e.bgo === undefined ? 100 : e.bgo, v => { setEl(c, 'bgo', v); sy(v); }, 'Fill strength'); R2('Fill strength', w, e.bgo !== undefined); }
    }
    const L = Object.keys(S.els); if (L.length) { to.appendChild(mk('div', 'stg', 'Changed parts')); L.forEach(s => { const r = mk('div', 'str'), l = mk('button', 'stx stlk', nm(s)), w = mk('div', 'stc'), z = mk('button', 'stbt', 'Put back'); l.onclick = () => { chosen = s; draw(); }; z.onclick = () => { const o = JSON.parse(JSON.stringify(S.els)); delete o[s]; set('els', o); if (chosen === s) chosen = ''; draw(); }; w.appendChild(z); r.append(l, w); to.appendChild(r); }); }
    to.appendChild(mk('div', 'stg', 'Your own CSS')); to.appendChild(mk('div', 'stin2', 'For anything the settings do not cover. If SOVRN becomes unusable, press Ctrl+Alt+Shift+R to turn all looks off.'));
    const t = mk('textarea', 'stcs'); t.spellcheck = false; t.value = S.css; t.placeholder = '#t { color: gold }'; t.setAttribute('aria-label', 'Your own CSS'); let q = 0; t.oninput = () => { clearTimeout(q); q = setTimeout(() => set('css', t.value), 250); }; t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); t.setRangeText('  ', t.selectionStart, t.selectionEnd, 'end'); } if (e.key === 'Escape') t.blur(); }; to.appendChild(t);
  };
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && e.shiftKey && e.code === 'KeyR') { e.preventDefault(); e.stopImmediatePropagation(); localStorage.removeItem('sovrnSched'); const o = { zoom: C.BY.zoom.d }; C.LOOK.forEach(k => { o[k] = k === 'skin' ? S.skin : C.base(k, S.skin); }); localStorage.removeItem(NKEY); setMany(o); toast('All looks are off', 'Undo', doUndo); } }, true);

  // Shape: whole sets of corners to start from, and the loading animation as it looks now
  const CORNERS = [['Desktop', {}], ['Square', { round: 0, rSw: 0 }], ['Soft', { round: 160 }], ['Round', { round: 280, cs: 'squircle' }], ['Bubble', { round: 400, rBtn: 24, rArt: 34 }], ['Cut off', { round: 130, cs: 'bevel', rSw: 5 }], ['Scooped', { round: 150, cs: 'scoop', rSw: 5 }], ['Notched', { round: 80, cs: 'notch', rSw: 3 }]], CK = ['round', 'cs', 'rPan', 'rBtn', 'rArt', 'rMen', 'rSw', 'barR'];
  pages.shape = to => {
    if (S.skin === 'classic') return; const g = mk('div', 'stcn'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Corner styles');
    CORNERS.forEach(([n, o]) => { const b = mk('button', '', n), i = mk('i'); i.style.cssText = 'border-radius:' + Math.min(17, Math.round((o.round === undefined ? 100 : o.round) / 20)) + 'px;corner-shape:' + (o.cs || 'round'); b.prepend(i); b.onclick = () => { const v = {}; CK.forEach(k => { v[k] = k in o ? o[k] : C.base(k, S.skin); }); setMany(v); }; b._o = o; g.appendChild(b); }); to.appendChild(g);
    const sy = () => [...g.children].forEach(b => { const on = CK.every(k => C.same(S[k], k in b._o ? b._o[k] : C.base(k, S.skin))); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); sy(); cur.push({ d: { k: 'round' }, el: mk('i'), force: true, sync: sy });
  };
  pages['shape:end'] = to => { if (S.skin === 'classic') { to.appendChild(mk('div', 'stin2', 'The Serpantinum design has many more shape settings. You can switch to it under Themes.')); return; } const w = mk('div', 'stld'); w.appendChild(mk('i', 'spl')); const h = [...to.querySelectorAll('.stg')].find(x => x.textContent === 'Loading'); if (h) h.after(w); };
  pages['lyrics:end'] = to => { const b = mk('button', 'stbt pri', 'Open the lyrics page'); b.onclick = () => window.lyricsView && window.lyricsView(); const w = mk('div', 'stbtns'); w.appendChild(b); to.prepend(w); };

  // about page: credits and updates from the old settings
  pages.about = to => { const why = [...sp.children].filter(x => !x.classList.contains('sr') && !x.classList.contains('xh') && x.tagName !== 'H2' && !/Space play\/pause/.test(x.textContent)); why.forEach(x => lend(x, to)); };

  window.Studio = { get S() { return S; }, C, get cover2() { return c2; }, set, setMany, on: f => subs.push(f), onSong: f => songSubs.push(f), page: (id, f) => { pages[id] = f; }, show, toast, mk, ask, slider, sw, draw, song, cssUrl, getBytes, level, useTheme, themes: () => [...saved(), ...C.PRESETS], undo: doUndo, startPick, isOpen: () => open, picking: () => pick, acNow };
  apply(null); schedule();
})();
