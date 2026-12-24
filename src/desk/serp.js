// The Serpantinum design: everything the stylesheet cannot do by itself.
// Colours from the desktop, the morphing page shapes, the flowing seek bar, the disc, waiting shapes, click feedback and the start-up.
// serp.css has the look, shapes.js the maths. All of it sleeps while the Classic design is on or the window is hidden.
(function () {
  if (process.platform === 'android' || !window.Studio) return;
  const fs = require('fs'), path = require('path'), home = require('os').homedir(), { ipcRenderer } = require('electron');
  const SH = require('./desk/shapes.js'), St = window.Studio, C = St.C, mk = St.mk, root = document.documentElement, $id = i => document.getElementById(i);
  const on = () => St.S.skin !== 'classic', still = matchMedia('(prefers-reduced-motion: reduce)');
  const moving = () => on() && !document.hidden && !still.matches && !document.body.classList.contains('noanim');
  const zoom = () => parseFloat(getComputedStyle(root).zoom) || 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- the stylesheet ----------
  const read = f => { try { return fs.readFileSync(path.join(__dirname, 'desk', f), 'utf8'); } catch (e) { console.error(e); return ''; } };
  const look = C.important(read('serp.css')) + '\n' + read('shapes.css'), sheet = mk('style'), pal = mk('style'); sheet.id = 'spcss'; pal.id = 'sppal'; sheet.textContent = look; document.head.append(pal, sheet);
  let palNow = '';
  function keep() { // kept for the next start, so the first thing on screen already has the right look (see stboot in index.html)
    if (on()) { localStorage.setItem('sovrnSerpCss', palNow + '\n' + look); localStorage.setItem('sovrnIntro', St.S.intro && !document.body.classList.contains('noanim') ? '1' : '0'); } else { localStorage.removeItem('sovrnSerpCss'); localStorage.removeItem('sovrnIntro'); }
  }

  // ---------- colours, corners, letters and see-through strength of the desktop ----------
  const STATE = path.join(home, '.local', 'state'), SRC = [path.join(STATE, 'monolith-themes', 'scheme.json'), path.join(STATE, 'serpantinum', 'qs_colors.json'), path.join(home, '.config', 'serpantinum', 'settings.json')];
  const json = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) || {}; } catch (e) { return {}; } };
  const OWN = { ac: '87d6bc', sf: '090f0d', cr: '0f1512', fg: 'dee4e0', s0: '1b211e', s1: '252b29', s2: '303633', sub: 'bfc9c3', sub2: '89938e', red: 'ffb4ab', teal: 'b2ccc2', peach: 'a8cbe2' };
  let accent = '';
  function palette() {
    const a = process.platform === 'linux' ? json(SRC[0]).colours || {} : {}, b = process.platform === 'linux' ? json(SRC[1]) : {}, t = process.platform === 'linux' ? json(SRC[2]).theme || {} : {};
    const pick = (k, ...v) => { const h = v.map(x => String(x || '').replace('#', '')).find(x => /^[0-9a-f]{6}$/i.test(x)); return C.rgb('#' + (h || OWN[k])); };
    const p = { ac: pick('ac', a.primary, b.mauve, accent), sf: pick('sf', a.surfaceContainerLowest, a.surface, b.base), cr: pick('cr', a.surface, b.crust), fg: pick('fg', a.onSurface, b.text), s0: pick('s0', a.surfaceContainer, b.surface0), s1: pick('s1', a.surfaceContainerHigh, b.surface1), s2: pick('s2', a.surfaceContainerHighest, b.surface2), sub: pick('sub', a.onSurfaceVariant, b.subtext0), sub2: pick('sub2', a.outline, b.subtext1), red: pick('red', a.error, b.red), teal: pick('teal', a.secondary, b.teal), peach: pick('peach', a.tertiary, b.peach) };
    const con = (x, y) => { const [m, n] = [C.lum(x), C.lum(y)].sort((q, w) => w - q); return (m + .05) / (n + .05); };
    const ink = con(p.cr, p.ac) >= 4.5 ? p.cr : con([255, 255, 255], p.ac) > con([8, 10, 12], p.ac) ? [255, 255, 255] : [8, 10, 12];
    const font = /^[\w .-]{1,60}$/.test(t.fontFamily || '') ? '"' + t.fontFamily + '",' : '', num = (v, d, x, y) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, x, y) : d;
    const v = { '--q-ac': p.ac.join(','), '--q-sf': p.sf.join(','), '--q-fg': p.fg.join(','), '--on': C.hex(ink), '--eo': num(t.elementOpacity, 60, 0, 100) / 100, '--q-wo': clamp(num(t.elementOpacity, 60, 0, 100) / 100 + .18, .35, 1), '--r': num(t.borderRadius, 10, 0, 40) + 'px', '--ff': font + 'system-ui,sans-serif' };
    for (const k of ['s0', 's1', 's2', 'sub', 'sub2', 'red', 'teal', 'peach']) v['--' + k] = C.hex(p[k]);
    const s = 'html.serp{' + Object.entries(v).map(([k, x]) => k + ':' + x).join(';') + '}'; if (s !== palNow) { palNow = s; pal.textContent = s; keep(); tint(); }
  }
  if (process.platform === 'linux') SRC.forEach(p => fs.watchFile(p, { interval: 3000 }, () => setTimeout(palette, 150)));
  else { const ask = () => ipcRenderer.invoke('theme').then(c => { if (c && c.accent && c.accent !== accent) { const q = C.rgb('#' + c.accent.replace('#', '')), m = Math.max(...q) || 1; accent = C.hex(m < 190 ? q.map(v => v * 190 / m) : q).slice(1); palette(); } }).catch(() => {}); ask(); setInterval(ask, 15000); }
  let AC = [135, 214, 188], TR = '#303633';
  function tint() { AC = St.acNow(); if (AC.some(v => !Number.isFinite(v))) AC = [135, 214, 188]; const c = document.querySelector('canvas.spwave'); if (c) TR = getComputedStyle(c).color; }

  // ---------- one clock for everything that is drawn ----------
  const jobs = []; let raf = 0, last = 0;
  /** draw(seconds since the last picture, time) returns true while it wants to go on. */
  const job = draw => { jobs.push(draw); };
  function tick(now) { raf = 0; if (document.hidden || !on()) return; if (now - last < 15) { raf = requestAnimationFrame(tick); return; } const dt = Math.min(.1, (now - last) / 1000); last = now; let more = false; for (const j of jobs) { try { more = j(dt, now) || more; } catch (e) { console.error(e); } } if (more) raf = requestAnimationFrame(tick); }
  const wake = () => { if (!raf && on()) raf = requestAnimationFrame(tick); };
  ['play', 'pause', 'seeked', 'timeupdate', 'loadedmetadata'].forEach(n => au.addEventListener(n, wake)); addEventListener('resize', wake); document.addEventListener('visibilitychange', wake); setInterval(() => { if (on()) { tint(); wake(); } }, 1500);
  /** Fits a canvas to its box at the sharpness of the screen. False while the box is not on screen. */
  function fit(c) { const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return false; const k = c._k = Math.min(3, (devicePixelRatio || 1) * (c._z || (c._z = zoom()))), W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c._x || (c._x = c.getContext('2d')); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); c.W = w; c.H = h; return x; }
  St.on(() => { jobs.forEach(j => { if (j.c) j.c._z = 0; }); });

  // ---------- the music: loudness in bands, bass and kicks ----------
  const BN = 30, band = new Float32Array(BN); let fd = null, bass = 0, slow = 0, kick = 0, heard = 0;
  job(dt => {
    const a = window._an, live = a && !au.paused; if (live) { if (!fd || fd.length !== a.frequencyBinCount) fd = new Uint8Array(a.frequencyBinCount); a.getByteFrequencyData(fd); }
    for (let i = 0; i < BN; i++) { let v = 0; if (live) { const lo = Math.floor(Math.pow(i / BN, 1.7) * fd.length * .62), hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / BN, 1.7) * fd.length * .62)); for (let k = lo; k < hi; k++) v += fd[k]; v = v / (hi - lo) / 255; v = Math.max(0, v - .12) * (1 + i / BN * .7); } band[i] += (v - band[i]) * Math.min(1, dt * (v > band[i] ? 22 : 7)); }
    const b = (band[0] + band[1] + band[2]) / 3; bass += (b - bass) * Math.min(1, dt * 18); slow += (b - slow) * Math.min(1, dt * 2.2); const k = clamp((b - slow) * 4, 0, 1); kick = k > kick ? k : kick * Math.pow(.02, dt); heard = Math.max(bass, kick);
    return false;
  });

  // ---------- flowing seek bars ----------
  const TAU = Math.PI * 2, ease5 = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
  function flow(bar, fill, drag) {
    if (!bar || !fill || bar._flow) return; bar._flow = 1; const c = mk('canvas', 'spwave'); c.setAttribute('aria-hidden', 'true'); bar.appendChild(c); let at = 0, amp = 0, t = 0, hot = 0, over = false;
    bar.addEventListener('pointerenter', () => { over = true; wake(); }); bar.addEventListener('pointerleave', () => { over = false; wake(); }); bar.addEventListener('pointerdown', wake); bar.addEventListener('pointermove', wake);
    const draw = dt => {
      if (St.S.pg !== 'flow' || !bar.offsetParent) return false; const x = fit(c); if (!x) return false;
      const held = drag && drag(), want = clamp(parseFloat(held || fill.style.width) || 0, 0, 100) / 100, far = Math.abs(want - at); at += (want - at) * Math.min(1, dt * (held ? 40 : far > .02 ? 14 : 6)); if (Math.abs(want - at) < 2e-4) at = want;
      // With animations switched off in the system the wave keeps its shape and stands still.
      const calm = still.matches && !document.body.classList.contains('noanim'), go = !au.paused && (calm || moving()) ? 1 : 0; amp = calm ? go : amp + clamp(go - amp, -dt / .6, dt / .6); hot += ((over || held ? 1 : 0) - hot) * Math.min(1, dt * 16); if (!calm) t += dt / 3 * TAU * St.S.flV / 100;
      const { flH, flL, flV, pgH } = St.S, W = c.W, y = c.H - 9, e = pgH / 2, hr = Math.min(8.9, e + 3 + hot * 1.8), px = clamp(at * W, hr, W - hr), L = W / 3 * flL / 100, A = Math.min(12 * flH / 100, y - 2) * (amp * amp * (3 - 2 * amp)) * (1 + (calm ? 0 : heard * .25)), swell = .8 + .2 * Math.sin(t * .5), col = AC.join(',');
      x.lineCap = 'round'; x.lineWidth = pgH; if (px + hr < W - e) { x.strokeStyle = TR; x.beginPath(); x.moveTo(px, y); x.lineTo(W - e, y); x.stroke(); }
      if (A > .3 && px > 14) {
        const tp = Math.min(46, px * .45), g = x.createLinearGradient(0, y - A, 0, y); g.addColorStop(0, 'rgba(' + col + ',.55)'); g.addColorStop(1, 'rgba(' + col + ',1)'); x.fillStyle = g;
        for (const [al, len, sp, ph, k] of [[.65, L * 1.75, 1, 0, 1], [.71, L * 1.05, 2.2, Math.PI, .82]]) { x.globalAlpha = al; x.beginPath(); x.moveTo(e, y); for (let q = e; q <= px; q += 2) { const h = .5 * (1 + Math.sin(q / len * TAU - t * sp + ph)) * swell * k * ease5((q - 2) / tp) * ease5((px - q) / tp); x.lineTo(q, y - h * A); } x.lineTo(px, y); x.closePath(); x.fill(); }
        x.globalAlpha = 1;
      }
      x.strokeStyle = 'rgb(' + col + ')'; x.beginPath(); x.moveTo(Math.min(e, px), y); x.lineTo(px, y); x.stroke(); x.fillStyle = 'rgb(' + AC.map(v => Math.round(v + (255 - v) * .18)).join(',') + ')'; x.beginPath(); x.arc(px, y, hr, 0, TAU); x.fill();
      return go && flV > 0 && !calm || amp > 0 && amp < 1 || !go && amp > 0 || at !== want || hot > .01 && hot < .99;
    }; draw.c = c; job(draw); new MutationObserver(wake).observe(fill, { attributes: true, attributeFilter: ['style'] });
  }

  // ---------- the disc ----------
  /** A turning cover inside a ring that moves with the music. */
  function disc(box, face) {
    const glow = mk('i', 'spglow'), c = mk('canvas', 'spring2'); box.prepend(glow, c); let s = .9, v = 0, turn = 0, lift = 0; const N = 60, rs = new Float32Array(N);
    const draw = dt => {
      if (!box.offsetParent) return false; const x = fit(c); if (!x) return false; const go = !au.paused && moving(), pop = St.S.dPop / 100, ring = St.S.dRing / 100, sides = St.S.dSide, want = au.paused ? .9 : 1 + (bass * .03 + kick * .05) * pop;
      for (let q = dt; q > 0; q -= .016) { const h = Math.min(.016, q) / .016; v += (5.2 * (want - s) - .35 * v) / .75 * h; v *= Math.pow(.86, h); s += v * .016 * h; } if (!moving()) { s = want; v = 0; }
      face.style.scale = s.toFixed(4); glow.style.opacity = (au.paused ? .12 : .32 + kick * .35).toFixed(3); lift += ((go ? 1 : 0) - lift) * Math.min(1, dt * 3); turn += dt * .12;
      const R = Math.min(c.W, c.H) / 2, r0 = R * (.72 * s + .015), col = AC.join(','); for (let i = 0; i < N; i++) { const q = i * sides / N % 1, w = band[Math.floor(Math.min(q, 1 - q) * 44)]; /* equal sides, bass in the corners */ rs[i] += (w - rs[i]) * .5; }
      for (const [al, off, dir, k] of [[.16 + .1 * lift, .5, -1, 1], [.24 + .26 * lift, 0, 1, .72]]) {
        x.fillStyle = 'rgba(' + col + ',' + al + ')'; x.beginPath(); const pt = i => { const j = (i + N) % N, h = rs[(j + N - 1) % N] * .25 + rs[j] * .5 + rs[(j + 1) % N] * .25, a = (j / N + off) * TAU * dir + turn * dir - Math.PI / 2, r = Math.min(R - .5, r0 + R * (.035 + h * .24 * k) * lift * ring); return [R + Math.cos(a) * r, R + Math.sin(a) * r]; };
        let [ax, ay] = pt(0), [bx, by] = pt(1); x.moveTo((ax + bx) / 2, (ay + by) / 2); for (let i = 1; i <= N; i++) { const [px, py] = pt(i), [qx, qy] = pt(i + 1); x.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2); } x.closePath(); x.fill();
      }
      return go || lift > .01 || Math.abs(want - s) > .001 || Math.abs(v) > .01;
    }; draw.c = c; job(draw);
  }

  // Home: the disc with the song's name next to it, and a quiet wave behind both
  const hp = $id('homepg'), hv = $id('hv'), hero = mk('div'); hero.id = 'sphero';
  const back = mk('canvas', 'w'), dbox = mk('div', 'spdisc'), face = mk('div', 'in', '♫'), names = mk('div', 'n'), nt = mk('b'), na = mk('span'), pills = mk('div', 'p'); names.append(nt, na, pills); dbox.append(face); hero.append(back, dbox, names);
  if (hp && hv) { hv.after(hero); disc(dbox, face); face.onclick = () => { if (St.song()) $id('pp').click(); }; face.title = 'Play or pause'; }
  [['Lyrics', () => window.lyricsView && window.lyricsView()], ['Queue', () => $id('qbtn') && $id('qbtn').click()], ['Equalizer', () => $id('eqbtn') && $id('eqbtn').click()], ['Video', () => $id('vbtn') && $id('vbtn').click()]].forEach(([n, f]) => { const b = mk('button', '', n); b.onclick = e => { e.stopPropagation(); f(); }; pills.appendChild(b); });
  /** Letters that come up one after the other. */
  function letters(el, t) { if (el._t === t) return; el._t = t; el.textContent = ''; el.setAttribute('aria-label', t); if (!moving() || t.length > 80) { el.textContent = t; return; } t.split(/(\s+)/).forEach(w => { if (!w.trim()) return el.append(w); const s = mk('i', 'lw'); [...w].forEach(ch => { const i = mk('i', 'lt', ch); i.style.animationDelay = Math.min(700, (el._n = (el._n || 0) + 1) * 16) + 'ms'; s.appendChild(i); }); el.appendChild(s); }); el._n = 0; }
  function heroSong() { const x = St.song(); letters(nt, x ? x.title || 'Song' : 'Nothing playing'); na.textContent = x ? (x.artist ? 'by ' + x.artist : '') : 'Pick a song below to start.'; const u = x && x.thumb ? St.cssUrl(x.thumb) : 'none'; if (face._u !== u) { face._u = u; face.style.backgroundImage = u; face.textContent = u === 'none' ? '♫' : ''; } pills.style.display = x ? '' : 'none'; }
  const waves = (dt, now) => {
    if (St.S.vis !== 99 || !hero.offsetParent) return false; const x = fit(back); if (!x) return false; const W = back.W, H = back.H, n = 24;
    x.fillStyle = 'rgb(' + AC.join(',') + ')'; for (const [k, al, ph] of [[1, .55, 0], [.7, 1, 2.1]]) { x.globalAlpha = al; x.beginPath(); x.moveTo(0, H); let px = 0, py = 0; for (let i = 0; i <= n; i++) { const b = band[Math.min(BN - 1, Math.round(Math.abs(i / n - .5) * 2 * (BN - 6)))], X = i / n * W, Y = H - 8 - (b * H * .8 + 10 * (1 + Math.sin(now / 900 + i * .7 + ph))) * k; if (!i) x.lineTo(X, Y); else x.quadraticCurveTo(px, py, (px + X) / 2, (py + Y) / 2); px = X; py = Y; } x.lineTo(W, py); x.lineTo(W, H); x.closePath(); x.fill(); } x.globalAlpha = 1;
    return !au.paused && moving();
  }; waves.c = back; job(waves);

  // Lyrics page: the same disc around the big cover
  const lart = $id('lvart'); if (lart) { const w = mk('div', 'spdisc big'); lart.before(w); w.appendChild(lart); disc(w, lart); }

  // ---------- player bar ----------
  const left = $id('left'); if (left) { const amb = mk('div', 'spamb'), ring = mk('div'); ring.id = 'spring'; amb.appendChild(mk('i')); ring.appendChild(mk('i')); left.prepend(amb, ring); }
  flow($id('bar'), $id('fill'), () => document.body.classList.contains('bdragging') && $id('bdrag') ? $id('bdrag').style.width : ''); flow($id('lvbar'), $id('lvfill')); flow($id('vsk'), $id('vfil'));
  for (const i of ['v', 'vvol', 'eqspr']) { const e = $id(i); if (!e) continue; const f = () => { const a = +e.min || 0, z = +e.max || 1, p = (e.value - a) / (z - a) * 100 + '%'; if (e._p !== p) { e._p = p; e.style.setProperty('--p', p); } }; e.addEventListener('input', f); f(); setInterval(f, 400); }

  // ---------- page shapes on the side buttons ----------
  const side = $id('side'), any = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), put = (b, n, own) => { let v = n; if (v === b._sh) { if (own) return; v = n < 4 ? (n + 1) % 4 : n < 8 ? 4 + (n - 3) % 4 : 8 + (n - 7) % 4; } b._sh = v; morph(b._ns, v); };
  // Shapes turn into each other here and not with a CSS transition: 60 pictures a second are enough, a fast screen would draw 200.
  const going = new Set(), nums = t => t.match(/[\d.]+(?=%)/g).map(Number), SPR = SH.spring(4.4, .56, 1, 480), LONG = 950;
  const rest = a => { const v = St.S.shV; return v ? (a ? 2800 : any(4600, 8800)) * 100 / v : 9e9; }, face1 = () => St.S.shAct === 'mix' ? any(8, 11) : +St.S.shAct;
  function morph(e, v) { const to = nums(SH.shape(v)); if (!e._at || !moving()) { going.delete(e); e._at = to; e.style.clipPath = SH.shape(v); return; } e._from = e._at; e._to = to; e._t = 0; going.add(e); wake(); }
  job(dt => { for (const e of going) { e._t += dt * 1000 / LONG; const u = moving() ? Math.min(1, e._t) : 1, q = u * (SPR.length - 1), i = Math.floor(q), k = u >= 1 ? 1 : SPR[i] + (SPR[Math.min(SPR.length - 1, i + 1)] - SPR[i]) * (q - i); e._at = e._from.map((a, n) => a + (e._to[n] - a) * k); let p = ''; for (let n = 0; n < e._at.length; n += 2) p += (n ? ',' : '') + e._at[n].toFixed(2) + '% ' + e._at[n + 1].toFixed(2) + '%'; e.style.clipPath = 'polygon(' + p + ')'; if (u >= 1) going.delete(e); } return going.size > 0; });
  function shapes() {
    if (!side) return; const now = performance.now();
    side.querySelectorAll('button').forEach(b => {
      if (!b._ns) { b._ns = mk('i', 'nsh'); b._ns.setAttribute('aria-hidden', 'true'); b.prepend(b._ns); b._sh = -1; b._was = false; b._next = 0; b.addEventListener('pointerenter', () => { if (moving() && St.S.shape && !b.classList.contains('act')) { put(b, any(4, 7)); b._next = performance.now() + 60000; } }); b.addEventListener('pointerleave', () => { b._next = 0; shapes(); }); }
      if (!on()) return; if (!St.S.shape) { going.delete(b._ns); b._ns._at = null; b._ns.style.clipPath = ''; b._sh = -1; return; }
      const act = b.classList.contains('act'); if (act !== b._was || b._sh < 0) { b._was = act; if (act && St.S.shAct !== 'mix') put(b, face1(), true); else put(b, act ? 10 : any(0, 3)); b._next = now + rest(act); return; }
      if (act && St.S.shAct !== 'mix') return put(b, face1(), true); if (now < b._next || !moving()) return; if (act) put(b, any(8, 11)); else if (Math.random() < .55 || b._sh > 3) put(b, any(0, 3)); b._next = now + rest(act);
    });
  }
  if (side) { new MutationObserver(L => { if (L.some(m => m.type === 'childList' ? [...m.addedNodes].some(n => n.tagName === 'BUTTON') : m.target.tagName === 'BUTTON' && m.target._was !== m.target.classList.contains('act'))) shapes(); }).observe(side, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); setInterval(shapes, 700); }

  // ---------- pages come up when you go to them ----------
  const COME = { rise: { translate: '0 18px', scale: '.975' }, slide: { translate: '46px 0', scale: '1' }, zoom: { translate: '0 0', scale: '.9' }, fade: { translate: '0 0', scale: '1' } }, page = () => { const h = hp && hp.offsetParent !== null || hp && getComputedStyle(hp).display !== 'none'; return h ? hp : $id('right'); };
  let place = 'home'; const here = () => { const a = side && side.querySelector('button.act'); return (a ? a.id : '') + (document.body.classList.contains('qview') ? 'q' : ''); };
  function came() { const n = here(); if (n === place) return; place = n; const from = COME[St.S.pgAn]; if (!moving() || !from) return; requestAnimationFrame(() => { const p = page(); if (p) p.animate([Object.assign({ opacity: 0 }, from), { opacity: 1, translate: '0 0', scale: '1' }], { duration: 360, easing: 'cubic-bezier(.33,1,.68,1)' }); }); }
  if (side) new MutationObserver(came).observe(side, { subtree: true, attributes: true, attributeFilter: ['class'] }); new MutationObserver(came).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const stb = document.querySelector('#st .stb'), sth = document.querySelector('#st .sttop .sth'); if (sth) { let was = ''; new MutationObserver(() => { const t = sth.textContent; if (t !== was) { was = t; if (moving()) stb.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.33,1,.68,1)' }); } }).observe(sth, { childList: true }); }

  // ---------- waiting: every "Loading..." gets the turning shape ----------
  const WAIT = /^(Loading|Searching|Looking for|Reading \d|Checking|Buffering|Downloading|Installing)/;
  function waits(box, find, small) { if (!box || box._wt) return; box._wt = 1; const f = () => { const e = find ? box.querySelector(find) : box; if (!e) return; const y = on() && !e.childElementCount && WAIT.test(e.textContent); if (e.classList.contains('spwait') !== y) { e.classList.toggle('spwait', y); e.classList.toggle('sps', y && !!small); } }; new MutationObserver(f).observe(box, { childList: true, characterData: true, subtree: !!find }); f(); }
  waits($id('res')); waits($id('lin'), '#nolyr'); const vst = $id('vstat'); if (vst) { const f = () => vst.classList.toggle('spb', on() && WAIT.test(vst.textContent)); new MutationObserver(f).observe(vst, { childList: true, characterData: true, subtree: true }); f(); }
  const late = () => { waits($id('updst'), '', true); document.querySelectorAll('.loc-n').forEach(e => waits(e, '', true)); }; setInterval(late, 1000); new MutationObserver(late).observe($id('res') || document.body, { childList: true });
  let slowT = 0; const busy = y => { clearTimeout(slowT); if (!y) return root.classList.remove('spload'); slowT = setTimeout(() => { if (!au.paused && on()) root.classList.add('spload'); slowT = setTimeout(() => root.classList.remove('spload'), 30000); }, 160); };
  ['loadstart', 'waiting'].forEach(n => au.addEventListener(n, () => busy(true))); ['playing', 'pause', 'error', 'ended'].forEach(n => au.addEventListener(n, () => busy(false))); au.addEventListener('timeupdate', () => { if (!au.paused && au.readyState > 2 && root.classList.contains('spload')) busy(false); });
  St.onSong(() => { busy(true); heroSong(); wake(); }); heroSong(); setInterval(heroSong, 1000);

  // ---------- clicks: a flash over the button and a small jump of its icon ----------
  const flash = mk('div'); flash.id = 'spflash'; document.body.appendChild(flash);
  document.addEventListener('click', e => {
    if (!moving() || !e.target.closest || St.picking()) return; const b = e.target.closest('button,.ci,.si,.chip,.xc,.hc,.pl2-tile,.row,.pd-r,.qx,.qr,.kx'); if (!b || b.closest('#side') || b.disabled) return; const r = b.getBoundingClientRect(); if (!r.width || r.width > innerWidth * .98) return;
    const z = zoom(), big = r.height > 60 || r.width > 420; if (St.S.flash) flash.style.cssText = 'left:' + r.left / z + 'px;top:' + r.top / z + 'px;width:' + r.width / z + 'px;height:' + r.height / z + 'px;border-radius:' + getComputedStyle(b).borderRadius + ';corner-shape:' + St.S.cs, flash.animate([{ opacity: big ? .07 : .22 }, { opacity: 0 }], { duration: 400, easing: 'cubic-bezier(.16,1,.3,1)' });
    const s = St.S.pop && b.matches('button') && b.querySelector(':scope>svg'); if (s) s.animate([{ scale: 1 }, { scale: 1.16, offset: .22, easing: 'cubic-bezier(.22,1,.36,1)' }, { scale: 1 }], { duration: 510 });
  }, true);

  // ---------- hold to delete ----------
  let hold = null; const HOLD = 800, done = b => { b._ok = true; b.click(); b._ok = false; };
  document.addEventListener('pointerdown', e => { const b = e.button === 0 && e.target.closest && e.target.closest('.pl2-ft .dng'); if (!b || !St.S.hold || !on()) return; b.classList.add('sphold'); const a = b.animate([{ '--h': '0%' }, { '--h': '100%' }], { duration: HOLD, easing: 'linear', fill: 'forwards' }); hold = { b, a, t: setTimeout(() => { hold = null; done(b); }, HOLD) }; }, true);
  const drop = () => { if (!hold) return; const { b, a, t } = hold; hold = null; clearTimeout(t); a.reverse(); a.onfinish = () => a.cancel(); b.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '-3px' }, { translate: '0' }], { duration: 260 }); if (!b._say) b._say = b.textContent; b.textContent = 'Hold to ' + b._say.toLowerCase(); }; ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, drop, true)); document.addEventListener('pointerout', e => { if (hold && e.target === hold.b) drop(); }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.pl2-ft .dng'); if (b && St.S.hold && on() && !b._ok && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // Enter and Space still work at once: e.detail is 0 for them

  // ---------- start-up: the shape turns, then the cover runs off like water ----------
  function intro() {
    root.classList.remove('spintro'); if (!St.S.intro || !moving()) return; const o = mk('div'); o.id = 'spin'; o.appendChild(mk('i', 'spl')); document.body.appendChild(o);
    const N = 26, edge = p => { const pts = ['0% -2%', '100% -2%']; for (let i = N; i >= 0; i--) { const x = i / N; pts.push((x * 100).toFixed(1) + '% ' + (106 - p * 122 + Math.sin(x * 7.5 + p * 7) * 6 * Math.sin(Math.PI * clamp(p, 0, 1)) + Math.sin(x * 14 - p * 9) * 2.6 * Math.sin(Math.PI * clamp(p, 0, 1))).toFixed(2) + '%'); } return 'polygon(' + pts.join(',') + ')'; }, K = []; for (let i = 0; i <= 18; i++) K.push({ clipPath: edge(i / 18) });
    const opt = { duration: 620, delay: 820, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' }, a = o.animate(K, opt); o.firstChild.animate([{ scale: .3, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.34,1.4,.64,1)' }); o.firstChild.animate([{ translate: '0 0' }, { translate: '0 -34vh' }], { duration: 620, delay: 780, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'both' });
    a.onfinish = () => o.remove(); setTimeout(() => o.remove(), 2600);
  }

  // ---------- following the settings ----------
  function sync(_, ks) { const s = St.S; if (ks && (ks.has('shV') || ks.has('shAct')) && side) side.querySelectorAll('button').forEach(b => { b._next = 0; }); root.classList.toggle('spflow', on() && s.pg === 'flow'); root.classList.toggle('spdots', on() && !s.shape); hero.classList.toggle('on', s.vis === 99 && s.vOn); if (on()) root.classList.toggle('sprow', s.side === 'top'); tint(); keep(); shapes(); jobs.forEach(j => { if (j.c) j.c._z = 0; }); wake(); }
  St.on(sync); // a cover that cannot be loaded gets a note instead of the broken-picture sign
  const NOTE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><path d="M18 28.500V15l11-2v13.500M18 28.500a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM29 26.500a3 3 0 1 1-6 0a3 3 0 0 1 6 0z" fill="none" stroke="#8a938e" stroke-width="2" stroke-linejoin="round"/></svg>');
  document.addEventListener('error', e => { const i = e.target; if (i && i.tagName === 'IMG' && i.src !== NOTE && i.closest('.row,.pd-r,.qr,.qx,.kx,.rk,.pl2-cv,.hc')) i.src = NOTE; }, true);
  palette(); sync(); intro();
  window.Serp = { wake, intro, busy, palette, flow };
})();
