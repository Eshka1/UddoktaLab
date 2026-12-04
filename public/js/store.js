// Local-first snapshots and per-record sync queues.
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
  save(k, v, debounce = false) {
    this.put(k, v);
    localStorage.setItem('ul:pending:' + k, '1');
    this._timers ||= {};
    clearTimeout(this._timers[k]);
    if (debounce) {
      this._timers[k] = setTimeout(() => this.flush(k), 450);
      return Promise.resolve(false);
    }
    return this.flush(k);
  },
  isPending(k) { return localStorage.getItem('ul:pending:' + k) === '1' || this.queue().some(change => change.collection === k); },
  onPush(k, fn) { this._push[k] = fn; },
  async flush(k) {
    const fn = this._push[k];
    if (!fn || !navigator.onLine || !this.isPending(k) || !API.token() || API.isOffline()) return false;
    this._inFlight ||= {};
    if (this._inFlight[k]) return this._inFlight[k];
    const raw = localStorage.getItem(this._k(k));
    const user = API.user()?.id;
    this._inFlight[k] = Promise.resolve().then(() => fn(JSON.parse(raw))).then(() => {
      if (API.user()?.id === user && localStorage.getItem(this._k(k)) === raw) localStorage.removeItem('ul:pending:' + k);
      return true;
    }).catch(() => false).finally(() => {
      delete this._inFlight[k];
      if (API.user()?.id === user && localStorage.getItem(this._k(k)) !== raw && this.isPending(k)) this.flush(k);
      dispatchEvent(new Event('syncchange'));
    });
    return this._inFlight[k];
  },
  queue() { return this.get('queue') || []; },
  list(k) { return this.get(k) || []; },
  id() { return crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join(''); },
  apply(records, changes) {
    const merged = new Map(records.map(record => [record.id, record]));
    for (const change of changes) {
      if (change.action === 'delete') merged.delete(change.id);
      else merged.set(change.id, { ...change.data, id: change.id });
    }
    return [...merged.values()];
  },
  edit(k, id, data) {
    const change = { collection: k, id, action: data === null ? 'delete' : 'put', data, key: this.id() };
    this.put('queue', [...this.queue().filter(old => old.collection !== k || old.id !== id), change]);
    this.put(k, this.apply(this.list(k), [change]));
    dispatchEvent(new Event('syncchange'));
    return this.flushQueue();
  },
  async refresh(k, path = '/' + k) {
    if (API.isOffline() || !navigator.onLine || !API.token()) return this.list(k);
    const user = API.user()?.id;
    try {
      await this.flushQueue();
      const before = localStorage.getItem(this._k(k));
      const result = await API.call('GET', path);
      if (API.user()?.id === user && localStorage.getItem(this._k(k)) === before) {
        this.put(k, this.apply(result.items, this.queue().filter(change => change.collection === k)));
      }
    } catch { /* Keep the local snapshot. */ }
    return this.list(k);
  },
  flushQueue() {
    if (this._queueFlight) return this._queueFlight;
    if (!navigator.onLine || !API.token() || API.isOffline() || !this.queue().length) return Promise.resolve(false);
    const user = API.user()?.id;
    this._queueFlight = (async () => {
      while (API.user()?.id === user && this.queue().length) {
        const change = this.queue()[0];
        try { await API.call('POST', '/sync', { changes: [change] }); }
        catch (error) {
          this.syncError = error.status >= 400 && error.status < 500 ? error.message : '';
          return false;
        }
        if (API.user()?.id !== user) break;
        this.put('queue', this.queue().filter(entry => entry.key !== change.key));
      }
      this.syncError = '';
      return true;
    })().finally(() => {
      this._queueFlight = null;
      dispatchEvent(new Event('syncchange'));
    });
    return this._queueFlight;
  },
  async reconnect() {
    await API.reconnectGuest();
    await Promise.all([this.flushQueue(), ...Object.keys(this._push).map(k => this.flush(k))]);
  },
};
Store.onPush('plan', async plan => {
  const { user_id, updated_at, ...data } = plan || {};
  if (Object.keys(data).length) await API.call('PUT', '/plan', data);
});
addEventListener('online', () => Store.reconnect());
