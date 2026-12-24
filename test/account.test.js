const { test } = require('node:test'), assert = require('node:assert'), C = require('../src/desk/core.js'), Y = require('../src/account/sync.js');
const s = (n, o) => Object.assign({ title: 'T' + n, artist: 'A', thumb: '', url: 'https://x.y/' + n, source: 'YouTube' }, o), f = n => ({ title: n, artist: '', thumb: '', url: 'file:///home/me/' + n + '.mp3', source: 'Local' });
const pl = (id, name, L, o) => Object.assign({ id, name, photo: '', tracks: L }, o);
class Pc { // a pretend computer
  constructor(dev, d) { this.dev = dev; this.m = {}; this.base = null; for (const k in d || {}) this.set(k, d[k]); } set(k, v) { this.m[Y.KEYS[k] || k] = JSON.stringify(v); } get(k) { return JSON.parse(this.m[Y.KEYS[k] || k] || 'null'); }
  mine() { return Y.collect(k => this.m[k] ?? null, this.dev, C); }
  sync(cloud) { const t = cloud.v ? Y.clean(Y.join(JSON.parse(cloud.v)), C) : null, mine = this.mine(), r = t ? Y.merge(this.base, mine, t) : mine; Y.store(r, k => this.m[k] ?? null, this.dev, C).forEach(([, k, v]) => { this.m[k] = v; }); this.base = r; cloud.v = JSON.stringify(Y.split(r)); return r; }
}
const ids = L => L.map(x => (x.title || x.name));

