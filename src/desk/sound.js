// Sound settings: crossfade, fades, loudness, reverb, stereo and 8D. Added after the equalizer, and only while something is switched on.
(function () {
  if (!window.Studio) return;
  const St = window.Studio, S = () => St.S; let N = null;
  const fxOn = s => s.boost !== 100 || s.level || s.night || s.rev > 0 || s.widen !== 100 || s.bal !== 0 || s.spin8 > 0;

  function build(c) {
    const g = v => { const x = c.createGain(); x.gain.value = v; return x; }, comp = (t, k, r, a, l) => { const x = c.createDynamicsCompressor(); x.threshold.value = t; x.knee.value = k; x.ratio.value = r; x.attack.value = a; x.release.value = l; return x; };
    const n = { in: g(1), shelf: c.createBiquadFilter(), comp: comp(0, 0, 1, .01, .3), split: c.createChannelSplitter(2), ll: g(1), lr: g(0), rl: g(0), rr: g(1), merge: c.createChannelMerger(2), pan: c.createStereoPanner(), lfo: c.createOscillator(), lfoG: g(0), dry: g(1), wet: g(0), conv: c.createConvolver(), boost: g(1), limit: comp(-2, 2, 20, .002, .12), out: g(1) };
    n.in.channelCount = 2; n.in.channelCountMode = 'explicit'; n.shelf.type = 'lowshelf'; n.shelf.frequency.value = 140; n.lfo.frequency.value = .11; n.lfo.start();
    n.in.connect(n.shelf).connect(n.comp).connect(n.split); n.split.connect(n.ll, 0); n.split.connect(n.lr, 0); n.split.connect(n.rl, 1); n.split.connect(n.rr, 1); n.ll.connect(n.merge, 0, 0); n.rl.connect(n.merge, 0, 0); n.lr.connect(n.merge, 0, 1); n.rr.connect(n.merge, 0, 1);
    n.merge.connect(n.pan); n.lfo.connect(n.lfoG).connect(n.pan.pan); n.pan.connect(n.dry).connect(n.boost); n.pan.connect(n.conv).connect(n.wet).connect(n.boost); n.boost.connect(n.limit).connect(n.out);
    return n;
  }
  function room(c, size) { // a made-up room: noise that dies away
    const sec = size / 10, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
    for (let h = 0; h < 2; h++) { const d = b.getChannelData(h); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (1 - t * .75); d[i] = lp * Math.pow(1 - t, 2.6); } }
    return b;
  }
  let on = false, size = 0;
  function apply() {
    const c = window._vctx, an = window._an, s = S(); if (!c || !an) return; const want = fxOn(s);
    if (want !== on) { if (want && !N) N = build(c); an.disconnect(); if (want) { an.connect(N.in); N.out.connect(c.destination); } else { N.out.disconnect(); an.connect(c.destination); } on = want; }
    if (!on) return;
    const to = (p, v) => p.setTargetAtTime(v, c.currentTime, .04), w = s.widen / 100, a = (1 + w) / 2, b = (1 - w) / 2;
    to(N.shelf.gain, s.night ? -7 : 0); const k = s.night ? [-34, 18, 6] : s.level ? [-26, 20, 3.5] : [0, 0, 1]; to(N.comp.threshold, k[0]); to(N.comp.knee, k[1]); to(N.comp.ratio, k[2]);
    to(N.ll.gain, a); to(N.rr.gain, a); to(N.lr.gain, b); to(N.rl.gain, b); to(N.pan.pan, s.bal / 100); to(N.lfoG.gain, s.spin8 / 100 * (1 - Math.abs(s.bal) / 100));
    if (s.rev && size !== s.revL) { size = s.revL; N.conv.buffer = room(c, size); } to(N.wet.gain, s.rev / 100 * 1.4); to(N.dry.gain, 1 - s.rev / 220); to(N.boost.gain, s.boost / 100);
  }
  St.on(apply); au.addEventListener('loadstart', () => setTimeout(apply, 0));
  const pitch = () => { const k = !!S().pitch; au.preservesPitch = k; const v = document.getElementById('vv'); if (v) v.preservesPitch = k; }; ['play', 'loadedmetadata'].forEach(e => au.addEventListener(e, pitch)); St.on((s, ks) => { if (!ks || ks.has('pitch')) pitch(); });

  // ---------- crossfade ----------
  // The page has one player, `au`. For a blend a second one, the tail, takes over the old song at the same spot and at full volume. `au` then
  // opens the next song, and only once that really sounds do the two trade places. A slow source therefore never leaves a gap.
  const LEAD = .9, own = n => Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, n), SRC = own('src'), CT = own('currentTime'), DU = own('duration');
  // A hidden window gets its timers only once a second. A worker keeps exact time there too.
  const due = new Map(); let clock = null, dn = 0; try { clock = new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[1]),e.data[0])']))); clock.onmessage = e => { const f = due.get(e.data); due.delete(e.data); if (f) f(); }; clock.onerror = () => { clock = null; due.forEach(f => f()); due.clear(); }; } catch (e) { clock = null; }
  const nap = ms => new Promise(r => { if (!clock) return setTimeout(r, ms); due.set(++dn, r); clock.postMessage([ms, dn]); });
  let T = null, P = null, W = null, M = null, was = null, how = '', took = false, busy = false, soon = false, run = 0; // T: tail that sounds, P: tail kept ready for the end of the song, W: new song waiting for its tail, M: a fade waiting for the new song to sound
  const main = () => window._fade && window._fade.gain, rate = () => au.playbackRate || 1, here = () => ({ src: SRC.get.call(au), off, direct, base, dur }), pos = c => c.off + CT.get.call(au), total = c => { const d = DU.get.call(au); return c.direct && isFinite(d) ? d : c.dur; }, left = c => (total(c) - pos(c)) / rate(); // `here` is the song that sounds, the page may already talk about the next one
  const cut = p => { const v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, window._vctx.currentTime); return v; };
  const ramp = (p, v, sec) => { cut(p); p.linearRampToValueAtTime(v, window._vctx.currentTime + sec); };
  const bend = (p, up, sec) => { const v = p.value; p.cancelScheduledValues(0); p.setValueCurveAtTime(Float32Array.from({ length: 65 }, (_, i) => up ? v + (1 - v) * Math.sin(i / 64 * Math.PI / 2) : v * Math.cos(i / 64 * Math.PI / 2)), window._vctx.currentTime, sec); }; // equal loudness all the way
  function full() { const g = main(); if (g) { g.cancelScheduledValues(0); g.value = 1; } }
  function end(t, sec) { if (!t || t.gone) return; t.gone = true; try { ramp(t.g.gain, 0, sec || .06); } catch (e) {} setTimeout(() => { try { t.el.pause(); t.node.disconnect(); t.g.disconnect(); t.el.removeAttribute('src'); t.el.load(); } catch (e) {} }, (sec || .06) * 1000 + 80); }
  /** A silent second player for song s, standing at that second. */
  function deck(at, s) {
    const c = window._vctx, el = new Audio(), g = c.createGain(); el.crossOrigin = 'anonymous'; el.preload = 'auto'; g.gain.value = 0; const node = c.createMediaElementSource(el); node.connect(g); g.connect(window._eqF[0]);
    const t = { el, g, node, s, of: s.src, at: s.direct ? at : Math.floor(at), seekable: s.direct, live: true, top: 1 }; el.onerror = () => { t.bad = true; if (T === t) T = null; end(t); };
    if (s.direct) { el.onloadedmetadata = () => { const z = el.seekable; if (z.length && z.end(z.length - 1) > t.at - .5) el.currentTime = t.at; else { el.onloadedmetadata = null; t.seekable = false; t.at = Math.floor(t.at); el.src = s.base + '&t=' + t.at; } }; el.src = t.of; } else el.src = s.base + '&t=' + t.at; // streams that cannot jump start at the right second instead
    return t;
  }
  const like = t => { const e = t.el; e.preservesPitch = au.preservesPitch; e.volume = au.volume; e.muted = au.muted; e.playbackRate = au.playbackRate; };
  const once = (el, n, ms) => new Promise(r => { const f = () => { el.removeEventListener(n, f); clearTimeout(k); r(true); }, k = setTimeout(() => { el.removeEventListener(n, f); r(false); }, ms); el.addEventListener(n, f); });
  /** Lets the tail play in step with the main player. False if it is not ready in time. */
  async function join(t, limit) {
    const t0 = performance.now(), over = () => t.bad || t.gone || performance.now() - t0 > limit; like(t);
    for (let lead = .22; ; lead = Math.min(1.2, lead * 2.5)) {
      while (t.el.readyState < 1 && !over()) await Promise.race([once(t.el, 'loadedmetadata', 120), nap(120)]);
      if (over()) return false;
      if (t.seekable && (pos(t.s) > t.at - .05 || pos(t.s) < t.at - 1.5)) { t.at = pos(t.s) + lead * rate(); t.el.currentTime = t.at; }
      while ((t.el.readyState < 3 || t.el.seeking) && !over()) await Promise.race([once(t.el, 'canplay', 60), once(t.el, 'seeked', 60)]);
      if (over()) return false; const wait = (t.at - pos(t.s)) / rate(); if (wait < -.08 && t.seekable && lead < 1.2) continue;
      if (wait > .02) await nap(wait * 1000 - 12); if (over()) return false; try { await t.el.play(); } catch (e) { return false; } return !t.gone;
    }
  }
  /** The main player has the new song. As soon as it sounds, fade. */
  function meet(t, sec, picked) {
    const my = ++run, me = M = { sec }, g = main(); let done = false; const clean = () => { done = true; if (M === me) M = null; clearTimeout(quiet); clearTimeout(give); au.removeEventListener('playing', go); au.removeEventListener('error', no); };
    const go = () => { if (done || my !== run) return clean(); clean(); const d = Math.max(.25, t && !t.gone ? Math.min(sec, (t.ends - performance.now()) / 1000 - .1) : Math.min(sec, .5)); bend(g, true, d); if (t && !t.gone) { bend(t.g.gain, false, d); t.until = performance.now() + d * 1000; nap(d * 1000 + 60).then(() => { if (T === t) T = null; end(t); }); } };
    const no = () => { if (my !== run) return clean(); clean(); if (T === t) T = null; end(t, 1); full(); };
    const quiet = setTimeout(() => { if (!done && my === run && picked && t && !t.gone) ramp(t.g.gain, .45 * t.top, 1.6); }, 700), give = setTimeout(() => { if (!done && my === run && t) { if (T === t) T = null; end(t, 2); } }, picked ? 12000 : 25000); // a picked song that opens slowly: the old one steps back, then leaves
    au.addEventListener('playing', go); au.addEventListener('error', no);
  }
  function swap(t) { t.ends = performance.now() + left(t.s) * 1000; if (T && T !== t) end(T); T = t; t.top = main().value; ramp(t.g.gain, t.top, .04); ramp(main(), 0, .04); return nap(50); }
  function stop() { run++; W = M = null; if (T) end(T, .1); T = null; if (P) end(P); P = null; busy = false; }
  const video = () => { const v = $('vid'); return !!v && v.classList.contains('show'); }, able = () => !au.paused && au.readyState > 2 && !au.seeking && window._vctx && window._vctx.state === 'running' && window._eqF && main() && !video();

  // every new song goes through `au.src`: a picked one waits there for a moment until the tail runs
  Object.defineProperty(au, 'src', { configurable: true, get() { return W ? W.src : SRC.get.call(this); }, set(v) { took = true; if (W) { W.src = v; return; } if (how === 'pick') return pickUp(v); SRC.set.call(this, v); } });
  Object.defineProperty(au, 'currentTime', { configurable: true, get() { return W ? 0 : CT.get.call(this); }, set(v) { if (!W) CT.set.call(this, v); } }); Object.defineProperty(au, 'duration', { configurable: true, get() { return W ? NaN : DU.get.call(this); } });
  async function pickUp(v) {
    const my = W = { src: v }, sec = Math.min(S().xf, 6), s = was, old = P && P.of === s.src && !P.bad ? P : null, t = old || deck(pos(s) + .22 * rate(), s); if (old) P = null; else if (P) { end(P); P = null; }
    const okay = await join(t, 1500); if (W !== my) return end(t); if (okay && !au.paused) await swap(t); else { end(t); ramp(main(), 0, .12); await nap(130); } if (W !== my) return;
    const src = my.src, rest = au.paused; W = null; SRC.set.call(au, src); if (rest) { stop(); full(); return; } meet(okay ? t : null, sec, true); au.play().catch(() => {});
  }
  const play1 = window.play; window.play = function (i) {
    const x = S().xf, go = list && list[i]; if (how === 'auto' || !go) return play1.apply(this, arguments);
    if (W) return play1.apply(this, arguments); // still waiting for the tail: just another song after it
    if (M && T && !T.gone && x && S().xfSkip) { const m = M; run++; how = 'again'; try { return play1.apply(this, arguments); } finally { how = ''; meet(T, m.sec, true); } } // the last pick never sounded: keep the old song under the new pick
    if (x && S().xfSkip && able() && au.currentTime > .8) { was = here(); run++; M = null; if (T) { end(T, .15); T = null; } how = 'pick'; busy = false; try { return play1.apply(this, arguments); } finally { how = ''; } }
    stop(); const g = main(); if (g && !fading) full(); return play1.apply(this, arguments);
  };

  // the end of a song: open the next one early, then hand over
  let warm = ''; const keep = [];
  async function ready(u) { // so that the next song starts at once
    if (!u || warm === u) return; warm = u; const q = 'http://127.0.0.1:' + PORT + '/', e = encodeURIComponent(u);
    try { const j = /^file:/i.test(u) ? { direct: true } : await (await fetch(q + 'i?u=' + e)).json(); if (warm !== u || !j.direct) return; const a = new Audio(); a.crossOrigin = 'anonymous'; a.preload = 'auto'; a.muted = true; a.src = q + '?u=' + e; keep.push(a); while (keep.length > 1) { const o = keep.shift(); o.removeAttribute('src'); o.load(); } } catch (x) {} // one try per song: asking again and again makes sites block the listener
  }
  async function tick() {
    let x = S().xf; const s = here(); if (!x || busy || W || T || M || !(total(s) > 8) || !able()) { if (P && (!x || P.of !== s.src)) { end(P); P = null; } return; }
    const n = !St.stopAfter && window.sovrnNext ? window.sovrnNext() : -1, l = left(s); if (n < 0) { if (P) { end(P); P = null; } return; }
    x = Math.min(x, total(s) / 3 / rate()); if (l < x + 45) ready(list[n].url); if (l > x + LEAD + 10 || l < 1) return;
    if (P && (P.of !== s.src || P.bad)) { end(P); P = null; } if (!P) { P = deck(Math.max(pos(s) + .5, total(s) - (x + LEAD) * rate()), s); return; } if (l > x + LEAD + .2) { if (l < x + LEAD + 1.6 && !soon) { soon = true; nap((l - x - LEAD - .15) * 1000).then(() => { soon = false; tick(); }); } return; }
    busy = true; const my = run, t = P, old = s.src; P = null; const okay = await join(t, 4000), off1 = () => my !== run || SRC.get.call(au) !== old || au.paused || St.stopAfter;
    if (!okay || off1()) { end(t); busy = false; return; } await swap(t); if (off1()) { if (my === run) { T = null; end(t); if (!au.paused) full(); busy = false; } return; }
    took = false; how = 'auto'; try { au.onended(); } finally { how = ''; } busy = false;
    if (took) meet(t, x, false); else { T = null; end(t); full(); } // nothing followed after all
  }
  setInterval(tick, 80); au.addEventListener('timeupdate', tick);
  au.addEventListener('pause', () => { if (T) T.el.pause(); }); au.addEventListener('play', () => { if (T && !T.gone && T.el.paused && T.el.readyState) T.el.play().catch(() => {}); }); ['volumechange', 'ratechange'].forEach(n => au.addEventListener(n, () => { if (T) like(T); if (P) like(P); }));
  window.sovrnFade = () => ({ tail: T, ready: P, waiting: !!W, meeting: !!M, warm });

  // ---------- fade when pausing ----------
  let fading = 0; const pause0 = au.pause.bind(au), play0 = au.play.bind(au);
  au.pause = function () { const g = main(); if (!S().pf || !g || au.paused || fading || (T && T.live) || window._vctx.state !== 'running') { if (fading) return; return pause0(); } const n = window._vctx.currentTime; g.cancelScheduledValues(0); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(0, n + .28); fading = setTimeout(() => { fading = 0; pause0(); }, 300); };
  au.play = function () { const g = main(); if (fading) { clearTimeout(fading); fading = 0; } if (S().pf && g && !(T && T.live) && window._vctx) { const n = window._vctx.currentTime; g.cancelScheduledValues(0); if (au.paused) { g.setValueAtTime(0, n); g.linearRampToValueAtTime(1, n + .25); } else g.setValueAtTime(1, n); } return play0(); };
})();
