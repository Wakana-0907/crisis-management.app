import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { BuddySay, SignChip, tint } from './parts.jsx';

const P = CM.text.pick;
const cfg = CM.config;

// プレイ画面（場面 → 選択 → ストップ！ → 巻き戻し → エンディング）
export default function Play({ run, onReview, onAgain }) {
  const { age, S, R, go } = useApp();
  const [, force] = useReducer((x) => x + 1, 0);
  const [notice, setNotice] = useState(null);       // { text, cls, scene, attempt }
  const [stopInfo, setStopInfo] = useState(null);   // ストップ！の重ね表示
  const barRef = useRef(null);
  const clock = useRef(null);
  const locked = useRef(false);

  const scene = CM.engine.current(run);
  const kind = CM.engine.kind(scene);
  const sceneKey = run.sceneId + '#' + run.attempt;
  const slow = CM.settings.get().slow;
  const limit = scene.timeLimit != null ? scene.timeLimit : cfg.defaultTimeLimit;
  const timed = kind === 'decision' && !slow && limit > 0;

  // 選択肢のならびは、場面に着くたびにシャッフル
  const order = useMemo(
    () => (kind === 'decision' ? CM.text.shuffle(scene.choices.map((c, i) => i)) : []),
    [sceneKey] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // 選ぶまでの時間（タブを見ていない間は数えない）
  const elapsed = () => {
    const c = clock.current;
    if (!c) return 0;
    const now = c.hiddenAt !== null ? c.hiddenAt : performance.now();
    return Math.max(0, Math.round(now - c.start - c.paused));
  };

  // 選択の場面：時計と制限時間バー
  useEffect(() => {
    if (kind !== 'decision') return undefined;
    locked.current = false;
    clock.current = { start: performance.now(), paused: 0, hiddenAt: null };
    let raf = 0;
    let done = false;

    const onVisibility = () => {
      const c = clock.current;
      if (!c) return;
      if (document.hidden) c.hiddenAt = performance.now();
      else if (c.hiddenAt !== null) { c.paused += performance.now() - c.hiddenAt; c.hiddenAt = null; }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (timed) {
      const tick = () => {
        if (done) return;
        const left = Math.max(0, 1 - elapsed() / (limit * 1000));
        if (barRef.current) {
          barRef.current.style.width = left * 100 + '%';
          barRef.current.classList.toggle('low', left < 0.3);
        }
        if (left <= 0) {
          done = true;
          if (locked.current) return;
          locked.current = true;
          const result = CM.engine.timeout(run, elapsed());
          if (result === 'retry') {
            setNotice({ text: S('時間切《じかんぎ》れ！ もういちど、落《お》ち着《つ》いて考《かんが》えてみよう。', '時間切れです。落ち着いて、もう一度考えてみましょう。'), cls: '', scene: run.sceneId, attempt: run.attempt });
          }
          force();
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    return () => {
      done = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sceneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ストップの場面：しばらくすると「ストップ！」が出る
  const fired = useRef(false);
  useEffect(() => {
    if (kind !== 'stop') return undefined;
    fired.current = false;
    const t = setTimeout(fireStop, scene.stop.delay != null ? scene.stop.delay : cfg.stopDelayMs);
    return () => clearTimeout(t);
  }, [sceneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function fireStop() {
    if (fired.current) return;
    fired.current = true;
    setStopInfo(CM.engine.reachStop(run));
  }

  // エンディング：クリアを記録（1回だけ）
  useEffect(() => {
    if (kind === 'end') { CM.engine.finish(run); force(); }
  }, [sceneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(i) {
    if (locked.current) return;
    locked.current = true;
    const ms = elapsed();
    const r = CM.engine.answer(run, i, ms);
    if (r.firstCorrect) {
      const g = CM.pet.earn(1);
      if (g.got > 0) run.earned++;
      setNotice({
        cls: 'gain', scene: run.sceneId, attempt: run.attempt,
        text: g.got > 0
          ? S('🍙 ごはんをゲット！ 「ごはん」のタブであげよう。', '🍙 ごはんを獲得しました。「ごはん」のタブで与えられます。')
          : S('🍙 ごはんはいっぱい！ 「ごはん」のタブであげてね。', '🍙 ごはんの所持数が上限に達しています。「ごはん」のタブで与えてください。'),
      });
    }
    force();
  }

  function rewind() {
    setStopInfo(null);
    CM.engine.rewind(run);
    force();
  }

  const showNotice = notice && notice.scene === run.sceneId && notice.attempt === run.attempt;

  return (
    <>
      <section className="stage">
        <div className="picture" style={{ background: scene.bg || tint(run.scenario.color, age) }}>
          <span className="pic-emoji" aria-hidden="true">{scene.emoji || run.scenario.emoji || '🎬'}</span>
          {scene.image && <img className="pic-img" src={scene.image} alt={P(scene.alt, age)} onError={(e) => e.currentTarget.remove()} />}
          <div className="chips">
            <span className="chip"><Rich v={P(run.scenario.title, age)} age={age} /></span>
            {run.attempt > 1 && <span className="chip retry">{S('やりなおし', '再挑戦')} {run.attempt - 1}回目</span>}
          </div>
        </div>

        <div className="narration"><p><Rich v={scene.narration} age={age} /></p></div>

        {showNotice && <p className={'notice ' + notice.cls}><Rich v={notice.text} age={age} /></p>}

        {kind === 'decision' && (
          <>
            {timed && <div className="timer" aria-hidden="true"><div className="timer-bar" ref={barRef} /></div>}
            <p className="prompt">{S('どうする？', 'あなたならどうする？')}</p>
            <div className="choices">
              {order.map((i) => (
                <button key={i} className="choice" onClick={() => choose(i)}>
                  <Rich v={scene.choices[i].text} age={age} />
                </button>
              ))}
            </div>
          </>
        )}

        {kind === 'story' && (
          <div className="actions"><button className="btn primary" id="next" onClick={() => { CM.engine.advance(run); force(); }}>{S('つぎへ', '次へ')} ▶</button></div>
        )}
        {kind === 'stop' && (
          <div className="actions"><button className="btn primary" id="next" onClick={fireStop}>{S('つぎへ', '次へ')} ▶</button></div>
        )}

        {kind === 'end' && <Ending scene={scene} run={run} onReview={onReview} onAgain={onAgain} go={go} />}
      </section>

      {stopInfo && (
        <div className="stop">
          <div className="stop-card" role="dialog" aria-modal="true" aria-label="ストップ">
            <div className="stop-stamp">ストップ！</div>
            <BuddySay><p><Rich v={stopInfo.explain} age={age} /></p></BuddySay>
            <div className="actions">
              <button className="btn primary" id="rewind" autoFocus onClick={rewind}>⏪ {R('巻《ま》き戻《もど》して、やりなおす', '分岐点に戻り、選び直す')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Ending({ scene, run, onReview, onAgain, go }) {
  const { age, S, R } = useApp();
  const end = scene.end;
  const cleanRun = run.stops === 0;
  const title = end.title ? P(end.title, age) : (end.result === 'safe' ? S('ミッション成功《せいこう》！', '無事に切り抜けました') : S('おつかれさま！', 'お疲れさまでした'));
  const say = end.buddy ? P(end.buddy, age)
    : (cleanRun ? S('ストップなしでクリア！ すごいね。最後《さいご》に、復習《ふくしゅう》テストをやってみよう。', 'ストップなしでクリアだ。最後に、復習テストで理解度を確かめよう。')
      : S('ここまでよくがんばったね。引《ひ》っかかったところを、復習《ふくしゅう》テストで確《たし》かめよう。', 'ここまでよく進んだね。引っかかった箇所を、復習テストで確かめよう。'));

  return (
    <div className="ending">
      <div className="stamp"><Rich v={title} age={age} /></div>
      <p className="end-msg"><Rich v={end.message} age={age} /></p>
      <div className="summary">
        <div className="summary-row"><span>{R('ストップがかかった回数《かいすう》', 'ストップの回数')}</span><b>{run.stops} 回</b></div>
        {run.missed.length > 0 && (
          <div className="summary-row"><span>{S('ストップがかかったサイン', 'ストップがかかった危険サイン')}</span>
            <div>{run.missed.map((id) => <SignChip key={id} id={id} />)}</div></div>
        )}
        {run.earned > 0 && <div className="summary-row"><span>{S('もらったごはん', '獲得したごはん')}</span><b>🍙 × {run.earned}</b></div>}
      </div>
      <BuddySay><p><Rich v={say} age={age} /></p></BuddySay>
      <div className="actions">
        <button className="btn primary" id="toReview" onClick={() => onReview(run)}>{R('復習《ふくしゅう》テストへ', '復習テストへ進む')}</button>
        <button className="btn" id="again" onClick={() => onAgain(run.scenario.id)}>{S('もういちど あそぶ', 'もう一度挑戦する')}</button>
        <button className="btn ghost" id="toHome" onClick={() => go('quest')}>{R('もんだい一覧《いちらん》へ', '場面の一覧へ')}</button>
      </div>
    </div>
  );
}