test('a second device gets the same data', () => {
  const cloud = {}, a = new Pc('aaaaaa', { pl: [pl('p1', 'Gym', [s(1), s(2)], { pin: true })], fav: [s(3)], log: [s(1, { ts: 5 }), s(2, { ts: 6 })], time: { '2026-12-24': 100 }, studio: { tint: 40 }, keys: { pp: 'Ctrl+P' }, eq: { g: [1, 2], p: 'Bass' } }), b = new Pc('bbbbbb');
  a.sync(cloud); b.sync(cloud); for (const k of ['pl', 'fav', 'log', 'time', 'keys', 'eq']) assert.deepEqual(b.get(k), a.get(k), k); assert.equal(b.get('studio').tint, 40);
  const v = cloud.v; a.sync(cloud); b.sync(cloud); a.sync(cloud); assert.equal(cloud.v, v, 'nothing changes when nothing changed');
});
test('changes on both devices are kept, removals too', () => {
  const cloud = {}, a = new Pc('aaaaaa', { pl: [pl('p1', 'Gym', [s(1), s(2), s(3)]), pl('p2', 'Old', [s(9)])], fav: [s(1)] }), b = new Pc('bbbbbb'); a.sync(cloud); b.sync(cloud);
  let P = a.get('pl'); P[0].tracks.splice(1, 1); P[0].tracks.push(s(4)); a.set('pl', P); a.set('fav', [s(7), s(1)]); P = b.get('pl'); P[0].tracks.unshift(s(5)); P[0].name = 'Gym 2'; P.splice(1, 1); P.push(pl('p3', 'New', [])); b.set('pl', P); b.set('fav', []);
  a.sync(cloud); b.sync(cloud); a.sync(cloud); assert.deepEqual(a.get('pl'), b.get('pl')); assert.deepEqual(ids(a.get('pl')), ['Gym 2', 'New']); assert.deepEqual(ids(a.get('pl')[0].tracks), ['T5', 'T1', 'T3', 'T4']); assert.deepEqual(ids(a.get('fav')), ['T7']); assert.deepEqual(a.get('fav'), b.get('fav'));
});
test('a new order survives, together with songs added elsewhere', () => {
  const cloud = {}, a = new Pc('aaaaaa', { pl: [pl('p1', 'G', [s(1), s(2), s(3)])] }), b = new Pc('bbbbbb'); a.sync(cloud); b.sync(cloud); a.set('pl', [pl('p1', 'G', [s(3), s(1), s(2)])]); b.set('pl', [pl('p1', 'G', [s(1), s(8), s(2), s(3)])]); a.sync(cloud); b.sync(cloud); a.sync(cloud);
  assert.deepEqual(ids(a.get('pl')[0].tracks), ['T3', 'T1', 'T8', 'T2']); assert.deepEqual(a.get('pl'), b.get('pl'));
});
test('first login with music on both sides joins them, the look comes from the account', () => {
  const cloud = {}, a = new Pc('aaaaaa', { pl: [pl('p1', 'Mix', [s(1)])], studio: { tint: 55 }, cfg: { lsz: '32px' } }), b = new Pc('bbbbbb', { pl: [pl('q1', 'Mix', [s(2)]), pl('q2', 'Mine', [s(3)])], fav: [s(4)], studio: { tint: 10 }, cfg: { lsz: '20px' } }); a.sync(cloud); b.sync(cloud); a.sync(cloud);
  assert.deepEqual(ids(a.get('pl')).sort(), ['Mine', 'Mix']); assert.deepEqual(ids(a.get('pl').find(p => p.name === 'Mix').tracks).sort(), ['T1', 'T2']); assert.deepEqual(ids(a.get('fav')), ['T4']); assert.equal(b.get('studio').tint, 55); assert.equal(b.get('cfg').lsz, '32px');
});
test('songs from this PC never leave it and never get lost', () => {
  const cloud = {}, a = new Pc('aaaaaa', { pl: [pl('p1', 'Mix', [f('one'), s(1), f('two'), s(2)]), pl('p2', 'Files', [f('three')])], fav: [s(1), f('one')], log: [Object.assign(f('one'), { ts: 3 }), s(1, { ts: 4 })], mixes: [{ name: 'M', songs: [s(1), f('one')] }] }), b = new Pc('bbbbbb'), was = JSON.stringify([a.get('pl'), a.get('fav'), a.get('log')]);
  a.sync(cloud); assert.doesNotMatch(cloud.v, /file:|home\/me/); assert.equal(JSON.stringify([a.get('pl'), a.get('fav'), a.get('log')]), was); b.sync(cloud); assert.deepEqual(ids(b.get('pl')), ['Mix']); const P = b.get('pl'); P[0].tracks = [s(2), s(5)]; b.set('pl', P); b.sync(cloud); a.sync(cloud);
  assert.deepEqual(ids(a.get('pl')), ['Mix', 'Files']); assert.deepEqual(ids(a.get('pl')[0].tracks).sort(), ['T2', 'T5', 'one', 'two']); assert.equal(a.get('mixes')[0].songs.length, 2);
});
test('listening time adds up and never counts twice', () => {
  const cloud = {}, a = new Pc('aaaaaa', { time: { d: 1, '2026-12-24': 100 } }), b = new Pc('bbbbbb', { time: { '2026-12-24': 30 } }); a.sync(cloud); b.sync(cloud); a.sync(cloud); a.base = null; a.sync(cloud); assert.equal(a.get('time')['2026-12-24'], 130); b.set('time', { '2026-12-24': 150 }); b.sync(cloud); a.sync(cloud); a.sync(cloud); assert.equal(a.get('time')['2026-12-24'], 150); assert.equal(b.get('time')['2026-12-24'], 150);
});
test('history: both devices together in order, cleared means cleared', () => {
  const cloud = {}, a = new Pc('aaaaaa', { log: [s(1, { ts: 1 }), s(2, { ts: 9 })] }), b = new Pc('bbbbbb', { log: [s(3, { ts: 4 })] }); a.sync(cloud); b.sync(cloud); a.sync(cloud); assert.deepEqual(a.get('log').map(x => x.ts), [1, 4, 9]); a.set('log', []); a.sync(cloud); b.set('log', b.get('log').concat(s(5, { ts: 12 }))); b.sync(cloud); assert.deepEqual(b.get('log').map(x => x.ts), [12]);
});
test('old history without dates travels once and stays in order', () => {
  const cloud = {}, a = new Pc('aaaaaa', { log: [s(1), f('one'), s(2), s(3, { ts: 50 })] }), b = new Pc('bbbbbb'); a.sync(cloud); b.sync(cloud); a.sync(cloud); a.base = null; a.sync(cloud); assert.deepEqual(ids(a.get('log')), ['T1', 'one', 'T2', 'T3']); assert.deepEqual(ids(b.get('log')), ['T1', 'T2', 'T3']);
});
test('things that belong to one PC stay there', () => {
  const cloud = {}, a = new Pc('aaaaaa', { studio: { zoom: 140, boot: true, bg: 'image', bgImg: '/home/me/x.png', tint: 33 }, x: { scale: 85, vol: 10, title: false } }), b = new Pc('bbbbbb', { studio: { zoom: 90 }, x: { scale: 100, vol: 60 } }); a.sync(cloud); assert.doesNotMatch(cloud.v, /x\.png|zoom/); b.sync(cloud); const S = b.get('studio'); assert.equal(S.zoom, 90); assert.equal(S.boot, false); assert.notEqual(S.bg, 'image'); assert.equal(S.tint, 33); assert.deepEqual(b.get('x'), { title: false, scale: 100, vol: 60 }); a.sync(cloud); assert.equal(a.get('studio').bg, 'image'); assert.equal(a.get('studio').zoom, 140);
});
test('bad data from the internet cannot get in', () => {
  const x = Y.clean({ pl: [{ id: '"><img>', name: 'A<b>', photo: 'javascript:alert(1)', tracks: [{ url: 'javascript:alert(1)' }, { url: 'file:///etc/passwd' }, { url: 'https://ok.com/"onerror=1' }, { url: 'https://ok.com/a', thumb: 'x" onerror="1' }] }], cfg: { lsz: '1px}</style><script>', ok: 1 }, x: JSON.parse('{"__proto__":{"a":1},"b":true}'), studio: { userCss: 5, tint: 1e9, nope: 1 }, time: { bad: 1 }, log: 'x' }, C);
  assert.equal(x.pl[0].tracks.length, 1); assert.equal(x.pl[0].tracks[0].thumb, ''); assert.equal(x.pl[0].photo, ''); assert.match(x.pl[0].id, /^[\w-]+$/); assert.deepEqual(x.cfg, { ok: 1 }); assert.deepEqual(Object.keys(x.x), ['b']); assert.equal(x.studio.nope, undefined); assert.ok(x.studio.tint <= 100); assert.deepEqual(x.log, []); assert.doesNotThrow(() => Y.clean(null, C));
});
test('two devices that change at random always end up the same', () => {
  let n = 1; const R = k => (n = n * 48271 % 2147483647) % k; for (let g = 0; g < 60; g++) { const cloud = {}, D = [new Pc('aaaaaa'), new Pc('bbbbbb'), new Pc('cccccc')]; for (let i = 0; i < 25; i++) { const d = D[R(3)], P = d.get('pl') || [], q = P[R(P.length || 1)]; const w = R(7); if (w === 0) P.push(pl('i' + R(1e6), 'N' + R(5), [])); else if (q && w < 4) q.tracks.splice(R(q.tracks.length + 1), 0, s(R(12))); else if (q && w === 4) q.tracks.splice(R(q.tracks.length || 1), 1); else if (q && w === 5) P.splice(P.indexOf(q), 1); else if (q) q.name = 'R' + R(9); d.set('pl', P); if (R(3) === 0) d.sync(cloud); } for (let r = 0; r < 2; r++) D.forEach(d => d.sync(cloud)); D.forEach(d => assert.deepEqual(d.get('pl'), D[0].get('pl'))); }
});
