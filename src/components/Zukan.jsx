import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { visibleSigns, tone } from './parts.jsx';

const P = CM.text.pick;

// 図鑑：正解すると「発見」、まちがえると「まちがい」、まだなら「？？？」
export default function Zukan() {
  const { age, R, S } = useApp();
  const found = CM.found.get();
  const wrong = CM.wrong.get();
  const ids = visibleSigns(age);
  const count = ids.filter((id) => found[id]).length;

  return (
    <section className="zukan">
      <h1>{R('あぶないサイン図鑑《ずかん》', '危険サイン図鑑')}</h1>
      <p className="hero-sub">{R('見《み》つけたサイン', '発見したサイン')} <b>{count} / {ids.length}</b></p>
      <div className="signs">
        {ids.map((id) => {
          const s = CM.signs[id];
          if (!found[id] && wrong[id]) {
            return (
              <article key={id} className="sign miss">
                <span className="sign-icon" aria-hidden="true">✕</span>
                <h2>{S('まちがい', 'まちがい')}</h2>
                <p>{R('まちがえちゃった。もういちど あそんで、見《み》つけよう。', '誤答しました。もう一度挑戦して、発見しましょう。')}</p>
              </article>
            );
          }
          if (!found[id]) {
            return (
              <article key={id} className="sign off">
                <span className="sign-icon" aria-hidden="true">？</span>
                <h2>？？？</h2>
                <p>{R('まだ見《み》つけていないサイン', '未発見のサイン')}</p>
              </article>
            );
          }
          const date = new Date(found[id]);
          return (
            <article key={id} className="sign on" style={{ '--c': tone(s.color || '#D3BCE8', age) }}>
              <span className="sign-icon" aria-hidden="true">{s.icon || '🔎'}</span>
              <h2><Rich v={P(s.name, age)} age={age} /></h2>
              <p><Rich v={s.desc} age={age} /></p>
              <span className="tag-found">{R('はっけん！', '発見')}</span>
              <small>{R('見《み》つけた日《ひ》', '発見日')} {date.getMonth() + 1}/{date.getDate()}</small>
            </article>
          );
        })}
      </div>
    </section>
  );
}
