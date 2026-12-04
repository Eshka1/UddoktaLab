// Member 1 - shared logic for the Plan module pages (plan/*.html).
// Other modules read the saved plan with Store.get('plan') or GET /api/plan; e.g. Member 2 gets
// monthly fixed costs with Plan.totals(Store.get('plan')?.costs).monthly
const Plan = (() => {
  // 8 idea-checker questions; weights add to 100
  const QUESTIONS = [
    { id: 'q1', w: 15 }, { id: 'q2', w: 10 }, { id: 'q3', w: 15 }, { id: 'q4', w: 10 },
    { id: 'q5', w: 15 }, { id: 'q6', w: 10 }, { id: 'q7', w: 10 }, { id: 'q8', w: 15 },
  ];
  const POINTS = { yes: 1, unsure: 0.5, no: 0 };
  // Lean Canvas boxes, in the order the wizard asks them
  const CANVAS = ['problem', 'customers', 'solution', 'different', 'channels', 'costs', 'income', 'numbers', 'advantage'];
  const FIELDS = ['idea_score', 'idea_answers', 'canvas', 'polished', 'market', 'costs'];
  const STEPS = ['idea', 'builder', 'market', 'costs', 'export'];

  function score(answers = {}) {
    let total = 0;
    const lost = QUESTIONS.map((q, i) => {
      const got = q.w * (POINTS[answers[q.id]] ?? 0);
      total += got;
      return { id: q.id, lost: q.w - got, i };
    });
    const weakest = lost.filter(x => x.lost > 0).sort((a, b) => b.lost - a.lost || a.i - b.i).slice(0, 3).map(x => x.id);
    return { score: Math.floor(total), weakest };
  }

  function totals(costs = []) {
    const sum = type => costs.filter(c => c.type === type).reduce((s, c) => s + (Number(c.amount) || 0), 0);
    const oneTime = sum('one_time');
    const monthly = sum('monthly');
    return { oneTime, monthly, start: oneTime + monthly }; // money to start = one-time + first month
  }

  const lang = () => (typeof I18n !== 'undefined' ? I18n.lang : 'en');
  const t = (k, v) => (typeof I18n !== 'undefined' ? I18n.t(k, v) : k);
  const money = n => '৳' + Math.round(n || 0).toLocaleString(lang() === 'bn' ? 'bn-BD' : 'en-IN');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function marketSummary(plan) {
    const m = plan.market || {};
    const c = m.customers || {};
    const comps = (m.competitors || []).filter(x => x.name);
    const lines = [];
    if (c.age || c.place || (c.where || []).length) {
      lines.push(t('mk.sum_buyers', {
        age: c.age ? t('age.' + c.age) : '—',
        place: c.place || '—',
        where: (c.where || []).map(w => t('where.' + w)).join(', ') || '—',
      }));
    }
    const prices = comps.map(x => x.price).filter(p => typeof p === 'number' && p > 0);
    if (prices.length) {
      const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
      lines.push(t('mk.sum_prices', { n: comps.length.toLocaleString(lang() === 'bn' ? 'bn-BD' : 'en'), min: money(Math.min(...prices)), max: money(Math.max(...prices)), avg: money(avg) }));
    }
    const good = comps.map(x => x.good).filter(Boolean);
    if (good.length) lines.push(t('mk.sum_good', { list: good.join('; ') }));
    if (comps.length) lines.push(t(comps.some(x => x.quality === 'high') ? 'mk.tip_quality_high' : 'mk.tip_quality_open'));
    const diff = (plan.polished || {}).different || (plan.canvas || {}).different;
    lines.push(diff ? t('mk.sum_diff', { text: diff }) : t('mk.sum_diff_missing'));
    return lines;
  }

  // ---- saving (localStorage first, server when online) ----
  const get = () => (typeof Store !== 'undefined' && Store.get('plan')) || {};
  const pick = p => Object.fromEntries(FIELDS.filter(f => p[f] !== undefined).map(f => [f, p[f]]));

  if (typeof Store !== 'undefined') {
    Store.onPush('plan', async p => {
      const body = pick(p);
      if (Object.keys(body).length) await API.call('PUT', '/plan', body);
    });
  }

  function save(patch) {
    return Store.save('plan', { ...get(), ...patch });
  }

  async function pull() {
    if (Store.isPending('plan') || API.isOffline() || !navigator.onLine) return Store.flush('plan');
    try {
      const srv = await API.call('GET', '/plan');
      if (FIELDS.some(f => f in srv)) Store.put('plan', srv);
    } catch { /* offline: keep the local copy */ }
  }

  function isDone(step, p = get()) {
    if (step === 'idea') return typeof p.idea_score === 'number';
    if (step === 'builder') return CANVAS.every(k => (p.canvas || {})[k]);
    if (step === 'market') return !!((p.market || {}).customers?.place || (p.market || {}).competitors?.length);
    if (step === 'costs') return (p.costs || []).length > 0;
    return false;
  }

  // ---- page shell ----
  function header(el) {
    const step = el.dataset.step;
    const R = API.ROOT;
    el.innerHTML = `
      <div class="topbar">
        <a class="brand" href="${R}dashboard.html">UddoktaLab</a>
        <nav class="modnav" aria-label="Modules">
          <a class="active" href="${R}plan/idea.html" aria-current="true" data-i18n="nav.plan"></a>
          <a href="${R}price/cost.html" data-i18n="nav.price"></a>
          <a href="${R}market/guide.html" data-i18n="nav.market"></a>
          <a href="${R}dashboard.html" data-i18n="nav.grow"></a>
        </nav>
        <div class="tools">
          <button class="icon-btn" type="button" data-lang-toggle>${lang() === 'bn' ? 'EN' : 'বাংলা'}</button>
          <button class="icon-btn" type="button" data-logout aria-label="${esc(t('auth.logout'))}" title="${esc(t('auth.logout'))}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4c1.4-2 3.4-3 5.8-3s4.4 1 5.8 3"/></svg>
          </button>
        </div>
      </div>
      <nav class="steps" aria-label="Plan steps">
        ${STEPS.map((s, i) => `<a href="${s}.html" class="${s === step ? 'on' : ''} ${isDone(s) ? 'done' : ''}" ${s === step ? 'aria-current="step"' : ''}>${i + 1} · <span data-i18n="step.${s}"></span></a>`).join('')}
      </nav>`;
    I18n.apply(el);
    el.querySelector('[data-lang-toggle]').onclick = () => I18n.set(lang() === 'bn' ? 'en' : 'bn');
    el.querySelector('[data-logout]').onclick = () => API.logout();
  }

  function toast(msg) {
    const d = Object.assign(document.createElement('div'), { className: 'ul-toast', textContent: msg, role: 'status' });
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2400);
  }

  // Every plan page calls Plan.init(render). render() draws the page from Plan.get().
  async function init(render) {
    if (!API.requireLogin()) return;
    await I18n.load();
    await Store.reconnect();
    const hdr = document.querySelector('[data-plan-header]');
    const draw = () => { if (hdr) header(hdr); render(); };
    if (Object.keys(get()).length && !Store.isPending('plan')) pull(); // have a local copy: refresh in background
    else await pull();
    draw();
    document.addEventListener('langchange', draw);
  }

  return { QUESTIONS, CANVAS, FIELDS, score, totals, money, esc, marketSummary, get, save, pull, isDone, init, toast, header };
})();

if (typeof module !== 'undefined') module.exports = Plan; // lets node tests import the pure functions
