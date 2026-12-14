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

  // おふろ（見つけたサインぜんぶから。まちがえた回数が多いサインを先に）
  function makeBath(age) {
    const records = CM.records.list();
    const found = Object.keys(CM.found.get()).filter(function (id) { return CM.signs[id]; });
    const count = function (id) {
      return records.filter(function (r) { return r.type === 'decision' && r.danger && r.sign === id; }).length;
    };
    const ordered = CM.text.shuffle(found).sort(function (a, b) { return count(b) - count(a); });
    return build({
      scenario: null,
      bath: true,
      age,
      missedSigns: ordered.filter(function (id) { return count(id) > 0; }),
      metSigns: ordered,
      signs: CM.signs,
      records,
      found: CM.found.get(),
    });
  }

  CM.review = { make, makeBath, ruleBased };
})();
