const Market = (() => {
  const GOALS = ['new', 'offer', 'eid', 'boishakh', 'review'];
  const MIX = ['product', 'review', 'rest', 'behind', 'product', 'offer', 'rest'];
  function fallback(templates, task, request) {
    const copy = templates[request.language];
    const limit = (value, count) => value.trim().split(/\s+/).slice(0, count).join(' ');
    const values = { ...request, product: limit(request.product, task === 'listing' ? 5 : 10),
      points: request.points.map(point => limit(point, 3)).join(', ') || copy.default_points };
    const fill = template => template.replace(/\{(product|price|points)\}/g, (_, key) => values[key]);
    if (task === 'listing') return [fill(copy.listing)];
    return (templates.caption_sets[request.goal] || templates.caption_sets.new).map(i => fill(copy.captions[i]));
  }
  function guide(answers, t, buyers = '') {
    const pickup = answers.channel === 'bazaar' ? 'physical' : answers.channel === 'social' ? 'social' : 'both';
    return [t('market.guide_' + pickup), t('market.guide_budget_' + answers.budget),
      t('market.guide_buyers_' + answers.buyers, { buyers }), t('market.guide_product_' + answers.product),
      t('market.guide_review')];
  }
  return { GOALS, MIX, fallback, guide };
})();

