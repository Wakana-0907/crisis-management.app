import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { tone } from './parts.jsx';

const P = CM.text.pick;
const cfg = CM.config;
// タブの並び：ネット → お金 → 外 → 学校 → 災害 → 交通
const ORDER = ['ネット', 'お金', '外', '学校', '災害', '交通'];
const plainCat = (c) => c.replace(/《[^》]*》/g, '');
const rank = (c) => {
  const i = ORDER.findIndex((k) => plainCat(c).indexOf(k) === 0);
  return i < 0 ? 99 : i;
};

// 「もんだい」のタブ：まちがえた問題 + ジャンルのタブ + 場面のカード
export default function Quest() {
  const { age, S, R, cat, setCat, startScenario, startMistakes } = useApp();
  const found = CM.found.get();
  const list = Object.keys(CM.scenarios).map((id) => CM.scenarios[id]).filter((s) => s.ages && s.ages.indexOf(age) >= 0);
  const nMistakes = CM.review.mistakes(age).length;
  const rec = CM.stats.recommend(age);   // いちばん苦手なジャンル（おすすめ）

  const problems = [];
  Object.keys(CM.scenarios).forEach((id) => CM.engine.validate(CM.scenarios[id]).forEach((p) => problems.push(p)));

  const catOf = (s) => P(s.category, age) || 'そのほか';
  const cats = [];
  list.forEach((s) => { const c = catOf(s); if (cats.indexOf(c) < 0) cats.push(c); });
  cats.sort((x, y) => rank(x) - rank(y));
  const current = cats.indexOf(cat) < 0 ? '' : cat;

  return (
    <>
      <section className="hero">
        <p className="eyebrow">{cfg.ages[age]} むけ</p>
        <h1>{R('どうする？ を、安全《あんぜん》にためそう', 'もしもの場面を、安全な環境で試そう')}</h1>
        <p>{R('あぶない目《め》にあう場面《ばめん》を、自分《じぶん》で選《えら》んで進《すす》もう。あぶなくなる前《まえ》に、ストップがかかるよ。', '危険が迫る場面で、自分ならどう行動するかを選択していきます。取り返しのつかない状況になる直前で、ストップがかかります。')}</p>
      </section>

      <section className={'mistakes' + (nMistakes ? '' : ' none')}>
        <span className="mistakes-icon" aria-hidden="true">📝</span>
        <div className="mistakes-body">
          <p className="mistakes-title">{R('まちがえた問題《もんだい》', '誤答した問題')} <b>{nMistakes}</b></p>
          <p className="mistakes-sub">{nMistakes
            ? R('もういちど解《と》いて、わかるようになったか たしかめよう。', '再挑戦して、理解できているかを確認しましょう。')
            : R('いまは、まちがえたままの問題《もんだい》はないよ。', '現在、誤答したままの問題はありません。')}</p>
        </div>
        {nMistakes > 0 && <button className="btn primary" id="mistakes" onClick={startMistakes}>{S('やりなおす', '再挑戦する')}</button>}
      </section>

      {problems.length > 0 && (
        <div className="dev-warn"><b>場面データに書き間違いがあります（開発用の表示）</b>
          <ul>{problems.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
      )}

      {!list.length ? (
        <p className="empty">{R('この年齢《ねんれい》むけの場面《ばめん》は、まだありません。', 'この年代向けの場面は、まだ用意されていません。')}</p>
      ) : (
        <>
          <div className="cat-tabs" role="tablist">
            {[''].concat(cats).map((c) => (
              <button key={c} role="tab" className="cat-tab" data-cat={c} aria-selected={current === c} onClick={() => setCat(c)}>
                {c ? <Rich v={c} age={age} /> : S('ぜんぶ', 'すべて')}
                {c && rec && CM.stats.genreOfLabel(c) === rec && <b className="rec-badge">{S('おすすめ', 'おすすめ')}</b>}
              </button>
            ))}
          </div>
          <div className="cards">
            {list.filter((s) => !current || catOf(s) === current).map((s) => {
              const signs = CM.engine.signsOf(s);
              const got = signs.filter((x) => found[x]).length;
              return (
                <button key={s.id} className="card" data-scenario={s.id} style={{ '--c': tone(s.color || '#D3BCE8', age) }} onClick={() => startScenario(s.id)}>
                  <span className="card-emoji" aria-hidden="true">{s.emoji || '🎬'}</span>
                  <span className="card-cat"><Rich v={P(s.category, age)} age={age} /></span>
                  <span className="card-title"><Rich v={P(s.title, age)} age={age} /></span>
                  {rec && CM.stats.genreOfScenario(s) === rec && <b className="rec-badge on-card">{S('おすすめ', 'おすすめ')}</b>}
                  <span className="card-meta">{S('サイン', '危険サイン')} {got} / {signs.length}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
