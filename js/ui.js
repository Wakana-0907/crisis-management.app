/* ------------------------------------------------------------
   ui.js — 画面（ホーム / プレイ / ストップ / エンディング / 復習 / 図鑑 / きろく）
   ゲームの流れそのものは engine.js、ここは見せ方だけ
   ------------------------------------------------------------ */
(function () {
  const T = CM.text;
  const P = T.pick;
  const cfg = CM.config;
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const screen = function () { return $('#screen'); };
  // 画面の文言を年齢で出し分ける（小学生 / 中高生）。小学生は やさしい言葉、中高生は少し硬い表現
  const S = function (junior, senior) { return CM.ui.age === 'senior' ? senior : junior; };
  // 画面に出す文言（ふりがな《》を <ruby> にして、HTMLとして使えるようにしたもの）
  const H = function (junior, senior) { return CM.text.html(S(junior, senior), CM.ui.age); };

  const ui = (CM.ui = {
    age: 'junior',
    tab: 'pet',      // いま光らせているタブ
    run: null,
    clock: null,     // 選ぶまでにかかった時間
    countdown: null, // 制限時間バー
    autoStop: null,  // ストップ！を出すタイマー
    notice: '',      // 文字、または { text, cls }
    rv: null,        // 復習テストの状態
  });

  /* ---------- 小さな部品 ---------- */

  function buddyFace() {
    const b = CM.buddy();
    return b.image
      ? '<img class="buddy-img" src="' + T.esc(b.image) + '" alt="">'
      : '<span class="buddy-emoji" aria-hidden="true">' + b.emoji + '</span>';
  }

  function buddySay(innerHtml) {
    return '<div class="buddy">' +
      '<div class="buddy-face">' + buddyFace() + '<span class="buddy-name">' + T.esc(CM.buddy().name) + '</span></div>' +
      '<div class="bubble">' + innerHtml + '</div></div>';
  }

  function signName(id) {
    const s = CM.signs[id];
    return s ? P(s.name, ui.age) : id;
  }

  function signChip(id) {
    const s = CM.signs[id] || {};
    return '<span class="sign-chip" style="--c:' + T.esc(s.color || '#D3BCE8') + '">' +
      T.esc(s.icon || '🔎') + ' ' + T.html(signName(id), ui.age) + '</span>';
  }

  function tint(color) {
    return color ? 'color-mix(in srgb, ' + color + ' 38%, white)' : '#EDE6DA';
  }

  /* ---------- 時間（選ぶまでの時間と制限時間） ---------- */

  function startClock() { ui.clock = { start: performance.now(), paused: 0, hiddenAt: null }; }

  function elapsed() {
    const c = ui.clock;
    if (!c) return 0;
    const now = c.hiddenAt !== null ? c.hiddenAt : performance.now();
    return Math.max(0, Math.round(now - c.start - c.paused));
  }

  document.addEventListener('visibilitychange', function () {
    const c = ui.clock;
    if (!c) return;
    if (document.hidden) c.hiddenAt = performance.now();
    else if (c.hiddenAt !== null) { c.paused += performance.now() - c.hiddenAt; c.hiddenAt = null; }
  });

  function stopTimers() {
    if (ui.countdown) { ui.countdown.done = true; cancelAnimationFrame(ui.countdown.raf); ui.countdown = null; }
    if (ui.autoStop) { clearTimeout(ui.autoStop); ui.autoStop = null; }
  }

  function startCountdown(limitSec, onEnd) {
    const bar = $('.timer-bar');
    const t = (ui.countdown = { done: false, raf: 0 });
    const limit = limitSec * 1000;
    function tick() {
      if (t.done) return;
      const left = Math.max(0, 1 - elapsed() / limit);
      bar.style.width = (left * 100) + '%';
      bar.classList.toggle('low', left < 0.3);
      if (left <= 0) { t.done = true; onEnd(); return; }
      t.raf = requestAnimationFrame(tick);
    }
    t.raf = requestAnimationFrame(tick);
  }

  /* ---------- 画面の切り替え ---------- */

  // 下のタブを光らせる（遊んでいる間は「もんだい」）
  function setTab(name) {
    ui.tab = name;
    document.querySelectorAll('.tabbar [data-go]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.go === name);
      if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  ui.go = function (name) {
    stopTimers();
    $('#stop').hidden = true;
    if (name === 'home') name = 'pet';
    setTab(name);
    if (name === 'pet') renderPet();
    else if (name === 'quest') renderQuest();
    else if (name === 'zukan') renderZukan();
    else if (name === 'records') renderRecords();
    window.scrollTo(0, 0);
  };

  // 下のタブの名前（年齢で出し分け）
  const TAB_NAMES = { junior: ['ごはん', 'もんだい', '図鑑', 'きろく'], senior: ['ごはん', '問題', '図鑑', '記録'] };

  ui.setAge = function (age) {
    ui.age = age;
    CM.settings.save({ age });
    document.querySelectorAll('.tabbar .tab-name').forEach(function (el, i) { el.textContent = TAB_NAMES[age][i]; });
    document.querySelectorAll('[data-age]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.age === age));
    });
  };

  ui.init = function (settings) {
    ui.setAge(settings.age);
    $('#slow').checked = !!settings.slow;
    $('#slow').addEventListener('change', function (e) { CM.settings.save({ slow: e.target.checked }); });
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { ui.go(b.dataset.go); });
    });
    document.querySelectorAll('[data-age]').forEach(function (b) {
      b.addEventListener('click', function () { ui.setAge(b.dataset.age); ui.go(ui.tab); });
    });
    syncBrand();
    ui.go('pet');
  };

  /* ---------- 育てるキャラ ---------- */

  const MOOD_MARK = { happy: '✨', normal: '', weak: '💧', faint: '💤' };

  const SAY = {
    happy:  { junior: 'げんきいっぱい！ いつもありがとう。', senior: '絶好調だよ。いつもありがとな。' },
    normal: { junior: 'こんにちは！ きょうもいっしょにがんばろう。', senior: 'やあ。今日も一緒にやっていこう。' },
    hunger: { junior: 'おなかがすいたなあ…。ごはんがほしいよ。', senior: '腹ぺこで、ちょっと元気が出ないや。ごはんをもらえると助かる。' },
    clean:  { junior: 'ちょっとよごれちゃった。おふろに入《はい》りたいな。', senior: 'ちょっと汚れちゃった。おふろに入りたいところだな。' },
    faint:  { junior: 'ちからが出《で》ない…。ごはんをたべたら、元気《げんき》になるよ。', senior: '力が出ない…。ごはんを食べれば、すぐ回復するよ。' },
    noStock:{ junior: 'もんだいに正解《せいかい》すると、ごはんがもらえるよ。', senior: '問題に正解すると、ごはんを獲得できるよ。' },
    hello:  { junior: 'はじめまして！ これから、よろしくね。', senior: 'はじめまして。これから、よろしくな。' },
    noSign: { junior: 'まだ問題《もんだい》を解《と》いていないよ。まずは「もんだい」のタブで、あそんでみよう。', senior: 'まだ問題を解いてないよ。まず「問題」のタブで、場面に挑戦してみよう。' },
    eat:    { junior: 'もぐもぐ…おいしい！', senior: 'いただきます。…うまい！' },
    levelUp:{ junior: 'もぐもぐ…おいしい！ レベルアップしたよ！', senior: 'いただきます。…うまい！ レベルが上がったぞ。' },
    full:   { junior: 'おなかいっぱいだよ。ちょっとあとで、もらうね。', senior: 'もう満腹だよ。ちょっと後でもらうね。' },
  };

  function petFace(mood) {
    const b = CM.buddy();
    const img = (b.images && b.images[mood]) || b.image || (cfg.pet.images && cfg.pet.images[mood]);
    return img
      ? '<img class="buddy-img pet-img" src="' + T.esc(img) + '" alt="">'
      : '<span class="pet-emoji" aria-hidden="true">' + CM.buddy().emoji + '</span>';
  }

  function gauge(label, icon, value, cls) {
    const low = value < cfg.pet.weakBelow ? ' low' : '';
    return '<div class="gauge-row"><span class="gauge-label">' + icon + ' ' + label + '</span>' +
      '<div class="gauge ' + cls + low + '" role="meter" aria-label="' + label + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '">' +
      '<span style="width:' + value + '%"></span></div></div>';
  }

  // おふろは、問題を1つでも解いていれば入れる（ストップがかかっていなくてもよい）
  function canBathe() { return CM.review.bathSigns().length > 0; }

  // sayKey: 吹き出しに出す言葉（なければ、今のようすから選ぶ）
  function petHtml(sayKey) {
    const p = CM.pet.get();
    const key = sayKey || (p.mood === 'faint' ? 'faint' : p.low ? p.low : p.stock === 0 && p.hunger < 70 ? 'noStock' : p.mood);
    return '<section class="pet" data-mood="' + p.mood + '" aria-label="' + T.esc(CM.buddy().name) + 'のようす">' +
      '<div class="pet-face"><span class="pet-body">' + petFace(p.mood) + '</span>' +
      (MOOD_MARK[p.mood] ? '<span class="pet-mark" aria-hidden="true">' + MOOD_MARK[p.mood] + '</span>' : '') + '</div>' +
      '<div class="pet-main">' +
      '<p class="pet-name">' + T.esc(CM.buddy().name) + ' <span class="pet-lv">Lv.' + p.level + '</span>' +
      '<span class="pet-next">' + S('つぎのレベルまで ごはん' + p.toNext + 'こ', 'レベルアップまで あと' + p.toNext + '食') + '</span></p>' +
      '<p class="pet-say">' + (CM.settings.get().player && (key === 'hello' || key === 'normal' || key === 'happy') ? T.esc(CM.settings.get().player) + S('、', '、') : '') + T.html(SAY[key], ui.age) + '</p>' +
      '<div class="gauges">' + gauge(S('まんぷく', '満腹度'), '🍙', p.hunger, 'hunger') + gauge(S('きれい', '清潔度'), '🫧', p.clean, 'clean') + '</div>' +
      '<div class="actions pet-actions">' +
      '<button class="btn primary" id="feed">🍙 ' + S('ごはんをあげる', 'ごはんを与える') + ' <span class="stock">× ' + p.stock + '</span></button>' +
      '<button class="btn" id="bath">🛁 おふろ（復習テスト）</button></div>' +
      '</div></section>';
  }

  function mountPet(sayKey, munch) {
    const box = $('.pet');
    if (!box) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = petHtml(sayKey);
    const next = wrap.firstElementChild;
    if (munch) next.classList.add('munch');
    box.replaceWith(next);
    bindPet();
  }

  function bindPet() {
    $('#feed').addEventListener('click', function () {
      const r = CM.pet.feed();
      if (!r.ok) { mountPet(r.reason === 'stock' ? 'noStock' : 'full'); $('#feed').focus(); return; }
      mountPet(r.levelUp ? 'levelUp' : 'eat', true);
      $('#feed').focus();
    });
    $('#bath').addEventListener('click', function () {
      if (!canBathe()) { mountPet('noSign'); $('#bath').focus(); return; }
      startBath();
    });
  }

  /* ---------- ごはんの画面（キャラを育てる） ---------- */

  // 最初だけ：いっしょに育てる動物をえらぶ
  function renderChoose() {
    let picked = null;
    let edited = false;   // 子どもが自分で書きはじめたら、動物ごとの名前で上書きしない
    screen().innerHTML =
      '<section class="choose"><p class="eyebrow">' + S('はじめまして', 'はじめに') + '</p>' +
      '<div class="name-box player-box"><label for="playername">' + S('まずは、きみの なまえを おしえてね', 'まず、あなたの名前（ニックネーム可）を入力してください') + '</label>' +
      '<input id="playername" type="text" maxlength="10" autocomplete="off" placeholder="' + S('なまえ（10もじまで）', '名前（10文字まで）') + '">' +
      '<small>' + H('ニックネームでも いいよ。', '本名でなくても構いません。') + '</small></div>' +
      '<h1>' + H('どの子《こ》と いっしょに がんばる？', 'パートナーを選ぼう') + '</h1>' +
      '<p class="hero-sub">' + H('えらんだ子《こ》に、ごはんをあげて育《そだ》てていくよ。あとからは かえられないから、ゆっくり えらんでね。', '選んだ動物に、ごはんを与えながら育てていきます。後から変更はできないので、じっくり選んでください。') + '</p>' +
      '<div class="animals">' + cfg.animals.map(function (a) {
        const img = a.image
          ? '<img class="animal-img" src="' + T.esc(a.image) + '" alt="">'
          : '<span class="animal-emoji" aria-hidden="true">' + a.emoji + '</span>';
        return '<button class="animal" data-animal="' + T.esc(a.id) + '" aria-pressed="false">' + img +
          '<span class="animal-kind">' + T.esc(a.kind) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="name-box"><label for="petname">' + H('この子《こ》の なまえを つけてね', 'パートナーの名前をつけてください') + '</label>' +
      '<input id="petname" type="text" maxlength="8" autocomplete="off" placeholder="' + S('なまえ（8もじまで）', '名前（8文字まで）') + '">' +
      '<small>' + H('ほんとうの名前《なまえ》や、学校《がっこう》の名前《なまえ》は つけないでね。', '本名や学校名など、個人が特定される名前は避けてください。') + '</small></div>' +
      '<p class="choose-say" aria-live="polite">&nbsp;</p>' +
      '<div class="actions"><button class="btn primary" id="adopt" disabled>' + H('この子《こ》と はじめる', 'この子と始める') + '</button></div></section>';
    screen().querySelectorAll('.animal').forEach(function (b) {
      b.addEventListener('click', function () {
        picked = b.dataset.animal;
        screen().querySelectorAll('.animal').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        const a = cfg.animals.filter(function (x) { return x.id === picked; })[0];
        $('.choose-say').textContent = S(a.kind + 'を えらんだよ。', a.kind + 'を選択しました。');
        if (!edited) $('#petname').value = a.name;
        update();
      });
    });
    // なまえを入れて、動物をえらんだら、はじめられる
    function update() { $('#adopt').disabled = !(picked && $('#petname').value.trim() && $('#playername').value.trim()); }
    $('#playername').addEventListener('input', update);
    $('#petname').addEventListener('input', function () { edited = true; update(); });
    $('#petname').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !$('#adopt').disabled) $('#adopt').click(); });
    $('#adopt').addEventListener('click', function () {
      if ($('#adopt').disabled) return;
      CM.settings.save({ player: $('#playername').value.trim().slice(0, 10) });
      CM.pet.choose(picked, $('#petname').value);
      syncBrand();
      renderPet('hello');
    });
  }

  // 上のバーのマークを、えらんだ動物に
  function syncBrand() {
    const m = $('.brand-mark');
    if (m) m.textContent = CM.buddy().emoji;
  }

  function renderPet(sayKey) {
    if (!CM.pet.get().animal) { renderChoose(); return; }
    const found = CM.found.get();
    const visible = Object.keys(CM.signs).filter(function (id) {
      const sc = CM.scenarios['q-' + id.slice(2)];
      return !(id.indexOf('t-') === 0 && sc && sc.ages.indexOf(ui.age) < 0);
    });
    const totalSigns = visible.length;
    const foundCount = visible.filter(function (id) { return found[id]; }).length;
    screen().innerHTML = petHtml(typeof sayKey === 'string' ? sayKey : undefined) +
      '<p class="hero-sub pet-sub">' + H('見《み》つけたサイン', '発見した危険サイン') + ' <b>' + foundCount + ' / ' + totalSigns + '</b>' +
      '　<span class="pet-hint">' + H('正解《せいかい》するとごはんがもらえるよ（「もんだい」のタブ）', '正解するとごはんを獲得できます（「問題」のタブ）') + '</span></p>';
    bindPet();
  }

  /* ---------- もんだいの画面（場面をえらぶ） ---------- */

  function renderQuest() {
    const found = CM.found.get();
    const list = Object.keys(CM.scenarios).map(function (id) { return CM.scenarios[id]; })
      .filter(function (s) { return s.ages && s.ages.indexOf(ui.age) >= 0; });

    const problems = [];
    Object.keys(CM.scenarios).forEach(function (id) {
      CM.engine.validate(CM.scenarios[id]).forEach(function (p) { problems.push(p); });
    });

    let html = '<section class="hero">' +
      '<p class="eyebrow">' + T.esc(cfg.ages[ui.age]) + ' むけ</p>' +
      '<h1>' + H('どうする？ を、安全《あんぜん》にためそう', 'もしもの場面を、安全な環境で試そう') + '</h1>' +
      '<p>' + H('あぶない目《め》にあう場面《ばめん》を、自分《じぶん》で選《えら》んで進《すす》もう。あぶなくなる前《まえ》に、ストップがかかるよ。', '危険が迫る場面で、自分ならどう行動するかを選択していきます。取り返しのつかない状況になる直前で、ストップがかかります。') + '</p>' +
      '</section>';

    html += mistakesHtml();

    if (problems.length) {
      html += '<div class="dev-warn"><b>場面データに書き間違いがあります（開発用の表示）</b><ul>' +
        problems.map(function (p) { return '<li>' + T.esc(p) + '</li>'; }).join('') + '</ul></div>';
    }

    if (!list.length) {
      html += '<p class="empty">' + H('この年齢《ねんれい》むけの場面《ばめん》は、まだありません。', 'この年代向けの場面は、まだ用意されていません。') + '</p>';
    } else {
      const cats = [];
      list.forEach(function (s) {
        const c = P(s.category, ui.age) || 'そのほか';
        if (cats.indexOf(c) < 0) cats.push(c);
      });
      // タブの並び：ネット → お金 → 外 → 学校 → 災害 → 交通
      const ORDER = ['ネット', 'お金', '外', '学校', '災害', '交通'];
      const rank = function (c) { const i = ORDER.findIndex(function (k) { return c.indexOf(k) === 0; }); return i < 0 ? 99 : i; };
      cats.sort(function (x, y) { return rank(T.esc(x).replace(/《[^》]*》/g, '')) - rank(T.esc(y).replace(/《[^》]*》/g, '')); });
      if (cats.indexOf(ui.cat) < 0) ui.cat = '';
      // 上のタブ：ジャンルをえらぶと、そのジャンルの問題だけが出る
      html += '<div class="cat-tabs" role="tablist">' +
        [''].concat(cats).map(function (c) {
          return '<button role="tab" class="cat-tab" data-cat="' + T.esc(c) + '" aria-selected="' + (ui.cat === c) + '">' +
            (c ? T.html(c, ui.age) : S('ぜんぶ', 'すべて')) + '</button>';
        }).join('') + '</div>';
      html += '<div class="cards">' + list.filter(function (s) {
        return !ui.cat || (P(s.category, ui.age) || 'そのほか') === ui.cat;
      }).map(cardHtml).join('') + '</div>';
    }
    function cardHtml(s) {
        const signs = CM.engine.signsOf(s);
        const got = signs.filter(function (x) { return found[x]; }).length;
        return '<button class="card" data-scenario="' + T.esc(s.id) + '" style="--c:' + T.esc(s.color || '#D3BCE8') + '">' +
          '<span class="card-emoji" aria-hidden="true">' + (s.emoji || '🎬') + '</span>' +
          '<span class="card-cat">' + T.html(P(s.category, ui.age), ui.age) + '</span>' +
          '<span class="card-title">' + T.html(P(s.title, ui.age), ui.age) + '</span>' +
          '<span class="card-meta">' + S('サイン', '危険サイン') + ' ' + got + ' / ' + signs.length + '</span>' +
          '</button>';
    }

    screen().innerHTML = html;
    screen().querySelectorAll('.card').forEach(function (b) {
      b.addEventListener('click', function () { startScenario(b.dataset.scenario); });
    });
    screen().querySelectorAll('.cat-tab').forEach(function (b) {
      b.addEventListener('click', function () { ui.cat = b.dataset.cat; renderQuest(); });
    });
    const mb = $('#mistakes');
    if (mb) mb.addEventListener('click', startMistakes);
  }

  // もんだいのタブ：まちがえた問題
  function mistakesHtml() {
    const n = CM.review.mistakes(ui.age).length;
    return '<section class="mistakes' + (n ? '' : ' none') + '"><span class="mistakes-icon" aria-hidden="true">📝</span>' +
      '<div class="mistakes-body"><p class="mistakes-title">' + H('まちがえた問題《もんだい》', '誤答した問題') + ' <b>' + n + '</b></p>' +
      '<p class="mistakes-sub">' + (n ? H('もういちど解《と》いて、わかるようになったか たしかめよう。', '再挑戦して、理解できているかを確認しましょう。') : H('いまは、まちがえたままの問題《もんだい》はないよ。', '現在、誤答したままの問題はありません。')) + '</p></div>' +
      (n ? '<button class="btn primary" id="mistakes">' + S('やりなおす', '再挑戦する') + '</button>' : '') + '</section>';
  }

  function startScenario(id) {
    setTab('quest');
    ui.run = CM.engine.start(CM.scenarios[id], ui.age);
    ui.notice = '';
    showScene();
  }

  /* ---------- プレイ画面 ---------- */

  function pictureHtml(scene, run) {
    const s = run.scenario;
    const emoji = scene.emoji || s.emoji || '🎬';
    const img = scene.image
      ? '<img class="pic-img" src="' + T.esc(scene.image) + '" alt="' + T.esc(P(scene.alt, run.age)) + '" onerror="this.remove()">'
      : '';
    const retry = run.attempt > 1 ? '<span class="chip retry">' + S('やりなおし', '再挑戦') + ' ' + (run.attempt - 1) + '回目</span>' : '';
    return '<div class="picture" style="background:' + T.esc(scene.bg || tint(s.color)) + '">' +
      '<span class="pic-emoji" aria-hidden="true">' + emoji + '</span>' + img +
      '<div class="chips"><span class="chip">' + T.html(P(s.title, run.age), run.age) + '</span>' + retry + '</div></div>';
  }

  function showScene() {
    stopTimers();
    $('#stop').hidden = true;
    const run = ui.run;
    const scene = CM.engine.current(run);
    const kind = CM.engine.kind(scene);
    const age = run.age;

    let html = '<section class="stage">' + pictureHtml(scene, run) +
      '<div class="narration"><p>' + T.html(scene.narration, age) + '</p></div>';
    if (ui.notice) {
      const n = typeof ui.notice === 'string' ? { text: ui.notice, cls: '' } : ui.notice;
      html += '<p class="notice ' + T.esc(n.cls) + '">' + T.html(n.text, ui.age) + '</p>';
      ui.notice = '';
    }

    const slow = CM.settings.get().slow;
    const limit = scene.timeLimit != null ? scene.timeLimit : cfg.defaultTimeLimit;
    const timed = kind === 'decision' && !slow && limit > 0;

    if (kind === 'decision') {
      if (timed) html += '<div class="timer" aria-hidden="true"><div class="timer-bar"></div></div>';
      html += '<p class="prompt">' + S('どうする？', 'あなたならどうする？') + '</p><div class="choices"></div>';
    } else if (kind === 'story' || kind === 'stop') {
      html += '<div class="actions"><button class="btn primary" id="next">' + S('つぎへ', '次へ') + ' ▶</button></div>';
    }
    html += '</section>';
    screen().innerHTML = html;

    if (kind === 'decision') {
      const box = $('.choices');
      let locked = false;
      T.shuffle(scene.choices.map(function (c, i) { return i; })).forEach(function (i) {
        const b = document.createElement('button');
        b.className = 'choice';
        b.innerHTML = T.html(scene.choices[i].text, age);
        b.addEventListener('click', function () {
          if (locked) return;
          locked = true;
          const ms = elapsed();
          stopTimers();
          const r = CM.engine.answer(run, i, ms);
          if (r.firstCorrect) {
            const g = CM.pet.earn(1);
            if (g.got > 0) run.earned++;
            ui.notice = { cls: 'gain', text: g.got > 0
              ? S('🍙 ごはんをゲット！ 「ごはん」のタブであげよう。', '🍙 ごはんを獲得しました。「ごはん」のタブで与えられます。')
              : S('🍙 ごはんはいっぱい！ 「ごはん」のタブであげてね。', '🍙 ごはんの所持数が上限に達しています。「ごはん」のタブで与えてください。') };
          }
          showScene();
        });
        box.appendChild(b);
      });
      startClock();
      if (timed) {
        startCountdown(limit, function () {
          if (locked) return;
          locked = true;
          const result = CM.engine.timeout(run, elapsed());
          if (result === 'retry') ui.notice = S('時間切《じかんぎ》れ！ もういちど、落《お》ち着《つ》いて考《かんが》えてみよう。', '時間切れです。落ち着いて、もう一度考えてみましょう。');
          showScene();
        });
      }
    } else if (kind === 'story') {
      $('#next').addEventListener('click', function () { CM.engine.advance(run); showScene(); });
    } else if (kind === 'stop') {
      const delay = scene.stop.delay != null ? scene.stop.delay : cfg.stopDelayMs;
      let shown = false;
      const fire = function () { if (shown) return; shown = true; stopTimers(); showStop(); };
      $('#next').addEventListener('click', fire);
      ui.autoStop = setTimeout(fire, delay);
    } else if (kind === 'end') {
      renderEnding(scene, run);
    }
  }

  /* ---------- ストップ！ ---------- */

  function showStop() {
    const run = ui.run;
    const info = CM.engine.reachStop(run);
    const overlay = $('#stop');
    overlay.innerHTML =
      '<div class="stop-card" role="dialog" aria-modal="true" aria-label="ストップ">' +
      '<div class="stop-stamp">ストップ！</div>' +
      buddySay('<p>' + T.html(info.explain, run.age) + '</p>') +
      '<div class="actions"><button class="btn primary" id="rewind">⏪ ' + H('巻《ま》き戻《もど》して、やりなおす', '分岐点に戻り、選び直す') + '</button></div>' +
      '</div>';
    overlay.hidden = false;
    const btn = $('#rewind');
    btn.focus();
    btn.addEventListener('click', function () {
      overlay.hidden = true;
      CM.engine.rewind(run);
      showScene();
    });
  }

  /* ---------- エンディング ---------- */

  function renderEnding(scene, run) {
    CM.engine.finish(run);
    const end = scene.end;
    const cleanRun = run.stops === 0;
    const title = end.title ? P(end.title, run.age) : (end.result === 'safe' ? S('ミッション成功《せいこう》！', '無事に切り抜けました') : S('おつかれさま！', 'お疲れさまでした'));
    const say = end.buddy ? P(end.buddy, run.age)
      : (cleanRun ? S('ストップなしでクリア！ すごいね。最後《さいご》に、復習《ふくしゅう》テストをやってみよう。', 'ストップなしでクリアだ。最後に、復習テストで理解度を確かめよう。')
        : S('ここまでよくがんばったね。引《ひ》っかかったところを、復習《ふくしゅう》テストで確《たし》かめよう。', 'ここまでよく進んだね。引っかかった箇所を、復習テストで確かめよう。'));

    const missed = run.missed.length
      ? '<div class="summary-row"><span>' + S('ストップがかかったサイン', 'ストップがかかった危険サイン') + '</span><div>' + run.missed.map(signChip).join('') + '</div></div>'
      : '';

    const meals = run.earned > 0
      ? '<div class="summary-row"><span>' + S('もらったごはん', '獲得したごはん') + '</span><b>🍙 × ' + run.earned + '</b></div>' : '';

    const box = document.createElement('div');
    box.className = 'ending';
    box.innerHTML =
      '<div class="stamp">' + T.html(title, run.age) + '</div>' +
      '<p class="end-msg">' + T.html(end.message, run.age) + '</p>' +
      '<div class="summary">' +
      '<div class="summary-row"><span>' + H('ストップがかかった回数《かいすう》', 'ストップの回数') + '</span><b>' + run.stops + ' 回</b></div>' + missed + meals + '</div>' +
      buddySay('<p>' + T.html(say, run.age) + '</p>') +
      '<div class="actions">' +
      '<button class="btn primary" id="toReview">' + H('復習《ふくしゅう》テストへ', '復習テストへ進む') + '</button>' +
      '<button class="btn" id="again">' + S('もういちど あそぶ', 'もう一度挑戦する') + '</button>' +
      '<button class="btn ghost" id="toHome">' + H('もんだい一覧《いちらん》へ', '場面の一覧へ') + '</button></div>';
    $('.stage').appendChild(box);

    $('#toReview').addEventListener('click', function () { startReview(run); });
    $('#again').addEventListener('click', function () { startScenario(run.scenario.id); });
    $('#toHome').addEventListener('click', function () { ui.go('quest'); });
  }

  /* ---------- 復習テスト ---------- */

  function loadingReview() {
    setTab('quest');
    screen().innerHTML = '<section class="review"><p class="loading">' + H('問題《もんだい》を作《つく》っているよ…', '問題を作成しています…') + '</p></section>';
  }

  // クリアしたあとの復習
  async function startReview(run) {
    loadingReview();
    const qs = await CM.review.make(run);
    if (!qs.length) { ui.go('quest'); return; }
    ui.rv = { age: run.age, scenarioId: run.scenario.id, source: 'ending', qs, i: 0, correct: 0, earned: 0, results: [] };
    renderQuestion();
  }

  // もんだいのタブの「まちがえた問題」から
  async function startMistakes() {
    loadingReview();
    const qs = CM.review.makeMistakes(ui.age);
    if (!qs.length) { ui.go('quest'); return; }
    ui.rv = { age: ui.age, scenarioId: null, source: 'mistake', qs, i: 0, correct: 0, earned: 0, results: [] };
    renderQuestion();
  }

  // ホームの「おふろ」から。見つけたサインぜんぶが対象
  async function startBath() {
    loadingReview();
    const qs = await CM.review.makeBath(ui.age);
    if (!qs.length) { ui.go('pet'); return; }
    ui.rv = { age: ui.age, scenarioId: null, source: 'bath', qs, i: 0, correct: 0, earned: 0, results: [] };
    renderQuestion();
  }

  function renderQuestion() {
    const rv = ui.rv;
    const q = rv.qs[rv.i];
    const age = rv.age;
    screen().innerHTML =
      '<section class="review"><div class="q-card">' +
      '<p class="q-progress">' + (rv.source === 'bath' ? '🛁 おふろ ' : rv.source === 'mistake' ? H(' まちがえた問題《もんだい》 ', '📝 誤答の再挑戦 ') : '復習テスト ') + (rv.i + 1) + ' / ' + rv.qs.length + '</p>' +
      '<p class="q-situation">' + T.html(q.situation, age) + '</p>' +
      '<p class="prompt">' + S('どうする？', 'あなたならどうする？') + '</p><div class="choices"></div><div class="feedback"></div></div></section>';

    const box = $('.choices');
    const start = performance.now();
    let answered = false;
    T.shuffle(q.options).forEach(function (o) {
      const b = document.createElement('button');
      b.className = 'choice';
      b.innerHTML = T.html(o.text, age);
      b.dataset.ok = o.ok ? 'true' : 'false';
      b.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        const ok = !!o.ok;
        if (q.sign) { if (ok) CM.found.mark(q.sign); else CM.wrong.mark(q.sign); }
        if (ok) {
          rv.correct++;
          rv.earned += CM.pet.earn(1).got;
        }
        rv.results.push({ sign: q.sign, ok });
        CM.records.add({
          type: 'review', scenarioId: rv.scenarioId, source: rv.source, age, sign: q.sign || null,
          key: q.key || undefined, example: q.example == null ? null : q.example, variant: q.variant == null ? null : q.variant,
          correct: ok, ms: Math.round(performance.now() - start),
        });
        box.querySelectorAll('.choice').forEach(function (c) { c.disabled = true; });
        // まちがえたときも、正しい選択肢を見せる
        box.querySelectorAll('.choice[data-ok="true"]').forEach(function (c) { c.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        const last = rv.i === rv.qs.length - 1;
        $('.feedback').innerHTML =
          '<p class="verdict ' + (ok ? 'ok' : 'ng') + '">' + (ok ? S('せいかい！ 🍙', '正解！ 🍙') : S('ざんねん…', '不正解')) + '</p>' +
          buddySay('<p>' + T.html(q.explain, age) + '</p>') +
          '<div class="actions"><button class="btn primary" id="qnext">' + (last ? H('結果《けっか》を見《み》る', '結果を確認する') : H('つぎへ', '次へ') + ' ▶') + '</button></div>';
        $('#qnext').focus();
        $('#qnext').addEventListener('click', function () {
          rv.i++;
          if (rv.i < rv.qs.length) renderQuestion(); else renderReviewResult();
        });
      });
      box.appendChild(b);
    });
  }

  function renderReviewResult() {
    const rv = ui.rv;
    const bath = rv.source === 'mistake' ? null : CM.pet.bathe(rv.correct, rv.qs.length);
    const all = rv.correct === rv.qs.length;
    const say = all ? S('全部《ぜんぶ》せいかい！ ちゃんと「あぶないサイン」に気《き》づけているよ。', '全問正解だ。危険のサインを、ちゃんと見抜けてるよ。')
      : S('まちがえたところは、図鑑《ずかん》で見《み》かえせるよ。もう一度《いちど》あそぶと、きっと気《き》づけるようになる。', '間違えた箇所は、図鑑で見直せるよ。もう一度挑戦すれば、きっと見抜けるようになる。');
    screen().innerHTML =
      '<section class="review"><div class="q-card">' +
      '<div class="stamp small">' + rv.qs.length + '問中 ' + rv.correct + '問 ' + S('せいかい', '正解') + '</div>' +
      '<div class="summary">' + rv.results.map(function (r) {
        return '<div class="summary-row"><span>' + (r.ok ? '○' : '×') + '</span><div>' + signChip(r.sign) + '</div></div>';
      }).join('') + '</div>' + buddySay('<p>' + T.html(say, rv.age) + '</p>') +
      '<div class="summary">' +
      '<div class="summary-row"><span>' + S('もらったごはん', '獲得したごはん') + '</span><b>🍙 × ' + rv.earned + '</b></div>' +
      (bath ? '<div class="summary-row"><span>' + T.esc(CM.buddy().name) + S('のきれい', 'の清潔度') + '</span><b>🫧 +' + bath.gain + '（いま ' + bath.clean + '）</b></div>' : '') + '</div>' +
      '<div class="actions">' +
      '<button class="btn primary" id="rHome">🏠 ' + T.esc(CM.buddy().name) + H('に会《あ》いに行《い》く', 'に会いに行く') + '</button>' +
      (rv.scenarioId ? '<button class="btn" id="rAgain">' + S('もういちど あそぶ', 'もう一度挑戦する') + '</button>' : '') +
      (rv.source === 'mistake' ? '<button class="btn" id="rQuest">' + S('もんだいへ', '問題へ戻る') + '</button>' : '') +
      '<button class="btn ghost" id="rZukan">' + H('図鑑《ずかん》を見《み》る', '図鑑を確認する') + '</button></div></div></section>';
    if (rv.source === 'mistake') $('#rQuest').addEventListener('click', function () { ui.go('quest'); });
    if (rv.scenarioId) $('#rAgain').addEventListener('click', function () { startScenario(rv.scenarioId); });
    $('#rZukan').addEventListener('click', function () { ui.go('zukan'); });
    $('#rHome').addEventListener('click', function () { ui.go('pet'); });
  }

  /* ---------- 図鑑 ---------- */

  function renderZukan() {
    const found = CM.found.get();
    const wrong = CM.wrong.get();
    // 年齢に合わない新しいテーマのサインは、図鑑に出さない
    const ids = Object.keys(CM.signs).filter(function (id) {
      const sc = CM.scenarios['q-' + id.slice(2)];
      return !(id.indexOf('t-') === 0 && sc && sc.ages.indexOf(ui.age) < 0);
    });
    const count = ids.filter(function (id) { return found[id]; }).length;
    screen().innerHTML =
      '<section class="zukan"><h1>' + H('あぶないサイン図鑑《ずかん》', '危険サイン図鑑') + '</h1>' +
      '<p class="hero-sub">' + H('見《み》つけたサイン', '発見したサイン') + ' <b>' + count + ' / ' + ids.length + '</b></p>' +
      '<div class="signs">' + ids.map(function (id) {
        const s = CM.signs[id];
        const got = !!found[id];
        if (!got && wrong[id]) {
          return '<article class="sign miss"><span class="sign-icon" aria-hidden="true">✕</span>' +
            '<h2>' + H('まちがい', 'まちがい') + '</h2><p>' + H('まちがえちゃった。もういちど あそんで、見《み》つけよう。', '誤答しました。もう一度挑戦して、発見しましょう。') + '</p></article>';
        }
        if (!got) {
          return '<article class="sign off"><span class="sign-icon" aria-hidden="true">？</span>' +
            '<h2>？？？</h2><p>' + H('まだ見《み》つけていないサイン', '未発見のサイン') + '</p></article>';
        }
        const date = new Date(found[id]);
        return '<article class="sign on" style="--c:' + T.esc(s.color || '#D3BCE8') + '">' +
          '<span class="sign-icon" aria-hidden="true">' + T.esc(s.icon || '🔎') + '</span>' +
          '<h2>' + T.html(P(s.name, ui.age), ui.age) + '</h2>' +
          '<p>' + T.html(s.desc, ui.age) + '</p>' +
          '<span class="tag-found">' + H('はっけん！', '発見') + '</span><small>' + H('見《み》つけた日《ひ》', '発見日') + ' ' + (date.getMonth() + 1) + '/' + date.getDate() + '</small></article>';
      }).join('') + '</div></section>';
  }

  /* ---------- きろく（データ担当が広げる場所） ---------- */

  function renderRecords() {
    const rec = CM.records.list();
    const dec = rec.filter(function (r) { return r.type === 'decision'; });
    const rv = rec.filter(function (r) { return r.type === 'review'; });
    const clears = rec.filter(function (r) { return r.type === 'finish'; }).length;
    const timed = dec.filter(function (r) { return r.timedOut; }).length;
    const answered = dec.filter(function (r) { return !r.timedOut; });
    const avg = answered.length
      ? (answered.reduce(function (a, r) { return a + r.ms; }, 0) / answered.length / 1000).toFixed(1) + ' 秒'
      : '-';

    const rows = Object.keys(CM.signs).map(function (id) {
      const missed = dec.filter(function (r) { return r.danger && r.sign === id; }).length;
      const asked = rv.filter(function (r) { return r.sign === id; });
      const right = asked.filter(function (r) { return r.correct; }).length;
      return '<tr><td>' + signChip(id) + '</td><td>' + missed + '</td><td>' + right + ' / ' + asked.length + '</td></tr>';
    }).join('');

    screen().innerHTML =
      '<section class="records"><h1>' + S('きろく', '記録') + '</h1>' +
      '<p class="hero-sub">' + H('この端末《たんまつ》のブラウザの中《なか》にだけ保存《ほぞん》されています。名前《なまえ》などは保存《ほぞん》していません。', 'この端末のブラウザ内にのみ保存されます。氏名などの個人情報は保存していません。') + '</p>' +
      '<div class="stats">' +
      '<div><b>' + clears + '</b><span>' + H('クリアした回数《かいすう》', 'クリア回数') + '</span></div>' +
      '<div><b>' + avg + '</b><span>' + H('選《えら》ぶまでの平均《へいきん》', '決断までの平均時間') + '</span></div>' +
      '<div><b>' + timed + '</b><span>時間切れ</span></div>' +
      '<div><b>' + dec.filter(function (r) { return r.danger; }).length + '</b><span>' + H('ひっかかった回数《かいすう》', '危険な選択の回数') + '</span></div></div>' +
      '<table><thead><tr><th>' + H('サイン', '危険サイン') + '</th><th>' + H('ひっかかった', '引っかかった回数') + '</th><th>' + H('復習《ふくしゅう》で正解《せいかい》', '復習の正解数') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="actions">' +
      '<button class="btn" id="export">' + H('きろくを保存《ほぞん》', '記録を保存する') + '</button>' +
      '<button class="btn ghost" id="wipe">' + H('きろくを消《け》す', '記録を消去する') + '</button></div></section>';

    $('#export').addEventListener('click', function () {
      const blob = new Blob([JSON.stringify({ records: rec, found: CM.found.get() }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cm-records.json';
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $('#wipe').addEventListener('click', function () {
      if (confirm(S('きろくと図鑑を、すべて消します。よろしいですか？', '記録と図鑑のデータをすべて消去します。よろしいですか？'))) {
        CM.records.clear();
        CM.found.clear(); CM.wrong.clear();
        renderRecords();
      }
    });
  }
})();
