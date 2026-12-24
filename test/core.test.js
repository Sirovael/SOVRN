// Run with: npm test
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../src/desk/core.js');

const plain = o => Object.assign(C.defaults(), C.SHEET, o); // what the style sheets are drawn with
test('the values of the style sheets add no CSS, the defaults that differ from them do', () => {
  assert.equal(C.css(plain()), '');
  const css = C.css(C.defaults()); assert.match(css, /--rk:1\.6/); assert.match(css, /zoom:0\.85/); assert.match(css, /#pp\{background:rgb\(var\(--ac\)\)/); assert.notEqual(C.css(plain({ lyPop: C.BY.lyPop.d })), '');
});
test('looks saved before the defaults changed keep their shape, new ones name every value', () => {
  const old = C.fromCode(JSON.stringify({ sovrnTheme: 1, name: 'x', look: { skin: 'serp', hSize: 40 } })).look; assert.equal(old.round, 100); assert.equal(old.pp, 'line'); assert.equal(old.hSize, 40);
  for (const look of [{ skin: 'classic', hSize: 40 }, { hSize: 40 }]) { const l = C.fromCode(JSON.stringify({ sovrnTheme: 1, name: 'x', look })).look; assert.equal(l.round, 100); assert.equal(l.vCol, 'fg'); assert.equal(l.vFps, 60); }
  const now = C.fromCode(C.toCode(C.defaults(), 'y')).look; assert.equal(now.round, C.BY.round.d); assert.equal(now.pp, C.BY.pp.d); assert.equal(now.vFps, C.BY.vFps.d);
});

test('both designs add no CSS while nothing is changed, and moving between them keeps your own choices', () => {
  assert.equal(C.css(Object.assign(C.clean(C.CLASSIC), { zoom: 100 })), '');
  const s = C.defaults(); s.hSize = 40; // chosen by hand
  const c = Object.assign({}, s, C.reskin(s, 'classic')); assert.equal(c.skin, 'classic'); assert.equal(c.barR, C.CLASSIC.barR); assert.equal(c.hSize, 40);
  assert.deepEqual(Object.assign({}, c, C.reskin(c, 'serp')), s);
  for (const k in C.CLASSIC) assert.deepEqual(C.clean1(C.BY[k], C.CLASSIC[k]), C.CLASSIC[k], k);
});

test('settings and themes from before there were two designs', () => {
  const old = Object.assign(C.defaults(), C.CLASSIC, { vis: 0, barH: 110, tSize: 60 }); delete old.skin;
  const s = C.clean(C.upgrade(old)); assert.equal(s.skin, 'serp'); assert.equal(s.barH, 110); assert.equal(s.tSize, 60); assert.equal(s.barR, C.BY.barR.d); assert.equal(s.vis, C.BY.vis.d);
  assert.deepEqual(C.upgrade(s), s, 'only once'); assert.equal(C.upgrade(null), null);
  assert.equal(C.oldLook({ ac: '#ff0000' }).skin, 'classic'); assert.equal(C.lookOf(C.defaults()).skin, 'serp'); assert.equal(C.oldLook(C.lookOf(C.defaults())).barR, undefined);
});

test('important() marks every value once and leaves keyframes and the soft layer alone', () => {
  assert.equal(C.important('a{b:c;d:e}'), 'a{b:c!important;d:e!important}');
  assert.equal(C.important('a{b:c !important;}'), 'a{b:c !important;}');
  assert.equal(C.important('a{b:url("x;y}z");&:hover{c:d}}'), 'a{b:url("x;y}z")!important;&:hover{c:d!important}}');
  assert.equal(C.important('@keyframes k{to{a:b}}@layer soft{x{a:b}}@media (width<9px){x{a:b}}'), '@keyframes k{to{a:b}}@layer soft{x{a:b}}@media (width<9px){x{a:b!important}}');
  assert.equal(C.important('@layer a,b;x{/* a:b; */c:d}'), '@layer a,b;x{c:d!important}'); assert.equal(C.important('x{a:b'), 'x{a:b!important}');
  const f = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/desk/serp.css'), 'utf8'), out = C.important(f), n = c => out.split(c).length;
  assert.equal(n('{'), n('}')); assert.ok(!/!important\s*!important/.test(out));
});

test('shapes: all outlines have the same number of points and stay inside the box', () => {
  const S = require('../src/desk/shapes.js'); const all = [...S.LOADER.map((_, i) => S.loader(i)), ...S.SHAPE.map((_, i) => S.shape(i))];
  for (const s of all) { const v = s.match(/[\d.-]+(?=%)/g).map(Number); assert.equal(v.length, S.N * 2); assert.ok(v.every(x => x >= 0 && x <= 100), s.slice(0, 80)); }
  assert.equal(S.css(), require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/desk/shapes.css'), 'utf8'), 'shapes.css is out of date: node src/desk/shapes.js > src/desk/shapes.css');
});

test('every setting has a tab, a name and a default that survives cleaning', () => {
  const tabs = C.TABS.map(t => t[0]), seen = new Set();
  for (const d of C.DEFS) {
    assert.ok(!seen.has(d.k), 'twice: ' + d.k); seen.add(d.k);
    if (!d.hide) { assert.ok(tabs.includes(d.tab), d.k); assert.ok(d.n, d.k); }
    if (d.k !== 'vis') assert.deepEqual(C.clean1(d, d.d), d.d, d.k);
    for (const c of [d.if, d.not]) if (c) assert.ok(C.BY[c[0]], d.k + ' depends on a missing setting');
  }
});

test('bad values fall back to safe ones', () => {
  const s = C.clean({ ac: 'red;}body{display:none', barH: 9999, bg: 'nope', logo: 'yes', font: 'x";}*{display:none}', zoom: 'abc', sideIt: 'home', els: { 'a{}b': { hide: true }, '.row': { op: 500, hide: 'yes', col: 'url(x)' } } });
  assert.equal(s.ac, '#8b7cf6'); assert.equal(s.barH, 150); assert.equal(s.bg, 'glass'); assert.equal(s.logo, true); assert.equal(s.font, ''); assert.equal(s.zoom, C.BY.zoom.d);
  assert.deepEqual(s.sideIt, C.BY.sideIt.d); assert.deepEqual(s.els, { '.row': { op: 100 } });
  assert.deepEqual(C.clean(null), C.defaults());
});

test('lists keep their order, hide what was hidden, and gain new parts', () => {
  const d = C.BY.sideIt;
  assert.deepEqual(C.clean1(d, ['pls', '-ytrec', 'home', 'junk', 'pls']).filter(x => ['pls', '-ytrec', 'home'].includes(x)), ['pls', '-ytrec', 'home']);
  assert.equal(C.clean1(d, ['pls']).length, d.o.length);
  assert.ok(C.clean1(d, ['-home']).includes('home'), 'Home cannot be hidden');
});

test('themes survive a trip through a share code', () => {
  for (const p of C.PRESETS) {
    const s = C.clean(p.look); assert.deepEqual(C.diff(s, C.LOOK), C.diff(C.clean(s), C.LOOK));
    const r = C.fromCode(C.toCode(s, p.name)); assert.equal(r.name, p.name); assert.deepEqual(C.diff(C.clean(r.look), C.LOOK), C.diff(s, C.LOOK), p.name);
    for (const k in p.look) assert.deepEqual(s[k], p.look[k], p.name + ' uses a bad value for ' + k);
  }
  for (const bad of ['', 'SOVRN1.', 'SOVRN1.!!!', '{}', 'hello', '{"sovrnTheme":1}', null]) assert.equal(C.fromCode(bad), null);
});

test('shared themes cannot load from the internet or change how the app behaves', () => {
  const r = C.fromCode(JSON.stringify({ sovrnTheme: 1, name: 'x', look: { css: '@import "http://a.b/c.css";body{background:url(http://a.b/c.png)}i{background:url( "//a.b/c")}b{background:url(data:image/png;base64,AA)}u{background:\\75rl(http://a.b/d)}s{background:-webkit-image-set("http://a.b/e" 1x)}p{background:url("data:image/png;base64,BB")}', close: 'quit', sponsor: true, bgImg: '/etc/passwd' } }));
  assert.ok(!/(url|set|src)\(\s*["']?\s*(http|\/\/)|@import/i.test(r.look.css), r.look.css); assert.match(r.look.css, /base64,AA/); assert.match(r.look.css, /base64,BB/);
  assert.equal(r.look.close, undefined); assert.equal(r.look.sponsor, undefined); assert.equal(r.look.bgImg, undefined);
});

test('all CSS has balanced brackets for every option of every setting', () => {
  const check = (s, n) => { const t = C.css(C.clean(s), { cover: '1,2,3' }).replace(/"[^"]*"/g, '""'); assert.equal(t.split('{').length, t.split('}').length, n); assert.ok(!/undefined|NaN|\[object/.test(t), n + ': ' + t.match(/.{0,80}(undefined|NaN|\[object).{0,40}/)); assert.ok(!/!important!important|;;/.test(t), n + ' ' + t.slice(0, 300)); };
  for (const d of C.DEFS) {
    const base = d.if ? { [d.if[0]]: d.if[1] } : d.not ? { [d.not[0]]: C.BY[d.not[0]].o ? C.BY[d.not[0]].o.find(o => o[0] !== d.not[1])[0] : 50 } : {};
    const vals = d.t === 'pick' ? d.o.map(o => o[0]) : d.t === 'range' ? [d.a, d.z] : d.t === 'toggle' ? [true, false] : d.t === 'colour' ? ['#123456'] : d.t === 'items' ? [d.o.map(o => '-' + o[0]).reverse()] : [];
    for (const v of vals) { check({ ...base, [d.k]: v }, d.k + '=' + v); check({ ...C.CLASSIC, ...base, [d.k]: v }, 'classic ' + d.k + '=' + v); }
  }
  for (const p of C.PRESETS) { check(p.look, p.name); check({ ...p.look, skin: 'classic' }, p.name + ' on classic'); }
  check({ els: { '#t': { hide: true, op: 3, sc: 120, x: 4, rot: 9, fs: 20, rad: 0, blur: 2, col: '#ff0000', bg: '#00ff00', bgo: 50 } } }, 'els');
});

test('random looks are always valid', () => { for (let i = 0; i < 200; i++) { const l = C.random(), s = C.clean(l); for (const k in l) assert.deepEqual(s[k], l[k], k); } });

test('key names', () => {
  const e = (code, m = {}) => C.combo({ code, ...m });
  assert.equal(e('KeyK', { ctrlKey: true }), 'Ctrl+K'); assert.equal(e('ArrowUp'), 'Up'); assert.equal(e('ShiftLeft', { shiftKey: true }), ''); assert.equal(e('Digit5', { altKey: true, shiftKey: true }), 'Alt+Shift+5'); assert.equal(e('Space'), 'Space');
});

test('shape settings: each one changes something, Classic hides and ignores those it does not have', () => {
  const drawn = ['shape', 'shAct', 'shV', 'flL', 'flV', 'dRing', 'dSide', 'dPop', 'pgAn', 'flash', 'pop']; // read by serp.js, not CSS
  for (const d of C.DEFS.filter(x => x.serp)) {
    const v = d.t === 'toggle' ? !d.d : d.t === 'pick' ? d.o.find(o => o[0] !== d.d)[0] : d.d === d.z ? d.a : d.z;
    const s = plain(); s[d.k] = v; if (d.k === 'edgeCol') s.edge = 2;
    if (!drawn.includes(d.k)) assert.notEqual(C.css(s), '', d.k);
    assert.ok(!C.shown(d, Object.assign(C.defaults(), C.CLASSIC)), d.k);
    const c = plain(Object.assign({}, C.CLASSIC, { [d.k]: v })); if (d.k !== 'wOp') assert.equal(C.css(c), '', d.k + ' in Classic');
  }
});

test('corners: "Same" adds nothing, small buttons stay buttons, the old bar corner follows the panels', () => {
  const css = o => C.css(plain(o));
  assert.equal(css({ rPan: -1, rBtn: -1, barR: -1 }), ''); assert.match(css({ rPan: 0 }), /--Rp:0px/); assert.match(css({ barR: 0 }), /#left[^}]*border-radius:0px/);
  assert.match(css({ cs: 'scoop' }), /--cs:scoop!important;--Rb:min\(var\(--R\),7px\)/); assert.match(css({ cs: 'scoop', rBtn: 20 }), /--Rb:20px/); assert.doesNotMatch(css({ cs: 'squircle' }), /--Rb/);
  assert.equal(C.clean(C.upgrade({ skin: 'serp', barR: 10 })).barR, -1); assert.equal(C.clean(C.upgrade({ skin: 'serp', barR: 24 })).barR, 24); assert.equal(C.clean(C.upgrade({ skin: 'serp', barR: 10, cs: 'round' })).barR, 10);
  assert.match(css({ gap: 0 }), /--g:0px/); assert.match(css({ gap: 30 }), /--pb:150px/);
});

test('release notes from GitHub become plain text groups', () => {
  const N = require('../src/desk/news.js');
  assert.deepEqual(N.parse('- one\n- **two** with `code`\n\nAlso new: see https://x.y/z'), [['', ['one', 'two with code', 'Also new: see https://x.y/z']]]);
  assert.deepEqual(N.parse('## What is new in 1.1.4\r\n\r\n- a [link](https://x.y)\r\n\r\n> [!IMPORTANT]\r\n> warning\r\n\r\n### Fixes\r\n1. b\r\n---'), [['', ['a link']], ['Fixes', ['b']]]);
  assert.deepEqual(N.parse('- <img src=x onerror=alert(1)>hi ![p](https://x.y/p.png)'), [['', ['hi']]]); assert.deepEqual(N.parse(''), []); assert.deepEqual(N.parse(null), []); assert.deepEqual(N.parse('snake_case_name stays'), [['', ['snake_case_name stays']]]);
  const i = N.NEWS.findIndex(n => n.v === '1.3.1'); assert.deepEqual(N.since(i, '1.3.0'), N.NEWS[i].notes); assert.deepEqual(N.since(i, null).map(g => g[0]).slice(0, 2), ['1.3.1, Fixed', '1.3.0, A new look']); assert.ok(!N.since(i, null).some(g => /1\.2\.0/.test(g[0])));
  assert.equal(N.size(191276247), '182 MB'); assert.equal(N.size(0), '');
  for (const n of N.NEWS) { assert.match(n.v, /^\d+\.\d+\.\d+$/); for (const [h, l] of n.notes) { assert.equal(typeof h, 'string'); assert.ok(l.length); } }
});
