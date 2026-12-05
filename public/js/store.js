// Member 2 - offline storage helper.
// Contract (read by plan.js, price.js, market.js and app.js):
//   Store.get(key)          -> saved object or null (from localStorage)
//   Store.put(key, value)   -> save locally only, NOT marked pending (use after loading from server)
//   Store.save(key, value)  -> save locally, mark pending, debounce then upload; returns true
//   Store.onPush(key, fn)   -> register fn(value)->canonicalValue that uploads key to server
//   Store.isPending(key)    -> true if unsynced changes exist
//   Store.status()          -> { online, pending: [keys] }
//   Store.list(key)         -> saved array (or [] when missing/not a list)
//   Store.edit(key, id, v)  -> upsert v under id in the list; v === null removes it
//                              (and remembers the id so a later pull cannot resurrect it)
//   Store.id()              -> a fresh record id the API accepts
//   Store.reconnect()       -> flush every pending key now; resolves true if anything uploaded
//   Store.gone(key)         -> ids deleted from this list that the server may still know
//   Store.untombstone(key, id) -> forget one of those deletes

const Store = (() => {
  const _push = {};
  const _flushing = {}; // lock: prevent concurrent flush per key
  const _timers  = {}; // debounce timers

  const _k  = k => 'ul:data:' + k;
  const _pk = k => 'ul:pending:' + k;
  const _gk = k => 'ul:gone:' + k;

  function get(k) {
    try { return JSON.parse(localStorage.getItem(_k(k))); } catch { return null; }
  }

  function put(k, v) {
    localStorage.setItem(_k(k), JSON.stringify(v));
  }

  function isPending(k) {
    return localStorage.getItem(_pk(k)) === '1';
  }

  function _pendingKeys() {
    return Object.keys(_push).filter(k => isPending(k));
  }

  async function flush(k) {
    if (_flushing[k]) return false;
    const fn = _push[k];
    if (!fn || !navigator.onLine || !isPending(k)) return false;
    _flushing[k] = true;
    // Snapshot the exact bytes we are about to send, so we can detect new writes during the fetch.
    const sentRaw = localStorage.getItem(_k(k));
    try {
      const v = JSON.parse(sentRaw);
      const result = await fn(v);
      // After the async fetch, compare current localStorage to what we sent.
      const afterRaw = localStorage.getItem(_k(k));
      if (result !== undefined && afterRaw === sentRaw) {
        // Nothing changed while we were flushing: safe to replace with server truth.
        localStorage.setItem(_k(k), JSON.stringify(result));
        localStorage.removeItem(_pk(k));
      } else if (result === undefined && afterRaw === sentRaw) {
        // fn handled storage itself (e.g. ID remapping) and nothing else changed: clear pending.
        localStorage.removeItem(_pk(k));
      }
      // else: localStorage was written to while the fetch was in flight (save() was called).
      // Keep pending='1'; the debounce timer (re-armed by that save) will trigger another flush.
      _updateStatusUI();
      return true;
    } catch {
      return false;
    } finally {
      _flushing[k] = false;
    }
  }

  // Debounce delay (ms): coalesces rapid successive saves into one network request.
  const DEBOUNCE = 1500;

  function save(k, v) {
    put(k, v);
    localStorage.setItem(_pk(k), '1');
    _updateStatusUI();
    // Re-arm the debounce: flush runs DEBOUNCE ms after the LAST save.
    if (_timers[k]) clearTimeout(_timers[k]);
    _timers[k] = setTimeout(() => { _timers[k] = null; flush(k); }, DEBOUNCE);
    return true; // local write succeeded; sync will follow
  }

  function onPush(k, fn) {
    _push[k] = fn;
  }

  function status() {
    return { online: navigator.onLine, pending: _pendingKeys() };
  }

  // ----- online/offline status indicator -----
  function _updateStatusUI() {
    const el = document.getElementById('syncStatus');
    if (!el) return;
    const pending = _pendingKeys();
    if (!navigator.onLine) {
      el.textContent = typeof I18n !== 'undefined' ? I18n.t('sync.offline') : 'Offline';
      el.className = 'sync-pill offline';
    } else if (pending.length > 0) {
      el.textContent = typeof I18n !== 'undefined'
        ? I18n.t('sync.pending', { n: pending.length })
        : `${pending.length} pending`;
      el.className = 'sync-pill pending';
    } else {
      el.textContent = typeof I18n !== 'undefined' ? I18n.t('sync.online') : 'Online';
      el.className = 'sync-pill online';
    }
  }

  // Flush all pending keys when connectivity returns (without debounce: flush immediately)
  addEventListener('online', () => {
    Object.keys(_push).forEach(k => flush(k));
    _updateStatusUI();
  });
  addEventListener('offline', _updateStatusUI);
  document.addEventListener('langchange', _updateStatusUI);

  // ----- Grow module: list records, edit by id, delete tombstones -----

  function list(k) {
    const value = get(k);
    return Array.isArray(value) ? value : [];
  }

  function gone(k) {
    try { return JSON.parse(localStorage.getItem(_gk(k))) || []; } catch { return []; }
  }

  function _setGone(k, ids) {
    if (ids.length) localStorage.setItem(_gk(k), JSON.stringify(ids));
    else localStorage.removeItem(_gk(k));
  }

  function untombstone(k, id) {
    _setGone(k, gone(k).filter(x => x !== id));
  }

  function id() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // Upsert record under id in the list stored at key; null removes it.
  function edit(k, key, record) {
    const current = list(k);
    if (record === null || record === undefined) {
      const next = current.filter(r => r && r.id !== key);
      if (next.length === current.length) return false;
      const tombstones = gone(k);
      if (!tombstones.includes(key)) tombstones.push(key);
      _setGone(k, tombstones);
      return save(k, next);
    }
    const next = current.some(r => r && r.id === key)
      ? current.map(r => (r && r.id === key ? record : r))
      : [...current, record];
    untombstone(k, key); // recreated before the delete reached the server
    return save(k, next);
  }

  // Upload everything waiting right now (used before an action that needs server data).
  async function reconnect() {
    let pushed = false;
    for (const k of Object.keys(_push)) pushed = (await flush(k)) || pushed;
    _updateStatusUI();
    return pushed;
  }

  return { get, put, save, isPending, onPush, flush, status, updateStatusUI: _updateStatusUI,
           list, edit, id, reconnect, gone, untombstone };
})();
