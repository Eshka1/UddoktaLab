// Member 2 - shared logic for the Price module pages (price/*.html).
const Price = (() => {
  const STEPS = ['cost', 'price', 'breakeven', 'market'];

  // ---- i18n / formatting helpers ----
  const t   = (k, v) => (typeof I18n !== 'undefined' ? I18n.t(k, v) : k);
  const lang = () => (typeof I18n !== 'undefined' ? I18n.lang : 'en');
  const money = n => '৳' + Math.round(n || 0).toLocaleString(lang() === 'bn' ? 'bn-BD' : 'en-IN');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- product storage ----
  function getAll() { return Store.get('products') || []; }

  function saveAll(list) { return Store.save('products', list); }

  function getCurrent() {
    const id = localStorage.getItem('ul:price:current');
    const list = getAll();
    return (id && list.find(p => p.id === id)) || list[0] || null;
  }

  function setCurrent(id) { localStorage.setItem('ul:price:current', id); }

  function genId() { return 'local_' + Date.now().toString(36) + Math.random().toString(36).slice(2); }

  function newProduct(name, unit) {
    return {
      id: genId(),
      name: name.trim(),
      unit: (unit || '').trim(),
      cost_items: [],
      margin: 0.3,
      price: 0,
      market_prices: [],
      updated_at: new Date().toISOString(),
    };
  }

  function upsert(product) {
    const list = getAll();
    const i = list.findIndex(p => p.id === product.id);
    const updated = { ...product, updated_at: new Date().toISOString() };
    if (i >= 0) list[i] = updated;
    else list.push(updated);
    saveAll(list);
    return updated;
  }

  function remove(id) {
    const list = getAll().filter(p => p.id !== id);
    saveAll(list);
    // delete from server too (best-effort, non-blocking)
    if (navigator.onLine && !API.isOffline() && !id.startsWith('local_')) {
      API.call('DELETE', '/products/' + id).catch(() => {});
    }
  }

  // ---- cost calculations ----
  function totalCost(product) {
    return (product?.cost_items || []).reduce((s, c) => s + (Number(c.amount) || 0), 0);
  }

  function calcPrice(cost, margin) {
    if (margin >= 1) return cost * 2;
    return cost / (1 - margin);
  }

  function friendlyPrice(price) {
    if (price <= 0) return 0;
    if (price < 10)   return Math.ceil(price);
    if (price < 50)   return Math.ceil(price / 5) * 5;
    if (price < 500)  return Math.ceil(price / 10) * 10;
    if (price < 5000) return Math.ceil(price / 50) * 50;
    return Math.ceil(price / 100) * 100;
  }

  // ---- monthly fixed costs from Member 1's plan ----
  function getMonthlyFixed() {
    const plan = Store.get('plan') || {};
    if (typeof Plan !== 'undefined') return Plan.totals(plan.costs || []).monthly;
    // fallback: manual sum
    return (plan.costs || [])
      .filter(c => c.type === 'monthly')
      .reduce((s, c) => s + (Number(c.amount) || 0), 0);
  }

  // ---- break-even ----
  function breakEven(fixedCosts, costPerItem, sellingPrice) {
    const contribution = sellingPrice - costPerItem;
    if (contribution <= 0) return null;
    return fixedCosts / contribution;
  }

  // ---- helpers the Grow dashboard reads (grow.js calls Price.cost / actualMargin / fixedCosts) ----
  function cost(product) { return totalCost(product); }

  function actualMargin(unitCost, sellingPrice) {
    return sellingPrice > 0 ? ((sellingPrice - unitCost) / sellingPrice) * 100 : 0;
  }

  // Monthly fixed costs backing a product's break-even: the product's own override,
  // otherwise the plan's monthly costs (same rule as the server's monthly_cost).
  function fixedCosts(product, plan) {
    if (product && product.fixed_costs != null) return Number(product.fixed_costs) || 0;
    const source = plan || ((typeof Store !== 'undefined' && Store.get('plan')) || {});
    return (source.costs || []).filter(row => row.type === 'monthly')
      .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  }

  // ---- market position ----
  function marketPosition(userPrice, competitorPrices) {
    if (!competitorPrices.length) return null;
    const avg = competitorPrices.reduce((s, p) => s + p, 0) / competitorPrices.length;
    if (userPrice < avg * 0.9) return 'cheap';
    if (userPrice > avg * 1.1) return 'premium';
    return 'fair';
  }

  // ---- server sync ----
  Store.onPush('products', async (sentList) => {
    if (API.isOffline() || !navigator.onLine) return undefined;
    const res = await API.call('POST', '/sync', { products: sentList });

    // Build local_* -> MongoDB ID remap from what we sent vs what server returned.
    // Match by name+unit (the server deduplicates by the same keys).
    const remap = {};
    for (const sent of sentList) {
      if (!sent.id.startsWith('local_')) continue;
      const matched = res.products.find(
        s => s.name === sent.name && s.unit === sent.unit && !Object.values(remap).includes(s.id)
      );
      if (matched) remap[sent.id] = matched.id;
    }

    if (Object.keys(remap).length > 0) {
      // Remap IDs in the CURRENT localStorage (which may have newer cost items added since
      // we snapshotted sentList), then return the remapped list as the canonical value.
      const current = Store.get('products') || [];
      const remapped = current.map(p => remap[p.id] ? { ...p, id: remap[p.id] } : p);
      // Update current pointer if it was a local_* id
      const curId = localStorage.getItem('ul:price:current');
      if (curId && remap[curId]) localStorage.setItem('ul:price:current', remap[curId]);
      return remapped;
    }

    // No local_* IDs to remap: keep current pointer valid, return server truth.
    const curId = localStorage.getItem('ul:price:current');
    if (curId && !res.products.find(p => p.id === curId)) {
      const matched = res.products[0];
      if (matched) localStorage.setItem('ul:price:current', matched.id);
    }
    return res.products;
  });

  // ---- break-even SVG chart ----
  function chartSVG(fixedCosts, costPerItem, sellingPrice) {
    const contribution = sellingPrice - costPerItem;
    if (contribution <= 0 || isNaN(contribution)) return '';

    const be = fixedCosts / contribution;
    const maxItems = Math.max(Math.ceil(be * 2), 10);

    const W = 300, H = 160;
    const pL = 56, pR = 12, pT = 10, pB = 34;
    const cW = W - pL - pR, cH = H - pT - pB;

    const profit = items => contribution * items - fixedCosts;
    const minP = profit(0);
    const maxP = profit(maxItems);
    const range = maxP - minP || 1;

    const xS = i => pL + (i / maxItems) * cW;
    const yS = p => pT + ((maxP - p) / range) * cH;

    const nPts = 60;
    const pts = Array.from({ length: nPts + 1 }, (_, i) => {
      const items = (i / nPts) * maxItems;
      return xS(items).toFixed(1) + ',' + yS(profit(items)).toFixed(1);
    }).join(' ');

    const zeroY = yS(0).toFixed(1);
    const beX   = xS(be).toFixed(1);

    const fmtK = n => {
      const abs = Math.abs(n);
      if (abs >= 1000) return (n < 0 ? '-' : '') + Math.round(abs / 100) / 10 + 'k';
      return Math.round(n).toString();
    };

    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;max-width:400px;display:block;">
  <rect x="${pL}" y="${pT}" width="${cW}" height="${cH}" fill="#f4f5f4" rx="4"/>
  <line x1="${pL}" y1="${zeroY}" x2="${W - pR}" y2="${zeroY}" stroke="#d6d6d6" stroke-width="1.5"/>
  <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + cH}" stroke="#d6d6d6" stroke-width="1.5"/>
  <line x1="${beX}" y1="${pT}" x2="${beX}" y2="${pT + cH}" stroke="#3a3a3a" stroke-width="1.2" stroke-dasharray="4,3"/>
  <polyline points="${pts}" fill="none" stroke="#3a3a3a" stroke-width="2" stroke-linejoin="round"/>
  <text x="${beX}" y="${pT + cH + 14}" text-anchor="middle" font-size="10" fill="#6b6b6b" font-family="inherit">${Math.ceil(be)}</text>
  <text x="${pL - 4}" y="${parseFloat(zeroY) + 4}" text-anchor="end" font-size="10" fill="#6b6b6b" font-family="inherit">0</text>
  <text x="${pL - 4}" y="${pT + cH}" text-anchor="end" font-size="10" fill="#6b6b6b" font-family="inherit">${fmtK(minP)}</text>
  <text x="${pL - 4}" y="${pT + 8}" text-anchor="end" font-size="10" fill="#6b6b6b" font-family="inherit">+${fmtK(maxP)}</text>
  <text x="${W / 2}" y="${H - 1}" text-anchor="middle" font-size="10" fill="#6b6b6b" font-family="inherit">${t('be.items_label')}</text>
</svg>`;
  }

  // ---- page header (identical nav for all price pages) ----
  function header(el, step) {
    const R = API.ROOT;
    el.innerHTML = `
      <div class="topbar">
        <a class="brand" href="${R}dashboard.html">UddoktaLab</a>
        <nav class="modnav" aria-label="${esc(t('nav.modules'))}">
          <a href="${R}plan/idea.html" data-i18n="nav.plan"></a>
          <a class="active" href="${R}price/cost.html" aria-current="true" data-i18n="nav.price"></a>
          <a href="${R}market/guide.html" data-i18n="nav.market"></a>
          <a href="${R}dashboard.html" data-i18n="nav.grow"></a>
        </nav>
        <div class="tools">
          <span id="syncStatus" class="sync-pill"></span>
          <button class="icon-btn" type="button" data-lang-toggle>${lang() === 'bn' ? 'EN' : 'বাংলা'}</button>
          <button class="icon-btn" type="button" data-logout aria-label="${esc(t('auth.logout'))}" title="${esc(t('auth.logout'))}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/>
              <path d="M6.2 18.4c1.4-2 3.4-3 5.8-3s4.4 1 5.8 3"/>
            </svg>
          </button>
        </div>
      </div>
      <nav class="steps" aria-label="${esc(t('price.steps_label'))}">
        ${STEPS.map(s =>
          `<a href="${s}.html" class="${s === step ? 'on' : ''}" ${s === step ? 'aria-current="step"' : ''}>
            <span data-i18n="price.step.${s}"></span>
          </a>`
        ).join('')}
      </nav>`;
    I18n.apply(el);
    el.querySelector('[data-lang-toggle]').onclick = () => I18n.set(lang() === 'bn' ? 'en' : 'bn');
    el.querySelector('[data-logout]').onclick = () => API.logout();
    Store.updateStatusUI();
  }

  function toast(msg) {
    const existing = document.querySelector('.ul-toast');
    if (existing) existing.remove();
    const d = Object.assign(document.createElement('div'), {
      className: 'ul-toast', textContent: msg, role: 'status',
    });
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2600);
  }

  // ---- pull products from server ----
  async function pull() {
    if (API.isOffline() || !navigator.onLine || Store.isPending('products')) return;
    try {
      const list = await API.call('GET', '/products');
      Store.put('products', list);
    } catch { /* offline: keep local copy */ }
  }

  // ---- standard page init ----
  async function init(step, render) {
    API.requireLogin();
    await I18n.load();
    const hdr = document.querySelector('[data-price-header]');
    const draw = () => { if (hdr) header(hdr, step); render(); Store.updateStatusUI(); };
    if (getAll().length && !Store.isPending('products')) pull().then(draw);
    else { await pull(); draw(); }
    document.addEventListener('langchange', draw);
  }

  return {
    t, lang, money, esc,
    getAll, saveAll, getCurrent, setCurrent, newProduct, upsert, remove,
    totalCost, calcPrice, friendlyPrice,
    getMonthlyFixed, breakEven, cost, actualMargin, fixedCosts, marketPosition,
    chartSVG, header, toast, init,
  };
})();
