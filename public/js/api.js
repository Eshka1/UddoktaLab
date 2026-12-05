// Member 1 - fetch helper with the login token. Every module calls API.call(method, path, body).
// Throws an Error; err.status is 0 when offline / server unreachable, so callers can fall back.
const API = (() => {
  const STATIC_MODE = true;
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

  function local(key) { try { return JSON.parse(localStorage.getItem('ul:data:' + key)); } catch { return null; } }
  function saveLocal(key, value) { localStorage.setItem('ul:data:' + key, JSON.stringify(value)); return value; }
  function staticCall(method, path, body) {
    if (path === '/auth/guest' || path === '/auth/login' || path === '/auth/register') {
      const u = { id: 'static-' + (body?.phone || 'guest'), name: body?.name || 'Shathi', language: body?.language || 'bn', is_guest: path.endsWith('guest') };
      setSession(OFFLINE, u);
      if (!local('products')) saveLocal('products', [{ id: 'demo-pickle', name: 'আমের আচার', unit: 'jar', price: 170, cost_items: [{ label: 'উপকরণ', amount: 75 }, { label: 'বোতল ও প্যাকেজিং', amount: 35 }], fixed_costs: 2000 }]);
      if (!local('content')) saveLocal('content', []);
      return Promise.resolve({ token: OFFLINE, user: u });
    }
    if (path === '/auth/me') return Promise.resolve({ user: user() });
    if (path === '/plan' && method === 'GET') return Promise.resolve(local('plan') || {});
    if (path === '/plan' && method === 'PUT') return Promise.resolve(saveLocal('plan', body || {}));
    if (path === '/products' && method === 'GET') return Promise.resolve(local('products') || []);
    if (path === '/sync' && method === 'POST') return Promise.resolve(saveLocal('products', body?.products || []));
    if (path.startsWith('/products/') && method === 'DELETE') { const id = path.split('/').pop(); return Promise.resolve(saveLocal('products', (local('products') || []).filter(p => p.id !== id))); }
    if (path === '/content' && method === 'GET') return Promise.resolve(local('content') || []);
    if (path === '/content' && method === 'POST') { const list = local('content') || []; list.push(body || {}); return Promise.resolve(saveLocal('content', list)); }
    if (path === '/lessons/progress' && method === 'GET') return Promise.resolve({ items: local('progress') || [] });
    if (path === '/lessons/progress' && method === 'POST') { const list = local('progress') || []; const item = { id: body?.id || ('lesson-' + Date.now()), ...body }; list.push(item); saveLocal('progress', list); return Promise.resolve(item); }
    if (path.startsWith('/lessons/progress/') && method === 'DELETE') { const id = path.split('/').pop(); saveLocal('progress', (local('progress') || []).filter(item => item.id !== id)); return Promise.resolve({ ok: true }); }
    if (path === '/sales' && method === 'GET') return Promise.resolve({ items: local('sales') || [] });
    if (path === '/sales' && method === 'POST') { const list = local('sales') || []; const item = { id: body?.id || ('sale-' + Date.now()), ...body }; list.push(item); saveLocal('sales', list); return Promise.resolve(item); }
    if (path.startsWith('/sales/') && method === 'DELETE') { const id = path.split('/').pop(); saveLocal('sales', (local('sales') || []).filter(item => item.id !== id)); return Promise.resolve({ ok: true }); }
    if (path === '/dashboard' || path === '/grow/demo') return Promise.resolve({ steps: {}, tips: [], posts: {}, seeded: false });
    return Promise.reject(Object.assign(new Error('Static frontend mode'), { status: 0 }));
  }

  async function call(method, path, body) {
    return staticCall(method, path, body);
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
