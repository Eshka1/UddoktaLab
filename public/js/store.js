// STUB - owned by Member 2. Replace with their store.js; the Plan module only uses this contract:
//   Store.get(key)          -> saved object or null (from localStorage)
//   Store.put(key, value)   -> save locally only, not marked for upload (used after loading from the server)
//   Store.save(key, value)  -> save locally, mark pending, upload now if online (returns true if uploaded)
//   Store.onPush(key, fn)   -> fn(value) uploads that key; called again whenever the phone comes back online
//   Store.isPending(key)
const Store = {
  _push: {},
  _k: k => 'ul:data:' + k,
  get(k) { try { return JSON.parse(localStorage.getItem(this._k(k))); } catch { return null; } },
  put(k, v) { localStorage.setItem(this._k(k), JSON.stringify(v)); },
  save(k, v) { this.put(k, v); localStorage.setItem('ul:pending:' + k, '1'); return this.flush(k); },
  isPending(k) { return localStorage.getItem('ul:pending:' + k) === '1'; },
  onPush(k, fn) { this._push[k] = fn; },
  async flush(k) {
    const fn = this._push[k];
    if (!fn || !navigator.onLine || !this.isPending(k)) return false;
    const raw = localStorage.getItem(this._k(k));
    try { await fn(JSON.parse(raw)); } catch { return false; }
    if (localStorage.getItem(this._k(k)) === raw) localStorage.removeItem('ul:pending:' + k); // unchanged while uploading
    return true;
  },
};
addEventListener('online', () => Object.keys(Store._push).forEach(k => Store.flush(k)));
