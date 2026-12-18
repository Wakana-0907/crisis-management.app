import CM from './cm.js';
/* ------------------------------------------------------------
   pet.js — 育てるキャラ（ごはん・まんぷく・きれい・レベル）
   画面には触らない。状態は CM.store の 'pet' に保存する

   ・ゲージは「時間がたつと」へる（アプリを開いたときにまとめて計算）
   ・元気をなくす（weak / faint）だけで、死なない。ごはんとおふろで元気になる
   ・まちがえても、ゲージはへらない（ふえる量が少ないだけ）
   ------------------------------------------------------------ */
(function () {
  const C = CM.config.pet;
  const KEY = 'pet';
  const HOUR = 3600000;
  const clamp = function (n) { return Math.max(0, Math.min(100, n)); };

  function fresh() {
    const now = Date.now();
    return { animal: null, name: null, hunger: C.startHunger, clean: C.startClean, stock: C.startStock, totalMeals: 0, updatedAt: now, bornAt: now };
  }

  function load() { return Object.assign(fresh(), CM.store.get(KEY, null) || {}); }

  // 時間がたった分だけ、ゲージをへらす
  function decay(s, now) {
    const h = Math.max(0, (now - s.updatedAt) / HOUR);
    return Object.assign({}, s, {
      hunger: clamp(s.hunger - C.hungerPerHour * h),
      clean: clamp(s.clean - C.cleanPerHour * h),
      updatedAt: Math.max(now, s.updatedAt),
    });
  }

  const levelOf = function (meals) { return 1 + Math.floor(meals / C.mealsPerLevel); };

  function view(s) {
    const hunger = Math.round(s.hunger), clean = Math.round(s.clean);
    let mood = 'normal';
    if (s.hunger <= 0) mood = 'faint';
    else if (Math.min(s.hunger, s.clean) < C.weakBelow) mood = 'weak';
    else if (s.hunger >= C.happyAbove && s.clean >= C.happyAbove) mood = 'happy';
    // どちらが足りないか
    let low = null;
    if (Math.min(s.hunger, s.clean) < C.weakBelow) low = s.hunger <= s.clean ? 'hunger' : 'clean';
    return {
      animal: s.animal, name: s.name || null, hunger, clean, stock: s.stock, totalMeals: s.totalMeals, bornAt: s.bornAt,
      level: levelOf(s.totalMeals),
      toNext: C.mealsPerLevel - (s.totalMeals % C.mealsPerLevel),
      mood, low,
    };
  }

  // 保存する前に、かならず今の時刻まで計算する
  function edit(fn) {
    const s = decay(load(), Date.now());
    const out = fn(s);
    CM.store.set(KEY, s);
    return out;
  }

  // いまの相棒（えらんだ動物。まだなら config.buddy）。画面の吹き出しなどが使う
  CM.buddy = function () {
    const p = CM.pet.get();
    const a = CM.config.animals.filter(function (x) { return x.id === p.animal; })[0];
    if (!a) return CM.config.buddy;
    const b = Object.assign({}, CM.config.buddy, { image: null }, a);
    if (p.name) b.name = p.name;
    return b;
  };

  const pet = (CM.pet = {
    // 今のようす（保存はしない）
    get() { return view(decay(load(), Date.now())); },

    // 最初にえらぶ動物（config.animals の id）。えらべるのは1回だけ
    // name は子どもがつける名前（8文字まで。空なら動物ごとの名前）。きろくには残さない
    choose(id, name) {
      if (!CM.config.animals.some(function (a) { return a.id === id; })) return false;
      const clean = String(name == null ? '' : name).replace(/[\r\n\t]/g, ' ').trim().slice(0, 8);
      return edit(function (s) {
        if (s.animal) return false;
        s.animal = id;
        s.name = clean || null;
        CM.records.add({ type: 'pet', action: 'choose', animal: id });
        return true;
      });
    },

    // ごはんをもらう（正解したとき）
    earn(n) {
      n = n == null ? 1 : n;
      return edit(function (s) {
        const next = Math.min(C.maxStock, s.stock + n);
        const got = next - s.stock;
        s.stock = next;
        CM.records.add({ type: 'pet', action: 'earn', n: got });
        return { got, capped: got < n, stock: s.stock };
      });
    },

    // ごはんをあげる
    feed() {
      return edit(function (s) {
        if (s.stock <= 0) return { ok: false, reason: 'stock' };
        if (Math.round(s.hunger) >= 100) return { ok: false, reason: 'full' };
        const before = levelOf(s.totalMeals);
        s.stock--;
        s.totalMeals++;
        s.hunger = clamp(s.hunger + C.mealGain);
        CM.records.add({ type: 'pet', action: 'feed', hunger: Math.round(s.hunger) });
        return { ok: true, levelUp: levelOf(s.totalMeals) > before, level: levelOf(s.totalMeals) };
      });
    },

    // おふろ（復習テストのあと）
    bathe(correct, total) {
      return edit(function (s) {
        const rate = total ? correct / total : 0;
        const gain = Math.round(Math.max(C.bathMin, 100 * rate));
        const before = s.clean;
        s.clean = clamp(s.clean + gain);
        const real = Math.round(s.clean - before);
        CM.records.add({ type: 'pet', action: 'bath', correct, total, gain: real });
        pet.lastBathAt = Date.now(); // 3D キャラの「お風呂」の動きに使う（保存はしない）
        return { gain: real, clean: Math.round(s.clean) };
      });
    },

    // デモ用：n時間たったことにする（コンソールで CM.pet.fastForward(24)）
    fastForward(hours) {
      const s = load();
      s.updatedAt -= hours * HOUR;
      CM.store.set(KEY, s);
      return pet.get();
    },

    reset() { CM.store.remove(KEY); },
  });
})();
