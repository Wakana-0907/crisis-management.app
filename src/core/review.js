import CM from './cm.js';
/* ------------------------------------------------------------
   review.js — 復習テストを作る
   基盤版は「ルールで作る」版。AI担当は CM.hooks.makeReview を差し替える
   （README の「AIで復習テストを作る」を参照）

   問題の形:
   { sign: 'secret',
     situation: '場面の文章',
     options: [ { text: '選択肢', ok: false }, { text: '選択肢', ok: true } ],
     explain: '相棒の解説' }
   ------------------------------------------------------------ */
(function () {
  const P = CM.text.pick;
  const MAX_QUESTIONS = 3;

  // signs.js の examples（同じサインを別の場面で出す）から1問作る
  // 1つの例題には、問題文を複数書ける（situations）。選択肢は共通
  function variantsOf(ex) { return ex.situations && ex.situations.length ? ex.situations : [ex.situation]; }

  function fromExample(sign, ex, exIndex, v, age) {
    return {
      sign,
      situation: P(variantsOf(ex)[v], age),
      options: ex.options.map(function (o) { return { text: P(o.text, age), ok: !!o.ok }; }),
      explain: P(ex.explain, age) || P(CM.signs[sign].desc, age),
      example: exIndex,    // きろくに残す（どの例題の、どの問題文か）
      variant: v,
    };
  }

  // 前に出したのと同じ（例題, 問題文）は、ほかに選べるときは避ける
  function pickExample(sign, def, ctx) {
    const pairs = [];
    (def.examples || []).forEach(function (e, i) {
      if (e.ages && e.ages.indexOf(ctx.age) < 0) return;
      variantsOf(e).forEach(function (_, v) { pairs.push({ ex: e, i, v }); });
    });
    if (!pairs.length) return null;
    const asked = (ctx.records || []).filter(function (r) { return r.type === 'review' && r.sign === sign && r.example != null; });
    const last = asked.length ? asked[asked.length - 1] : null;
    const fresh = last ? pairs.filter(function (x) { return !(x.i === last.example && x.v === last.variant); }) : pairs;
    const pool = fresh.length ? fresh : pairs;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // examples が無いサインは、プレイした場面をもう一度出す
  // scenario が null のとき（おふろ）は、その年齢で遊べる全シナリオから探す
  function fromScene(sign, scenario, age) {
    const list = scenario ? [scenario] : Object.keys(CM.scenarios).map(function (id) { return CM.scenarios[id]; })
      .filter(function (s) { return s.ages && s.ages.indexOf(age) >= 0; });
    for (let k = 0; k < list.length; k++) {
      const ids = Object.keys(list[k].scenes);
      for (let i = 0; i < ids.length; i++) {
        const sc = list[k].scenes[ids[i]];
        if (sc.choices && sc.choices.some(function (c) { return c.danger && c.sign === sign; })) {
          return {
            sign,
            situation: P(sc.narration, age),
            options: sc.choices.map(function (c) { return { text: P(c.text, age), ok: !c.danger }; }),
            explain: P(CM.signs[sign].desc, age),
          };
        }
      }
    }
    return null;
  }

  // ひっかかったサインを先に、残りのサインを後ろに
  function ruleBased(ctx) {
    const order = ctx.missedSigns.concat(ctx.metSigns.filter(function (s) { return ctx.missedSigns.indexOf(s) < 0; }));
    const questions = [];
    for (let i = 0; i < order.length && questions.length < MAX_QUESTIONS; i++) {
      const sign = order[i];
      const def = CM.signs[sign];
      if (!def) continue;
      const pick = pickExample(sign, def, ctx);
      const q = pick
        ? fromExample(sign, pick.ex, pick.i, pick.v, ctx.age)
        : fromScene(sign, ctx.scenario, ctx.age);
      if (q) questions.push(q);
    }
    return questions;
  }

  // 問題を作る共通の入口。AI担当の差し替え口もここ
  async function build(ctx) {
    if (typeof CM.hooks.makeReview === 'function') {
      try {
        const qs = await CM.hooks.makeReview(ctx);
        if (Array.isArray(qs) && qs.length) return qs;
      } catch (e) {
        console.warn('CM.hooks.makeReview に失敗したので、ルール版で作ります', e);
      }
    }
    return ruleBased(ctx);
  }

  // クリア後の復習（そのシナリオのサイン）
  function make(run) {
    return build({
      scenario: run.scenario,
      bath: false,
      age: run.age,
      missedSigns: run.missed.slice(),
      metSigns: CM.engine.signsOf(run.scenario),
      signs: CM.signs,
      records: CM.records.list(),
      found: CM.found.get(),
    });
  }

  // 遊んだ場面に出てきたサイン（ストップがかかっていなくてもよい）
  function playedSigns() {
    const set = new Set();
    CM.records.list().forEach(function (r) {
      if (r.type !== 'decision') return;
      const sc = CM.scenarios[r.scenarioId] && CM.scenarios[r.scenarioId].scenes[r.sceneId];
      if (!sc) return;
      (sc.choices || []).forEach(function (c) { if (c.sign) set.add(c.sign); });
      if (sc.onTimeout && sc.onTimeout.sign) set.add(sc.onTimeout.sign);
    });
    return Array.from(set);
  }

  // おふろで出せるサイン = 遊んだ場面に出たサイン + 図鑑で見つけたサイン
  function bathSigns() {
    const all = new Set(playedSigns().concat(Object.keys(CM.found.get())));
    return Array.from(all).filter(function (id) { return CM.signs[id]; });
  }

  // ---- まちがえた問題 ----
  // きろくから「いま、まちがえたままの問題」を探す
  //   場面での選択：危ない選択・時間切れで×。あとで「1回目から」安全に選べたら○（やりなおしでの正解は数えない）
  //   復習テスト  ：まちがえたら×、あとで正解したら○（例題と問題文ごと）
  function keyOf(r) {
    if (r.key) return r.key;
    if (r.type === 'decision') return 'd:' + r.scenarioId + ':' + r.sceneId;
    if (r.type === 'review' && r.example != null) return 'r:' + r.sign + ':' + r.example + ':' + r.variant;
    return null;
  }

  function mistakeQuestion(rec, age) {
    const key = keyOf(rec);
    if (key.indexOf('d:') === 0) {
      const sc = CM.scenarios[rec.scenarioId];
      const scene = sc && sc.ages && sc.ages.indexOf(age) >= 0 && sc.scenes[rec.sceneId];
      if (!scene || !scene.choices) return null;
      const bad = scene.choices.filter(function (c) { return c.danger && c.sign; })[0];
      const sign = rec.sign || (bad && bad.sign);
      if (!sign || !CM.signs[sign]) return null;
      return {
        sign, key,
        situation: P(scene.narration, age),
        options: scene.choices.map(function (c) { return { text: P(c.text, age), ok: !c.danger }; }),
        explain: P(CM.signs[sign].desc, age),
      };
    }
    const def = CM.signs[rec.sign];
    const ex = def && (def.examples || [])[rec.example];
    if (!ex || variantsOf(ex).length <= rec.variant) return null;
    if (ex.ages && ex.ages.indexOf(age) < 0) return null;
    const q = fromExample(rec.sign, ex, rec.example, rec.variant, age);
    q.key = key;
    return q;
  }

  // まちがえたままの問題（新しい順）
  function mistakes(age) {
    const status = {};
    CM.records.list().forEach(function (r) {
      if (r.age !== age || (r.type !== 'decision' && r.type !== 'review')) return;
      const k = keyOf(r);
      if (!k) return;
      if (r.type === 'decision') {
        if (r.danger || r.timedOut) status[k] = { wrong: true, rec: r };
        else if (r.attempt === 1) status[k] = { wrong: false, rec: r };
      } else {
        status[k] = { wrong: r.correct === false, rec: r };
      }
    });
    return Object.keys(status)
      .filter(function (k) { return status[k].wrong; })
      .sort(function (a, b) { return status[b].rec.ts - status[a].rec.ts; })
      .map(function (k) { return mistakeQuestion(Object.assign({}, status[k].rec, { key: k }), age); })
      .filter(Boolean);
  }

  function makeMistakes(age) { return mistakes(age).slice(0, 5); }

  // おふろ（まちがえた回数が多いサインを先に）
  function makeBath(age) {
    const records = CM.records.list();
    const found = bathSigns();
    const count = function (id) {
      return records.filter(function (r) { return r.type === 'decision' && r.danger && r.sign === id; }).length;
    };
    // 並べる順：①いちばんにがてなジャンル（正解率が低い）のサインを先に
    //          ②そのあと、まちがえた回数が多いサイン ③回数が同じなら、にがてらしさが高いジャンルから
    const rec = CM.stats.recommend(age);
    const genreOf = function (id) { return CM.stats.signGenre(id); };
    const ordered = CM.text.shuffle(found).sort(function (a, b) {
      const ra = rec && genreOf(a) === rec ? 1 : 0;
      const rb = rec && genreOf(b) === rec ? 1 : 0;
      return (rb - ra) || (count(b) - count(a)) || (CM.stats.weaknessOfSign(b, age) - CM.stats.weaknessOfSign(a, age));
    });
    const first = ordered.filter(function (id) { return rec && genreOf(id) === rec; });
    const rest = ordered.filter(function (id) { return !(rec && genreOf(id) === rec) && count(id) > 0; });
    return build({
      scenario: null,
      bath: true,
      age,
      missedSigns: first.concat(rest),
      metSigns: ordered,
      signs: CM.signs,
      records,
      found: CM.found.get(),
    });
  }

  CM.review = { make, makeBath, bathSigns, mistakes, makeMistakes, ruleBased };
})();