if (typeof module !== 'undefined') module.exports = Market;
if (typeof document !== 'undefined') {
  const { esc, t, text, label, option, tabs, notice, url } = App;
  const pages = ['guide', 'captions', 'listing', 'planner'];
  const categories = {
    budget: ['free', 'small', 'larger'], buyers: ['neighbors', 'families', 'shops', 'canvas'],
    product: ['food', 'craft', 'service', 'other'], channel: ['bazaar', 'social', 'both'],
  };
  const draft = { product_id: '', product: '', price: '', goal: 'new', points: '', results: [], fallback: false };
  let guideDraft;
  let week = App.week();
  let templates;

  const change = (id, data) => Store.edit('content', id, { ...data, language: I18n.lang });
  const saved = type => Store.list('content').filter(item => item.type === type);
  function contentForm(page) {
    const products = Store.list('products');
    if (!draft.product && products.length) pick(products.find(p => p.id === Store.get('current-product')) || products[0]);
    return `<form id="market-form" class="panel">
      ${label(t('price.product'), `<select name="product_id">${option('', t('market.manual'), draft.product_id)}
        ${products.map(p => option(p.id, p.name, draft.product_id)).join('')}</select>`)}
      <div class="grid-2">${label(t('price.name'), `<input name="product" maxlength="100" required value="${esc(draft.product)}">`)}
        ${label(t('price.selling'), `<input name="price" type="number" min="0.01" max="10000000" step="0.01" required value="${esc(draft.price)}">`)}</div>
      ${page === 'captions' ? label(t('market.goal'), `<select name="goal">${Market.GOALS.map(goal =>
        option(goal, t('market.goal_' + goal), draft.goal)).join('')}</select>`)
      : label(t('market.points'), `<textarea name="points" maxlength="302" rows="3">${esc(draft.points)}</textarea>`)}
      <button class="btn-pill solid" type="submit">${esc(t('market.write_' + page))}</button>
      <p id="generation-status" role="status"></p>
    </form>
    <section id="market-results"></section>
    <section><h2>${esc(t('market.saved'))}</h2>${savedList(page)}</section>`;
  }

  function pick(product) {
    draft.product_id = product?.id || '';
    draft.product = product?.name || '';
    draft.price = product?.price || '';
    draft.points = product?.special || '';
  }

  function savedList(page) {
    const entries = saved(page === 'captions' ? 'caption' : 'listing');
    return entries.length ? entries.map(entry => `<article class="panel content-card">
      ${label(t('market.edit'), `<textarea rows="3" maxlength="1600" data-copy="${esc(entry.id)}">${esc(entry.text)}</textarea>`)}
      ${actions(entry.id, true)}</article>`).join('') : `<p class="muted">${esc(t('market.empty'))}</p>`;
  }

  function actions(id, isSaved = false) {
    return `<div class="actions">
      <button class="btn-pill solid" data-action="save" data-id="${esc(id)}">${esc(t('workspace.save'))}</button>
      <button class="btn-pill" data-action="copy" data-id="${esc(id)}">${esc(t('market.copy'))}</button>
      <button class="btn-pill" data-action="whatsapp" data-id="${esc(id)}">WhatsApp</button>
      <button class="btn-pill" data-action="share" data-id="${esc(id)}">${esc(t('market.share'))}</button>
      ${isSaved ? `<button class="btn-pill" data-action="delete" data-id="${esc(id)}">${esc(t('price.remove'))}</button>` : ''}
    </div>`;
  }

  function drawResults(root) {
    if (!draft.results.length) return;
    root.querySelector('#market-results').innerHTML = `<h2>${esc(t('market.suggestions'))}</h2>
      <p class="muted">${esc(t(draft.fallback ? 'market.template' : 'market.generated'))}</p>
      ${draft.results.map((item, i) => `<article class="panel content-card">
        ${label(t('market.edit'), `<textarea rows="4" maxlength="1600" data-copy="draft-${i}">${esc(item)}</textarea>`)}
        ${actions('draft-' + i)}</article>`).join('')}`;
  }

  async function write(form, page, root) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    const status = root.querySelector('#generation-status');
    status.textContent = t('market.writing');
    const request = { task: page === 'captions' ? 'caption' : 'listing', product: draft.product.trim(),
      price: Number(draft.price), goal: draft.goal, language: I18n.lang,
      points: draft.points.split(/[,;\n।]+/).map(point => point.trim().slice(0, 100)).filter(Boolean).slice(0, 3) };
    try {
      let response;
      if (navigator.onLine && !API.isOffline()) {
        try { response = await API.call('POST', '/ai', request); } catch { /* Use local templates. */ }
      }
      const output = request.task === 'caption' ? response?.captions : (response?.text ? [response.text] : null);
      if (output?.length) draft.results = output;
      else {
        templates ||= await fetch(url('data/marketing-templates.json')).then(result => result.json());
        draft.results = Market.fallback(templates, request.task, request);
      }
      draft.fallback = !output?.length || response.fallback === true;
      status.textContent = '';
      drawResults(root);
    } catch { status.textContent = t('market.template_error'); }
    finally { button.disabled = false; }
  }

  function planGuide() {
    const savedPlan = saved('marketing_plan').find(entry => entry.id === 'guide');
    const canvasBuyers = (Store.get('plan')?.canvas?.customers || '').slice(0, 120);
    const canvasChannels = Store.get('plan')?.canvas?.channels || '';
    const answers = guideDraft || savedPlan?.answers || {
      budget: 'free', buyers: canvasBuyers ? 'canvas' : 'neighbors', product: 'food',
      channel: /facebook|ফেসবুক|whatsapp|হোয়াটসঅ্যাপ/i.test(canvasChannels) ? 'both' : 'bazaar',
    };
    return `<form id="guide-form" class="panel"><div class="grid-2">
      ${Object.entries(categories).map(([key, values]) => label(t('market.question_' + key),
        `<select name="${key}">${values.filter(value => value !== 'canvas' || canvasBuyers).map(value =>
          option(value, value === 'canvas' ? canvasBuyers : t('market.answer_' + value), answers[key])).join('')}</select>`)).join('')}
      </div><button class="btn-pill solid" type="submit">${esc(t('market.make_guide'))}</button></form>
      <section id="guide-result">${savedPlan ? guideResult(savedPlan.steps) : ''}</section>`;
  }

  function guideResult(steps) {
    return `<article class="panel"><h2>${esc(t('market.your_guide'))}</h2>
      <ol class="read-list">${steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>
      <button class="btn-pill solid" id="save-guide">${esc(t('market.save_guide'))}</button></article>`;
  }

  function planner() {
    const plan = saved('week_plan').find(entry => entry.week === week);
    const ready = plan?.days || Market.MIX.map(type => ({ type, caption_id: '', text: '', done: false }));
    const captions = saved('caption');
    return `<section class="panel">
      ${label(t('market.week'), `<input type="date" id="choose-week" value="${week}">`)}
      <button class="btn-pill solid" id="create-week">${esc(t(plan ? 'market.reset_week' : 'market.make_week'))}</button>
      <p class="muted">${esc(t('market.mix'))}</p>
      <div class="days-list">${ready.map((day, index) => {
        const dayName = new Intl.DateTimeFormat(text('bn-BD', 'en-BD'), { weekday: 'long', timeZone: 'UTC' })
          .format(new Date(Date.parse(week + 'T00:00Z') + index * 86400000));
        return `<article class="day-row" data-day="${index}">
          <h2>${esc(dayName)}</h2>
          ${label(t('market.post_type'), `<select name="type">${[...new Set(Market.MIX)].map(type =>
            option(type, t('market.post_' + type), day.type)).join('')}</select>`)}
          ${label(t('market.caption'), `<select name="caption_id">${option('', t('market.no_caption'), day.caption_id)}
            ${captions.map(caption => option(caption.id, caption.text.slice(0, 48), day.caption_id)).join('')}</select>`)}
          ${day.text ? `<p>${esc(day.text)}</p>` : ''}
          <label class="check-row"><input name="done" type="checkbox" ${day.done ? 'checked' : ''}>
            ${esc(t('market.posted'))}</label></article>`;
      }).join('')}</div></section>`;
  }

  function render(root, page) {
    root.innerHTML = `${tabs(pages.map(key => ['market/' + key + '.html', t('market.page_' + key), key === page]))}
      <h1>${esc(t('market.page_' + page))}</h1>${page === 'guide' ? planGuide() : page === 'planner' ? planner() : contentForm(page)}`;
    if (page === 'guide') {
      const previous = saved('marketing_plan').find(entry => entry.id === 'guide');
      let steps = previous?.steps;
      root.querySelector('form').onsubmit = event => {
        event.preventDefault();
        guideDraft = Object.fromEntries(new FormData(event.target));
        steps = Market.guide(guideDraft, t, Store.get('plan')?.canvas?.customers || '');
        root.querySelector('#guide-result').innerHTML = guideResult(steps);
      };
      root.onclick = event => {
        if (event.target.id === 'save-guide' && steps) {
          change('guide', { type: 'marketing_plan', answers: guideDraft || previous?.answers, steps });
          notice(t('workspace.saved'));
        }
      };
      return;
    }
    if (page === 'planner') {
      root.onclick = event => {
        if (event.target.id !== 'create-week') return;
        if (saved('week_plan').some(entry => entry.week === week) && !confirm(t('market.confirm_reset'))) return;
        change('week-' + week, { type: 'week_plan', week, days: Market.MIX.map(type => ({ type, done: false, caption_id: '', text: '' })) });
        render(root, page);
      };
      root.onchange = event => {
        if (event.target.id === 'choose-week') {
          if (event.target.value) { week = App.week(event.target.value); render(root, page); }
          return;
        }
        const index = event.target.closest('[data-day]')?.dataset.day;
        if (index === undefined) return;
        const days = structuredClone(saved('week_plan').find(entry => entry.week === week)?.days ||
          Market.MIX.map(type => ({ type, caption_id: '', done: false, text: '' })));
        const input = event.target;
        days[index][input.name] = input.type === 'checkbox' ? input.checked : input.value;
        if (input.name === 'caption_id') days[index].text = saved('caption').find(item => item.id === input.value)?.text || '';
        change('week-' + week, { type: 'week_plan', week, days });
        render(root, page);
        notice(t('workspace.saved'));
      };
      return;
    }
    drawResults(root);
    const form = root.querySelector('form');
    form.oninput = event => { if (event.target.name !== 'product_id') draft[event.target.name] = event.target.value; };
    form.elements.product_id.onchange = event => {
      pick(Store.list('products').find(item => item.id === event.target.value));
      draft.results = [];
      render(root, page);
    };
    form.onsubmit = event => { event.preventDefault(); write(form, page, root); };
    root.oninput = event => {
      const id = event.target.dataset.copy;
      if (id?.startsWith('draft-')) draft.results[Number(id.slice(6))] = event.target.value;
    };
    root.onclick = async event => {
      const { action, id } = event.target.dataset;
      if (!action) return;
      const input = [...root.querySelectorAll('[data-copy]')].find(node => node.dataset.copy === id);
      const value = input?.value.trim();
      const prior = saved(page === 'captions' ? 'caption' : 'listing').find(item => item.id === id);
      if (action === 'delete') { Store.edit('content', id, null); render(root, page); return; }
      if (!value) return;
      if (action === 'save') {
        const product_id = prior?.product_id || draft.product_id;
        change(prior?.id || Store.id(), { type: page === 'captions' ? 'caption' : 'listing', product_id, text: value });
        render(root, page);
        notice(t('workspace.saved'));
      } else {
        try { await App.share(value, action); } catch { notice(t('market.copy_error')); }
      }
    };
  }
  App.mount('market', render, { plan: '/plan', products: '/products', content: '/content' });
}
