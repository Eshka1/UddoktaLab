// Member 4 - workspace shell for the Grow pages (dashboard.html and grow/*.html).
// grow.js reads these helpers off the global `App`:
//   App.mount(module, render, syncMap) -> Promise  (login, i18n, server sync, header, first draw)
//   esc text t label option number money tabs notice url week date
const App = (() => {
  // ---- tiny helpers -------------------------------------------------------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const lang = () => (typeof I18n !== 'undefined' ? I18n.lang : 'bn');
  const locale = () => (lang() === 'bn' ? 'bn-BD' : 'en-IN');

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const text = s => String(s ?? '');
  const t = (k, v) => (typeof I18n !== 'undefined' ? I18n.t(k, v) : k);
  const number = (n, digits) => Number(n || 0).toLocaleString(locale(),
    digits === undefined ? undefined : { maximumFractionDigits: digits });
  const money = n => '৳' + Math.round(Number(n) || 0).toLocaleString(locale());

  const label = (name, control) => `<div class="field"><label>${esc(name)}</label>${control}</div>`;
  const option = (value, name, selected) =>
    `<option value="${esc(value)}"${String(value) === String(selected ?? '') ? ' selected' : ''}>${esc(name)}</option>`;
  const url = path => new URL(path, API.ROOT).href;
  const tabs = entries => `<nav class="tabs" aria-label="${esc(t('nav.modules'))}">${entries.map(([path, name, on]) =>
    `<a href="${url(path)}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${esc(name)}</a>`).join('')}</nav>`;

  // Monday of the current week (YYYY-MM-DD), matching market/planner.html and the server.
  const week = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const date = () => iso(new Date());

  let statusTimer;
  function notice(msg) {
    const el = document.getElementById('app-status');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { el.textContent = ''; }, 5000);
  }

  // ---- words: lang/*.json for everything, grow/strings.json for Grow's own keys ----
  async function loadWords() {
    await I18n.load();
    try {
      const extra = await (await fetch(API.ROOT + 'grow/strings.json')).json();
      Object.assign(I18n.words, extra[I18n.lang] || {});
    } catch { /* offline or missing file: whatever is already loaded still renders */ }
  }

  // ---- theme (Grow module's dark mode) ------------------------------------
  const applyTheme = () => document.body.classList.toggle('dark', localStorage.getItem('ul:theme') === 'dark');
  function toggleTheme() {
    localStorage.setItem('ul:theme', localStorage.getItem('ul:theme') === 'dark' ? 'light' : 'dark');
    applyTheme();
  }

  // ---- header -------------------------------------------------------------
  function headerHTML() {
    const R = API.ROOT;
    return `<div class="topbar">
      <a class="brand" href="${R}dashboard.html">UddoktaLab</a>
      <nav class="modnav" aria-label="${esc(t('nav.modules'))}">
        <a href="${R}plan/idea.html">${esc(t('nav.plan'))}</a>
        <a href="${R}price/cost.html">${esc(t('nav.price'))}</a>
        <a href="${R}market/guide.html">${esc(t('nav.market'))}</a>
        <a class="active" href="${R}dashboard.html" aria-current="page">${esc(t('nav.grow'))}</a>
      </nav>
      <div class="tools">
        <span id="syncStatus" class="sync-pill offline" role="status"></span>
        <button class="icon-btn" type="button" data-lang-toggle aria-label="Language">${lang() === 'bn' ? 'EN' : 'বাংলা'}</button>
        <button class="icon-btn" type="button" data-theme-toggle aria-label="${esc(t('workspace.theme'))}" title="${esc(t('workspace.theme'))}">${localStorage.getItem('ul:theme') === 'dark' ? '☀' : '☾'}</button>
        <button class="icon-btn" type="button" data-logout aria-label="${esc(t('auth.logout'))}" title="${esc(t('auth.logout'))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4c1.4-2 3.4-3 5.8-3s4.4 1 5.8 3"/></svg>
        </button>
      </div>
    </div>`;
  }

  function wireHeader(hdr) {
    const langBtn = hdr.querySelector('[data-lang-toggle]');
    if (langBtn) langBtn.onclick = () => I18n.set(lang() === 'bn' ? 'en' : 'bn');
    const themeBtn = hdr.querySelector('[data-theme-toggle]');
    if (themeBtn) themeBtn.onclick = toggleTheme;
    const out = hdr.querySelector('[data-logout]');
    if (out) out.onclick = () => API.logout();
  }

  // ---- sync: phone first, server when it answers --------------------------
  const filterGone = (items, key) => {
    const goneIds = Store.gone(key);
    return (items || []).filter(item => item && !goneIds.includes(item.id));
  };

  async function sendDeletes(key, remove) {
    for (const goneId of Store.gone(key)) {          // snapshot: untombstone mutates the list
      try { await remove(goneId); Store.untombstone(key, goneId); }
      catch (e) { if (e.status === 404 || e.status === 400) Store.untombstone(key, goneId); else throw e; }
    }
  }

  function registerPushes() {
    // plan  -> plan.js, products -> price.js (both loaded on every Grow page).
    // content/progress/sales are Grow-owned here; market.js re-registers content on Market pages.
    Store.onPush('content', async list => {
      if (API.isOffline()) throw new Error('offline');
      for (const item of list.filter(c => c && c.unsynced)) {
        const { unsynced, ...record } = item;
        try { await API.call('POST', '/content', record); }
        catch (e) { if (e.status !== 400) throw e; }   // a record the server refuses must not block the rest
      }
      return filterGone(await API.call('GET', '/content'), 'content');
    });

    Store.onPush('progress', async list => {
      if (API.isOffline()) throw new Error('offline');
      await sendDeletes('progress', id => API.call('DELETE', '/lessons/progress/' + id));
      for (const record of list) {
        try { await API.call('POST', '/lessons/progress', record); }
        catch (e) { if (e.status !== 400) throw e; }
      }
      const data = await API.call('GET', '/lessons/progress');
      return filterGone(data.items || [], 'progress');
    });

    Store.onPush('sales', async list => {
      if (API.isOffline()) throw new Error('offline');
      await sendDeletes('sales', id => API.call('DELETE', '/sales/' + id));
      for (const record of list) {
        try { await API.call('POST', '/sales', record); }
        catch (e) { if (e.status !== 400) throw e; }
      }
      const data = await API.call('GET', '/sales');
      return filterGone(data.items || [], 'sales');
    });
  }

  async function pullKey(key, path) {
    const data = await API.call('GET', path);
    if (key === 'plan') {
      const local = Store.get('plan') || {};
      const hasData = obj => Object.keys(obj).some(k => k !== 'user_id' && k !== 'updated_at');
      // Server lost the plan but the phone still has it: keep the phone's copy and re-upload.
      if (!hasData(data) && hasData(local)) Store.save('plan', local);
      else Store.put('plan', data);
      return;
    }
    const remote = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!remote) return;
    const clean = filterGone(remote, key);
    const local = Store.get(key) || [];
    if (!clean.length && Array.isArray(local) && local.length) {
      // Empty server + non-empty phone (fresh database, or sync never reached it): re-upload.
      const keep = key === 'content' ? local.map(c => (c && c.unsynced) ? c : { ...c, unsynced: true }) : local;
      Store.save(key, keep);
    } else {
      Store.put(key, clean);
    }
  }

  async function pullAll(sync) {
    if (API.isOffline() || !navigator.onLine) return;
    await Promise.allSettled(Object.entries(sync).map(([key, path]) => {
      if (Store.isPending(key)) { Store.flush(key); return Promise.resolve(); } // phone is newer: push it instead
      return pullKey(key, path);
    }));
  }

  // Guests get the team demo installed on the server once, then pulled down.
  async function seedGuest() {
    const user = API.user() || {};
    if (!user.is_guest || API.isOffline() || !navigator.onLine) return;
    try { await API.call('POST', '/grow/demo'); } catch { /* older server without the route */ }
  }

  // Offline guest (or the API is down): put Shathi's sample business on this phone
  // so the dashboard, price calculator and planner have something to show.
  async function seedLocalDemo() {
    const write = API.isOffline() ? Store.put : Store.save;
    try {
      const plan = Store.get('plan') || {};
      if (!Object.keys(plan).some(k => k !== 'user_id')) {
        write('plan', await (await fetch(API.ROOT + 'plan/demo-plan.json')).json());
      }
      if (Store.list('products').length) return;
      const demo = await (await fetch(API.ROOT + 'data/demo-business.json')).json();
      const copy = demo[lang() === 'en' ? 'en' : 'bn'];
      const product = {
        id: 'demo-pickle',
        name: copy.product.name,
        unit: copy.product.unit,
        cost_items: demo.product.cost_items.map((item, i) => ({ label: copy.cost_labels[i], amount: item.amount })),
        margin: demo.product.margin,
        price: demo.product.price,
        market_prices: demo.product.market_prices,
        updated_at: new Date().toISOString(),
      };
      write('products', [product]);
      if (!Store.list('content').length) {
        const captions = copy.captions.map((caption, i) => ({
          id: 'demo-caption-' + i, type: 'caption', text: caption,
          language: lang(), product_id: product.id, unsynced: true,
        }));
        const days = demo.post_mix.map(kind => ({ type: kind, done: false, caption_id: '', text: '' }));
        days[0].caption_id = captions[0].id;
        days[0].text = captions[0].text;
        write('content', [...captions,
          { id: 'demo-guide', type: 'marketing_plan', steps: copy.guide, answers: demo.guide_answers,
            language: lang(), product_id: '', unsynced: true },
          { id: 'week-' + week(), type: 'week_plan', week: week(), days,
            language: lang(), product_id: '', unsynced: true }]);
      }
    } catch { /* the demo is a nice-to-have; the pages still work without it */ }
  }

  // ---- mount --------------------------------------------------------------
  async function mount(module, render, sync = {}) {   // eslint-disable-line no-unused-vars
    if (!API.token()) { location.replace(API.ROOT + 'index.html'); return false; }
    applyTheme();
    try {
      await loadWords();
      registerPushes();

      const root = document.getElementById('app');
      const hdr = document.getElementById('app-header');
      const page = document.body.dataset.page || 'dashboard';
      const draw = () => {
        if (hdr) { hdr.innerHTML = headerHTML(); wireHeader(hdr); }
        try { render(root, page); }
        catch (err) { console.error(err); root.innerHTML = `<p class="banner">${esc(t('auth.err.generic'))}</p>`; }
        Store.updateStatusUI();
      };

      draw(); // local copy first: never leave the page blank while the network catches up
      document.addEventListener('langchange', async () => { await loadWords(); draw(); });

      // Background: install/pull the demo, then redraw with server truth and push anything waiting.
      (async () => {
        try {
          await seedGuest();
          await pullAll(sync);
          const user = API.user() || {};
          if (user.is_guest && !Store.list('products').length) await seedLocalDemo();
        } catch { /* keep the phone's copy */ }
        finally {
          draw();
          Object.keys(sync).forEach(key => Store.flush(key));
        }
      })();
      return true;
    } catch (err) {
      console.error('App.mount', err);
      notice(t('workspace.sync_error'));
      return false;
    }
  }

  return { mount, esc, text, t, label, option, number, money, tabs, notice, url, week, date };
})();
