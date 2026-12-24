// The morphing shapes and springs of the Serpantinum design, as plain maths.
// Running this file prints shapes.css:  node src/desk/shapes.js > src/desk/shapes.css
// Every shape is an outline of N points at the same angles, so any shape can turn into any other.
(function (root) {
  const N = 108, TAU = Math.PI * 2;

  // ---------- the loading shape: a circle with petals, sometimes stretched ----------
  // [petals, how deep they go, width, height]
  const LOADER = [[7, .08, 1, 1], [9, .12, 1, 1], [5, .15, 1, 1], [2, .1, 1.3, .7], [8, .18, 1, 1], [4, .15, 1, 1], [0, 0, 1.2, .8]];
  const STEP = 650, TURN = 9100; // a new shape every STEP ms, one slow full turn every TURN ms
  const petal = ([p, d, ax, ay]) => a => .69 * (1 + d * Math.cos(p * a)) * Math.hypot(Math.cos(a) * ax, Math.sin(a) * ay);

  // ---------- the page shapes: distance to the outline, negative inside ----------
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const box = (x, y, w, h, r) => { const u = Math.abs(x) - w + r, v = Math.abs(y) - h + r; return Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)) - r; };
  const poly = (x, y, r, n, c) => { // a regular polygon with round corners, one point up
    const s = Math.PI / n, R = Math.max(.01, r * (n < 3.5 ? 1.18 : n < 5.5 ? 1.04 : 1) - c), l = Math.hypot(x, y); if (l < 1e-6) return -R * Math.cos(s) - c;
    const b = ((Math.atan2(x, y) + TAU + s) % (2 * s)) - s, u = l * Math.cos(b) - R * Math.cos(s); let v = l * Math.abs(Math.sin(b)) - R * Math.sin(s); v += Math.max(0, Math.min(-v, R * Math.sin(s)));
    return Math.hypot(u, v) * Math.sign(u) - c;
  };
  const clover = (x, y, n, ring, pr, core, k) => {
    const l = Math.hypot(x, y), s = TAU / n; if (l < 1e-6) return -core;
    const f = ((Math.atan2(y, x) + Math.PI + s / 2) % s) - s / 2, u = l * Math.cos(f), v = l * Math.sin(f);
    return smin(smin(Math.hypot(u - ring, v) - pr, Math.hypot(u - ring * Math.cos(s), Math.abs(v) - ring * Math.sin(s)) - pr, k), l - core, k / 2);
  };
  // 0-3 are for quiet buttons, 4-7 for hovered ones, 8-11 for the page that is open
  const SHAPE = [
    (x, y) => Math.hypot(x, y) - .34,
    (x, y) => box(x, y, .345, .345, .214),
    (x, y) => box(x, y, .39, .305, .305),
    (x, y) => poly(x, y, .355, 6, .135),
    (x, y) => box(x, y, .365, .365, .091),
    (x, y) => box((x + y) * Math.SQRT1_2, (y - x) * Math.SQRT1_2, .335, .335, .087),
    (x, y) => poly(x, -y, .38, 5, .075),
    (x, y) => poly(x, -y - .094, .39, 3, .085),
    (x, y) => clover(x, y, 4, .235, .22, .225, .065),
    (x, y) => clover(x, y, 5, .26, .195, .245, .055),
    (x, y) => clover(x, y, 6, .28, .175, .265, .048),
    (x, y) => clover(x, y, 7, .295, .16, .28, .042),
  ];
  const edge = f => a => { let lo = 0, hi = .75; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (f(m * c, m * s) < 0) lo = m; else hi = m; } return lo; };

  /** Outline as CSS. r(angle) is the distance from the middle, 1 being half the box. */
  const outline = r => { const o = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, d = r(a) * 50; o.push(+(50 + d * Math.cos(a)).toFixed(2) + '% ' + +(50 + d * Math.sin(a)).toFixed(2) + '%'); } return 'polygon(' + o.join(',') + ')'; };
  const memo = []; const shape = i => memo[i] || (memo[i] = outline((e => a => e(a) * 2.02)(edge(SHAPE[i]))));
  const loader = i => outline(petal(LOADER[i % LOADER.length]));

  // ---------- springs ----------
  /** Position over time in 16 ms steps, 0 to 1, for a spring of that strength, damping and weight. */
  function spring(k, c, m, ms) { const o = [0]; let x = 0, v = 0; for (let t = 16; t <= ms; t += 16) { v += (k * (1 - x) - c * v) / m; x += v * .016; o.push(x); } return o; }
  /** The same as a CSS easing. stop: never go past the end (for shapes, which cannot be more than finished). */
  const ease = (k, c, m, ms, stop) => 'linear(' + spring(k, c, m, ms).map((x, i, a) => i === a.length - 1 ? 1 : +(stop ? Math.min(1, x) : x).toFixed(4)).join(',') + ')';

  function css() {
    const o = [], n = LOADER.length, S = ease(6, .5, 1, STEP, true), K = ease(6, .5, 1, STEP, false);
    o.push('/* Made by shapes.js. Do not edit: change shapes.js and run  node src/desk/shapes.js > src/desk/shapes.css */');
    o.push('@keyframes spmorph{' + LOADER.concat([0]).map((_, i) => +(i / n * 100).toFixed(3) + '%{clip-path:' + loader(i) + (i < n ? ';animation-timing-function:' + S : '') + '}').join('') + '}');
    o.push('@keyframes spkick{' + Array.from({ length: 9 }, (_, i) => +(i * 12.5).toFixed(1) + '%{transform:rotate(' + i * 45 + 'deg)' + (i < 8 ? ';animation-timing-function:' + K : '') + '}').join('') + '}');
    o.push('@keyframes spturn{to{rotate:360deg}}');
    const t = ms => 'calc(' + ms + 'ms*var(--lk,1))'; // --lk: the loading speed from the settings
    o.push(':root{--sp-load:spmorph ' + t(STEP * n) + ' infinite,spkick ' + t(STEP * 8) + ' infinite,spturn ' + t(TURN) + ' linear infinite;'
      + '--sp-still:' + loader(0) + ';--sp-hex:' + shape(3) + ';--sp-pent:' + shape(6) + ';--sp-clover:' + shape(10) + ';--sp-flower:' + shape(11) + ';'
      + '--sp-soft:' + ease(4.4, .56, 1, 480) + ';--sp-bounce:' + ease(5.2, .35, .75, 560) + '}');
    return o.join('\n') + '\n';
  }

  const api = { N, SHAPE, LOADER, shape, loader, spring, ease, css };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; if (require.main === module) process.stdout.write(css()); } else root.SovrnShapes = api;
})(this);
