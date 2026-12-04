// Shared language selection and translations.
//   await I18n.load()  I18n.t(key, {vars})  I18n.lang  await I18n.set('bn'|'en')
//   <el data-i18n="key">  <input data-i18n-ph="key">  and a 'langchange' event on document.
const I18n = {
  ROOT: new URL('..', document.currentScript.src).href,
  lang: localStorage.getItem('ul:lang') || 'bn',
  words: {},
  async load() {
    try {
      const response = await fetch(`${this.ROOT}lang/${this.lang}.json`);
      if (!response.ok) throw new Error('Language unavailable');
      this.words = await response.json();
      localStorage.setItem('ul:words:' + this.lang, JSON.stringify(this.words));
    } catch {
      this.words = JSON.parse(localStorage.getItem('ul:words:' + this.lang) || '{}');
    }
    document.documentElement.lang = this.lang;
    this.apply();
  },
  t(key, vars) {
    let s = this.words[key] ?? key;
    if (typeof s === 'string' && vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
    return s;
  },
  apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = this.t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = this.t(el.dataset.i18nPh); });
  },
  async set(lang) {
    this.lang = lang;
    localStorage.setItem('ul:lang', lang);
    await this.load();
    document.dispatchEvent(new Event('langchange'));
  },
};
