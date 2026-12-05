// Member 2 - offline storage helper.
// Contract (read by plan.js and price.js):
//   Store.get(key)          -> saved object or null (from localStorage)
//   Store.put(key, value)   -> save locally only, NOT marked pending (use after loading from server)
//   Store.save(key, value)  -> save locally, mark pending, debounce then upload; returns true
//   Store.onPush(key, fn)   -> register fn(value)->canonicalValue that uploads key to server
//   Store.isPending(key)    -> true if unsynced changes exist
//   Store.status()          -> { online, pending: [keys] }

const Store = (() => {
  const _push = {};
  const _flushing = {}; // lock: prevent concurrent flush per key
  const _timers  = {}; // debounce timers

  const _k  = k => 'ul:data:' + k;
  const _pk = k => 'ul:pending:' + k;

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

  // Grow/Market helpers: keep interactive records usable in static and offline mode.
  function list(k) {
    const value = get(k);
    return Array.isArray(value) ? value : [];
  }
  function gone(k) {
    const value = get(k + ':gone');
    return Array.isArray(value) ? value : [];
  }
  function untombstone(k, id) { put(k + ':gone', gone(k).filter(value => value !== id)); }
  function id() { return 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7); }
  function edit(k, key, record) {
    const next = list(k).filter(item => item && item.id !== key);
    if (record !== null) next.push({ id: key || id(), ...record });
    save(k, next);
    return next;
  }
  async function reconnect() {
    await Promise.all(Object.keys(_push).map(key => flush(key)));
    return true;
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

  return { get, put, save, isPending, onPush, flush, status, updateStatusUI: _updateStatusUI,
           list, gone, untombstone, id, edit, reconnect };
})();
