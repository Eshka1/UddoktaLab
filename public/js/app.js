// Shared layout and interaction for Price, Market and Grow.
const App = (() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
  const text = (bn, en) => I18n.lang === 'bn' ? bn : en;
  const t = (key, vars) => I18n.t(key, vars);
  const number = (value, maximumFractionDigits = 2) => new Intl.NumberFormat(
    text('bn-BD', 'en-BD'), { maximumFractionDigits },
  ).format(value);
  const money = value => '৳' + number(value);
  const url = path => new URL(path, API.ROOT).href;
  const date = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dhaka' }).format(new Date());
  function week(day = date()) {
    const start = new Date(day + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
    return start.toISOString().slice(0, 10);
  }
  const option = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
  const label = (title, input) => `<label class="field"><span>${esc(title)}</span>${input}</label>`;
  const tabs = links => `<nav class="steps" aria-label="${esc(t('workspace.tools'))}">${links.map(([path, name, active]) =>
    `<a href="${url(path)}" ${active ? 'class="on" aria-current="page"' : ''}>${esc(name)}</a>`).join('')}</nav>`;

  function header(module) {
    const paths = { plan: 'plan/idea.html', price: 'price/cost.html', market: 'market/guide.html', grow: 'dashboard.html' };
    document.getElementById('app-header').innerHTML = `<div class="topbar workspace-topbar">
      <a class="brand" href="${url('dashboard.html')}">UddoktaLab</a>
      <div class="tools"><button type="button" class="icon-btn" id="switch-language">${text('EN', 'বাংলা')}</button>
        ${module === 'grow' ? `<button type="button" class="icon-btn" id="switch-theme" aria-label="${esc(t('workspace.theme'))}"
          aria-pressed="${document.documentElement.dataset.theme === 'dark'}">◐</button>` : ''}
        <button type="button" class="icon-btn" id="sign-out">${esc(t('auth.logout'))}</button></div>
      <nav class="modnav" aria-label="${esc(t('workspace.modules'))}">${Object.entries(paths).map(([key, path]) =>
        `<a href="${url(path)}" ${module === key ? 'class="active" aria-current="true"' : ''}>${esc(t('nav.' + key))}</a>`).join('')}</nav>
    </div><p class="banner" id="connection" role="status" hidden></p>`;
    document.getElementById('switch-language').onclick = () => I18n.set(text('en', 'bn'));
    document.getElementById('sign-out').onclick = () => API.logout();
    const theme = document.getElementById('switch-theme');
    if (theme) theme.onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('ul:theme', next);
      theme.setAttribute('aria-pressed', String(next === 'dark'));
    };
    connection();
  }

  function connection() {
    const node = document.getElementById('connection');
    if (!node) return;
    const pending = Store.queue().length || Object.keys(localStorage).some(key => key.startsWith('ul:pending:'));
    const message = !navigator.onLine || API.isOffline() ? t('workspace.offline')
      : Store.syncError ? t('workspace.sync_error') : pending ? t('workspace.pending') : '';
    node.textContent = message;
    node.hidden = !message;
  }

  function notice(message) {
    const status = document.getElementById('app-status');
    if (status) status.textContent = message;
  }

  async function mount(module, render, collections = {}) {
    if (!API.requireLogin()) return;
    await I18n.load();
    const root = document.getElementById('app');
    const draw = () => { header(module); render(root, document.body.dataset.page); };
    const refresh = async () => {
      await Store.reconnect();
      await Promise.all(Object.entries(collections).map(async ([key, path]) => {
        if (key !== 'plan') return Store.refresh(key, path);
        if (Store.isPending('plan') || API.isOffline() || !navigator.onLine) return;
        try {
          const before = JSON.stringify(Store.get('plan'));
          const plan = await API.call('GET', path);
          if (!Store.isPending('plan') && JSON.stringify(Store.get('plan')) === before) Store.put('plan', plan);
        } catch { /* Keep the available plan. */ }
      }));
    };
    draw();
    const snapshots = () => JSON.stringify(Object.keys(collections).map(key => Store.get(key)));
    const before = snapshots();
    await refresh();
    if (before !== snapshots() && !root.contains(document.activeElement)) draw();
    document.addEventListener('langchange', draw);
    for (const event of ['offline', 'online', 'syncchange']) addEventListener(event, connection);
  }

  async function share(content, target) {
    if (target === 'whatsapp') {
      window.open('https://wa.me/?text=' + encodeURIComponent(content), '_blank', 'noopener,noreferrer');
    } else if (target === 'share' && navigator.share) {
      try { await navigator.share({ text: content }); } catch (error) { if (error.name !== 'AbortError') throw error; }
    } else {
      await navigator.clipboard.writeText(content);
      notice(t('workspace.copied'));
    }
  }

  return { esc, text, t, number, money, url, date, week, option, label, tabs, mount, notice, share };
})();
