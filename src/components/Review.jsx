import { useMemo, useReducer, useRef, useState } from 'react';
import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { BuddySay, SignChip } from './parts.jsx';

// 復習テスト（クリア後・おふろ・まちがえた問題で共通）
export default function Review({ rv, onAgain }) {
  const [, force] = useReducer((x) => x + 1, 0);
  if (rv.i >= rv.qs.length) return <Result rv={rv} onAgain={onAgain} />;
  return <Question key={rv.i} rv={rv} onNext={() => { rv.i++; force(); }} />;
}

function Question({ rv, onNext }) {
  const { S, R } = useApp();
  const age = rv.age;
  const q = rv.qs[rv.i];
  const [chosen, setChosen] = useState(null);     // { index, ok }
  const start = useRef(performance.now());
  const options = useMemo(() => CM.text.shuffle(q.options), []); // eslint-disable-line react-hooks/exhaustive-deps
  const last = rv.i === rv.qs.length - 1;

  function answer(idx) {
    if (chosen) return;
    const o = options[idx];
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
      correct: ok, ms: Math.round(performance.now() - start.current),
    });
    setChosen({ index: idx, ok });
  }

  const progress = rv.source === 'bath' ? '🛁 おふろ '
    : rv.source === 'mistake' ? R(' まちがえた問題《もんだい》 ', '📝 誤答の再挑戦 ') : '復習テスト ';

  return (
    <section className="review">
      <div className="q-card">
        <p className="q-progress">{progress}{rv.i + 1} / {rv.qs.length}</p>
        <p className="q-situation"><Rich v={q.situation} age={age} /></p>
        <p className="prompt">{S('どうする？', 'あなたならどうする？')}</p>
        <div className="choices">
          {options.map((o, idx) => {
            let cls = 'choice';
            if (chosen) {
              if (o.ok) cls += ' right';          // まちがえたときも、正しい選択肢を見せる
              else if (chosen.index === idx) cls += ' wrong';
            }
            return (
              <button key={idx} className={cls} data-ok={o.ok ? 'true' : 'false'} disabled={!!chosen} onClick={() => answer(idx)}>
                <Rich v={o.text} age={age} />
              </button>
            );
          })}
        </div>
        <div className="feedback">
          {chosen && (
            <>
              <p className={'verdict ' + (chosen.ok ? 'ok' : 'ng')}>{chosen.ok ? S('せいかい！ 🍙', '正解！ 🍙') : S('ざんねん…', '不正解')}</p>
              <BuddySay><p><Rich v={q.explain} age={age} /></p></BuddySay>
              <div className="actions">
                <button className="btn primary" id="qnext" autoFocus onClick={onNext}>
                  {last ? R('結果《けっか》を見《み》る', '結果を確認する') : <>{R('つぎへ', '次へ')} ▶</>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Result({ rv, onAgain }) {
  const { S, R, go } = useApp();
  const age = rv.age;
  // おふろのごほうび（まちがえた問題の再挑戦では、きれいは変えない）。表示のたびには計算しない
  const [bath] = useState(() => (rv.source === 'mistake' ? null : CM.pet.bathe(rv.correct, rv.qs.length)));
  const all = rv.correct === rv.qs.length;
  const say = all
    ? S('全部《ぜんぶ》せいかい！ ちゃんと「あぶないサイン」に気《き》づけているよ。', '全問正解だ。危険のサインを、ちゃんと見抜けてるよ。')
    : S('まちがえたところは、図鑑《ずかん》で見《み》かえせるよ。もう一度《いちど》あそぶと、きっと気《き》づけるようになる。', '間違えた箇所は、図鑑で見直せるよ。もう一度挑戦すれば、きっと見抜けるようになる。');
  const name = CM.buddy().name;

  return (
    <section className="review">
      <div className="q-card">
        <div className="stamp small">{rv.qs.length}問中 {rv.correct}問 {S('せいかい', '正解')}</div>
        <div className="summary">
          {rv.results.map((r, i) => (
            <div key={i} className="summary-row"><span>{r.ok ? '○' : '×'}</span><div><SignChip id={r.sign} /></div></div>
          ))}
        </div>
        <BuddySay><p><Rich v={say} age={age} /></p></BuddySay>
        <div className="summary">
          <div className="summary-row"><span>{S('もらったごはん', '獲得したごはん')}</span><b>🍙 × {rv.earned}</b></div>
          {bath && <div className="summary-row"><span>{name}{S('のきれい', 'の清潔度')}</span><b>🫧 +{bath.gain}（いま {bath.clean}）</b></div>}
        </div>
        <div className="actions">
          <button className="btn primary" id="rHome" onClick={() => go('pet')}>🏠 {name}{R('に会《あ》いに行《い》く', 'に会いに行く')}</button>
          {rv.scenarioId && <button className="btn" id="rAgain" onClick={() => onAgain(rv.scenarioId)}>{S('もういちど あそぶ', 'もう一度挑戦する')}</button>}
          {rv.source === 'mistake' && <button className="btn" id="rQuest" onClick={() => go('quest')}>{S('もんだいへ', '問題へ戻る')}</button>}
          <button className="btn ghost" id="rZukan" onClick={() => go('zukan')}>{R('図鑑《ずかん》を見《み》る', '図鑑を確認する')}</button>
        </div>
      </div>
    </section>
  );
}
