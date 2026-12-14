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
  function fromExample(sign, ex, age) {
    return {
      sign,
      situation: P(ex.situation, age),
      options: ex.options.map(function (o) { return { text: P(o.text, age), ok: !!o.ok }; }),
      explain: P(ex.explain, age) || P(CM.signs[sign].desc, age),
    };
  }

  // examples が無いサインは、プレイした場面をもう一度出す
  function fromScene(sign, scenario, age) {
    const ids = Object.keys(scenario.scenes);
    for (let i = 0; i < ids.length; i++) {
      const sc = scenario.scenes[ids[i]];
      if (sc.choices && sc.choices.some(function (c) { return c.danger && c.sign === sign; })) {
        return {
          sign,
          situation: P(sc.narration, age),
          options: sc.choices.map(function (c) { return { text: P(c.text, age), ok: !c.danger }; }),
          explain: P(CM.signs[sign].desc, age),
        };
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
      const examples = (def.examples || []).filter(function (e) { return !e.ages || e.ages.indexOf(ctx.age) >= 0; });
      const q = examples.length
        ? fromExample(sign, examples[Math.floor(Math.random() * examples.length)], ctx.age)
        : fromScene(sign, ctx.scenario, ctx.age);
      if (q) questions.push(q);
    }
    return questions;
  }

  async function make(run) {
    const ctx = {
      scenario: run.scenario,
      age: run.age,
      missedSigns: run.missed.slice(),
      metSigns: CM.engine.signsOf(run.scenario),
      signs: CM.signs,
      records: CM.records.list(),
      found: CM.found.get(),
    };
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

  CM.review = { make, ruleBased };
})();
