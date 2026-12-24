const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron');
const { spawn, execFile } = require('child_process');
const BIN=n=>{const p=require('path').join(process.resourcesPath||'','bin',n+(process.platform==='win32'?'.exe':''));return require('fs').existsSync(p)?p:n};const YTDLP=BIN('yt-dlp'),FFMPEG=BIN('ffmpeg');
const http = require('http');
require('https').globalAgent = new (require('https').Agent)({ keepAlive: true, maxSockets: 16 });
const path = require('path');
const os = require('os');
app.commandLine.appendSwitch('enable-features', 'MediaSessionService,HardwareMediaKeyHandling');
app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
if (process.platform === 'linux') { app.commandLine.appendSwitch('force-color-profile', 'srgb'); app.commandLine.appendSwitch('disable-features', 'WaylandWpColorManagerV1,WaylandColorManagementV1'); }
const PORT = 47822;
process.on('uncaughtException', () => {});
process.on('unhandledRejection', () => {});
if (!app.requestSingleInstanceLock()) app.quit();
const FMT = 'bestaudio[ext=webm]/bestaudio';
const cache = new Map();
const fs = require('fs');
const CF = path.join(os.homedir(), '.cache', 'sovrn-info.json');
let disk = {}; try { disk = JSON.parse(fs.readFileSync(CF, 'utf8')); } catch (e) {}
let svT = 0;
function saveDisk() { clearTimeout(svT); svT = setTimeout(() => { try { fs.mkdirSync(path.dirname(CF), { recursive: true }); fs.writeFileSync(CF, JSON.stringify(disk)); } catch (e) {} }, 500); }
const DTTL = 5 * 3600 * 1000;
for (const k in disk) if (!disk[k] || !(Date.now() - disk[k].at < DTTL)) delete disk[k]; // links that no longer work
// Local songs (see local.js). Only SOVRN's own window knows LKEY, so a website cannot read the user's files through this server.
const LM = require('./local.js'), LKEY = require('crypto').randomBytes(16).toString('hex');
const local = LM.create({ dir: app.getPath('userData'), musicDir: (() => { try { return app.getPath('music'); } catch (e) { return ''; } })(), ffmpeg: FFMPEG, coverBase: 'http://127.0.0.1:' + PORT + '/cover/' });
const localList = e => local.scan((n, all) => { if ((n % 10 === 0 || n === all) && !e.sender.isDestroyed()) e.sender.send('local-prog', n, all); }).catch(x => ({ error: x.message, folders: [], songs: [] }));
ipcMain.handle('local-list', localList);
ipcMain.handle('local-remove', (e, d) => { local.removeFolder(d); return localList(e); });
ipcMain.handle('local-add', async e => {
  const r = await require('electron').dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Choose a music folder', properties: ['openDirectory', 'multiSelections'] });
  if (!r.canceled) r.filePaths.forEach(local.addFolder);
  return !r.canceled;
});
let _wq=[],_wr=0;
function warm(urls){for(const u of urls||[]){if(u&&!LM.isLocal(u)&&!cache.has(u)&&!(disk[u]&&Date.now()-disk[u].at<DTTL))_wq.push(u)}_wpump()}
function _wpump(){while(_wr<4&&_wq.length){const u=_wq.shift();_wr++;getInfo(u).catch(()=>{}).finally(()=>{_wr--;_wpump()})}}
ipcMain.handle('warm',(e,urls)=>{warm(Array.isArray(urls)?urls:[urls]);return 1});

