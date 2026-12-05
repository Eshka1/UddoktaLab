const Price = (() => {
  const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
  const cost = product => round((product.cost_items || []).reduce((total, row) =>
    total + (row.kind === 'labour' ? row.hours * row.rate : row.amount), 0));
  const suggested = (unitCost, margin) => round(unitCost / (1 - margin / 100));
  const roundedPrice = exact => Math.ceil(exact / 5) * 5;
  const actualMargin = (unitCost, price) => price > 0 ? (price - unitCost) / price * 100 : 0;
  const breakEven = (fixed, unitCost, sellingPrice) => {
    const contribution = round(sellingPrice - unitCost);
    if (contribution <= 0) return null;
    const month = Math.ceil(Math.round(fixed * 100) / Math.round(contribution * 100));
    return { month, week: Math.ceil(month * 12 / 52), day: Math.ceil(month / 30), contribution };
  };
  function compare(price, samples) {
    if (samples.length < 2) return null;
    const average = samples.reduce((sum, item) => sum + item, 0) / samples.length;
    const offset = (price - average) / average;
    const position = offset < -0.15 ? 'cheap' : offset > 0.15 ? 'premium' : 'fair';
    return { average, offset, position, lower: Math.min(...samples), upper: Math.max(...samples) };
  }
  const fixedCosts = (product, plan = {}) => product.fixed_costs ?? (plan.costs || [])
    .filter(row => row.type === 'monthly').reduce((sum, row) => sum + Number(row.amount), 0);
  return { cost, suggested, roundedPrice, actualMargin, breakEven, compare, fixedCosts, round };
})();

