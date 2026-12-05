// A static seed with the same IDs and source files as the server-side guest demo.
const Demo = (() => {
  const read = async path => {
    const response = await fetch(new URL(path, API.ROOT));
    if (!response.ok) throw new Error('Demo data unavailable');
    return response.json();
  };
  async function load(lang) {
    const [plan, seed, templates] = await Promise.all([
      read(lang === 'bn' ? 'plan/demo-plan-bn.json' : 'plan/demo-plan.json'),
      read('data/demo-business.json'), read('data/marketing-templates.json'),
    ]);
    const product = { ...seed.product, ...seed[lang].product };
    product.cost_items = product.cost_items.map((item, i) => ({ ...item, label: seed[lang].cost_labels[i] }));
    const captions = templates.caption_sets.eid.map((index, i) => ({
      id: 'demo-caption-' + i, type: 'caption', product_id: product.id, language: lang,
      text: templates[lang].captions[index].replaceAll('{product}', product.name).replaceAll('{price}', product.price),
    }));
    const week = App.week();
    const days = ['product', 'review', 'rest', 'behind', 'product', 'offer', 'rest']
      .map(type => ({ type, done: false, caption_id: '', text: '' }));
    days[0].caption_id = captions[0].id;
    days[0].text = captions[0].text;
    Store.put('plan', plan);
    Store.put('products', [product]);
    Store.put('current-product', product.id);
    Store.put('content', [...captions, { id: 'guide', type: 'marketing_plan', language: lang,
      answers: seed.guide_answers, steps: seed[lang].guide },
    { id: 'week-' + week, type: 'week_plan', language: lang, week, days }]);
  }
  return { load };
})();
