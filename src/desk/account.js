// Accounts in the page: the login screen, Settings > Account, and keeping this PC and the account in step.
// The network side is in src/account/ (main process); this file never sees a login token.
(function () {
  if (process.platform === 'android' || !window.Studio || !window.SovrnSync) return;
  const { ipcRenderer } = require('electron'), St = window.Studio, C = St.C, Y = window.SovrnSync, mk = St.mk, LS = localStorage, set0 = Storage.prototype.setItem, get = k => LS.getItem(k), put = (k, v) => set0.call(LS, k, v);
  const ask = (n, ...a) => ipcRenderer.invoke('acct-' + n, ...a).then(r => { if (r.err) throw Object.assign(new Error(r.err), { code: r.err }); return r.v; });
  let dev = get('sovrnDev'); if (!/^[a-z0-9]{10}$/.test(dev || '')) { dev = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join(''); put('sovrnDev', dev); }
  let A = { on: false, email: '', uid: '', ok: false }, B, busy = false, again = false, last = 0, note = '', hard = 0, soft = false, reload = false; // B: what this PC and the account last agreed on
  const SAY = {
    NO_BACKUP: 'The library already on this PC could not be backed up, so nothing was changed. Check that the disk is not full and try again.',
    EMAIL_EXISTS: 'This email already has an account. Log in instead.', INVALID_LOGIN_CREDENTIALS: 'Email or password is wrong.', INVALID_PASSWORD: 'Email or password is wrong.', EMAIL_NOT_FOUND: 'Email or password is wrong.', WEAK_PASSWORD: 'Use at least 8 characters.', INVALID_EMAIL: 'Check the email address.', MISSING_PASSWORD: 'Type your password.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes.', USER_DISABLED: 'This account is switched off.', OFFLINE: 'No connection. Check your internet and try again.', BUSY: 'The account server is busy. SOVRN tries again soon.', TOO_BIG: 'Your library is too big to save.', LOGIN_AGAIN: 'Please log in again.', OPERATION_NOT_ALLOWED: 'Accounts are not ready yet. Try again later.', CONFIGURATION_NOT_FOUND: 'Accounts are not ready yet. Try again later.',
  }, say = e => SAY[e.code] || 'That did not work. Try again.';
  const hasData = () => ['sovrnPl', 'sovrnFav', 'sovrnLog'].some(k => (get(k) || '[]') !== '[]'), idle = () => au.paused && !(au.currentTime > 0);

  // ---------- keeping in step ----------
  /** Writes state m into the app. Returns the parts that have to wait, with the value they keep until then. */
  function write(m, mine, all) {
    const late = {}, page = document.querySelector('.pd'), open = page && page.offsetParent ? page.classList.contains('fav') ? 'fav' : 'pl' : '';
    const texts = Y.store(m, get, dev, C), changed = p => p === 'time' ? true : !Y.same(m[p], mine[p]);
    for (const [part, key, text] of texts) {
      if (!changed(part)) continue; if (all) { put(key, text); continue; } if (Y.LATE.includes(part) || part === open) { late[part] = mine[part]; continue; }
      if (part === 'pl') { const L = window.sovrnPlApi.get(), old = new Map(L.map(p => [p.id, p])); L.splice(0, L.length, ...JSON.parse(text).map(p => { const o = old.get(p.id); if (!o) return p; const t = o.tracks; t.splice(0, t.length, ...p.tracks); Object.assign(o, p, { tracks: t }); if (!p.pin) delete o.pin; return o; })); }
      if (part === 'studio') { const o = {}; for (const k in m.studio) if (!Y.same(m.studio[k], mine.studio[k])) o[k] = m.studio[k]; if ((St.S.bg === 'image' || St.S.bg === 'video')) delete o.bg; if (Object.keys(o).length) St.setMany(o); continue; }
      put(key, text);
    }
    try { window.hrender && window.hrender(); } catch (e) {} return late;
  }
  const status = (t, bad) => { note = t; const e = document.getElementById('acsay'); if (e) { e.textContent = t; e.classList.toggle('bad', !!bad); } };
  const ago = () => { const s = Math.round((Date.now() - last) / 1000); return !last ? 'Not saved yet' : s < 60 ? 'Saved just now' : s < 3600 ? 'Saved ' + Math.round(s / 60) + ' min ago' : 'Saved at ' + new Date(last).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  async function sync(first) {
    if (!A.ok || reload) return; if (busy) { again = true; return; } busy = true; hard = 0; soft = false; status('Saving...');
    try {
      try { const L = JSON.parse(get('sovrnLog') || '[]'); if (L.some(x => x && !(+x.ts > 0))) put('sovrnLog', JSON.stringify(Y.dated(L))); } catch (e) {}
      if (B === undefined) B = await ask('base'); let start = first || !last && performance.now() < 25000 && idle() && !St.isOpen() && !document.querySelector('.pd,.spnews'); // the first look after starting may restart the page, later ones never do
      if (B && B.uid !== A.uid) { if (!(await ipcRenderer.invoke('backup-person', St.backup()))) throw Object.assign(new Error('NO_BACKUP'), { code: 'NO_BACKUP' }); const none = Y.clean({}, C); Y.store(none, get, dev, C).forEach(([p, k, t]) => { if (['pl', 'fav', 'mixes', 'log', 'vid', 'time', 'recent'].includes(p)) put(k, t); }); B = null; first = start = true; } // somebody else used this PC: their music goes to the backups folder, not into this account
      for (let n = 0; ; n++) {
        const r = await ask('pull', B ? B.rev : 0); if (!r.same && !r.data && B && B.rev) await ask('check'); // an account that is gone says so here
        const theirs = r.same ? B.state : r.data ? Y.clean(Y.join(r.data), C) : null;
        const mine = Y.collect(get, dev, C), m = theirs ? Y.merge(B ? Object.assign({}, B.state, B.late) : null, mine, theirs) : mine, all = start && [...Y.LATE, 'pl'].some(k => !Y.same(m[k], mine[k])) || first, late = write(m, mine, all); if (all) reload = true; // from reading `mine` to here nothing waits, so nothing can change in between
        const p = await ask('push', Y.split(m)); if (p.conflict) { if (n > 5) throw Object.assign(new Error('BUSY'), { code: 'BUSY' }); await new Promise(f => setTimeout(f, 200 + Math.random() * 600)); continue; }
        B = { uid: A.uid, rev: p.rev, state: m, late }; await ask('base-save', JSON.stringify(B)); break;
      }
      last = Date.now(); status(ago()); if (reload) { await ipcRenderer.invoke('win-reload'); return true; }
    } catch (e) { reload = false; soft = true; status(e.code === 'OFFLINE' ? 'Offline. Changes are saved when you are back.' : say(e), e.code !== 'OFFLINE'); if (e.code === 'LOGIN_AGAIN' || e.code === 'LOGGED_OUT') { A = Object.assign({}, A, { ok: false, email: '', uid: '' }); draw(); gate('in', say({ code: 'LOGIN_AGAIN' })); } else if (e.code === 'NOT_ALLOWED') ask('check').then(s => { A = s; }).catch(() => {}); if (first) throw e; if (!SAY[e.code]) console.error('sync:', e); }
    finally { busy = false; if (again && !reload) { again = false; later(); } }
  }
  let tm = 0; const later = () => { clearTimeout(tm); hard = hard || Date.now(); tm = setTimeout(() => sync(), Math.min(6000, Math.max(0, hard + 30000 - Date.now()))); };
  const SOFT = ['sovrnLog', 'sovrnTime', 'sovrnVidHist'], WATCH = new Set([...Object.values(Y.KEYS), ...Object.values(Y.FLAGS)]);
  Storage.prototype.setItem = function (k, v) { const was = this === LS && WATCH.has(k) && !SOFT.includes(k) ? LS.getItem(k) : null; set0.apply(this, arguments); if (this !== LS || !WATCH.has(k) || !A.ok) return; if (SOFT.includes(k)) soft = true; else if (was !== String(v)) later(); }; // history and listening time change all the time, they go along every few minutes
  setInterval(() => { if (A.ok && navigator.onLine !== false) sync(); }, 240000); addEventListener('online', () => sync()); addEventListener('focus', () => { if (Date.now() - last > 45000) sync(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && (hard || soft)) sync(); });

  // ---------- login screen ----------
  let G = null, poll = 0;
  function shut() { if (!G) return; const e = G; G = null; clearInterval(poll); e._in.forEach(x => { x.inert = false; }); e.classList.remove('on'); e.inert = true; setTimeout(() => e.remove(), 380); }
  /** mode: up (new account), in (log in), mail (waiting for the link), load. Without data on this PC there is no "Later": SOVRN starts with an account. */
  function gate(mode, msg) {
    const must = !hasData() && !get('sovrnAcct'); if (!G) {
      G = mk('div', 'acgate'); G.setAttribute('role', 'dialog'); G.setAttribute('aria-modal', 'true'); G._in = [...document.body.children].filter(x => !x.inert && !/^(SCRIPT|STYLE|LINK)$/.test(x.tagName)); document.body.appendChild(G); G._in.forEach(x => { x.inert = true; });
      ['keydown', 'keyup', 'wheel', 'contextmenu', 'pointerdown'].forEach(n => G.addEventListener(n, e => e.stopPropagation())); const g = G; requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('on')));
    }
    clearInterval(poll); const g = G, mail = (g.querySelector('[name=email]') || {}).value || A.email || '', card = mk('form', 'accard'), mark = mk('div', 'acm'), err = mk('div', 'acerr', msg || ''), btn = mk('button', 'stbt pri'), row = mk('div', 'aclinks'); card.noValidate = true; err.setAttribute('role', 'alert'); mark.append(mk('i'), mk('i'), mk('span')); btn.type = 'submit';
    const T = { up: ['Create your account', 'Your playlists, likes, history and look are the same on every PC you log in on.', 'Create account'], in: ['Welcome back', 'Log in and your music is here in a moment.', 'Log in'], mail: ['Check your email', 'Open the link we sent to ' + A.email + '. SOVRN goes on by itself. Nothing there? Look in the spam folder.', 'I opened it'], load: ['Getting your music', 'One moment.', ''] }[mode];
    g.setAttribute('aria-label', T[0]); g.classList.toggle('work', mode === 'load'); btn.textContent = T[2]; card.append(mark, mk('h2', '', T[0]), mk('p', '', T[1]));
    const field = (n, l, type, auto) => { const w = mk('label', 'acf'), i = mk('input'); w.append(mk('span', '', l), i); i.name = n; i.type = type; i.autocomplete = auto; i.spellcheck = false; i.oninput = () => { err.textContent = ''; }; card.appendChild(w); return i; }, link = (t, f) => { const b = mk('button', 'aclink', t); b.type = 'button'; b.onclick = f; row.appendChild(b); return b; };
    let e1, e2; if (mode === 'up' || mode === 'in') {
      e1 = field('email', 'Email', 'email', 'username'); e1.value = mail; e2 = field('pw', mode === 'up' ? 'Password, at least 8 characters' : 'Password', 'password', mode === 'up' ? 'new-password' : 'current-password'); const eye = mk('button', 'aceye', 'Show'); eye.type = 'button'; eye.onclick = () => { const t = e2.type === 'password'; e2.type = t ? 'text' : 'password'; eye.textContent = t ? 'Hide' : 'Show'; e2.focus(); }; e2.after(eye);
      if (mode === 'up') link('I already have an account', () => gate('in')); else { link('Create an account', () => gate('up')); link('Forgot password', () => { ask('forgot', e1.value).then(() => { err.textContent = 'If ' + e1.value.trim() + ' has an account, a mail to set a new password is on its way.'; err.classList.add('fine'); }).catch(x => { err.classList.remove('fine'); err.textContent = say(x); }); }); }
    } else if (mode === 'mail') { link('Send it again', () => ask('mail').then(() => { err.classList.add('fine'); err.textContent = 'Sent. Look in the spam folder too.'; }).catch(x => { err.classList.remove('fine'); err.textContent = say(x); })); link('Use another email', () => ask('out').then(s => { A = s; gate('up'); })); }
    if (!must && mode !== 'load') link('Later', () => { put('sovrnAcctLater', '1'); shut(); }); card.append(err); if (T[2]) card.append(btn); card.append(row); if (mode === 'up') { const p = mk('button', 'acpriv', 'What SOVRN saves about you'); p.type = 'button'; p.onclick = () => ipcRenderer.invoke('upd-open', 'https://github.com/Sirovael/SOVRN#privacy-policy'); card.append(p); }
    const enter = async s => { A = s; if (!s.ok) return gate('mail'); put('sovrnAcct', '1'); gate('load'); try { await sync(true); } catch (x) { if (x.code !== 'NO_BACKUP' && (B !== undefined && B || !must)) { shut(); draw(); } else { await ask('out').then(s2 => { A = s2; }); LS.removeItem('sovrnAcct'); gate('in', say(x)); } } };
    let going = false; card.onsubmit = async e => { e.preventDefault(); if (going) return; going = true; err.classList.remove('fine'); err.textContent = ''; btn.disabled = true; g.classList.add('work'); try { const s = mode === 'mail' ? await ask('check') : await ask(mode, e1.value, e2.value); if (mode === 'mail' && !s.ok) { err.textContent = 'Not confirmed yet. Open the link in the mail first.'; return; } await enter(s); } catch (x) { if (x.code === 'LOGIN_AGAIN' || x.code === 'LOGGED_OUT') return gate('in', say(x)); if (x.code === 'EMAIL_EXISTS') return gate('in', say(x)); err.textContent = say(x); if (e2 && x.code !== 'INVALID_EMAIL') e2.focus(); else if (e1) e1.focus(); } finally { going = false; btn.disabled = false; if (card.isConnected) g.classList.remove('work'); } };
    if (mode === 'load') card.classList.add('load'); if (mode === 'mail') poll = setInterval(() => { if (!going) ask('check').then(s => { if (s.ok && G === g && !going) { going = true; clearInterval(poll); enter(s); } }).catch(() => {}); }, 4000);
    g.replaceChildren(card); const f = e1 ? (e1.value ? e2 : e1) : btn; setTimeout(() => f.focus({ preventScroll: true }), 60);
    card.onkeydown = e => { if (e.key !== 'Tab') return; const F = [...card.querySelectorAll('input,button')].filter(x => !x.disabled), i = F.indexOf(document.activeElement); e.preventDefault(); F[(i + (e.shiftKey ? -1 : 1) + F.length) % F.length].focus(); };
  }

  // ---------- Settings > Account ----------
  const draw = () => { const b = document.querySelector('#st [data-t=acct]'); if (b) b.style.display = A.on ? '' : 'none'; St.draw(); };
  St.page('acct', to => {
    const btns = mk('div', 'stbtns'), B1 = (n, f, c) => { const b = mk('button', 'stbt' + (c || ''), n); b.onclick = () => f(b); btns.appendChild(b); return b; };
    if (!A.ok) { to.appendChild(mk('div', 'stin2', 'With an account your playlists, likes, history and look are the same on every PC you log in on.')); B1('Log in or create an account', () => { St.show(false); gate(A.email && !A.ok ? 'mail' : 'in'); }, ' pri'); to.appendChild(btns); return; }
    const r = mk('div', 'str'), l = mk('div', 'stx'), s = mk('div', 'sth2', note === 'Saving...' || /Offline|busy|did not/.test(note) ? note : ago()); s.id = 'acsay'; l.append(mk('div', 'stl2', A.email), s); r.appendChild(l); to.appendChild(r);
    B1('Save now', () => sync(), ' pri'); B1('Change password', () => ask('forgot', A.email).then(() => St.toast('A mail to set a new password is on its way')).catch(e => St.toast(say(e)))); B1('Log out', async () => { await sync(); A = await ask('out'); draw(); St.show(false); gate('in'); }); to.appendChild(btns);
    to.appendChild(mk('div', 'stin2', 'Songs from this PC, pictures and videos for the background, window settings and size stay on this PC.')); to.appendChild(mk('div', 'stg', 'Delete account')); to.appendChild(mk('div', 'stin2', 'Removes your account and everything saved with it. What is on this PC stays here.'));
    const f = mk('form', 'stbtns acdel'), p = mk('input'), d = mk('button', 'stbt', 'Delete for good'); p.type = 'password'; p.placeholder = 'Your password'; p.setAttribute('aria-label', 'Your password'); p.autocomplete = 'current-password'; f.append(p, d);
    f.onsubmit = async e => { e.preventDefault(); d.disabled = true; try { await ask('remove', p.value); B = null; await ask('base-save', null); LS.removeItem('sovrnAcct'); A = await ask('state'); draw(); St.toast('Your account is deleted'); } catch (x) { St.toast(say(x)); d.disabled = false; } }; to.appendChild(f);
  });

  window.SovrnAccount = { get on() { return A.ok; }, sync, gate, state: () => A };
  document.querySelectorAll('#st [data-t=acct]').forEach(b => { b.style.display = 'none'; });
  ask('state').then(s => {
    A = s; if (!s.on) { const i = C.TABS.findIndex(t => t[0] === 'acct'), b = document.querySelector('#st [data-t="acct"]'); if (i >= 0) C.TABS.splice(i, 1); if (b) b.remove(); return; } // no account server set up: no page about it
    draw(); document.querySelectorAll('#sp div, #st div').forEach(e => { if (!e.children.length && /keeps everything private on your own system/.test(e.textContent)) e.textContent = e.textContent.replace('keeps everything private on your own system', 'keeps your library the same on every PC you log in on'); }); if (s.ok) return void setTimeout(() => sync(), 1200); const must = !hasData() && !get('sovrnAcct'); if (G) return; if (s.email) return gate('mail'); if (must) return gate('up'); if (get('sovrnAcctLater')) return;
    const t = setInterval(() => { if (G || A.ok) return clearInterval(t); if (performance.now() < 6000 || document.querySelector('.spnews') || document.hidden || !idle() || St.isOpen()) return; clearInterval(t); gate('up'); }, 1500); // people who used SOVRN before accounts are asked once, after "What's new"
  }).catch(e => console.error('account:', e));
})();