if (typeof module !== 'undefined') module.exports = Price;
if (typeof document !== 'undefined' && ['cost', 'price', 'breakeven', 'compare'].includes(document.body.dataset.page)) {
  const { esc, text, t, money, number, option, label, tabs, notice } = App;
  const types = ['materials', 'labour', 'packaging', 'transport', 'overhead'];
  const pages = ['cost', 'price', 'breakeven', 'compare'];
  let selected;
  let draft;
  let chart;

  function select(id) {
    selected = id;
    const product = Store.list('products').find(item => item.id === id);
    if (product) draft = structuredClone(product);
    else draft = { name: '', unit: '', price: 0, margin: 35, fixed_costs: null, special: '', market_prices: [],
      cost_items: types.map(kind => ({ kind, label: '', amount: 0, hours: 0, rate: 0 })) };
  }

  const numeric = (name, value, min = 0, max = 10000000) =>
    `<input name="${name}" type="number" inputmode="decimal" value="${esc(value ?? '')}" min="${min}" max="${max}" step="0.01">`;
  function rowMarkup(row, index) {
    return `<div class="entry-row" data-row="${index}">
      ${label(t('price.category'), `<select name="kind">${types.map(kind => option(kind, t('price.' + kind), row.kind)).join('')}</select>`)}
      ${label(t('price.label'), `<input name="label" value="${esc(row.label)}" maxlength="80">`)}
      ${row.kind === 'labour' ? label(t('price.hours'), numeric('hours', row.hours, 0, 10000)) +
      label(t('price.rate'), numeric('rate', row.rate, 0, 100000)) : label(t('price.amount'), numeric('amount', row.amount))}
      <button type="button" class="icon-btn" data-remove="${index}">${esc(t('price.remove'))}</button></div>`;
  }

  function persist() {
    if (!draft.name.trim()) return false;
    selected ||= Store.id();
    draft.id = selected;
    Store.put('current-product', selected);
    Store.edit('products', selected, draft);
    notice(t('workspace.saved'));
    return true;
  }

  function costForm() {
    return `<form id="product-form" class="panel">
      <div class="grid-2">
        ${label(t('price.name'), `<input name="name" required maxlength="100" value="${esc(draft.name)}">`)}
        ${label(t('price.unit'), `<input name="unit" maxlength="60" value="${esc(draft.unit)}">`)}
      </div>
      ${label(t('price.special'), `<input name="special" maxlength="200" value="${esc(draft.special)}">`)}
      <h2>${esc(t('price.cost_rows'))}</h2>
      <div id="cost-rows">${draft.cost_items.map(rowMarkup).join('')}</div>
      <button class="btn-pill" type="button" id="add-cost">${esc(t('price.add_cost'))}</button>
      <p class="banner" id="missing-costs" hidden></p>
      <p class="key-number">${esc(t('price.unit_cost'))} <output id="unit-cost"></output></p>
      <div class="actions"><button class="btn-pill solid" type="submit">${esc(t('workspace.save'))}</button>
      ${selected ? `<button type="button" id="delete-product" class="btn-pill">${esc(t('price.delete'))}</button>` : ''}</div>
      </form>`;
  }

  function costUpdate() {
    document.getElementById('unit-cost').textContent = money(Price.cost(draft));
    const missing = ['labour', 'packaging'].filter(kind => !draft.cost_items.some(row => row.kind === kind &&
      (kind === 'labour' ? row.hours * row.rate : row.amount) > 0));
    const hint = document.getElementById('missing-costs');
    hint.hidden = !missing.length;
    hint.textContent = t('price.include', { kinds: missing.map(kind => t('price.' + kind)).join(', ') });
  }

  function priceForm() {
    return `<form id="product-form" class="panel">
      ${label(t('price.margin'), `<input id="margin" name="margin" type="range" min="10" max="60" value="${draft.margin}">`)}
      <p class="muted">${esc(t('price.margin_note'))}</p>
      <div class="metric-grid" id="price-results" aria-live="polite"></div>
      <div class="actions"><button class="btn-pill solid" type="submit">${esc(t('price.use'))}</button>
        <button class="btn-pill" type="button" id="print-label">${esc(t('price.print_label'))}</button></div>
    </form>`;
  }

  function priceUpdate() {
    const exact = Price.suggested(Price.cost(draft), draft.margin);
    const rounded = Price.roundedPrice(exact);
    document.getElementById('price-results').innerHTML = metrics([
      [t('price.unit_cost'), money(Price.cost(draft))],
      [t('price.target'), number(draft.margin) + '%'],
      [t('price.exact'), money(exact)],
      [t('price.selling'), money(rounded)],
      [t('price.profit'), money(rounded - Price.cost(draft))],
    ]);
  }

  function printLabel() {
    if (typeof qrcode !== 'function') return;
    const selling = draft.price || Price.roundedPrice(Price.suggested(Price.cost(draft), draft.margin));
    if (!selling) return notice(t('price.add_price'));
    const qr = qrcode(0, 'M');
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    qr.addData([draft.name, draft.unit, money(selling)].filter(Boolean).join('\n'), 'Byte');
    qr.make();
    const sheet = document.createElement('div');
    sheet.className = 'standalone-price-label';
    const image = document.createElement('img');
    image.src = qr.createDataURL(4, 16);
    image.alt = t('price.qr');
    sheet.append(image);
    for (const [type, value] of [['strong', draft.name], ['span', draft.unit], ['b', money(selling)]]) {
      const field = document.createElement(type);
      field.textContent = value;
      sheet.append(field);
    }
    document.body.append(sheet);
    document.body.classList.add('printing-label');
    addEventListener('afterprint', () => {
      sheet.remove();
      document.body.classList.remove('printing-label');
    }, { once: true });
    image.decode().then(() => window.print());
  }

  const metrics = values => values.map(([name, value]) =>
    `<div class="metric"><span>${esc(name)}</span><strong>${esc(value)}</strong></div>`).join('');

  function breakForm() {
    return `<form id="product-form" class="panel">
      <div class="grid-2">
        ${label(t('price.fixed'), numeric('fixed_costs', draft.fixed_costs).replace('step=', `placeholder="${esc(Price.fixedCosts(draft, Store.get('plan') || {}))}" step=`))}
        ${label(t('price.selling'), numeric('price', draft.price))}
      </div>
      <p class="muted">${esc(t('price.plan_costs'))}</p>
      ${label(t('price.adjust'), `<input name="price_range" type="range" min="0" max="${Math.max(300, Math.ceil(draft.price * 2), Math.ceil(Price.cost(draft) * 3))}" step="1" value="${draft.price}">`)}
      <div class="metric-grid" id="break-results" aria-live="polite"></div>
      <div class="chart-wrap"><canvas id="profit-chart" role="img" aria-label="${esc(t('price.chart'))}"></canvas></div>
      <button class="btn-pill solid" type="submit">${esc(t('workspace.save'))}</button>
    </form>`;
  }

  function breakUpdate() {
    const fixed = Price.fixedCosts(draft, Store.get('plan') || {});
    const unitCost = Price.cost(draft);
    const result = Price.breakEven(fixed, unitCost, draft.price);
    document.getElementById('break-results').innerHTML = result ? metrics([
      [t('price.month'), number(result.month)], [t('price.week'), number(result.week)], [t('price.day'), number(result.day)],
    ]) : `<p class="banner">${esc(t('price.loss'))}</p>`;
    if (typeof Chart === 'undefined') return;
    chart?.destroy();
    const max = Math.max(10, Math.ceil((result?.month || 20) * 1.5));
    chart = new Chart(document.getElementById('profit-chart'), {
      type: 'line',
      data: { datasets: [
        { label: t('price.profit_line'), data: [{ x: 0, y: -fixed }, { x: max, y: (draft.price - unitCost) * max - fixed }], borderColor: '#16745a' },
        { label: t('price.zero'), data: [{ x: 0, y: 0 }, { x: max, y: 0 }], borderColor: '#777', borderDash: [5, 5], pointRadius: 0 },
      ] },
      options: { animation: false, responsive: true, maintainAspectRatio: false,
        scales: { x: { type: 'linear', title: { display: true, text: t('price.chart_items') } } } },
    });
  }

  function compareForm() {
    return `<form id="product-form" class="panel"><p class="muted">${esc(t('price.market_help'))}</p>
      <div class="metric-grid">${[0, 1, 2].map(index => label(t('price.local', { n: number(index + 1) }),
        numeric('sample_' + index, draft.market_prices[index], 0.01))).join('')}</div>
      <div id="compare-results" aria-live="polite"></div>
      <button class="btn-pill solid" type="submit">${esc(t('workspace.save'))}</button>
    </form>`;
  }

  function compareUpdate(form) {
    const values = [...form.querySelectorAll('[name^="sample_"]')].map(input => input.valueAsNumber).filter(value => value > 0);
    draft.market_prices = values;
    const result = Price.compare(draft.price, values);
    const root = document.getElementById('compare-results');
    if (!result || !draft.price) { root.textContent = t('price.need_prices'); return; }
    const location = Math.max(0, Math.min(100, 50 + result.offset * 125));
    root.innerHTML = `<meter min="0" max="100" value="${location}" aria-label="${esc(t('price.' + result.position))}"></meter>
      <p><strong>${esc(t('price.' + result.position))}</strong> · ${esc(t('price.average'))} ${money(result.average)}</p>
      <p>${esc(t(result.position === 'fair' && result.offset !== 0 ? 'price.tip_fair_' + (result.offset < 0 ? 'below' : 'above')
        : 'price.tip_' + result.position, { difference: number(Math.abs(result.offset) * 100),
        room: money(Math.max(0, result.average - draft.price)) }))}</p>`;
  }

  function render(root, page) {
    if (!draft) select(new URLSearchParams(location.search).has('new') ? undefined :
      Store.get('current-product') || Store.list('products')[0]?.id);
    if (page !== 'cost' && !selected && Store.list('products').length && !draft.name) select(Store.list('products')[0].id);
    chart?.destroy();
    chart = null;
    const locked = page !== 'cost' && !selected;
    const choices = Store.list('products').map(item => option(item.id, item.name, selected)).join('');
    root.innerHTML = `${tabs(pages.map(key => ['price/' + key + '.html', t('price.page_' + key), page === key]))}
      <h1>${esc(t('price.page_' + page))}</h1>
      <div class="product-picker">${label(t('price.product'), `<select id="product">${option('', t('price.new'), selected || '')}${choices}</select>`)}</div>
      ${locked ? `<p class="banner">${esc(t('price.add_first'))} <a href="cost.html">${esc(t('price.page_cost'))}</a></p>`
      : ({ cost: costForm, price: priceForm, breakeven: breakForm, compare: compareForm })[page]()}`;
    root.querySelector('#product').onchange = event => {
      select(event.target.value || undefined);
      Store.put('current-product', selected || null);
      if (!selected && page !== 'cost') { location.href = 'cost.html?new=1'; return; }
      render(root, page);
    };
    if (locked) return;
    const form = root.querySelector('form');
    const update = { cost: costUpdate, price: priceUpdate, breakeven: breakUpdate, compare: () => compareUpdate(form) }[page];
    form.oninput = event => {
      const input = event.target;
      if (!input.checkValidity() && input.value !== '') return;
      const row = input.closest('[data-row]');
      if (row) {
        draft.cost_items[row.dataset.row][input.name] = input.type === 'number' ? input.valueAsNumber || 0 : input.value;
        if (input.name === 'kind') { render(root, page); return; }
      } else if (['name', 'unit', 'special'].includes(input.name)) draft[input.name] = input.value;
      else if (input.name === 'fixed_costs') draft.fixed_costs = input.value === '' ? null : input.valueAsNumber;
      else if (input.name === 'price_range') {
        draft.price = input.valueAsNumber;
        form.elements.price.value = draft.price;
      } else if (input.name === 'price' || input.name === 'margin') {
        draft[input.name] = input.valueAsNumber || 0;
        if (input.name === 'price') form.elements.price_range.value = draft.price;
      }
      update();
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (page === 'price') draft.price = Price.roundedPrice(Price.suggested(Price.cost(draft), draft.margin));
      if (persist()) render(root, page);
    };
    form.onclick = event => {
      if (event.target.id === 'print-label') printLabel();
      if (event.target.id === 'add-cost' && draft.cost_items.length < 30) {
        draft.cost_items.push({ kind: 'materials', label: '', amount: 0, hours: 0, rate: 0 }); render(root, page);
      }
      if (event.target.dataset.remove !== undefined) {
        draft.cost_items.splice(Number(event.target.dataset.remove), 1); render(root, page);
      }
      if (event.target.id === 'delete-product' && confirm(t('price.confirm_delete'))) {
        Store.edit('products', selected, null); Store.put('current-product', null);
        select(); render(root, page); notice(t('workspace.saved'));
      }
    };
    update();
  }

  App.mount('price', render, { products: '/products', plan: '/plan' }).then(() => {
    if (!selected && Store.list('products').length && !draft?.name && !new URLSearchParams(location.search).has('new')) {
      select(Store.list('products')[0].id); render(document.getElementById('app'), document.body.dataset.page);
    }
  });
}
