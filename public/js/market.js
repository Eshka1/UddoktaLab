// Member 3: offline-first Market tools. All generated text is editable before sharing.
const Market = (() => {
  const strings = {
    en: {
      guide:'Marketing guide', captions:'Captions', listing:'Product listing', planner:'7-day planner',
      intro:'Turn your product into a simple marketing plan.', budget:'Monthly marketing budget (৳)', customers:'Who are your customers?', type:'What type of product do you sell?', channel:'Where do your customers shop?', facebook:'Mostly Facebook / WhatsApp', bazaar:'Mostly local bazaar', both:'Both online and bazaar', build:'Make my plan', save:'Save', saved:'Saved on this device. Changes sync when online.',
      product:'Product', manual:'Enter product manually', name:'Product name', price:'Selling price (৳)', goal:'Goal', new:'New product', offer:'Special offer', eid:'Eid', festival:'Festival', details:'Special points (optional)', generate:'Write suggestions', working:'Writing…', suggestion:'Suggestions to edit and check before sharing', template:'Template suggestions (AI unavailable or offline).', ai:'AI suggestions — check all details before posting.', copy:'Copy', share:'Share', copied:'Copied!', copyFail:'Could not copy automatically. Select the text and copy it.', saveCaption:'Save caption', savedCaptions:'Saved captions', empty:'No saved captions yet.', pick:'Choose a saved caption', none:'No caption', done:'Posted', day:'Day', weekIntro:'Edit each day, choose a saved caption, and tick it after posting.',
      planOnline:'Create a Facebook page and post three times a week.', planLocal:'Place a clear price card at your local stall.', planBoth:'Combine three online posts a week with a clear price card at your stall.', planCustomers:'Speak to five potential customers and learn what they need.', planPhoto:'Take a clear photo of your product in daylight.', planReviews:'Ask five happy customers for an honest photo review.', planBudgetLow:'Start with free posts and track what gets replies.', planBudgetHigh:'Set a small spending limit and compare results before paying for promotion.', planProduct:'Explain what makes your product useful; avoid claims you cannot prove.',
      mix:['Product photo','Customer review','Behind the scenes','Product details','Special offer','Answer a customer question','Thank your customers'],
      required:'Please enter a product name.', privacy:'Only the product details you enter are sent for AI suggestions. Do not include names or phone numbers.', navPlan:'Plan', navPrice:'Price', navMarket:'Market', navGrow:'Grow', logout:'Log out', loading:'Loading…'
    },
    bn: {
      guide:'বিপণন পরিকল্পনা', captions:'ক্যাপশন', listing:'পণ্যের বিবরণ', planner:'৭ দিনের পরিকল্পনা',
      intro:'আপনার পণ্যের জন্য সহজ বিপণন পরিকল্পনা তৈরি করুন।', budget:'মাসিক বিপণন বাজেট (৳)', customers:'আপনার ক্রেতা কারা?', type:'কী ধরনের পণ্য বিক্রি করেন?', channel:'ক্রেতারা কোথায় কেনাকাটা করেন?', facebook:'মূলত ফেসবুক / হোয়াটসঅ্যাপ', bazaar:'মূলত স্থানীয় বাজার', both:'অনলাইন ও বাজার দুটোই', build:'পরিকল্পনা তৈরি করুন', save:'সংরক্ষণ', saved:'এই ডিভাইসে সংরক্ষিত। অনলাইনে এলে সিঙ্ক হবে।',
      product:'পণ্য', manual:'নিজে পণ্যের নাম লিখুন', name:'পণ্যের নাম', price:'বিক্রয় মূল্য (৳)', goal:'উদ্দেশ্য', new:'নতুন পণ্য', offer:'বিশেষ অফার', eid:'ঈদ', festival:'উৎসব', details:'বিশেষ বৈশিষ্ট্য (ঐচ্ছিক)', generate:'পরামর্শ লিখুন', working:'লেখা হচ্ছে…', suggestion:'শেয়ার করার আগে লেখা যাচাই ও সম্পাদনা করুন', template:'টেমপ্লেট থেকে তৈরি (AI বা ইন্টারনেট অনুপলব্ধ)।', ai:'AI পরামর্শ — প্রকাশের আগে সব তথ্য যাচাই করুন।', copy:'কপি', share:'শেয়ার', copied:'কপি হয়েছে!', copyFail:'স্বয়ংক্রিয়ভাবে কপি করা যায়নি। লেখা নির্বাচন করে কপি করুন।', saveCaption:'ক্যাপশন সংরক্ষণ', savedCaptions:'সংরক্ষিত ক্যাপশন', empty:'এখনও কোনো ক্যাপশন সংরক্ষিত নেই।', pick:'সংরক্ষিত ক্যাপশন বেছে নিন', none:'কোনো ক্যাপশন নয়', done:'পোস্ট করা হয়েছে', day:'দিন', weekIntro:'প্রতিদিনের লেখা সম্পাদনা করুন, ক্যাপশন বেছে নিন এবং পোস্ট করার পর টিক দিন।',
      planOnline:'একটি ফেসবুক পেজ খুলুন এবং সপ্তাহে তিনটি পোস্ট দিন।', planLocal:'স্থানীয় দোকানে পরিষ্কার দাম লেখা কার্ড রাখুন।', planBoth:'সপ্তাহে তিনটি অনলাইন পোস্ট দিন এবং দোকানে দাম লেখা কার্ড রাখুন।', planCustomers:'পাঁচজন সম্ভাব্য ক্রেতার সঙ্গে কথা বলে তাঁদের চাহিদা জানুন।', planPhoto:'দিনের আলোয় পণ্যের পরিষ্কার ছবি তুলুন।', planReviews:'পাঁচজন সন্তুষ্ট ক্রেতার কাছে সত্যিকারের ছবিসহ মতামত চান।', planBudgetLow:'বিনামূল্যের পোস্ট দিয়ে শুরু করুন এবং কোনটিতে সাড়া আসে লিখে রাখুন।', planBudgetHigh:'প্রচারের খরচের সীমা ঠিক করুন এবং টাকা খরচের আগে ফল তুলনা করুন।', planProduct:'পণ্যের উপকারিতা বুঝিয়ে বলুন; প্রমাণ নেই এমন দাবি করবেন না।',
      mix:['পণ্যের ছবি','ক্রেতার মতামত','তৈরির পেছনের গল্প','পণ্যের বিস্তারিত','বিশেষ অফার','ক্রেতার প্রশ্নের উত্তর','ক্রেতাদের ধন্যবাদ'],
      required:'পণ্যের নাম লিখুন।', privacy:'AI পরামর্শের জন্য শুধু আপনার দেওয়া পণ্যের তথ্য পাঠানো হবে। নাম বা ফোন নম্বর লিখবেন না।', navPlan:'পরিকল্পনা', navPrice:'দাম', navMarket:'বিপণন', navGrow:'উন্নতি', logout:'লগ আউট', loading:'লোড হচ্ছে…'
    }
  };
  const t = key => strings[I18n.lang]?.[key] ?? strings.en[key] ?? key;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const page = location.pathname.split('/').pop().replace('.html','') || 'guide';
  const app = document.getElementById('app');
  const all = () => Store.get('market_content') || [];
  const uid = () => 'content_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  function save(item) {
    const items = all(), i = items.findIndex(x => x.id === item.id);
    item = {...item, language: I18n.lang, product_id: item.product_id || '', text: item.text || ''};
    if (i < 0) items.unshift(item); else items[i] = item;
    Store.save('market_content', items);
  }
  Store.onPush('market_content', async items => {
    if (API.isOffline()) throw new Error('offline guest');
    for (const item of items) await API.call('POST', '/content', item);
    // Keep local ordering and data; uploads are idempotent.
    return items;
  });
  async function pull() {
    if (API.isOffline() || !navigator.onLine) return;
    try {
      if (Store.isPending('market_content')) { await Store.flush('market_content'); if (Store.isPending('market_content')) return; }
      const items = await API.call('GET', '/content');
      if (!Store.isPending('market_content')) Store.put('market_content', items);
    } catch { /* retain local data */ }
  }
  function header() {
    const R = API.ROOT, steps = ['guide','captions','listing','planner'];
    document.querySelector('[data-market-header]').innerHTML = `<div class="topbar"><a class="brand" href="${R}dashboard.html">UddoktaLab</a><nav class="modnav" aria-label="Modules">
      <a href="${R}plan/idea.html">${t('navPlan')}</a><a href="${R}price/cost.html">${t('navPrice')}</a><a class="active" aria-current="page" href="${R}market/guide.html">${t('navMarket')}</a><a href="${R}dashboard.html">${t('navGrow')}</a></nav>
      <div class="tools"><span id="syncStatus"></span><button class="icon-btn" id="lang" type="button">${I18n.lang === 'bn' ? 'EN' : 'বাংলা'}</button><button class="icon-btn" id="logout" type="button">${t('logout')}</button></div></div>
      <nav class="steps" aria-label="Market steps">${steps.map((s,i) => `<a class="${s === page ? 'on' : ''}" href="${s}.html" ${s === page ? 'aria-current="step"' : ''}>${i+1} · ${t(s)}</a>`).join('')}</nav>`;
    document.getElementById('lang').onclick = () => I18n.set(I18n.lang === 'bn' ? 'en' : 'bn');
    document.getElementById('logout').onclick = () => API.logout();
    Store.updateStatusUI();
  }
  const notice = text => { const el = document.getElementById('notice'); if (el) el.textContent = text; };
  function getProducts() { return Store.get('products') || []; }
  async function loadProducts() {
    if (API.isOffline() || !navigator.onLine || Store.isPending('products')) return;
    try { const products = await API.call('GET','/products'); if (!Store.isPending('products')) Store.put('products', products); } catch { /* local data remains usable */ }
  }
  function productFields() {
    const products = getProducts(), current = localStorage.getItem('ul:price:current');
    const selected = products.find(p => p.id === current) || products[0];
    return `<div class="field"><label for="productSelect">${t('product')}</label><select id="productSelect"><option value="">${t('manual')}</option>${products.map(p => `<option value="${esc(p.id)}" ${p.id === selected?.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="name">${t('name')}</label><input id="name" maxlength="80" value="${esc(selected?.name || '')}"></div>
      <div class="field"><label for="price">${t('price')}</label><input id="price" type="number" min="0" max="100000000" value="${esc(selected?.price || '')}"></div>`;
  }
  function offlineCaptions(d) {
    const p=d.product, price=d.price ? `৳${d.price}` : '', bn=I18n.lang==='bn';
    const list = bn ? [
      `${p} ${price}। অর্ডার করতে বার্তা দিন। #স্থানীয়পণ্য #উদ্যোক্তা`, `আপনার জন্য ${p} ${price}। বিস্তারিত জানতে যোগাযোগ করুন। #দেশিপণ্য #ছোটব্যবসা`,
      `আজই দেখুন ${p}। ${price} #কেনাকাটা #স্থানীয়`, `নতুন পছন্দ ${p}! ${price} #স্থানীয়পণ্য #কেনাকাটা`,
      `${p} সম্পর্কে জানতে আমাদের লিখুন। ${price} #উদ্যোক্তা #দেশিপণ্য`, `আপনার প্রয়োজনের জন্য ${p}। ${price} #ছোটব্যবসা #স্থানীয়`,
      `বন্ধুদের জানান ${p} এখন ${price}। #দেশিপণ্য #স্থানীয়পণ্য`, `পছন্দের ${p} পেতে বার্তা দিন। ${price} #কেনাকাটা #উদ্যোক্তা`,
      `নতুন কিছু খুঁজছেন? দেখুন ${p}। ${price} #ছোটব্যবসা #দেশিপণ্য`, `${p} অর্ডার করতে যোগাযোগ করুন। ${price} #স্থানীয় #কেনাকাটা`
    ] : [
      `${p} ${price}. Message us to order. #ShopLocal #SmallBusiness`, `Discover ${p} for ${price}. Ask us for details. #ShopSmall #LocalBusiness`,
      `Meet ${p}. ${price} Get in touch! #ShopLocal #ShopSmall`, `A new choice: ${p} ${price}. #SmallBusiness #ShopLocal`,
      `Questions about ${p}? Send us a message. ${price} #LocalBusiness #ShopSmall`, `Find ${p} for ${price}. #ShopLocal #SmallBusiness`,
      `Share ${p} with a friend. ${price} #ShopSmall #LocalBusiness`, `Order ${p} by message. ${price} #SmallBusiness #ShopLocal`,
      `Looking for something new? Try ${p}. ${price} #ShopSmall #ShopLocal`, `Get in touch about ${p}. ${price} #LocalBusiness #SmallBusiness`
    ];
    const start = {new:0,offer:3,eid:5,festival:7}[d.goal] || 0;
    return [0,1,2].map(i => (d.goal === 'new' ? '' : t(d.goal) + ' — ') + list[(start+i)%list.length]);
  }
  function writer() {
    app.innerHTML = `<h1>${t(page)}</h1><p class="muted">${t('privacy')}</p><div class="grid-2"><div class="panel"><form id="writerForm">${productFields()}
      ${page === 'captions' ? `<div class="field"><label for="goal">${t('goal')}</label><select id="goal">${['new','offer','eid','festival'].map(x=>`<option value="${x}">${t(x)}</option>`).join('')}</select></div>` : `<div class="field"><label for="details">${t('details')}</label><textarea id="details" maxlength="300"></textarea></div>`}
      <button class="btn-pill solid" id="generate" type="submit">${t('generate')}</button><p class="error" role="alert" id="error"></p></form></div><div class="panel"><h2>${t('suggestion')}</h2><p id="source" class="muted small" role="status"></p><div id="results"></div></div></div><p id="notice" role="status" class="banner mt-3"></p>`;
    document.getElementById('productSelect').onchange = e => {
      const p = getProducts().find(x => x.id === e.target.value);
      document.getElementById('name').value = p?.name || ''; document.getElementById('price').value = p?.price || '';
    };
    document.getElementById('writerForm').onsubmit = async e => {
      e.preventDefault(); const product=document.getElementById('name').value.trim();
      if (!product) { document.getElementById('error').textContent=t('required'); return; }
      document.getElementById('error').textContent='';
      const data={task: page === 'captions' ? 'caption' : 'listing', language:I18n.lang, product, price:Number(document.getElementById('price').value)||0, goal:document.getElementById('goal')?.value || 'new', details:document.getElementById('details')?.value.trim() || ''};
      const button=document.getElementById('generate'); button.disabled=true; button.textContent=t('working');
      let res;
      try { res=await API.call('POST','/ai',data); }
      catch { res={fallback:true, ...(page === 'captions' ? {captions:offlineCaptions(data)} : {text:I18n.lang === 'bn' ? `${data.product} ${data.price ? '৳'+data.price : ''}। ${data.details} জানতে বা অর্ডার করতে বার্তা দিন।` : `${data.product} ${data.price ? '৳'+data.price : ''}. ${data.details} Message us for details or to order.`})}; }
      button.disabled=false; button.textContent=t('generate');
      document.getElementById('source').textContent=t(res.fallback ? 'template':'ai');
      const texts=page === 'captions' ? res.captions : [res.text];
      document.getElementById('results').innerHTML=texts.map((v,i)=>`<div class="field"><label for="result${i}">${t('suggestion')} ${i+1}</label><textarea id="result${i}" maxlength="5000" rows="4">${esc(v)}</textarea><div class="btn-row mt-2"><button class="btn-pill" type="button" data-copy="${i}">${t('copy')}</button><button class="btn-pill" type="button" data-share="${i}">${t('share')}</button><button class="btn-pill" type="button" data-save="${i}">${t('save')}</button></div></div>`).join('');
      app.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>copy(document.getElementById('result'+b.dataset.copy).value));
      app.querySelectorAll('[data-share]').forEach(b=>b.onclick=async()=>{ const value=document.getElementById('result'+b.dataset.share).value; if (navigator.share) { try { await navigator.share({text:value}); } catch {} } else copy(value); });
      app.querySelectorAll('[data-save]').forEach(b=>b.onclick=()=>{save({id:uid(), type:data.task, text:document.getElementById('result'+b.dataset.save).value, product_id:document.getElementById('productSelect').value});notice(t('saved'));});
    };
  }
  async function copy(value) { try { await navigator.clipboard.writeText(value); notice(t('copied')); } catch { notice(t('copyFail')); } }
  function guide() {
    const existing=all().find(x=>x.id==='marketing_plan');
    const plan=Store.get('plan') || {}, customer=plan.canvas?.customers || '';
    app.innerHTML=`<h1>${t('guide')}</h1><p class="muted">${t('intro')}</p><div class="grid-2"><form id="guideForm" class="panel"><div class="field"><label for="budget">${t('budget')}</label><input id="budget" type="number" min="0" max="100000000" value="0"></div><div class="field"><label for="customers">${t('customers')}</label><input id="customers" maxlength="300" value="${esc(customer)}"></div><div class="field"><label for="type">${t('type')}</label><input id="type" maxlength="300" value="${esc(getProducts()[0]?.name || '')}"></div><div class="field"><label for="channel">${t('channel')}</label><select id="channel">${['facebook','bazaar','both'].map(x=>`<option value="${x}">${t(x)}</option>`).join('')}</select></div><button class="btn-pill solid">${t('build')}</button></form><div class="panel"><h2>${t('guide')}</h2><div id="guideResult" style="white-space:pre-wrap">${esc(existing?.text || '')}</div></div></div><p id="notice" role="status" class="banner mt-3"></p>`;
    document.getElementById('guideForm').onsubmit=e=>{e.preventDefault(); const channel=document.getElementById('channel').value, budget=Number(document.getElementById('budget').value);
      const customer=document.getElementById('customers').value.trim(), product=document.getElementById('type').value.trim();
      const lines=[t(channel==='facebook'?'planOnline':channel==='bazaar'?'planLocal':'planBoth'),t('planCustomers')+(customer?' ('+customer+')':''),t('planPhoto'),t('planReviews'),t(budget>0?'planBudgetHigh':'planBudgetLow')+' '+t('planProduct')+(product?' ('+product+')':'')];
      const text=lines.map((x,i)=>`${i+1}. ${x}`).join('\n'); document.getElementById('guideResult').textContent=text; save({id:'marketing_plan',type:'marketing_plan',text}); notice(t('saved')); };
  }
  function planner() {
    let item=all().find(x=>x.id==='week_plan');
    let days=item?.days || t('mix').map(text=>({text,done:false}));
    const captions=all().filter(x=>x.type==='caption');
    app.innerHTML=`<h1>${t('planner')}</h1><p class="muted">${t('weekIntro')}</p><div id="days">${days.map((d,i)=>`<div class="panel"><h2>${t('day')} ${i+1}</h2><div class="field"><label for="day${i}">${t('suggestion')}</label><textarea id="day${i}" maxlength="1000" rows="3">${esc(d.text)}</textarea></div><div class="field"><label for="pick${i}">${t('pick')}</label><select id="pick${i}"><option value="">${t('none')}</option>${captions.map(c=>`<option value="${esc(c.id)}">${esc(c.text.slice(0,70))}</option>`).join('')}</select></div><label><input id="done${i}" type="checkbox" ${d.done?'checked':''}> ${t('done')}</label></div>`).join('')}</div><div class="btn-row mt-3"><button class="btn-pill solid" id="saveWeek" type="button">${t('save')}</button></div><p id="notice" role="status" class="banner mt-3"></p>`;
    days.forEach((_,i)=>{ document.getElementById('pick'+i).onchange=e=>{ const c=captions.find(x=>x.id===e.target.value); if(c) document.getElementById('day'+i).value=c.text.slice(0, 1000); }; });
    document.getElementById('saveWeek').onclick=()=>{ days=days.map((_,i)=>({text:document.getElementById('day'+i).value,done:document.getElementById('done'+i).checked})); save({id:'week_plan',type:'week_plan',days}); notice(t('saved')); };
  }
  function draw() { header(); if(page==='guide') guide(); else if(page==='planner') planner(); else writer(); }
  async function init() { API.requireLogin(); await I18n.load(); await Promise.all([pull(),loadProducts()]); draw(); document.addEventListener('langchange',draw); }
  return {init, offlineCaptions};
})();
Market.init();
