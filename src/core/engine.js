import CM from './cm.js';
/* ------------------------------------------------------------
   engine.js — ゲームの流れ（画面には触らない）
   場面 → 選択 → 危ない展開 → ストップ → 巻き戻し → エンディング
   ------------------------------------------------------------ */
(function () {
  const P = CM.text.pick;
  const E = (CM.engine = {});

  // 場面の種類。書いてあるキーで決まる
  E.kind = function (scene) {
    if (scene.end) return 'end';
    if (scene.stop) return 'stop';
    if (scene.choices && scene.choices.length) return 'decision';
    return 'story';
  };

  E.start = function (scenario, age) {
    return {
      scenario, age,
      sceneId: scenario.start,
      attempt: 1,            // 何回目のやりなおしか
      decisionScene: null,   // 直前に選んだ場面（巻き戻し先）
      pendingSign: null,     // 危ない選択で見つけたサイン
      stops: 0,
      missed: [],            // ひっかかったサイン
      correctScenes: [],     // 正解した場面（ごはんは1場面につき1回）
      earned: 0,             // この回でもらったごはん
      finished: false,
    };
  };

  E.current = function (run) { return run.scenario.scenes[run.sceneId]; };

  function log(run, rec) {
    CM.records.add(Object.assign({ scenarioId: run.scenario.id, age: run.age, attempt: run.attempt }, rec));
  }

  function go(run, id) {
    if (!run.scenario.scenes[id]) {
      throw new Error('場面「' + id + '」が見つかりません（' + run.scenario.id + '）');
    }
    run.sceneId = id;
  }

  // 選択肢を選んだ
  E.answer = function (run, index, ms) {
    const scene = E.current(run);
    const choice = scene.choices[index];
    log(run, {
      type: 'decision', sceneId: run.sceneId, choiceIndex: index,
      danger: !!choice.danger, sign: choice.sign || null, timedOut: false, ms,
    });
    const correct = !choice.danger;
    // 図鑑：正しく選べたら「発見」、まちがえたら「まちがい」
    if (correct) {
      scene.choices.forEach(function (c) { if (c.danger && c.sign) CM.found.mark(c.sign); });
    } else if (choice.sign) {
      CM.wrong.mark(choice.sign);
    }
    const firstCorrect = correct && run.correctScenes.indexOf(run.sceneId) < 0;
    if (firstCorrect) run.correctScenes.push(run.sceneId);
    run.decisionScene = run.sceneId;
    run.pendingSign = choice.danger ? (choice.sign || null) : null;
    go(run, choice.next);
    return { correct, firstCorrect };   // firstCorrect のときだけ、ごはんがもらえる
  };

  // 制限時間が切れた。onTimeout があればそこへ、無ければ同じ場面をやりなおし
  E.timeout = function (run, ms) {
    const scene = E.current(run);
    const t = scene.onTimeout;
    if (t && t.sign) CM.wrong.mark(t.sign);
    log(run, {
      type: 'decision', sceneId: run.sceneId, choiceIndex: null,
      danger: !!t, sign: (t && t.sign) || null, timedOut: true, ms,
    });
    run.decisionScene = run.sceneId;
    if (t) {
      run.pendingSign = t.sign || null;
      go(run, t.next);
      return 'moved';
    }
    run.attempt++;
    return 'retry';
  };

  // 選択肢のない場面で「つぎへ」
  E.advance = function (run) { go(run, E.current(run).next); };

  // ストップ！に着いた。見つけたサインを図鑑に入れて、相棒の解説を返す
  E.reachStop = function (run) {
    const scene = E.current(run);
    const sign = scene.stop.sign || run.pendingSign || null;
    let isNew = false;
    if (sign) {
      if (run.missed.indexOf(sign) < 0) run.missed.push(sign);
    }
    run.stops++;
    log(run, { type: 'stop', sceneId: run.sceneId, sign });
    return { sign, isNew, explain: P(scene.stop.explain, run.age) };
  };

  // 巻き戻し
  E.rewind = function (run) {
    const scene = E.current(run);
    const to = scene.rewindTo || run.decisionScene || run.scenario.start;
    run.attempt++;
    run.pendingSign = null;
    go(run, to);
  };

  // エンディングに着いた（1回だけ記録）
  E.finish = function (run) {
    if (run.finished) return;
    run.finished = true;
    log(run, {
      type: 'finish', sceneId: run.sceneId, stops: run.stops,
      signs: run.missed.slice(), result: E.current(run).end.result || 'safe',
    });
  };

  // このシナリオに出てくるサイン一覧
  E.signsOf = function (scenario) {
    const set = new Set();
    Object.keys(scenario.scenes).forEach(function (id) {
      const sc = scenario.scenes[id];
      (sc.choices || []).forEach(function (c) { if (c.sign) set.add(c.sign); });
      if (sc.onTimeout && sc.onTimeout.sign) set.add(sc.onTimeout.sign);
      if (sc.stop && sc.stop.sign) set.add(sc.stop.sign);
    });
    return Array.from(set);
  };

  // シナリオの書き間違いを見つける（ホーム画面に表示される）
  E.validate = function (s) {
    const problems = [];
    const add = function (m) { problems.push('[' + s.id + '] ' + m); };
    const scenes = s.scenes || {};
    const exists = function (id) { return !!scenes[id]; };

    if (!exists(s.start)) add('start「' + s.start + '」の場面がありません');
    if (!s.ages || !s.ages.length) add('ages がありません（例: [\'junior\', \'senior\']）');

    function leadsToStop(id) {
      let n = 0;
      while (exists(id) && n++ < 20) {
        const sc = scenes[id];
        if (sc.stop) return true;
        if (sc.choices || !sc.next) return false;
        id = sc.next;
      }
      return false;
    }

    let hasEnd = false;
    Object.keys(scenes).forEach(function (id) {
      const sc = scenes[id];
      const kind = E.kind(sc);
      if (sc.end) hasEnd = true;
      if (sc.choices && sc.stop) add(id + ': choices と stop は同じ場面に書けません');
      if (kind === 'story' && !exists(sc.next)) add(id + ': next「' + sc.next + '」がありません');

      if (kind === 'decision') {
        sc.choices.forEach(function (c, i) {
          const n = i + 1;
          if (!c.text) add(id + ': 選択肢' + n + 'に text がありません');
          if (!exists(c.next)) add(id + ': 選択肢' + n + 'の next「' + c.next + '」がありません');
          if (c.danger && !c.sign) add(id + ': 危ない選択肢' + n + 'に sign がありません');
          if (c.sign && !CM.signs[c.sign]) add(id + ': sign「' + c.sign + '」が data/signs.js にありません');
          if (c.danger && exists(c.next) && !leadsToStop(c.next)) add(id + ': 危ない選択肢' + n + 'の先に stop がありません');
        });
        if (sc.choices.every(function (c) { return c.danger; })) add(id + ': 安全な選択肢がありません');
        if (sc.onTimeout) {
          if (!exists(sc.onTimeout.next)) add(id + ': onTimeout.next「' + sc.onTimeout.next + '」がありません');
          else if (!leadsToStop(sc.onTimeout.next)) add(id + ': onTimeout の先に stop がありません');
        }
      }

      if (kind === 'stop') {
        if (!sc.stop.explain) add(id + ': stop.explain がありません');
        if (sc.rewindTo && !exists(sc.rewindTo)) add(id + ': rewindTo「' + sc.rewindTo + '」がありません');
        const sign = sc.stop.sign;
        if (sign && !CM.signs[sign]) add(id + ': sign「' + sign + '」が data/signs.js にありません');
      }
    });
    if (!hasEnd) add('end のある場面がありません');

    // どこからもたどり着けない場面
    const seen = new Set();
    const stack = [s.start];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id) || !exists(id)) continue;
      seen.add(id);
      const sc = scenes[id];
      [sc.next, sc.rewindTo, sc.onTimeout && sc.onTimeout.next]
        .concat((sc.choices || []).map(function (c) { return c.next; }))
        .forEach(function (n) { if (n) stack.push(n); });
    }
    Object.keys(scenes).forEach(function (id) {
      if (!seen.has(id)) add(id + ': どこからもたどり着けません');
    });

    return problems;
  };
})();
