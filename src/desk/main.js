// Main-process half of the desktop extras: window behaviour, the mini player, files, backups and command line control.
const { app, BrowserWindow, ipcMain, dialog, Menu, shell, clipboard, screen } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFile } = require('child_process');

const dir = () => app.getPath('userData');
const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')) || d; } catch (e) { return d; } };
const writeSafe = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p + '.tmp', t); fs.renameSync(p + '.tmp', p); };
const CMDS = { '--play-pause': 'pp', '--next': 'next', '--previous': 'prev', '--mute': 'mute', '--like': 'like', '--mini': 'mini', '--volume-up': 'volup', '--volume-down': 'voldown' };
const cmdOf = argv => (argv || []).map(a => CMDS[a]).find(Boolean);

let cfg = null;
const CF = () => path.join(dir(), 'desk.json');
const conf = () => cfg || (cfg = readJson(CF(), {}));
const save = () => { try { writeSafe(CF(), JSON.stringify(conf())); } catch (e) { console.error('desk.json not saved:', e.message); } };

/** Size and place for the main window, if they still fit on a screen that exists. */
function bounds() {
  const b = conf().remember !== false && conf().bounds; if (!b || !(b.width > 300 && b.height > 250)) return {};
  const seen = screen.getAllDisplays().some(d => b.x < d.bounds.x + d.bounds.width - 80 && b.x + b.width > d.bounds.x + 80 && b.y < d.bounds.y + d.bounds.height - 80 && b.y >= d.bounds.y - 20);
  return seen ? { x: b.x, y: b.y, width: b.width, height: b.height } : { width: b.width, height: b.height };
}

