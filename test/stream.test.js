// Playing a song through curl: links that stopped working, and no terminal windows on Windows. Run: npm test
const test = require('node:test'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const P = require('../src/proc.js'), curlStream = require('../src/stream.js');

const SONG = Buffer.alloc(2500000, 0).map((_, i) => i % 251), MB = 1024 * 1024;
const listen = f => new Promise(ok => { const s = http.createServer(f).listen(0, '127.0.0.1', () => ok(s)); });
const at = s => 'http://127.0.0.1:' + s.address().port;
// A music site where links named "dead" answer 403 and links named "half" do so after the first MB, as YouTube does.
async function setup(t, first, next) {
  const hits = [], asked = [];
  const site = await listen((q, r) => {
    const u = new URL(q.url, 'http://x'), [a, b] = u.searchParams.get('range').split('-').map(Number), n = u.pathname.slice(1);
    hits.push(n + '@' + a);
    if (n.startsWith('dead') || (n.startsWith('half') && a >= MB)) { r.writeHead(403); return r.end('no'); }
    r.writeHead(200); r.end(SONG.subarray(a, b + 1));
  });
  const link = (n, len = SONG.length) => ({ url: at(site) + '/' + n + '?clen=' + len, http_headers: { 'X-A': 'b' } });
  const queue = next.map(n => n && (Array.isArray(n) ? link(...n) : link(n)));
  let fell = 0;
  const app = await listen((q, r) => curlStream(q, r, link(first), {
    refresh: async bad => { asked.push(new URL(bad.url).pathname.slice(1)); const n = queue.shift(); if (!n) throw new Error('none'); return n; },
    fallback: () => { fell++; r.writeHead(200); r.end('fallback'); },
  }));
  t.after(() => { site.close(); app.close(); site.closeAllConnections(); app.closeAllConnections(); });
  const get = async range => { const r = await fetch(at(app), { headers: range ? { range } : {} }); return { status: r.status, cr: r.headers.get('content-range'), body: Buffer.from(await r.arrayBuffer()) }; };
  return { get, hits, asked, fell: () => fell };
}

test('a working link plays without asking for another', async t => {
  const s = await setup(t, 'good', []), r = await s.get();
  assert.equal(r.status, 206); assert.equal(r.cr, `bytes 0-${MB - 1}/${SONG.length}`); assert.ok(r.body.equals(SONG.subarray(0, MB))); assert.deepEqual(s.asked, []);
});
test('a dead link is replaced at once instead of being tried again', async t => {
  const s = await setup(t, 'dead', ['good']), r = await s.get();
  assert.equal(r.status, 206); assert.ok(r.body.equals(SONG.subarray(0, MB))); assert.deepEqual(s.hits, ['dead@0', 'good@0']); assert.equal(s.fell(), 0);
});
test('a link that dies in the middle of a song goes on at the same place', async t => {
  const s = await setup(t, 'half', ['dead2', 'good']), r = await s.get(`bytes=${MB}-`);
  assert.equal(r.status, 206); assert.ok(r.body.equals(SONG.subarray(MB, 2 * MB))); assert.deepEqual(s.asked, ['half', 'dead2']);
});
test('another recording length never gets glued into the middle, but may start the song', async t => {
  const mid = await setup(t, 'half', [['good', 2000000]]); assert.equal((await mid.get(`bytes=${MB}-`)).status, 502);
  const start = await setup(t, 'dead', [['good', 2000000]]); assert.equal((await start.get()).cr, `bytes 0-${MB - 1}/2000000`);
});
test('gives up after two new links: yt-dlp takes over at the start, an error later on', async t => {
  const a = await setup(t, 'dead', ['dead2', 'dead3', 'good']); assert.equal((await a.get()).body.toString(), 'fallback'); assert.equal(a.asked.length, 2);
  const b = await setup(t, 'half', [null]); assert.equal((await b.get(`bytes=${MB}-`)).status, 502); assert.equal(b.fell(), 0);
});
test('Windows: helpers always start hidden and never detached', () => {
  assert.deepEqual(P.opts({ detached: true, stdio: 'ignore' }, true), { detached: false, stdio: 'ignore', windowsHide: true });
  assert.equal(P.opts({ detached: true }, false).detached, true);
  assert.equal(P.opts(undefined, true).windowsHide, true);
});
test('main.js starts and stops its helpers through proc.js', () => {
  const s = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8');
  assert.match(s, /\{ spawn, execFile, stop \} = require\('\.\/proc\.js'\)/); assert.doesNotMatch(s, /\} = require\('child_process'\)/); assert.doesNotMatch(s, /process\.kill\(-/);
});
test('stop() ends a helper and the programs it started', { skip: process.platform === 'win32' }, async () => {
  const p = P.spawn('sh', ['-c', 'sleep 30 & echo $!; wait'], { detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
  const kid = +(await new Promise(ok => p.stdout.once('data', d => ok(String(d)))));
  P.stop(p); await new Promise(ok => p.once('exit', ok)); await new Promise(ok => setTimeout(ok, 100));
  const st = (() => { try { return fs.readFileSync(`/proc/${kid}/stat`, 'utf8').split(') ')[1][0]; } catch (e) { return 'gone'; } })();
  assert.ok(st === 'gone' || st === 'Z', st);
});
