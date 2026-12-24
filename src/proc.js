// Starts and stops the helper programs (yt-dlp, ffmpeg, curl) without a terminal window popping up on Windows.
const cp = require('child_process');
const WIN = process.platform === 'win32';
// On Windows `detached` gives a program its own terminal and cancels windowsHide. Elsewhere it makes a process group, which stop() needs.
const opts = (o, win = WIN) => Object.assign({}, o, { windowsHide: true }, win ? { detached: false } : {});
const spawn = (file, args, o) => cp.spawn(file, args, opts(o));
const execFile = (file, args, o, cb) => typeof o === 'function' ? cp.execFile(file, args, opts(), o) : cp.execFile(file, args, opts(o), cb);
// Ends a helper with everything it started: yt-dlp.exe does its work in a second process that outlives the first.
function stop(p) {
  if (!p || !p.pid || p.exitCode !== null || p.signalCode !== null) return;
  if (WIN) { cp.execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], opts(), () => {}); return; }
  try { process.kill(-p.pid); } catch (e) { try { p.kill(); } catch (e2) {} }
}
module.exports = { opts, spawn, execFile, stop };
