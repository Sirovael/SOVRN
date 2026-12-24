// Sends one piece (up to 1 MB) of a song from its direct link to the player, through curl.
// YouTube hands out links that answer 403, some from the start and some only after the first MB. Such a link never works again,
// so it is replaced by a new one (refresh) and the piece is asked for again. The player only hears about it when that fails too.
const { spawn } = require('./proc.js');
const CH = 1024 * 1024, NEW = 2;
const clen = info => Number(((info && info.url || '').match(/[?&]clen=(\d+)/) || [])[1]) || 0;

function curlStream(req, res, info, { refresh, fallback }) {
  const m = (req.headers.range || '').match(/bytes=(\d*)-(\d*)/);
  const a = m && m[1] !== '' ? +m[1] : 0, last = m && m[2] !== '' ? +m[2] : Infinity;
  let cl = clen(info), sent = false, fresh = 0, cp = null, dead = false;
  if (a >= cl) { res.writeHead(416, { 'Content-Range': 'bytes */' + cl }); return res.end(); }
  const end = () => Math.min(last, cl - 1, a + CH - 1);
  const head = () => {
    sent = true; const e = end(), mime = decodeURIComponent(((info.url.match(/[?&]mime=([^&]+)/) || [])[1]) || 'audio%2Fwebm');
    res.writeHead(206, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Length': e - a + 1, 'Content-Range': 'bytes ' + a + '-' + e + '/' + cl });
  };
  const fail = () => { if (dead || sent) return; if (a === 0) { try { fallback(); } catch (x) {} } else { try { res.writeHead(502); res.end(); } catch (x) {} } };
  const again = () => {
    if (fresh++ >= NEW) return fail();
    refresh(info).then(n => {
      if (dead) return;
      const l = clen(n); if (!l || (a > 0 && l !== cl)) return fail(); // another recording cannot go on in the middle of this one
      info = n; cl = l; run();
    }).catch(fail);
  };
  const run = () => {
    const args = ['-s', '-f', '-L'];
    for (const [k, v] of Object.entries(info.http_headers || {})) args.push('-H', k + ': ' + v);
    args.push(info.url + (info.url.includes('?') ? '&' : '?') + 'range=' + a + '-' + end());
    let gone = false; const c = cp = spawn('curl', args, { stdio: ['ignore', 'pipe', 'ignore'] });
    c.stdout.on('data', d => { if (!sent) head(); res.write(d); });
    c.on('error', () => { gone = true; fail(); }); // no curl on this computer
    c.on('close', () => { if (dead || gone) return; if (sent) { try { res.end(); } catch (x) {} } else again(); });
  };
  res.on('close', () => { dead = true; try { cp.kill(); } catch (x) {} });
  run();
}
module.exports = curlStream;
module.exports.clen = clen;