const DESKTOP = () => path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'sovrn.desktop');
function runLine(hidden) {
  const q = s => '"' + s.replace(/(["`$\\])/g, '\\$1') + '"';
  return (process.env.APPIMAGE ? q(process.env.APPIMAGE) : app.isPackaged ? q(process.execPath) : q(process.execPath) + ' ' + q(app.getAppPath())) + (hidden ? ' --hidden' : '');
}
// Hyprland, Sway and others leave autostart files alone unless something like uwsm or dex reads them.
function bareDesktop() {
  if (!process.env.HYPRLAND_INSTANCE_SIGNATURE && !process.env.SWAYSOCK) return false;
  try { return require('child_process').spawnSync('systemctl', ['--user', 'is-active', 'xdg-desktop-autostart.target'], { timeout: 2000 }).stdout.toString().trim() !== 'active'; } catch (e) { return false; }
}
function autostart(on, hidden) {
  if (process.platform !== 'linux') { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: hidden ? ['--hidden'] : [] }); return; }
  const f = DESKTOP(); if (!on) { fs.rmSync(f, { force: true }); return; }
  writeSafe(f, '[Desktop Entry]\nType=Application\nName=SOVRN\nExec=' + runLine(hidden) + '\nTerminal=false\nX-GNOME-Autostart-enabled=true\n');
}

function setup({ win, tray, show, local, quit }) {
  const send = (ch, ...a) => { if (!win.isDestroyed()) win.webContents.send(ch, ...a); };
  const cmd = c => send('tray', c);

  // The page can run anything on this PC, so it must never be replaced by a website or a dropped file.
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });

  let bt = 0;
  const keep = () => { clearTimeout(bt); bt = setTimeout(() => { if (win.isDestroyed() || win.isMinimized() || win.isFullScreen() || win.isMaximized()) return; conf().bounds = win.getBounds(); save(); }, 600); };
  win.on('resize', keep); win.on('move', keep);
  if (conf().onTop) win.setAlwaysOnTop(true);

  ipcMain.handle('desk-conf', (e, c) => {
    const o = conf(), was = JSON.stringify([!!o.boot, !!o.hidden]);
    for (const k of ['closeQuit', 'remember', 'onTop', 'boot', 'hidden']) if (typeof c[k] === 'boolean') o[k] = c[k];
    save(); win.setAlwaysOnTop(!!o.onTop);
    if (JSON.stringify([!!o.boot, !!o.hidden]) !== was) { try { autostart(!!o.boot, !!o.hidden); } catch (x) { return { error: x.message }; } if (o.boot && bareDesktop()) return { ok: true, note: 'Saved, but your desktop does not start programs by itself. Add this to its start-up list: ' + runLine(!!o.hidden) }; }
    return { ok: true };
  });

  // tray: what is playing, as text
  let now = null, last = '';
  function trayMenu() {
    const cut = s => { s = String(s || ''); return s.length > 48 ? s.slice(0, 47) + '…' : s; };
    tray.setToolTip(now && now.title ? cut(now.title) + (now.artist ? '\n' + cut(now.artist) : '') : 'SOVRN');
    tray.setContextMenu(Menu.buildFromTemplate([
      ...(now && now.title ? [{ label: cut(now.title).replace(/&/g, '&&'), enabled: false }, ...(now.artist ? [{ label: cut(now.artist).replace(/&/g, '&&'), enabled: false }] : []), { type: 'separator' }] : []),
      { label: 'Show SOVRN', click: show }, { label: 'Hide SOVRN', click: () => win.hide() }, { label: 'Mini player', click: () => mini() },
      { type: 'separator' },
      { label: now && now.playing ? 'Pause' : 'Play', click: () => cmd('pp') }, { label: 'Next', click: () => cmd('next') }, { label: 'Previous', click: () => cmd('prev') },
      { label: now && now.liked ? 'Unlike this song' : 'Like this song', enabled: !!(now && now.title), click: () => cmd('like') }, { label: 'Mute / Unmute', click: () => cmd('mute') },
      { type: 'separator' }, { label: 'Quit SOVRN', click: quit },
    ]));
  }
  trayMenu();

  // mini player: a small window that mirrors the main one
  let mw = null;
  function mini(on) {
    if (mw && !mw.isDestroyed()) { if (on !== true) mw.close(); else mw.focus(); return; }
    const b = conf().mini || {};
    mw = new BrowserWindow({ width: 340, height: 132, ...(b.x !== undefined ? { x: b.x, y: b.y } : {}), title: 'SOVRN mini', frame: false, resizable: false, maximizable: false, fullscreenable: false, transparent: true, backgroundColor: '#00000000', alwaysOnTop: true, skipTaskbar: true,
      icon: path.join(__dirname, '..', 'sovrn-icon.png'), webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'mini-preload.js') } });
    mw.webContents.on('will-navigate', e => e.preventDefault()); mw.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mw.loadFile(path.join(__dirname, 'mini.html'));
    mw.on('move', () => { const [x, y] = mw.getPosition(); conf().mini = { x, y }; clearTimeout(bt); bt = setTimeout(save, 600); });
    mw.on('closed', () => { mw = null; send('mini', false); });
    mw.webContents.on('did-finish-load', () => { send('mini', true); });
  }
  win.on('closed', () => { if (mw && !mw.isDestroyed()) mw.destroy(); });
  ipcMain.on('now', (e, n) => {
    if (e.sender !== win.webContents) return;
    now = n; const k = [n.title, n.artist, n.playing, n.liked].join('|'); if (k !== last) { last = k; trayMenu(); }
    if (mw && !mw.isDestroyed()) mw.webContents.send('now', n);
  });
  ipcMain.on('mini-cmd', (e, c, v) => {
    if (!mw || e.sender !== mw.webContents) return;
    if (c === 'show') { show(); mw.close(); } else if (c === 'close') mw.close(); else if (c === 'seek') send('mini-seek', Math.max(0, Math.min(1, +v || 0))); else if (['pp', 'next', 'prev', 'like', 'volup', 'voldown'].includes(c)) cmd(c);
  });
  ipcMain.handle('mini-open', () => mini());
  ipcMain.handle('win-full', () => { win.setFullScreen(!win.isFullScreen()); });
  ipcMain.handle('win-show', () => show()); ipcMain.handle('app-version', () => ({ v: app.getVersion(), built: app.isPackaged }));
  ipcMain.handle('win-quit', quit); ipcMain.handle('win-reload', () => win.webContents.reload());

  // files for backgrounds are copied, so moving the original does not break the theme
  const KIND = { image: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp'], video: ['mp4', 'webm', 'mkv', 'mov'] };
  ipcMain.handle('pick-bg', async (e, kind) => {
    const x = KIND[kind]; if (!x) return '';
    const r = await dialog.showOpenDialog(win, { title: kind === 'image' ? 'Choose a picture' : 'Choose a video', properties: ['openFile'], filters: [{ name: kind === 'image' ? 'Pictures' : 'Videos', extensions: x }] });
    if (r.canceled || !r.filePaths[0]) return '';
    return keepFile(r.filePaths[0], kind);
  });
  async function keepFile(src, kind) {
    const ext = path.extname(src).slice(1).toLowerCase(); if (!KIND[kind].includes(ext)) return '';
    const st = await fs.promises.stat(src), id = crypto.createHash('sha1').update(src + st.size + st.mtimeMs).digest('hex').slice(0, 16);
    const to = path.join(dir(), 'backgrounds', id + '.' + ext); await fs.promises.mkdir(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to)) await fs.promises.copyFile(src, to);
    return to;
  }
  ipcMain.handle('drop-bg', (e, p) => { const x = path.extname(String(p)).slice(1).toLowerCase(), k = KIND.image.includes(x) ? 'image' : KIND.video.includes(x) ? 'video' : ''; return k ? keepFile(String(p), k).then(f => ({ kind: k, file: f })).catch(() => null) : null; });

  // fonts installed on this PC
  let fonts = null;
  ipcMain.handle('fonts', () => fonts || (fonts = new Promise(ok => {
    const done = t => ok([...new Set(String(t || '').split(/\r?\n/).map(l => l.split(',')[0].trim()).filter(f => f && !f.startsWith('.') && /^[^"\\;{}<>()]{1,80}$/.test(f)))].sort((a, b) => a.localeCompare(b)));
    if (process.platform === 'win32') execFile('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Drawing;(New-Object System.Drawing.Text.InstalledFontCollection).Families|%{$_.Name}'], { windowsHide: true, timeout: 15000, maxBuffer: 1 << 24 }, (e, o) => done(o));
    else execFile('fc-list', ['--format', '%{family}\n'], { timeout: 15000, maxBuffer: 1 << 24 }, (e, o) => done(o));
  })));

  // saving and opening files the user picks
  ipcMain.handle('save-as', async (e, name, text, kind) => {
    const f = { theme: [{ name: 'SOVRN theme', extensions: ['sovrntheme'] }], json: [{ name: 'SOVRN backup', extensions: ['json'] }], m3u: [{ name: 'Playlist', extensions: ['m3u8'] }], txt: [{ name: 'Text', extensions: ['txt'] }] }[kind] || [];
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), String(name).replace(/[\\/:*?"<>|\0-\x1f]/g, '_').slice(0, 100)), filters: f });
    if (r.canceled || !r.filePath) return { ok: false };
    try { await fs.promises.writeFile(r.filePath, String(text)); return { ok: true, file: r.filePath }; } catch (x) { return { ok: false, error: x.message }; }
  });
  ipcMain.handle('open-text', async (e, kind) => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: kind === 'theme' ? [{ name: 'SOVRN theme', extensions: ['sovrntheme', 'json', 'txt'] }] : [{ name: 'SOVRN backup', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const st = await fs.promises.stat(r.filePaths[0]); if (st.size > 200 * 1024 * 1024) return null;
    return fs.promises.readFile(r.filePaths[0], 'utf8');
  });

  // automatic backups of playlists, likes and settings: one a day, the last 10 are kept
  const BK = () => path.join(dir(), 'backups'), BN = /^sovrn-\d{4}-\d\d-\d\d\.json$/;
  const backups = () => { try { return fs.readdirSync(BK()).filter(f => BN.test(f)).sort().reverse(); } catch (e) { return []; } };
  ipcMain.handle('backup-auto', (e, text) => {
    const d = new Date(), n = 'sovrn-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    try { if (!fs.existsSync(path.join(BK(), n))) { writeSafe(path.join(BK(), n), String(text)); backups().slice(10).forEach(f => fs.rmSync(path.join(BK(), f), { force: true })); } } catch (x) { console.error('backup failed:', x.message); }
    return backups();
  });
  ipcMain.handle('backup-before', (e, text) => { try { writeSafe(path.join(BK(), 'before-restore.json'), String(text)); return true; } catch (x) { return false; } });
  // The library of whoever used this PC before. Every switch gets its own file, and the page clears nothing unless this says true.
  ipcMain.handle('backup-person', (e, text) => { try { writeSafe(path.join(BK(), 'other-person-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'), String(text)); return true; } catch (x) { console.error('backup failed:', x.message); return false; } });
  ipcMain.handle('backup-read', (e, n) => BN.test(n) ? fs.promises.readFile(path.join(BK(), n), 'utf8') : null);
  ipcMain.handle('open-folder', async (e, what) => { const p = { data: dir(), backups: BK() }[what]; if (!p) return; fs.mkdirSync(p, { recursive: true }); return shell.openPath(p); });
  ipcMain.handle('copy', (e, t) => clipboard.writeText(String(t))); ipcMain.handle('paste', () => clipboard.readText());

  // songs dropped on the window
  ipcMain.handle('local-files', (e, L) => local.files((Array.isArray(L) ? L : []).slice(0, 2000).map(String)));
}

module.exports = { setup, conf, bounds, cmdOf, startHidden: () => process.argv.includes('--hidden') || (!!conf().hidden && !cmdOf(process.argv)) };