function getInfo(u) {
  const c = cache.get(u);
  if (c && Date.now() - c.at < 15 * 60 * 1000) return c.p;
  const d = disk[u];
  if (d && Date.now() - d.at < DTTL) { const pd = Promise.resolve(d.info); cache.set(u, { at: Date.now(), p: pd }); return pd; }
  const p = new Promise((resolve, reject) => {
    execFile(YTDLP, ['-q', '--no-playlist', '--no-warnings', '--no-check-formats', '--no-cache-dir', '-f', FMT, '-j', u], { maxBuffer: 64 * 1024 * 1024 }, (err, out) => {
      if (err) { cache.delete(u); return reject(err); }
      try { const j = JSON.parse(out); const slim = { url: j.url, duration: j.duration, protocol: j.protocol, http_headers: j.http_headers }; disk[u] = { at: Date.now(), info: slim }; saveDisk(); resolve(slim); } catch (e) { cache.delete(u); reject(e); }
    });
  });
  cache.set(u, { at: Date.now(), p });
  return p;
}
const vcache = new Map();
const vbad = new Set();
function getVInfo(u, h, f) {
  const k = u + '|' + h + '|' + f;
  const c = vcache.get(k);
  if (c && Date.now() - c.at < 15 * 60 * 1000) return c.p;
  const fmt = 'bv*' + (h > 0 ? '[height<=' + h + ']' : '') + (f > 0 ? '[fps<=' + f + ']' : '');
  const p = new Promise((ok, bad) => execFile(YTDLP, ['-q', '--no-playlist', '--no-warnings', '--extractor-args', 'youtube:player_client=android_vr', '-f', fmt + '[vcodec^=avc1]/' + fmt + '/bv*/b', '-j', u], { maxBuffer: 64 * 1024 * 1024 }, (e, out) => {
    if (e) { vcache.delete(k); return bad(e); }
    try { const j = JSON.parse(out); ok({ url: j.url, http_headers: j.http_headers, protocol: j.protocol }); } catch (x) { vcache.delete(k); bad(x); }
  }));
  vcache.set(k, { at: Date.now(), p });
  return p;
}
function pipeV(res, u, h, f) {
  const fmt = 'bv*' + (h > 0 ? '[height<=' + h + ']' : '') + (f > 0 ? '[fps<=' + f + ']' : '');
  const yp = spawn(YTDLP, ['-q', '--no-warnings', '--no-playlist', '-f', fmt + '[vcodec^=avc1]/' + fmt + '/bv*', '-o', '-', u], { stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  res.writeHead(200, { 'Content-Type': 'video/mp4' });
  const ff = spawn(FFMPEG, ['-v', 'quiet', '-i', 'pipe:0', '-c', 'copy', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
  yp.stdout.pipe(ff.stdin);
  ff.stdin.on('error', () => {});
  ff.stdout.pipe(res);
  yp.on('error', () => { try { res.end(); } catch (e) {} });
  ff.on('error', () => { try { res.end(); } catch (e) {} });
  res.on('close', () => { try { process.kill(-yp.pid); } catch (e) { try { yp.kill(); } catch (e2) {} } try { ff.kill(); } catch (e) {} });
}
function vproxy(req, res, info, vu, vh, vf) {
  const _vc = Number(((info.url || '').match(/[?&]clen=(\d+)/) || [])[1]);
  const _go = n => curlStream(req, res, info, n, () => pipeV(res, vu, vh, vf));
  if (_vc) return _go(_vc);
  if (info._cl) return _go(info._cl);
  const ha = ['-s', '-D', '-', '-o', '/dev/null', '-L', '-r', '0-0'];
  for (const [k, v] of Object.entries(info.http_headers || {})) ha.push('-H', k + ': ' + v);
  ha.push(info.url);
  return execFile('curl', ha, (e, out) => { const m = /content-range:\s*bytes\s+\d+-\d+\/(\d+)/i.exec(out || ''); if (m) { info._cl = +m[1]; return _go(info._cl); } pipeV(res, vu, vh, vf); });
  const h = Object.assign({}, info.http_headers || {});
  if (req.headers.range) h.Range = req.headers.range;
  let cur = null;
  const go = (u2, n) => {
    const mod = u2.startsWith('https') ? require('https') : require('http');
    cur = mod.get(u2, { headers: h }, up => {
      if (up.statusCode >= 300 && up.statusCode < 400 && up.headers.location && n < 5) { up.resume(); return go(new URL(up.headers.location, u2).href, n + 1); }
      if (up.statusCode >= 400) { up.resume(); vbad.add(vu); return pipeV(res, vu, vh, vf); }
      const oh = {};
      for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges']) if (up.headers[k]) oh[k] = up.headers[k];
      res.writeHead(up.statusCode, oh); up.pipe(res);
    });
    cur.on('error', () => { try { res.end(); } catch (e) {} });
  };
  go(info.url, 0);
  res.on('close', () => { try { cur.destroy(); } catch (e) {} });
}
function curlStream(req, res, info, cl, fallback) {
  const CH = 1024 * 1024;
  let a = 0, b = cl - 1;
  const m = (req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
  if (m) { if (m[1] !== '') a = +m[1]; if (m[2] !== '') b = Math.min(+m[2], cl - 1); }
  if (a >= cl) { res.writeHead(416, { 'Content-Range': 'bytes */' + cl }); return res.end(); }
  const e = Math.min(b, a + CH - 1);
  const mime = decodeURIComponent(((info.url.match(/[?&]mime=([^&]+)/) || [])[1]) || 'audio%2Fwebm');
  const args = ['-s', '-f', '-L'];
  for (const [k, v] of Object.entries(info.http_headers || {})) args.push('-H', k + ': ' + v);
  args.push(info.url + (info.url.includes('?') ? '&' : '?') + 'range=' + a + '-' + e);
  let sent = false, tries = 0, cp = null, dead = false;
  const head = () => { sent = true; res.writeHead(206, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Length': e - a + 1, 'Content-Range': 'bytes ' + a + '-' + e + '/' + cl }); };
  const fail = () => { if (sent) return; if (a === 0) { try { fallback(); } catch (x) {} } else { try { res.writeHead(502); res.end(); } catch (x) {} } };
  const run = () => {
    cp = spawn('curl', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    cp.stdout.on('data', d => { if (!sent) head(); res.write(d); });
    cp.on('error', fail);
    cp.on('close', c => { if (dead) return; if (!sent) { if (c === 22 && tries++ < 2) return setTimeout(run, 150); fail(); } else { try { res.end(); } catch (x) {} } });
  };
  res.on('close', () => { dead = true; try { cp.kill(); } catch (x) {} });
  run();
}
http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const url = new URL(req.url, 'http://x');
  const u = url.searchParams.get('u');
  if (url.pathname.startsWith('/cover/')) return local.cover(url.pathname.slice(7), res);
  if (req.headers['x-sovrn'] !== LKEY) { res.writeHead(403); return res.end(); }
  if (LM.isLocal(u)) return local.serve(req, res, url);
  if (!/^https?:\/\//i.test(u || '')) { res.writeHead(400); return res.end(); }
  if (url.pathname === '/vi') {
    getVInfo(u, Number(url.searchParams.get('h')) || 0, Number(url.searchParams.get('f')) || 0).catch(() => {});
    res.writeHead(204); return res.end();
  }
  if (url.pathname === '/v') {
    if (true) return pipeV(res, u, Number(url.searchParams.get('h')) || 0, Number(url.searchParams.get('f')) || 0);
    getVInfo(u, Number(url.searchParams.get('h')) || 0, Number(url.searchParams.get('f')) || 0).then(info => {
      if (!info.url || !/^https?$/.test(info.protocol || '')) { res.writeHead(415); return res.end(); }
      vproxy(req, res, info, u, Number(url.searchParams.get('h')) || 0, Number(url.searchParams.get('f')) || 0);
    }).catch(() => { res.writeHead(500); res.end(); });
    return;
  }
  try {
    const info = await getInfo(u);
    if (url.pathname === '/i') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ duration: info.duration || 0, direct: !!info.url && /^https?$/.test(info.protocol || '') }));
    }
    const _cl = Number(((info.url || '').match(/[?&]clen=(\d+)/) || [])[1]);
    if (info.url && /^https?$/.test(info.protocol || '') && !url.searchParams.get('t') && _cl) {
      return curlStream(req, res, info, _cl, () => {
        res.writeHead(200, { 'Content-Type': 'audio/webm' });
        const yp = spawn(YTDLP, ['-q', '--no-warnings', '--no-playlist', '-f', FMT, '-o', '-', u], { stdio: ['ignore', 'pipe', 'ignore'], detached: true });
        yp.stdout.pipe(res);
        res.on('close', () => { try { process.kill(-yp.pid); } catch (e) {} });
      });
    }
    if (info.url && /^https?$/.test(info.protocol || '') && !url.searchParams.get('t')) {
      const h = Object.assign({}, info.http_headers || {});
      if (req.headers.range) h.Range = req.headers.range;
      let cur = null;
      const go = (u2, n) => {
        const mod = u2.startsWith('https') ? require('https') : require('http');
        cur = mod.get(u2, { headers: h }, up => {
          if (up.statusCode >= 300 && up.statusCode < 400 && up.headers.location && n < 5) { up.resume(); return go(new URL(up.headers.location, u2).href, n + 1); }
          if (up.statusCode >= 400) {
            up.resume();
            try { delete disk[u]; cache.delete(u); } catch (e) {}
            res.writeHead(200, { 'Content-Type': 'audio/webm' });
            const yp = spawn(YTDLP, ['-q', '--no-warnings', '--no-playlist', '-f', FMT, '-o', '-', u], { stdio: ['ignore', 'pipe', 'ignore'], detached: true });
            yp.stdout.pipe(res);
            res.on('close', () => { try { process.kill(-yp.pid); } catch (e) {} });
            return;
          }
          const oh = {};
          for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges']) if (up.headers[k]) oh[k] = up.headers[k];
          res.writeHead(up.statusCode, oh); up.pipe(res);
        });
        cur.on('error', () => { try { res.end(); } catch (e) {} });
      };
      go(info.url, 0);
      res.on('close', () => { try { cur.destroy(); } catch (e) {} });
      return;
    }
    const t = Math.max(0, Number(url.searchParams.get('t')) || 0);
    const hdrs = Object.entries(info.http_headers || {}).map(([k, v]) => k + ': ' + v).join('\r\n') + '\r\n';
    const args = ['-loglevel', 'quiet', '-headers', hdrs];
    if (t > 0) args.push('-ss', String(t));
    args.push('-i', info.url, '-vn', '-c:a', 'libopus', '-b:a', '128k', '-f', 'webm', 'pipe:1');
    res.writeHead(200, { 'Content-Type': 'audio/webm' });
    const p = spawn(FFMPEG, args, { stdio: ['ignore', 'pipe', 'ignore'], detached: true });
    p.stdout.pipe(res);
    res.on('close', () => { try { process.kill(-p.pid); } catch (e) {} });
  } catch (e) { res.writeHead(500); res.end(); }
}).listen(PORT, '127.0.0.1');
ipcMain.handle('import-pl', async (e, link) => {
  try {
    link = String(link || '').trim();
    if (/spotify\.com\/playlist\//.test(link)) {
      const id = (link.match(/playlist\/([A-Za-z0-9]+)/) || [])[1];
      const html = await (await fetch('https://open.spotify.com/embed/playlist/' + id, { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
      const j = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
      const ent = j.props.pageProps.state.data.entity;
      const src = (ent.trackList || []).slice(0, 100);
      const tracks = [];
      const S = require('./search.js');
      for (let i = 0; i < src.length; i += 5) {
        const part = await Promise.all(src.slice(i, i + 5).map(t => S.search((t.title || '') + ' ' + (t.subtitle || ''), 'YouTube Music').then(r => r && r[0]).catch(() => null)));
        okSongs(part).forEach(r => { if (r && r.url) tracks.push({ title: r.title, artist: r.artist, thumb: r.thumb, url: r.url, source: r.source }); });
      }
      try { warm(tracks.map(t => t.url)); } catch (e) {} return { ok: true, name: ent.name || 'Spotify playlist', total: src.length, tracks };
    }
    if (/^https?:\/\/([\w-]+\.)*(youtube\.com|youtu\.be)\//i.test(link)) {
      const out = await new Promise((ok, bad) => execFile(YTDLP, ['-q', '--no-warnings', '--flat-playlist', '-J', link], { maxBuffer: 128 * 1024 * 1024, timeout: 90000 }, (er, o) => er ? bad(er) : ok(o)));
      const j = JSON.parse(out);
      const tracks = (j.entries || []).filter(x => x && x.id).map(x => ({ title: x.title, artist: (x.uploader || x.channel || '').replace(/ - Topic$/, ''), thumb: 'https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg', url: 'https://www.youtube.com/watch?v=' + x.id, source: 'YouTube' }));
      return { ok: true, name: j.title || 'YouTube playlist', total: tracks.length, tracks };
    }
    return { ok: false, error: 'Use a Spotify or YouTube playlist link' };
  } catch (er) { return { ok: false, error: String(er.message || er).slice(0, 120) }; }
});
ipcMain.handle('cache-stats', () => ({ n: Object.keys(disk).length }));
ipcMain.handle('cache-clear', () => { disk = {}; cache.clear(); saveDisk(); return 1; });
ipcMain.handle('artist-img', async (e, name) => {
  try {
    const r = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', { method: 'POST', headers: { 'content-type': 'application/json', 'origin': 'https://music.youtube.com' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241127.01.00', hl: 'en' } }, query: String(name), params: 'EgWKAQIgAWoKEAkQChAFEAMQBA==' }) });
    const j = await r.json();
    const find = o => { if (!o || typeof o !== 'object') return null;
      const li = o.musicResponsiveListItemRenderer;
      if (li && JSON.stringify(li.navigationEndpoint || {}).includes('MUSIC_PAGE_TYPE_ARTIST')) {
        const t = li.thumbnail && li.thumbnail.musicThumbnailRenderer && li.thumbnail.musicThumbnailRenderer.thumbnail.thumbnails;
        if (t && t.length) return t[t.length - 1].url; }
      for (const k in o) { const x = find(o[k]); if (x) return x; } return null; };
    const u = find(j);
    return u ? u.replace(/=w\d+-h\d+[^"]*$/, '=w512-h512-l90-rj') : '';
  } catch (err) { return ''; }
});
const scache = new Map();
// Covers end up inside the page's HTML and CSS, so only plain web addresses get through.
const okThumb = t => /^https?:\/\/[^\s"'<>\\()]+$/.test(t || '') ? t : '';
const okSongs = L => (L || []).filter(x => x && /^https?:\/\//i.test(x.url || '')).map(x => Object.assign(x, { thumb: okThumb(x.thumb) }));
// extra lyrics sources
const lyrClean=s=>(s||'').replace(/\s*[\(\[][^\)\]]*[\)\]]/g,'').replace(/\s+(ft\.?|feat\.?|featuring)\s.*$/i,'').replace(/\s*-\s*topic$/i,'').trim();
const lyrGet=async(u,o={})=>{const r=await fetch(u,{...o,signal:AbortSignal.timeout(7000),headers:{'User-Agent':'Mozilla/5.0',...(o.headers||{})}});if(!r.ok)throw 0;return r};
const isLrc=s=>/\[\d+:\d+/.test(s||'');
async function lyrLrclibGet(a,t){const j=await (await lyrGet('https://lrclib.net/api/get?artist_name='+encodeURIComponent(a)+'&track_name='+encodeURIComponent(t))).json();if(j.syncedLyrics)return{synced:j.syncedLyrics};if(j.plainLyrics)return{plain:j.plainLyrics};throw 0}
async function lyrNetease(a,t){const h={headers:{Referer:'https://music.163.com'}};const s=await (await lyrGet('https://music.163.com/api/search/get?type=1&limit=5&s='+encodeURIComponent(a+' '+t),h)).json();const id=s&&s.result&&s.result.songs&&s.result.songs[0]&&s.result.songs[0].id;if(!id)throw 0;const l=await (await lyrGet('https://music.163.com/api/song/lyric?lv=1&kv=1&tv=-1&id='+id,h)).json();const x=l&&l.lrc&&l.lrc.lyric;if(!x)throw 0;return isLrc(x)?{synced:x}:{plain:x}}
async function lyrKugou(a,t){const s=await (await lyrGet('https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword='+encodeURIComponent(a+' - '+t))).json();const c=s&&s.candidates&&s.candidates[0];if(!c)throw 0;const d=await (await lyrGet('https://lyrics.kugou.com/download?ver=1&client=pc&fmt=lrc&charset=utf8&id='+c.id+'&accesskey='+c.accesskey)).json();if(!d.content)throw 0;const x=Buffer.from(d.content,'base64').toString('utf8');return isLrc(x)?{synced:x}:{plain:x}}
async function lyrOvh(a,t){const j=await (await lyrGet('https://api.lyrics.ovh/v1/'+encodeURIComponent(a)+'/'+encodeURIComponent(t))).json();if(!j.lyrics)throw 0;return{plain:j.lyrics}}
async function lyrGenius(a,t){const s=await (await lyrGet('https://genius.com/api/search/song?per_page=5&q='+encodeURIComponent(a+' '+t))).json();const hits=(s&&s.response&&s.response.sections&&s.response.sections[0]&&s.response.sections[0].hits)||[];const h=hits.find(x=>x.result&&x.result.url&&x.result.lyrics_state==='complete')||hits[0];if(!h||!h.result||!h.result.url)throw 0;const html=await (await lyrGet(h.result.url)).text();const out=[];const parts=html.split('data-lyrics-container="true"');for(let i=1;i<parts.length;i++){let p=parts[i];p=p.slice(p.indexOf('>')+1);let d=1,j=0,mm;const re=/<(\/?)div\b[^>]*>/g;while((mm=re.exec(p))){d+=mm[1]?-1:1;if(d===0){j=mm.index;break}}out.push(j?p.slice(0,j):p)}if(!out.length)throw 0;let x=out.join('\n').replace(/<div[^>]*data-exclude-from-selection[^>]*>[\s\S]*?<\/div>/gi,'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&#x([0-9a-f]+);/gi,(q,c)=>String.fromCodePoint(parseInt(c,16))).replace(/&#(\d+);/g,(q,c)=>String.fromCodePoint(+c)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/&lt;|&gt;|[<>]/g,'').replace(/\n{3,}/g,'\n\n').trim();if(x.length<20)throw 0;return{plain:x}}
const lyrFind=((h)=>h)(async(e,q)=>{const a=lyrClean(q.artist),t=lyrClean(q.title);const res=await Promise.allSettled([lyrLrclibGet,lyrNetease,lyrKugou,lyrGenius,lyrOvh].map(f=>f(a,t)));const ok=res.filter(r=>r.status==='fulfilled').map(r=>r.value);return ok.find(o=>o.synced)||(()=>{const p=ok.find(o=>o.plain);return p?{plain:p.plain.replace(/[<>]/g,'')}:null})()});
async function lyrLrclibSearch(a,t){const r=await (await lyrGet('https://lrclib.net/api/search?q='+encodeURIComponent(a+' '+t))).json();const x=(r||[]).find(e=>e.syncedLyrics)||(r||[])[0];if(x&&x.syncedLyrics)return{synced:x.syncedLyrics};if(x&&x.plainLyrics)return{plain:x.plainLyrics.replace(/[<>]/g,'')};throw 0}
ipcMain.handle('lyrics',async(e,q)=>{let r=null;try{r=await lyrFind(e,q)}catch(x){}if(r&&r.synced)return r;
 try{const S=require('./search.js');const oa=lyrClean(q.artist).replace(/\s*-\s*topic$/i,''),ot=lyrClean(q.title);
  const res=await S.search((ot+' '+oa).trim(),'YouTube Music');
  for(const x of (res||[]).slice(0,2)){if(!x||!x.title)continue;const na=lyrClean(x.artist||''),nt=lyrClean(x.title);
   if(na.toLowerCase()===oa.toLowerCase()&&nt.toLowerCase()===ot.toLowerCase())continue;
   const s=await lyrLrclibSearch(na,nt).catch(()=>null);if(s&&s.synced)return s;
   const f=await lyrFind(e,{artist:na,title:nt}).catch(()=>null);if(f&&f.synced)return f;
   if(!r)r=s||f}}catch(x){}
 return r});
ipcMain.handle('search', (e, q, s) => {
  const k = s + '|' + q;
  const c = scache.get(k);
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.r;
  return require('./search.js').search(q, s).catch(() => []).then(okSongs).then(r => {
    if (r && r.length) { scache.set(k, { at: Date.now(), r }); try { warm(r.slice(0, 10).map(x => x.url)); } catch (e) {} }
    try { (r || []).slice(0, 6).forEach(x => { if (x && x.url) getInfo(x.url).catch(() => {}); }); } catch (x) {}
    return r;
  });
});
const _we={cfg:undefined,mt:0,c:null};
function weFind(){const fs=require('fs');const roots=[];try{const o=require('child_process').execFileSync('reg',['query','HKCU\\Software\\Valve\\Steam','/v','SteamPath'],{encoding:'utf8',timeout:3000,windowsHide:true});const m=o.match(/SteamPath\s+REG_SZ\s+(.+)/);if(m)roots.push(m[1].trim());}catch(e){}
roots.push('C:\\Program Files (x86)\\Steam','C:\\Program Files\\Steam');const libs=[];for(const s of roots){libs.push(s);try{const v=fs.readFileSync(path.join(s,'steamapps','libraryfolders.vdf'),'utf8');for(const m of v.matchAll(/"path"\s+"([^"]+)"/g))libs.push(m[1].replace(/\\\\/g,'\\'));}catch(e){}}
for(const l of libs){const p=path.join(l,'steamapps','common','wallpaper_engine','config.json');try{if(fs.existsSync(p))return p;}catch(e){}}return null;}
function weColor(){if(process.platform!=='win32')return null;const fs=require('fs');try{if(_we.cfg===undefined)_we.cfg=weFind();if(!_we.cfg)return null;const mt=fs.statSync(_we.cfg).mtimeMs;if(mt===_we.mt)return _we.c;_we.mt=mt;_we.c=null;
const j=JSON.parse(fs.readFileSync(_we.cfg,'utf8'));let file=null;(function walk(o,inSel){if(!o||typeof o!=='object'||file)return;for(const k in o){const v=o[k];const s=inSel||/selectedwallpapers/i.test(k);if(s&&k==='file'&&typeof v==='string'){file=v;return;}walk(v,s);}})(j,false);
if(!file)return null;const dir=/\.json$/i.test(file)?path.dirname(file):(fs.existsSync(file)&&fs.statSync(file).isDirectory()?file:path.dirname(file));
let pj={};try{pj=JSON.parse(fs.readFileSync(path.join(dir,'project.json'),'utf8'));}catch(e){}
const sc=pj&&pj.general&&pj.general.properties&&pj.general.properties.schemecolor&&pj.general.properties.schemecolor.value;
if(typeof sc==='string'){const f=sc.trim().split(/\s+/).map(Number);if(f.length>=3&&f.every(n=>!isNaN(n))){_we.c='#'+f.slice(0,3).map(n=>Math.round(Math.max(0,Math.min(1,n))*255).toString(16).padStart(2,'0')).join('');return _we.c;}}
const cands=[pj.preview,'preview.jpg','preview.png','preview.jpeg'].filter(Boolean);
for(const n of cands){const img=nativeImage.createFromPath(path.join(dir,n));if(img.isEmpty())continue;const b=img.resize({width:24,height:24}).toBitmap();let R=0,G=0,B=0,W=0;for(let i=0;i<b.length;i+=4){const bl=b[i],g=b[i+1],r=b[i+2];const mx=Math.max(r,g,bl),mn=Math.min(r,g,bl);const w=(mx-mn)/255*(mx/255)+0.02;R+=r*w;G+=g*w;B+=bl*w;W+=w;}if(W>0){_we.c='#'+[R,G,B].map(x=>Math.round(x/W).toString(16).padStart(2,'0')).join('');return _we.c;}}
}catch(e){}return _we.c;}
ipcMain.handle('theme', () => new Promise(r => {
  if (process.platform !== 'linux') { const _w = weColor(); if (_w) return r({ accent: _w }); try { const c = require('electron').systemPreferences.getAccentColor(); return r({ accent: '#' + c.slice(0, 6) }); } catch (e) { return r(null); } }
  const code = "import sys,json,os;h=os.path.expanduser('~/jarvis');sys.path.insert(0,h);os.chdir(h);import jarvis_theme;print(json.dumps(jarvis_theme.load_colors()))";
  execFile(os.homedir() + '/jarvis/venv/bin/python', ['-c', code], { timeout: 5000 }, (err, out) => { try { r(JSON.parse(out)); } catch (e) { r(null); } });
}));
let tray, win;
const DESK = require('./desk/main.js');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 900, height: 640, ...DESK.bounds(), show: !DESK.startHidden(), title: 'SOVRN', ...(process.platform === 'win32' ? { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' } : process.platform === 'darwin' ? { vibrancy: 'under-window', transparent: true, backgroundColor: '#00000000' } : { transparent: true, backgroundColor: '#00000000' }), autoHideMenuBar: true,
    icon: path.join(__dirname, 'sovrn-icon.png'), webPreferences: { nodeIntegration: true, contextIsolation: false } });
  w.webContents.session.webRequest.onBeforeSendHeaders({ urls: ['http://127.0.0.1:' + PORT + '/*'] }, (d, cb) => cb({ requestHeaders: Object.assign(d.requestHeaders, { 'X-Sovrn': LKEY }) }));
  w.loadFile(path.join(__dirname, 'index.html'));
  win = w;
  w.on('close', e => { if (!app.isQuitting && !DESK.conf().closeQuit) { e.preventDefault(); w.hide(); } });
  const show = () => { if (w.isMinimized()) w.restore(); w.show(); w.focus(); };
  const cmd = c => w.webContents.send('tray', c);
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'sovrn-icon.png')).resize({ width: 22, height: 22 }));
  require('./account/main.js').setup({ win: w });
  DESK.setup({ win: w, tray, show, local, quit: () => { app.isQuitting = true; app.quit(); } }); // also fills the tray menu
  tray.on('click', () => w.isVisible() ? w.hide() : show());
  app.on('second-instance', (e, argv) => { const c = DESK.cmdOf(argv); if (c === 'mini') w.webContents.send('tray', 'mini'); else if (c) cmd(c); else show(); }); // "sovrn --next" and friends control the running copy
});
app.on('before-quit', () => { app.isQuitting = true; });
app.on('window-all-closed', () => app.quit());
ipcMain.handle('radio', async (e, id) => { try { if (!/^[\w-]{11}$/.test(id || '')) return [];
  const r = await fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/json', 'origin': 'https://music.youtube.com', 'user-agent': 'Mozilla/5.0' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241127.01.00', hl: 'en' } }, videoId: id, playlistId: 'RDAMVM' + id, isAudioOnly: true }) });
  const j = await r.json(); const out = [];
  const walk = o => { if (!o || typeof o !== 'object') return; const p = o.playlistPanelVideoRenderer;
    if (p && p.videoId) { const th = (p.thumbnail && p.thumbnail.thumbnails) || []; const by = (p.longBylineText || p.shortBylineText || {}).runs || [];
      const lt = (((p.lengthText || {}).runs || [{}])[0] || {}).text || ''; const m = lt.match(/^(?:(\d+):)?(\d+):(\d+)$/);
      out.push({ title: (((p.title || {}).runs || [{}])[0] || {}).text || '', artist: (by[0] || {}).text || '', album: '', thumb: th.length ? th[th.length - 1].url : '',
        url: 'https://www.youtube.com/watch?v=' + p.videoId, source: 'YouTube Music', duration: m ? (+m[1] || 0) * 3600 + (+m[2]) * 60 + (+m[3]) : 0 }); return; }
    for (const k in o) walk(o[k]); };
  walk(j); const s = new Set(); return okSongs(out).filter(x => !s.has(x.url) && s.add(x.url));
} catch (err) { return []; } });
;(()=>{const E=require('electron');E.ipcMain.handle('upd-check',async()=>{const cur=E.app.getVersion(),num=v=>String(v||'').replace(/^v/,'').split('.').map(n=>parseInt(n)||0),newer=(x,y)=>{x=num(x);y=num(y);for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);return false};
try{const r=await fetch('https://api.github.com/repos/Sirovael/SOVRN/releases?per_page=20',{headers:{'User-Agent':'SOVRN','Accept':'application/vnd.github+json'}});if(!r.ok)throw new Error('GitHub answered '+r.status);
const L=(await r.json()).filter(x=>x&&!x.draft&&!x.prerelease&&/^v?\d+\.\d+/.test(x.tag_name||'')).sort((x,y)=>newer(x.tag_name,y.tag_name)?-1:1),top=L[0]||{},ext=process.platform==='win32'?/\.exe$/i:/\.AppImage$/i;
return {cur,tag:String(top.tag_name||'').replace(/^v/,''),url:top.html_url||'https://github.com/Sirovael/SOVRN/releases',size:((top.assets||[]).find(x=>ext.test(x.name||''))||{}).size||0,self:process.platform==='win32'&&E.app.isPackaged||!!process.env.APPIMAGE,
notes:L.filter(x=>newer(x.tag_name,cur)).slice(0,8).map(x=>({v:String(x.tag_name).replace(/^v/,''),at:x.published_at||'',text:String(x.body||'').slice(0,20000)}))}}catch(e){return {cur,err:String(e&&e.message||e)}}});E.ipcMain.handle('upd-open',(e,u)=>{if(/^https:\/\/github\.com\//.test(u))E.shell.openExternal(u)})})();
;(()=>{const E=require('electron');let au=null;try{au=require('electron-updater').autoUpdater;au.autoDownload=false;au.autoInstallOnAppQuit=true;}catch(e){}
E.ipcMain.handle('upd-install',async(ev)=>{if(!au||!(process.platform==='win32'||process.env.APPIMAGE))return {err:'manual'};const send=(t,d)=>{try{ev.sender.send('upd-prog',t,d)}catch(e){}};try{au.removeAllListeners('download-progress');au.on('download-progress',p=>send('p',Math.round(p.percent||0)));const r=await au.checkForUpdates();if(!r||!r.updateInfo)return {err:'none'};await au.downloadUpdate();send('done');setTimeout(()=>{E.app.isQuitting=true;au.quitAndInstall(false,true)},800);return {ok:true}}catch(e){return {err:String(e&&e.message||e)}}});})();

;(()=>{const E=require('electron');const C=new Map();E.ipcMain.handle('yt-rec',(e,br,force,n)=>new Promise(ok=>{br=String(br||'');n=Math.min(400,Math.max(20,Number(n)||60));const ck=br+'|'+n;if(!/^[a-z]+$/.test(br))return ok({ok:false,error:'bad browser'});const c=C.get(ck);if(!force&&c&&Date.now()-c.at<6e5)return ok(c.v);
execFile(YTDLP,['--no-warnings','--cookies-from-browser',br,'--flat-playlist','--playlist-end',String(n),'-J',':ytrec'],{maxBuffer:64*1024*1024,timeout:120000,windowsHide:true},(err,out,se)=>{if(err)return ok({ok:false,error:(String(se||err.message).split('\n').filter(Boolean).pop()||'failed').replace(/^ERROR:\s*/,'').slice(0,200)});try{const j=JSON.parse(out);const items=(j.entries||[]).filter(x=>x&&x.id&&/^[\w-]{11}$/.test(x.id)).map(x=>({title:x.title||'',artist:(x.channel||x.uploader||'').replace(/ - Topic$/,''),thumb:'https://i.ytimg.com/vi/'+x.id+'/mqdefault.jpg',url:'https://www.youtube.com/watch?v='+x.id,source:'YouTube',rec:1}));const v={ok:true,items};C.set(ck,{at:Date.now(),v});ok(v)}catch(x){ok({ok:false,error:'bad reply from YouTube'})}})}))})();
