// Talks to Firebase: accounts (email and password) and one private library per person. Runs in the main process, so the page
// never sees a login token. Everything it needs comes in through create(), which also lets the tests use a local stand-in.
const zlib = require('zlib'), crypto = require('crypto');
const PARTS = ['lib', 'log', 'set'], CHUNK = 900000, MAXCHUNKS = 8, MAXTEXT = 40e6;

function create({ cfg, load, keep, fetch, name }) {
  const emu = cfg.emu, ID = emu ? 'http://' + emu + ':9099/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com', TK = emu ? 'http://' + emu + ':9099/securetoken.googleapis.com' : 'https://securetoken.googleapis.com', FS = emu ? 'http://' + emu + ':8088' : 'https://firestore.googleapis.com';
  const DB = 'projects/' + cfg.projectId + '/databases/(default)/documents', on = !!(cfg.apiKey && cfg.projectId);
  let A = null, tok = '', until = 0, H = null; try { A = load() || null; } catch (e) {}
  const fail = code => Object.assign(new Error(code), { code });

  async function call(url, body, auth, method) {
    let r, j; try { r = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: Object.assign({}, body ? { 'Content-Type': 'application/json' } : {}, auth ? { Authorization: 'Bearer ' + auth } : {}), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) }); j = await r.json().catch(() => ({})); } catch (e) { throw fail('OFFLINE'); }
    if (r.ok) return j; const e = (Array.isArray(j) ? j[0] : j).error || {}; throw Object.assign(fail(String(e.message || e.status || 'HTTP ' + r.status).split(/[ :]/)[0]), { http: r.status, status: e.status });
  }
  const auth = (what, body) => call(ID + '/v1/accounts:' + what + '?key=' + encodeURIComponent(cfg.apiKey), body);
  const enter = (j, email, ok) => { A = { uid: j.localId, email, refresh: j.refreshToken, ok: !!ok }; tok = j.idToken; until = Date.now() + (+j.expiresIn || 3600) * 1000; H = null; keep(A); };
  const gone = () => { A = null; tok = ''; until = 0; H = null; keep(null); };
  async function token(fresh) {
    if (!A) throw fail('LOGGED_OUT'); if (!fresh && tok && Date.now() < until - 60000) return tok; const a = A;
    try { const j = await call(TK + '/v1/token?key=' + encodeURIComponent(cfg.apiKey), { grant_type: 'refresh_token', refresh_token: a.refresh }); if (A !== a) throw fail('LOGGED_OUT'); tok = j.id_token; until = Date.now() + (+j.expires_in || 3600) * 1000; if (j.refresh_token && j.refresh_token !== a.refresh) { A.refresh = j.refresh_token; keep(A); } return tok; }
    catch (e) { if (/^(TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT)$/.test(e.code) && A === a) { gone(); throw fail('LOGIN_AGAIN'); } throw e; }
  }
  const state = () => ({ on, email: A ? A.email : '', uid: A ? A.uid : '', ok: !!(A && A.ok) });
  const good = (email, pw) => { email = String(email || '').trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail('INVALID_EMAIL'); if (pw !== undefined && String(pw).length < 8) throw fail('WEAK_PASSWORD'); return email; };

  async function signUp(email, pw) { email = good(email, pw); enter(await auth('signUp', { email, password: pw, returnSecureToken: true }), email, false); await mail(); return state(); }
  async function logIn(email, pw) {
    email = good(email); if (!pw) throw fail('MISSING_PASSWORD'); const j = await auth('signInWithPassword', { email, password: pw, returnSecureToken: true }), u = await auth('lookup', { idToken: j.idToken }); const ok = !!(u.users && u.users[0] && u.users[0].emailVerified); enter(j, j.email || email, ok); if (!ok) await mail().catch(() => {}); return state();
  }
  async function mail() { await auth('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await token() }); return true; }
  /** Did they open the link in the mail yet? */
  async function check() {
    let u; for (let again = false; !u; again = true) try { u = await auth('lookup', { idToken: await token(again) }); } catch (e) { if (!/^(USER_NOT_FOUND|USER_DISABLED|INVALID_ID_TOKEN|TOKEN_EXPIRED)$/.test(e.code)) throw e; if (again || e.code[0] === 'U') { gone(); throw fail('LOGIN_AGAIN'); } }
    if (u.users && u.users[0] && u.users[0].emailVerified && !A.ok) { await token(true); A.ok = true; keep(A); } return state();
  }
  async function forgot(email) { try { await auth('sendOobCode', { requestType: 'PASSWORD_RESET', email: good(email) }); } catch (e) { if (e.code !== 'EMAIL_NOT_FOUND') throw e; } return true; } // the answer never tells whether an address has an account

  // ---------- the library ----------
  const head = () => DB + '/users/' + A.uid, part = (p, i) => head() + '/parts/' + p + '_' + i, url = p => FS + '/v1/' + p, sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 24);
  const info = d => { const f = d.fields || {}; let parts = {}; try { parts = JSON.parse(f.parts.stringValue); } catch (e) {} return { rev: +(f.rev || {}).integerValue || 0, at: +(f.at || {}).integerValue || 0, device: (f.device || {}).stringValue || '', parts, ut: d.updateTime }; };
  const denied = e => { if (e.status === 'PERMISSION_DENIED' || e.http === 403) return fail('NOT_ALLOWED'); if (e.status === 'RESOURCE_EXHAUSTED' || e.http === 429) return fail('BUSY'); if (e.http === 401) { tok = ''; } return e; };
  /** What the account has. rev: the number this device saw last; { same: true } if nothing is newer. */
  async function pull(rev) {
    const t = await token(); let h; try { h = info(await call(url(head()), null, t)); } catch (e) { if (e.http === 404) { H = { rev: 0, parts: {}, ut: null }; return { rev: 0, data: null }; } throw denied(e); }
    if (rev && h.rev === rev) { H = h; return { rev, same: true, at: h.at, device: h.device }; }
    for (let n = 0; n < 3; n++) { // everything in one answer, so it always belongs together
      const names = [head()]; for (const p of PARTS) for (let i = 0; i < Math.min(MAXCHUNKS, (h.parts[p] || {}).n || 0); i++) names.push(part(p, i)); let L; try { L = await call(url(DB) + ':batchGet', { documents: names }, t); } catch (e) { throw denied(e); }
      const D = new Map(L.filter(x => x.found).map(x => [x.found.name, x.found])), now = D.get(head()); if (!now) return { rev: 0, data: null }; const k = info(now); if (k.rev !== h.rev) { h = k; continue; }
      const data = {}; for (const p of PARTS) { const w = k.parts[p]; if (!w) continue; const b = Buffer.concat(Array.from({ length: w.n }, (_, i) => Buffer.from((((D.get(part(p, i)) || {}).fields || {}).b || {}).bytesValue || '', 'base64'))); if (sha(b) !== w.h) throw fail('DAMAGED'); data[p] = JSON.parse(zlib.gunzipSync(b, { maxOutputLength: MAXTEXT }).toString('utf8')); }
      H = k; return { rev: k.rev, data, at: k.at, device: k.device };
    } throw fail('BUSY');
  }
  /** Saves the parts that changed, all or nothing. { conflict: true } if another device was faster: pull again first. */
  async function push(data) {
    if (!H) return { conflict: true }; const t = await token(), h = H, parts = Object.assign({}, h.parts), writes = [];
    for (const p of PARTS) {
      if (!data[p]) continue; const text = JSON.stringify(data[p]), v = sha(Buffer.from(text)); if (parts[p] && parts[p].v === v) continue; const b = zlib.gzipSync(text), n = Math.ceil(b.length / CHUNK); if (n > MAXCHUNKS || text.length > MAXTEXT) throw fail('TOO_BIG');
      for (let i = 0; i < n; i++) writes.push({ update: { name: part(p, i), fields: { b: { bytesValue: b.subarray(i * CHUNK, (i + 1) * CHUNK).toString('base64') } } } }); for (let i = n; i < ((h.parts[p] || {}).n || 0); i++) writes.push({ delete: part(p, i) }); parts[p] = { n, h: sha(b), v };
    }
    if (!writes.length) return { rev: h.rev, at: h.at }; const rev = h.rev + 1, at = Date.now();
    writes.unshift({ update: { name: head(), fields: { v: { integerValue: '1' }, rev: { integerValue: String(rev) }, at: { integerValue: String(at) }, device: { stringValue: String(name || '').slice(0, 60) }, parts: { stringValue: JSON.stringify(parts) } } }, currentDocument: h.ut ? { updateTime: h.ut } : { exists: false } });
    try { const j = await call(url(DB) + ':commit', { writes }, t); H = { rev, at, parts, device: name, ut: j.writeResults[0].updateTime }; return { rev, at }; }
    catch (e) { if (e.http === 409 || e.status === 'FAILED_PRECONDITION' || e.status === 'ABORTED' || e.status === 'ALREADY_EXISTS') { H = null; return { conflict: true }; } throw denied(e); }
  }
  /** Removes the library and then the account itself. Asks for the password again. */
  async function remove(pw) {
    if (!A) throw fail('LOGGED_OUT'); const j = await auth('signInWithPassword', { email: A.email, password: String(pw || ''), returnSecureToken: true }); if (j.localId !== A.uid) throw fail('INVALID_LOGIN_CREDENTIALS'); tok = j.idToken; until = Date.now() + 3e6;
    if (A.ok) { const writes = [{ delete: head() }]; for (const p of PARTS) for (let i = 0; i < MAXCHUNKS; i++) writes.push({ delete: part(p, i) }); try { await call(url(DB) + ':commit', { writes }, tok); } catch (e) { throw denied(e); } } await auth('delete', { idToken: j.idToken }); gone(); return true;
  }
  return { on, state, signUp, logIn, mail, check, forgot, pull, push, remove, logOut: () => { gone(); return state(); } };
}
module.exports = { create };
