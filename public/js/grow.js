const Grow = (() => {
  const lessons = ['profit', 'pricing', 'costs', 'break-even', 'photos', 'facebook', 'whatsapp', 'bkash', 'records', 'feedback'];
  function weeklySales(sales, week, today) {
    const current = sales.filter(sale => sale.date >= week && sale.date <= today);
    const byProduct = new Map();
    let income = 0;
    let profit = 0;
    for (const sale of current) {
      income += sale.qty * sale.unit_price;
      profit += sale.qty * (sale.unit_price - sale.unit_cost);
      const previous = byProduct.get(sale.product_id)?.qty || 0;
      byProduct.set(sale.product_id, { name: sale.name, qty: previous + sale.qty });
    }
    const best = [...byProduct.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name))[0];
    return { current, income, profit, best };
  }
  return { lessons, weeklySales };
})();

if (typeof module !== 'undefined') module.exports = Grow;
if (typeof document !== 'undefined') {
  const { esc, text, t, label, option, number, money, tabs, notice, url } = App;
  const paths = { dashboard: 'dashboard.html', learn: 'grow/learn.html', assistant: 'grow/assistant.html', sales: 'grow/sales.html' };
  const progress = () => Store.list('progress');
  const scores = () => Object.fromEntries(progress().filter(item => item.kind === 'lesson').map(item => [item.lesson, item.score]));
  let lesson;
  let quizResult;
  let selectedSaleProduct;
  let asking = false;
  let chatStatus = '';

  const metric = (name, value) => `<div class="metric"><span>${esc(name)}</span><strong>${esc(value)}</strong></div>`;
  const link = (key, label, solid = false) => `<a class="btn-pill${solid ? ' solid' : ''}" href="${url(key)}">${esc(label)}</a>`;

  function dashboard() {
    const plan = Store.get('plan') || {};
    const products = Store.list('products');
    const content = Store.list('content');
    const lessonsDone = Object.values(scores()).filter(value => value >= 2).length;
    const readyProduct = products.find(product => Price.cost(product) > 0 && product.price > 0);
    const steps = [
      ['plan', ['idea', 'builder', 'costs'].every(step => Plan.isDone(step, plan)), 'plan/idea.html'],
      ['price', Boolean(readyProduct), 'price/cost.html'],
      ['market', content.some(item => item.type === 'marketing_plan') && content.some(item => item.type === 'caption'), 'market/guide.html'],
    ];
    const next = steps.find(([, done]) => !done);
    const tips = [];
    products.forEach(product => {
      if (!product.price || !Price.cost(product)) return;
      const margin = Price.actualMargin(Price.cost(product), product.price);
      if (margin < 20) tips.push(t('grow.margin_tip', { product: product.name, margin: number(margin, 1) }));
      const breakEvenUnits = Price.breakEven(Price.fixedCosts(product, plan), Price.cost(product), product.price);
      const weeklyTarget = breakEvenUnits ? Math.ceil(breakEvenUnits / 4.3) : 0; // monthly target -> per week
      if (weeklyTarget) tips.push(t('grow.break_tip', { product: product.name, qty: number(weeklyTarget) }));
    });
    const week = App.week();
    const planned = (content.find(item => item.type === 'week_plan' && item.week === week)?.days || [])
      .filter(day => day.type !== 'rest');
    tips.push(planned.length ? t('grow.post_progress', {
      planned: number(planned.length), done: number(planned.filter(day => day.done).length),
    }) : t('grow.post_tip'));
    const weekly = Grow.weeklySales(Store.list('sales'), App.week(), App.date());
    if (weekly.best) tips.push(t('grow.sales_tip', { income: money(weekly.income), name: weekly.best.name }));
    const title = API.user()?.is_guest ? t('grow.demo') : t('grow.overview');
    return `<h1>${esc(title)}</h1>
      <section class="panel"><h2>${esc(t('grow.progress'))}</h2>
        <div class="metric-grid">${steps.map(([key, done, path]) => `<a class="metric" href="${url(path)}"><strong>${esc(t('nav.' + key))}</strong>
          <span>${esc(t(done ? 'grow.complete' : 'grow.to_do'))}</span></a>`).join('')}</div>
        ${next ? link(next[2], t('grow.next', { module: t('nav.' + next[0]) }), true)
          : link(paths.learn + '?lesson=photos', t('grow.next_lesson'), true)}
      </section>
      <div class="grid-2">
        <section class="panel"><h2>${esc(t('grow.tips'))}</h2>
          <ul class="read-list">${tips.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
          <div class="actions">${link('market/planner.html', t('market.page_planner'))}
          ${content.some(item => item.type === 'marketing_plan') ? link('market/guide.html', t('grow.saved_guide')) : ''}</div>
        </section>
        <section class="panel"><h2>${esc(t('grow.learn'))}</h2>
          <p>${esc(t('grow.lessons_done', { done: number(lessonsDone) }))}</p>
          <div class="actions">${link(paths.learn, t('grow.open_learn'))}${link(paths.assistant, t('grow.assistant'))}</div>
        </section></div>`;
  }

  function lessonIndex() {
    const complete = scores();
    return `<section class="lesson-list">${Grow.lessons.map(id => `<article class="panel">
      <h2>${esc(t('lesson.' + id))}</h2>
      <p>${esc(t(complete[id] >= 2 ? 'grow.complete' : 'grow.two_min'))}</p>
      ${link(paths.learn + '?lesson=' + id, t('grow.read'))}</article>`).join('')}</section>`;
  }

  function lessonView() {
    const content = lesson[I18n.lang];
    return `<p>${link(paths.learn, t('grow.all_lessons'))}</p>
      <article class="panel lesson-text"><h2>${esc(content.title)}</h2>
        ${content.paragraphs.map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}</article>
      <form class="panel" id="quiz"><h2>${esc(t('grow.quiz'))}</h2>
        ${content.quiz.map((item, index) => `<fieldset class="quiz"><legend>${esc(item.question)}</legend>
          ${item.options.map((answer, choice) => `<label class="check-row"><input type="radio" name="q${index}" value="${choice}" required>${esc(answer)}</label>`).join('')}
        </fieldset>`).join('')}
        <button class="btn-pill solid" type="submit">${esc(t('grow.check_quiz'))}</button>
        <p id="quiz-score" role="status">${quizResult === undefined ? '' : esc(t('grow.score', { score: number(quizResult) }))}</p>
      </form>`;
  }

  async function openLesson(id, root) {
    if (!Grow.lessons.includes(id) || lesson?.id === id) return;
    try {
      const response = await fetch(url('lessons/' + id + '.json'));
      if (!response.ok) throw new Error('Lesson unavailable');
      lesson = await response.json();
      if (root.isConnected) render(root, 'learn');
    } catch { notice(t('grow.lesson_error')); }
  }

  function bindLesson(root) {
    const id = new URLSearchParams(location.search).get('lesson');
    if (id && !lesson) { openLesson(id, root); return; }
    const form = root.querySelector('#quiz');
    if (!form) return;
    form.onsubmit = event => {
      event.preventDefault();
      const answers = new FormData(form);
      quizResult = lesson[I18n.lang].quiz.filter((item, index) => Number(answers.get('q' + index)) === item.answer).length;
      Store.edit('progress', 'lesson-' + lesson.id, { kind: 'lesson', lesson: lesson.id,
        score: Math.max(quizResult, scores()[lesson.id] || 0) });
      root.querySelector('#quiz-score').textContent = t('grow.score', { score: number(quizResult) });
    };
  }

  function assistant() {
    const questions = [1, 2, 3, 4].map(n => t('grow.ask_' + n));
    const entries = Store.get('chat') || [];
    const tips = progress().filter(item => item.kind === 'tip');
    return `<p class="muted">${esc(t('grow.ai_note'))}</p><div class="actions">
      ${questions.map(question => `<button class="btn-pill" type="button" data-question="${esc(question)}">${esc(question)}</button>`).join('')}
      </div><form class="panel" id="chat-form">
      ${label(t('grow.question'), '<textarea name="question" maxlength="400" rows="3" required></textarea>')}
      ${Store.list('products').length ? label(t('price.product'), `<select name="product_id">
        ${option('', t('grow.all_products'), '')}${Store.list('products').map(product => option(product.id, product.name, Store.get('current-product'))).join('')}</select>`) : ''}
      <button class="btn-pill solid" type="submit" ${asking ? 'disabled' : ''}>${esc(t('grow.send'))}</button>
      <p id="chat-status" role="status">${esc(chatStatus)}</p></form>
      <section id="chat-entries">${[...entries].reverse().map(entry => `<article class="panel content-card">
        <h2>${esc(entry.question)}</h2>
        ${label(t('grow.edit_tip'), `<textarea rows="4" maxlength="1600" data-tip-answer="${esc(entry.id)}">${esc(entry.text)}</textarea>`)}
        <button class="btn-pill" data-save-tip="${esc(entry.id)}">${esc(t('grow.save_tip'))}</button></article>`).join('')}</section>
      <section><h2>${esc(t('grow.saved_tips'))}</h2>
        ${tips.map(tip => `<article class="panel content-card"><p>${esc(tip.text)}</p>
          <button class="btn-pill" data-remove-tip="${esc(tip.id)}">${esc(t('price.remove'))}</button></article>`).join('')}</section>`;
  }

  function bindChat(root) {
    const form = root.querySelector('#chat-form');
    root.onclick = event => {
      const data = event.target.dataset;
      if (data.question) { form.elements.question.value = data.question; form.elements.question.focus(); }
      if (data.saveTip) {
        const answer = event.target.closest('article')?.querySelector('[data-tip-answer]')?.value.trim();
        if (!answer) return;
        Store.edit('progress', 'tip-' + data.saveTip, { kind: 'tip', text: answer });
        Store.put('chat', (Store.get('chat') || []).map(entry => entry.id === data.saveTip ? { ...entry, text: answer } : entry));
        render(root, 'assistant');
        notice(t('workspace.saved'));
      }
      if (data.removeTip) { Store.edit('progress', data.removeTip, null); render(root, 'assistant'); }
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (asking) return;
      const question = form.elements.question.value.trim();
      if (!question) return;
      asking = true;
      form.querySelector('button').disabled = true;
      const status = root.querySelector('#chat-status');
      status.textContent = t('grow.asking');
      try {
        if (!navigator.onLine || API.isOffline()) throw new Error('offline');
        await Store.reconnect();
        const response = await API.call('POST', '/assistant', { question, language: I18n.lang, product_id: form.elements.product_id?.value });
        if (!response.text) throw new Error('unavailable');
        Store.put('chat', [...(Store.get('chat') || []), { id: Store.id(), question, text: response.text }].slice(-20));
        chatStatus = '';
        asking = false;
        render(root, 'assistant');
      } catch {
        chatStatus = t('grow.ai_error');
        status.textContent = chatStatus;
      } finally {
        asking = false;
        form.querySelector('button').disabled = false;
      }
    };
  }

  function sales() {
    const products = Store.list('products');
    const sales = Store.list('sales');
    const weekly = Grow.weeklySales(sales, App.week(), App.date());
    const product = products.find(item => item.id === selectedSaleProduct) || products[0];
    return `<div class="metric-grid">${metric(t('grow.income'), money(weekly.income))}
      ${metric(t('grow.profit'), money(weekly.profit))}${metric(t('grow.best'), weekly.best?.name || '—')}</div>
      ${products.length ? `<form class="panel" id="sale-form">
        <div class="grid-2">${label(t('price.product'), `<select name="product_id">${products.map(item => option(item.id, item.name, product.id)).join('')}</select>`)}
          ${label(t('grow.qty'), '<input name="qty" type="number" inputmode="numeric" min="1" max="100000" step="1" value="1" required>')}
          ${label(t('grow.date'), `<input name="date" type="date" max="${App.date()}" value="${App.date()}" required>`)}
          ${label(t('price.selling'), `<input name="unit_price" type="number" inputmode="decimal" min="0" max="10000000" step="0.01" value="${product.price}" required>`)}
        </div><button class="btn-pill solid" type="submit">${esc(t('grow.add_sale'))}</button></form>`
      : `<p class="banner">${esc(t('price.add_first'))} ${link('price/cost.html', t('price.page_cost'))}</p>`}
      <section><h2>${esc(t('grow.sales_records'))}</h2>
      ${sales.length ? [...sales].sort((a, b) => b.date.localeCompare(a.date)).map(sale => `<article class="panel content-card sale-record">
        <div><strong>${esc(sale.name)}</strong><p>${esc(sale.date)} · ${number(sale.qty)} × ${money(sale.unit_price)}</p></div>
        <button class="btn-pill" data-sale="${esc(sale.id)}">${esc(t('price.remove'))}</button></article>`).join('')
        : `<p class="muted">${esc(t('grow.no_sales'))}</p>`}</section>`;
  }

  function bindSales(root) {
    const form = root.querySelector('#sale-form');
    if (form) {
      form.elements.product_id.onchange = event => {
        selectedSaleProduct = event.target.value;
        form.elements.unit_price.value = Store.list('products').find(item => item.id === selectedSaleProduct).price;
      };
      form.onsubmit = event => {
        event.preventDefault();
        const data = new FormData(form);
        const product = Store.list('products').find(item => item.id === data.get('product_id'));
        Store.edit('sales', Store.id(), { product_id: product.id, name: product.name, qty: Number(data.get('qty')),
          unit_price: Number(data.get('unit_price')), unit_cost: Price.cost(product), date: data.get('date') });
        render(root, 'sales');
        notice(t('workspace.saved'));
      };
    }
    root.onclick = event => {
      if (event.target.dataset.sale && confirm(t('grow.confirm_sale'))) {
        Store.edit('sales', event.target.dataset.sale, null); render(root, 'sales');
      }
    };
  }

  function render(root, page) {
    const sections = { dashboard, learn: () => lesson ? lessonView() : lessonIndex(), assistant, sales };
    root.innerHTML = `${tabs(Object.entries(paths).map(([key, path]) => [path, t('grow.' + key), page === key]))}
      ${page === 'dashboard' ? '' : `<h1>${esc(t('grow.' + page))}</h1>`}${sections[page]()}`;
    if (page === 'learn') bindLesson(root);
    if (page === 'assistant') bindChat(root);
    if (page === 'sales') bindSales(root);
  }

  App.mount('grow', render, { plan: '/plan', products: '/products', content: '/content', progress: '/lessons/progress', sales: '/sales' })
    .then(async () => {
      if (document.body.dataset.page === 'dashboard' && API.token() && !API.isOffline() && navigator.onLine) {
        try { await API.call('GET', '/dashboard'); } catch { /* The visible dashboard uses local snapshots. */ }
      }
    });
}
