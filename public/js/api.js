// Member 1 - fetch helper with the login token. Every module calls API.call(method, path, body).
// Throws an Error; err.status is 0 when offline / server unreachable, so callers can fall back.
const API = (() => {
  const ROOT = new URL('..', document.currentScript.src).href; // the public/ folder, works on any host
  const OFFLINE = 'offline-guest'; // token used when the guest started with no server (static fallback)
  document.documentElement.dataset.theme = localStorage.getItem('ul:theme') || 'light';

  const token = () => localStorage.getItem('ul:token');
  const user = () => { try { return JSON.parse(localStorage.getItem('ul:user')) || null; } catch { return null; } };
  const draftKey = key => key.startsWith('ul:pending:') || key.startsWith('ul:data:');
  const suspended = id => 'ul:suspended:' + id;

  function clearUserData() {
    Object.keys(localStorage).filter(k => k.startsWith('ul:') &&
      !['ul:lang', 'ul:theme'].includes(k) && !k.startsWith('ul:words:') && !k.startsWith('ul:suspended:'))
      .forEach(k => localStorage.removeItem(k));
  }

  function setSession(tok, u, preserve = false) {
    const prev = user();
    if (!preserve && (!prev || prev.id !== u.id)) clearUserData();
    localStorage.setItem('ul:token', tok);
    localStorage.setItem('ul:user', JSON.stringify(u));
    const recoveryKey = suspended(u.id);
    const previous = localStorage.getItem(recoveryKey);
    if (previous) {
      for (const [key, value] of Object.entries(JSON.parse(previous))) {
        if (draftKey(key)) localStorage.setItem(key, value);
      }
      localStorage.removeItem(recoveryKey);
    }
  }

  async function call(method, path, body) {
    const tok = token();
    if (tok === OFFLINE && !path.startsWith('/auth/')) throw Object.assign(new Error('offline'), { status: 0 });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10000); // slow 3G: give up after 10 s
    let res;
    try {
      res = await fetch(new URL('api' + path, ROOT), {
        method,
        headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctl.signal,
      });
    } catch {
      throw Object.assign(new Error('offline'), { status: 0 });
    } finally {
      clearTimeout(timer);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && tok && tok === token() && !path.startsWith('/auth/')) logout(true);
    if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status, data });
    return data;
  }

  function logout(force) {
    const pending = Object.keys(localStorage).some(k => k.startsWith('ul:pending:')) ||
      (typeof Store !== 'undefined' && Store.queue().length);
    if (!force && pending && !confirm(typeof I18n !== 'undefined' ? I18n.t('auth.logout_unsynced') : 'Unsynced changes will be lost. Log out?')) return;
    const account = user();
    if (force && pending && account && !account.is_guest) {
      const drafts = Object.fromEntries(Object.keys(localStorage).filter(draftKey).map(key => [key, localStorage.getItem(key)]));
      localStorage.setItem(suspended(account.id), JSON.stringify(drafts));
    }
    clearUserData();
    location.href = ROOT + 'index.html';
  }

  function requireLogin() {
    if (!token()) { location.replace(ROOT + 'index.html'); return false; }
    return true;
  }

  let guestUpgrade;
  function reconnectGuest() {
    if (!navigator.onLine || token() !== OFFLINE) return Promise.resolve();
    guestUpgrade ||= call('POST', '/auth/guest', { language: localStorage.getItem('ul:lang') || 'bn' })
      .then(session => { if (token() === OFFLINE) setSession(session.token, session.user, true); })
      .catch(() => {})
      .finally(() => { guestUpgrade = null; });
    return guestUpgrade;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register(new URL('sw.js', ROOT)).catch(() => {});
  return { ROOT, OFFLINE, token, user, setSession, call, logout, requireLogin, reconnectGuest, isOffline: () => token() === OFFLINE };
})();
