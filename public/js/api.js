// Member 1 - fetch helper with the login token. Every module calls API.call(method, path, body).
// Throws an Error; err.status is 0 when offline / server unreachable, so callers can fall back.
const API = (() => {
  const ROOT = new URL('..', document.currentScript.src).href; // the public/ folder, works on any host
  const OFFLINE = 'offline-guest'; // token used when the guest started with no server (static fallback)

  const token = () => localStorage.getItem('ul:token');
  const user = () => { try { return JSON.parse(localStorage.getItem('ul:user')) || null; } catch { return null; } };

  function clearUserData() {
    Object.keys(localStorage).filter(k => k.startsWith('ul:') && k !== 'ul:lang').forEach(k => localStorage.removeItem(k));
  }

  function setSession(tok, u) {
    const prev = user();
    if (!prev || prev.id !== u.id) clearUserData(); // shared phones: never show the last person's data
    localStorage.setItem('ul:token', tok);
    localStorage.setItem('ul:user', JSON.stringify(u));
  }

  async function call(method, path, body) {
    const tok = token();
    if (tok === OFFLINE && !path.startsWith('/auth/')) throw Object.assign(new Error('offline'), { status: 0 });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10000); // slow 3G: give up after 10 s
    let res;
    try {
      res = await fetch('/api' + path, {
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
    if (res.status === 401 && !path.startsWith('/auth/')) { logout(true); }
    if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status, data });
    return data;
  }

  function logout(force) {
    const pending = Object.keys(localStorage).some(k => k.startsWith('ul:pending:'));
    if (!force && pending && !confirm(window.I18n ? I18n.t('auth.logout_unsynced') : 'Unsynced changes will be lost. Log out?')) return;
    clearUserData();
    location.href = ROOT + 'index.html';
  }

  function requireLogin() {
    if (!token()) location.replace(ROOT + 'index.html');
  }

  return { ROOT, OFFLINE, token, user, setSession, call, logout, requireLogin, isOffline: () => token() === OFFLINE };
})();
