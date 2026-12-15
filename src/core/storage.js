import CM from './cm.js';
/* ------------------------------------------------------------
   storage.js — きろくの保存（この端末のブラウザの中だけ。個人情報は持たない）
   localStorage が使えない環境でも、動作だけは止めない
   ------------------------------------------------------------ */
(function () {
  const prefix = CM.config.storagePrefix;
  const mem = {};

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(prefix + key);
      if (raw !== null) return JSON.parse(raw);
    } catch (e) { /* 使えなければメモリへ */ }
    return key in mem ? mem[key] : fallback;
  }

  function set(key, value) {
    mem[key] = value;
    try { localStorage.setItem(prefix + key, JSON.stringify(value)); } catch (e) { /* 無視 */ }
  }

  function remove(key) {
    delete mem[key];
    try { localStorage.removeItem(prefix + key); } catch (e) { /* 無視 */ }
  }

  CM.store = { get, set, remove };

  // 選択・ストップ・復習・クリアの履歴
  CM.records = {
    list() { return get('records', []); },
    add(rec) {
      const list = get('records', []);
      list.push(Object.assign({ ts: Date.now() }, rec));
      set('records', list);
    },
    clear() { remove('records'); },
  };

  // 図鑑（見つけたサイン id -> 見つけた時刻）
  CM.found = {
    get() { return get('signs', {}); },
    mark(id) {
      const found = get('signs', {});
      const isNew = !found[id];
      if (isNew) { found[id] = Date.now(); set('signs', found); }
      return isNew;
    },
    clear() { remove('signs'); },
  };

  // まちがえたサイン（まだ「見つけた」になっていないもの。見つけると、ここからは消える）
  CM.wrong = {
    get() { return get('wrong', {}); },
    mark(id) {
      const w = get('wrong', {});
      if (!w[id]) { w[id] = Date.now(); set('wrong', w); }
    },
    clear() { remove('wrong'); },
  };

  CM.settings = {
    get() { return Object.assign({ age: 'junior', slow: false }, get('settings', {})); },
    save(patch) { set('settings', Object.assign(this.get(), patch)); },
  };
})();
