import CM from './cm.js';
/* ------------------------------------------------------------
   stats.js — きろくを「ジャンルべつ」に集計する（Processing）
   ・正解率 = 「はじめて選んだとき安全だった数 + 復習で正解した数」÷「その合計の回数」
     （やりなおしでの正解は数えない。ひっかかったあと、あらためて選んだ分は入れない）
   ・回数が少ないうちはぶれるので、MIN_N 回に届くまでは「おすすめ」を出さない
   ・集計は、この端末のブラウザの中だけ。外には送らない
   ------------------------------------------------------------ */
(function () {
  const ORDER = ['ネット', 'お金', '外', '学校', '災害', '交通'];
  const MIN_N = 3;          // おすすめを出すために必要な回数（ジャンルごと）
  const P = CM.text.pick;
  const plain = (c) => String(c || '').replace(/《[^》]*》/g, '');

  // シナリオ → ジャンル
  function genreOfScenario(s) {
    const c = plain(P(s && s.category, 'senior'));
    const i = ORDER.findIndex((k) => c.indexOf(k) === 0);
    return i < 0 ? null : ORDER[i];
  }

  // 「ネット・SNS」のような、ジャンルのタブの文字 → ジャンル
  function genreOfLabel(label) {
    const c = plain(label);
    const i = ORDER.findIndex((k) => c.indexOf(k) === 0);
    return i < 0 ? null : ORDER[i];
  }

  // サイン → ジャンル（そのサインが出てくるシナリオから）
  function signGenres() {
    const map = {};
    Object.keys(CM.scenarios).forEach((id) => {
      const g = genreOfScenario(CM.scenarios[id]);
      if (!g) return;
      CM.engine.signsOf(CM.scenarios[id]).forEach((sg) => { if (!map[sg]) map[sg] = g; });
    });
    return map;
  }

  // ジャンルごとの集計
  function byGenre(age) {
    const rows = {};
    const scenarios = Object.keys(CM.scenarios).map((id) => CM.scenarios[id])
      .filter((s) => s.ages && s.ages.indexOf(age) >= 0);
    scenarios.forEach((s) => {
      const g = genreOfScenario(s);
      if (!g) return;
      if (!rows[g]) rows[g] = { genre: g, label: P(s.category, age), n: 0, right: 0, scenarios: 0 };
      rows[g].scenarios++;
    });
    const sg = signGenres();
    CM.records.list().forEach((r) => {
      if (r.age !== age) return;
      let g = null;
      let ok = false;
      if (r.type === 'decision') {
        if (r.attempt !== 1) return;                 // やりなおしは数えない
        g = genreOfScenario(CM.scenarios[r.scenarioId]);
        ok = !r.danger && !r.timedOut;
      } else if (r.type === 'review') {
        g = genreOfScenario(CM.scenarios[r.scenarioId]) || sg[r.sign] || null;
        ok = !!r.correct;
      } else {
        return;
      }
      if (!g || !rows[g]) return;
      rows[g].n++;
      if (ok) rows[g].right++;
    });
    return ORDER.filter((g) => rows[g]).map((g) => {
      const r = rows[g];
      r.rate = r.n ? r.right / r.n : null;
      r.wrong = r.n - r.right;
      return r;
    });
  }

  // おすすめ（いちばん正解率が低いジャンル）。まちがいが1つもない・回数が少ないときは null
  function recommend(age) {
    const list = byGenre(age).filter((r) => r.n >= MIN_N && r.wrong > 0);
    list.sort((a, b) => a.rate - b.rate || b.n - a.n);
    return list.length ? list[0].genre : null;
  }

  // ジャンルの「にがてらしさ」（0〜1）。回数が少ないうちは 0.5 に寄せる
  function weakness(genre, age) {
    const r = byGenre(age).filter((x) => x.genre === genre)[0];
    if (!r) return 0.5;
    return (r.wrong + 0.5) / (r.n + 1);
  }

  function weaknessOfSign(sign, age) {
    const g = signGenres()[sign];
    return g ? weakness(g, age) : 0.5;
  }

  // ------------------------------------------------------------
  // 発表・動作確認用：きろくが入った状態をつくる（demo: true の印つき）
  //   コンソールで  CM.stats.seedDemo()  /  CM.stats.clearDemo()
  // ------------------------------------------------------------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SAFE_RATE = { 'ネット': 0.55, 'お金': 0.3, '外': 0.85, '学校': 0.7, '災害': 0.9, '交通': 0.75 };

  function seedDemo(age) {
    age = age || CM.settings.get().age;
    const rand = rng(20261219);
    const list = CM.records.list();
    const day = 24 * 3600 * 1000;
    let t = Date.now() - 5 * day;
    Object.keys(CM.scenarios).forEach((id) => {
      const s = CM.scenarios[id];
      if (!s.ages || s.ages.indexOf(age) < 0) return;
      const g = genreOfScenario(s);
      if (!g) return;
      const scene = s.scenes[s.start];
      if (!scene || !scene.choices) return;
      const dangers = scene.choices.map((c, i) => ({ c, i })).filter((x) => x.c.danger);
      const safes = scene.choices.map((c, i) => ({ c, i })).filter((x) => !x.c.danger);
      if (!dangers.length || !safes.length) return;
      t += Math.floor(rand() * 3 * 3600 * 1000) + 600000;
      const safe = rand() < SAFE_RATE[g];
      const pick = safe ? safes[0] : dangers[Math.floor(rand() * dangers.length)];
      const base = { type: 'decision', scenarioId: id, sceneId: s.start, age, demo: true };
      list.push(Object.assign({ ts: t, attempt: 1, choiceIndex: pick.i, danger: !!pick.c.danger, sign: pick.c.sign || null, timedOut: false, ms: 3000 + Math.floor(rand() * 7000) }, base));
      if (!safe) {
        if (pick.c.sign) CM.wrong.mark(pick.c.sign);
        t += 60000;
        list.push(Object.assign({ ts: t, attempt: 2, choiceIndex: safes[0].i, danger: false, sign: null, timedOut: false, ms: 2500 + Math.floor(rand() * 4000) }, base));
      } else {
        dangers.forEach((x) => { if (x.c.sign) CM.found.mark(x.c.sign); });
      }
      // 復習（おふろ）も1回
      const sign = dangers[0].c.sign;
      if (sign && rand() < 0.7) {
        t += 120000;
        list.push({ ts: t, type: 'review', source: 'bath', scenarioId: null, age, sign, example: null, variant: null, correct: rand() < SAFE_RATE[g] + 0.1, ms: 4000 + Math.floor(rand() * 5000), demo: true });
      }
    });
    CM.store.set('records', list);
    return list.length;
  }

  function clearDemo() {
    CM.store.set('records', CM.records.list().filter((r) => !r.demo));
  }

  function signGenre(sign) { return signGenres()[sign] || null; }

  CM.stats = { ORDER, signGenre, MIN_N, genreOfScenario, genreOfLabel, byGenre, recommend, weakness, weaknessOfSign, seedDemo, clearDemo };
})();
