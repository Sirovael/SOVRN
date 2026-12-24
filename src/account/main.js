// Main-process half of SOVRN accounts: keeps the login safe on disk and gives the page a few commands.
const { app, ipcMain, safeStorage } = require('electron'), fs = require('fs'), path = require('path');
const { create } = require('./cloud.js');

function setup({ win }) {
  const cfg = Object.assign({}, require('./config.js')); if (!app.isPackaged && process.env.SOVRN_ACCOUNT_TEST) Object.assign(cfg, { apiKey: 'test', projectId: 'demo-sovrn', emu: '127.0.0.1' }); // the Firebase emulator, for tests
  const F = n => path.join(app.getPath('userData'), n), write = (p, b) => { fs.writeFileSync(p + '.tmp', b, { mode: 0o600 }); fs.renameSync(p + '.tmp', p); }, LOGIN = F('account.bin'), BASE = F('account-base.json');
  const load = () => { const b = fs.readFileSync(LOGIN); return JSON.parse(b[0] === 123 ? b.toString('utf8') : safeStorage.decryptString(b)); };
  const keep = a => { try { if (!a) return fs.rmSync(LOGIN, { force: true }); const t = JSON.stringify(a); write(LOGIN, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : t); } catch (e) { console.error('login not saved:', e.message); } };
  const c = create({ cfg, load, keep, fetch: (...a) => fetch(...a), name: { win32: 'Windows PC', darwin: 'Mac', linux: 'Linux PC' }[process.platform] || 'PC' });
  const H = (n, f) => ipcMain.handle('acct-' + n, async (e, ...a) => { if (win.isDestroyed() || e.sender !== win.webContents) return { err: 'NOT_ALLOWED' }; try { return { v: await f(...a) }; } catch (x) { return { err: x.code || 'UNKNOWN' }; } });
  H('state', () => c.state()); H('up', (m, p) => c.signUp(m, p)); H('in', (m, p) => c.logIn(m, p)); H('mail', () => c.mail()); H('check', () => c.check()); H('forgot', m => c.forgot(m)); H('out', () => c.logOut()); H('remove', p => c.remove(p)); H('pull', r => c.pull(r)); H('push', d => c.push(d));
  H('base', () => { try { return JSON.parse(fs.readFileSync(BASE, 'utf8')); } catch (e) { return null; } }); H('base-save', t => { if (t) write(BASE, String(t)); else fs.rmSync(BASE, { force: true }); return true; });
}
module.exports = { setup };
