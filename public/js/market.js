// Member 3 - shared logic for the Market module pages (market/*.html).
// Same shape as price.js: helpers + header() + init(step, render).
const Market = (() => {
    const STEPS = ['guide', 'captions', 'listing', 'planner'];

    // ---- small helpers ----
    const t = (k, v) => (typeof I18n !== 'undefined' ? I18n.t(k, v) : k);
    const lang = () => (typeof I18n !== 'undefined' ? I18n.lang : 'en');
    // esc() turns <, >, &, quotes into safe text, so user input can never inject HTML
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function toast(msg) {
        const old = document.querySelector('.ul-toast');
        if (old) old.remove();
        const d = Object.assign(document.createElement('div'), { className: 'ul-toast', textContent: msg, role: 'status' });
        document.body.appendChild(d);
        setTimeout(() => d.remove(), 2400);
    }
    // ---- money: language is a parameter, because a caption can be in a different language than the screen ----
    const money = (n, l = lang()) => '৳' + Math.round(Number(n) || 0).toLocaleString(l === 'bn' ? 'bn-BD' : 'en-IN');

    // ---- Member 2's products: we READ their saved data (Store 'products'), we never call their code ----
    async function loadProducts() {
        const local = (typeof Store !== 'undefined' && Store.get('products')) || [];
        if (API.isOffline() || !navigator.onLine || Store.isPending('products')) return local;
        try {
            const list = await API.call('GET', '/products');
            Store.put('products', list);   // keep a copy on the phone for offline use
            return list;
        } catch { return local; }        // server unreachable: use the phone's copy
    }

    // ---- OFFLINE FALLBACK TEMPLATES (Caption writer). {name} and {price} are filled in by templateCaptions() ----
    const GOALS = ['new', 'offer', 'eid', 'boishakh', 'general'];
    const TEMPLATES = {
        bn: {
            new: [
                'নতুন এসেছে! {name} এখন পাওয়া যাচ্ছে {price} দামে। অর্ডার করতে মেসেজ করুন। #নতুনপণ্য #স্থানীয়পণ্য',
                'আপনাদের জন্য নতুন আয়োজন: {name}। দাম {price}। একবার নিয়ে দেখুন! #নতুনপণ্য #হোমমেড',
                'অপেক্ষার অবসান! {name} এখন আমাদের কাছে, দাম {price}। আগে অর্ডার করলে আগে পাবেন। #নতুন #স্থানীয়ব্যবসা',
            ],
            offer: [
                'বিশেষ অফার! {name} মাত্র {price}। সীমিত সময়ের জন্য, আজই অর্ডার করুন। #বিশেষঅফার #সাশ্রয়',
                'আজকের বিশেষ দাম! {name} পাচ্ছেন {price} দামে। স্টক শেষ হওয়ার আগেই মেসেজ করুন। #অফার #স্থানীয়পণ্য',
                'কম দামে ভালো জিনিস: {name}, দাম {price}। বন্ধু-পরিবারকেও জানান! #অফার #স্থানীয়ব্যবসা',
            ],
            eid: [
                'ঈদ মোবারক! ঈদের আনন্দে প্রিয়জনের জন্য নিন {name}, দাম {price}। অর্ডার করতে মেসেজ করুন। #ঈদমোবারক #ঈদউপহার',
                'ঈদের উপহার খুঁজছেন? {name} হতে পারে সুন্দর পছন্দ, মাত্র {price}। ঈদের আগেই অর্ডার করুন। #ঈদউপহার #হোমমেড',
                'ঈদের খুশিতে আপনাদের পাশে আছি। {name} এখন {price} দামে। #ঈদআনন্দ #ঈদমোবারক',
            ],
            boishakh: [
                'শুভ নববর্ষ! পহেলা বৈশাখে নতুন বছর শুরু হোক ভালো কিছু দিয়ে। {name}, দাম {price}। #শুভনববর্ষ #পহেলাবৈশাখ',
                'বৈশাখী আয়োজন! {name} এখন পাচ্ছেন {price} দামে। বৈশাখের আনন্দ ভাগ করে নিন প্রিয়জনের সাথে। #পহেলাবৈশাখ #বৈশাখীউৎসব',
                'নতুন বছর, নতুন শুরু! বৈশাখ উপলক্ষে {name} মাত্র {price}। আগে অর্ডার করুন। #বাংলানববর্ষ #স্থানীয়পণ্য',
            ],
            general: [
                'আমাদের {name} নিয়ে দেখুন। দাম {price}। অর্ডারের জন্য মেসেজ করুন। #স্থানীয়পণ্য #অর্ডারকরুন',
                'আপনার পছন্দের {name} এখন আমাদের কাছে, মাত্র {price}। বন্ধুদের সাথে শেয়ার করুন! #স্থানীয়ব্যবসা',
                'ভালো জিনিস, ন্যায্য দাম: {name} {price}। বিস্তারিত জানতে ইনবক্স করুন। #ন্যায্যদাম #স্থানীয়পণ্য',
            ],
        },
        en: {
            new: [
                'Just arrived! {name} is now available for {price}. Message us to order. #NewProduct #SupportLocal',
                'Something new for you: {name}, priced at {price}. Come and try it! #NewArrival #Homemade',
                'The wait is over! {name} is here for {price}. First to order, first to get it. #JustLaunched #LocalBusiness',
            ],
            offer: [
                'Special offer! {name} for just {price}. Limited time, order today. #SpecialOffer #GoodValue',
                "Today's special price! Get {name} for {price}. Message us before stock runs out. #Offer #SupportLocal",
                'Good quality at a fair price: {name}, {price}. Tell your friends and family! #Offer #LocalBusiness',
            ],
            eid: [
                'Eid Mubarak! Bring joy to your loved ones with {name}, {price}. Message us to order. #EidMubarak #EidGift',
                'Looking for an Eid gift? {name} could be a lovely choice at {price}. Order before Eid! #EidGift #Homemade',
                'Sharing the joy of Eid with you. {name} is now {price}. #EidJoy #EidMubarak',
            ],
            boishakh: [
                'Shubho Noboborsho! Start the new year with something good. {name}, {price}. #ShubhoNoboborsho #PohelaBoishakh',
                'Boishakhi special! Get {name} for {price} and share the festive joy with your loved ones. #PohelaBoishakh #BoishakhiFestival',
                'New year, new beginnings! This Boishakh, {name} is just {price}. Order early. #BengaliNewYear #SupportLocal',
            ],
            general: [
                'Come and try our {name}. Price: {price}. Message us to order. #SupportLocal #OrderNow',
                'Your favourite {name} is now with us, just {price}. Share with your friends! #LocalBusiness',
                'Good product, fair price: {name} at {price}. Inbox us for details. #FairPrice #SupportLocal',
            ],
        },
    };

    // Fill {name} and {price} in ONE pass, so a product named "{price}" can't break the text.
    function templateCaptions({ name, price, goal, language }) {
        const lg = language === 'en' ? 'en' : 'bn';
        const list = TEMPLATES[lg][goal] || TEMPLATES[lg].general;
        const vals = { name, price: money(price, lg) };
        return list.map(s => s.replace(/\{(name|price)\}/g, (_, k) => vals[k]));
    }

    // ---- shared product picker (used by the Caption and Listing pages) ----
    // state = the page's own object that holds productId, name and price
    function productPickerHTML(state, products) {
        return `
        <div class="field">
          <label for="prod">${t('mw.cap.product')}</label>
          <select id="prod">
            <option value="">${esc(t('mw.cap.manual'))}</option>
            ${products.map(p => `<option value="${esc(p.id)}" ${p.id === state.productId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
          ${products.length ? '' : `<p class="muted small mt-2 mb-0">${t('mw.cap.no_products')}</p>`}
        </div>
        <div class="field">
          <label for="pname">${t('mw.cap.name')}</label>
          <input id="pname" maxlength="80" value="${esc(state.name)}" placeholder="${esc(t('mw.cap.name_ph'))}">
        </div>
        <div class="field">
          <label for="pprice">${t('mw.cap.price')}</label>
          <input id="pprice" type="number" inputmode="decimal" min="0" max="10000000" value="${esc(state.price)}">
        </div>`;
    }

    // Call this AFTER the HTML is on the page, so the three boxes exist.
    function wireProductPicker(state, products, render) {
        const $ = id => document.getElementById(id);
        $('prod').onchange = e => {
            const p = products.find(x => x.id === e.target.value);
            state.productId = p ? p.id : '';
            if (p) { state.name = p.name; state.price = p.price > 0 ? String(p.price) : ''; }
            render();
        };
        $('pname').oninput = e => { state.name = e.target.value; };
        $('pprice').oninput = e => { state.price = e.target.value; };
    }

    // ---- OFFLINE FALLBACK TEMPLATE (Listing writer): a 60-80 word description ----
    const LISTING = {
        bn: {
            start: '{name} এখন বিক্রির জন্য পাওয়া যাচ্ছে। দাম মাত্র {price}।',
            details: 'এই পণ্যের বিশেষ দিকগুলো হলো: {details}।',
            end: 'অর্ডার করতে বা আরও জানতে আজই আমাদের মেসেজ করুন।',
            extra: [
                'কেনার আগে আপনার যেকোনো প্রশ্ন আমাদের নির্দ্বিধায় জিজ্ঞাসা করতে পারেন।',
                'কতটি লাগবে এবং কবে লাগবে, তা মেসেজে লিখে জানান।',
                'পণ্যটি কীভাবে হাতে পাবেন, তা অর্ডার করার সময় জেনে নিন।',
                'নিজের জন্য কিংবা প্রিয়জনকে উপহার দিতে এটি বেছে নিতে পারেন।',
                'আমাদের পোস্টটি বন্ধু ও পরিবারের সাথে শেয়ার করলে আমরা খুব খুশি হব।',
                'স্থানীয় ছোট ব্যবসার পাশে থাকার জন্য আপনাকে ধন্যবাদ।',
                'আপনার মতামত আমাদের কাছে খুবই মূল্যবান।',
                'আপনার অপেক্ষায় রইলাম।',
            ],
        },
        en: {
            start: '{name} is now available for sale at just {price}.',
            details: 'What makes it special: {details}.',
            end: 'Send us a message today to place your order or to learn more.',
            extra: [
                'Please feel free to ask us any question you have before you buy.',
                'Tell us how many you need and when you would like to have them.',
                'You can ask about pickup or delivery when you place your order.',
                'It can be a nice choice for yourself or as a gift for someone close.',
                'If you like it, please share this post with your friends and family.',
                'Thank you for supporting a small local business.',
                'Your feedback matters a lot to us.',
                'We look forward to hearing from you.',
            ],
        },
    };
    const countWords = s => s.trim().split(/\s+/).filter(Boolean).length;

    function templateListing({ name, price, details, language }) {
        const lg = language === 'en' ? 'en' : 'bn';
        const T = LISTING[lg];
        const points = details.map(d => d.trim().replace(/[.।,;]+$/, '')).filter(Boolean).join(', ');
        const vals = { name, price: money(price, lg), details: points };
        const fill = s => s.replace(/\{(name|price|details)\}/g, (_, k) => vals[k]);
        const body = [fill(T.start), fill(T.details)];
        const total = () => countWords([...body, T.end].join(' '));
        // add extra sentences until we reach 60 words, never going past 80
        for (const s of T.extra) {
            if (total() >= 60) break;
            if (total() + countWords(s) <= 80) body.push(s);
        }
        return [...body, T.end].join(' ');
    }

    // ---- AI gateway: returns the AI answer, or null so the page uses its own template ----
    async function askAI(payload) {
        if (!navigator.onLine || API.isOffline()) return null;
        try {
            const r = await API.call('POST', '/ai', payload);
            return r.source === 'ai' ? r : null;
        } catch { return null; }   // server down, slow, or request refused
    }

    // ---- saved content: kept on the phone first (Store), uploaded to /api/content when possible ----
    const getContent = type => ((typeof Store !== 'undefined' && Store.get('content')) || []).filter(c => !type || c.type === type);

    if (typeof Store !== 'undefined') {
        Store.onPush('content', async list => {
            if (API.isOffline()) throw new Error('offline');   // an error keeps the changes waiting
            for (const item of list.filter(c => c.unsynced)) {
                const { unsynced, ...record } = item;
                try { await API.call('POST', '/content', record); }
                catch (e) { if (e.status !== 400) throw e; }   // a record the server refuses must not block the rest
            }
            return API.call('GET', '/content');
        });
    }

    // Add a new record, or replace the one with the same id.
    function saveContent(record) {
        const item = { id: Store.id ? Store.id() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8), ...record, unsynced: true };
        Store.save('content', [item, ...getContent().filter(c => c.id !== item.id)]);
        return item;
    }

    async function loadContent() {
        if (API.isOffline() || !navigator.onLine) return;
        if (Store.isPending('content')) { Store.save('content', getContent()); return; }  // try the upload again
        try { Store.put('content', await API.call('GET', '/content')); } catch { /* keep the phone's copy */ }
    }

    function saveText(type, text, language, productId) {
        const clean = text.trim();
        if (!clean) return;
        if (getContent(type).some(c => c.text === clean)) return toast(t('mw.saved_dup'));
        saveContent({ type, text: clean, language, product_id: productId || '' });
        toast(t('mw.saved_ok'));
    }

    function savedHTML(type) {
        const items = getContent(type);
        return `<section class="mt-4"><h2>${t('mw.saved_title')} (${items.length})</h2>
        ${items.length ? items.map(c => `<div class="panel"><p style="white-space:pre-wrap">${esc(c.text)}</p>
          <button class="btn-pill" type="button" data-copy-saved="${esc(c.id)}">${t('mw.cap.copy')}</button></div>`).join('')
                : `<p class="muted">${t('mw.saved_empty')}</p>`}</section>`;
    }

    function wireSaved(root) {
        root.querySelectorAll('[data-copy-saved]').forEach(b => b.onclick = async () => {
            const item = getContent().find(c => c.id === b.dataset.copySaved);
            const ok = item && await copyText(item.text);
            toast(t(ok ? 'mw.cap.copied' : 'mw.cap.copy_fail'));
        });
    }

    // ---- copy and share ----
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
        const ta = Object.assign(document.createElement('textarea'), { value: text });
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { /* ignore */ }
        ta.remove();
        return ok;
    }
    const whatsappUrl = text => 'https://wa.me/?text=' + encodeURIComponent(text);
    // ---- Marketing plan guide (Feature 4): plain rules, no AI. 4 answers pick 5 sentences from the language files ----
    const GUIDE_ORDER = ['budget', 'buyers', 'product', 'channel'];   // the 4 questions, in the order of the project PDF
    const GUIDE_Q = {                                                 // the allowed answers for each question
        budget: ['free', 'low', 'medium'],
        buyers: ['families', 'youth', 'workers', 'neighbours'],
        product: ['food', 'clothing', 'craft', 'other'],
        channel: ['facebook', 'bazaar', 'both'],
    };
    const guideReady = a => GUIDE_ORDER.every(k => GUIDE_Q[k].includes(a[k]));
    // Each step is chosen by one answer: 1 where to start (channel), 2 photos and budget (budget),
    // 3 how often to post (channel), 4 who to write for (buyers), 5 build trust (product)
    function buildGuide(a) {
        return [t('mw.g.s1.' + a.channel), t('mw.g.s2.' + a.budget), t('mw.g.s3.' + a.channel),
        t('mw.g.s4.' + a.buyers), t('mw.g.s5.' + a.product)];
    }
    // ---- top bar + step chips (same look as the Plan and Price headers) ----
    function header(el, step) {
        const R = API.ROOT;
        el.innerHTML = `
      <div class="topbar">
        <a class="brand" href="${R}dashboard.html">UddoktaLab</a>
        <nav class="modnav" aria-label="${esc(t('nav.modules'))}">
          <a href="${R}plan/idea.html" data-i18n="nav.plan"></a>
          <a href="${R}price/cost.html" data-i18n="nav.price"></a>
          <a class="active" href="${R}market/guide.html" aria-current="true" data-i18n="nav.market"></a>
          <a href="${R}dashboard.html" data-i18n="nav.grow"></a>
        </nav>
        <div class="tools">
          <span id="syncStatus" class="sync-pill"></span>
          <button class="icon-btn" type="button" data-lang-toggle>${lang() === 'bn' ? 'EN' : 'বাংলা'}</button>
          <button class="icon-btn" type="button" data-logout aria-label="${esc(t('auth.logout'))}" title="${esc(t('auth.logout'))}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4c1.4-2 3.4-3 5.8-3s4.4 1 5.8 3"/></svg>
          </button>
        </div>
      </div>
      <nav class="steps" aria-label="${esc(t('mw.steps_label'))}">
        ${STEPS.map(s => `<a href="${s}.html" class="${s === step ? 'on' : ''}" ${s === step ? 'aria-current="step"' : ''}><span data-i18n="mw.step.${s}"></span></a>`).join('')}
      </nav>`;
        I18n.apply(el);
        el.querySelector('[data-lang-toggle]').onclick = () => I18n.set(lang() === 'bn' ? 'en' : 'bn');
        el.querySelector('[data-logout]').onclick = () => API.logout();
        if (typeof Store !== 'undefined') Store.updateStatusUI();
    }

    // ---- standard page start: every Market page calls Market.init('<step>', render) ----
    async function init(step, render) {
        API.requireLogin();            // not logged in -> sent to the landing page
        await I18n.load();             // fetch bn.json / en.json
        const hdr = document.querySelector('[data-market-header]');
        const draw = () => { if (hdr) header(hdr, step); render(); };
        draw();
        document.addEventListener('langchange', draw); // language button -> redraw in the new language
    }

    return {
        // used by the four market/*.html pages
        t, esc, lang, init, toast, askAI, copyText, whatsappUrl, countWords,
        templateCaptions, templateListing, loadProducts,
        productPickerHTML, wireProductPicker, GOALS,
        // shared content helpers
        getContent, saveContent, loadContent, saveText, savedHTML, wireSaved,
        GUIDE_ORDER, GUIDE_Q, guideReady, buildGuide
    };
})();