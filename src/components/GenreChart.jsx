import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';

// ジャンルべつの正解率（棒グラフ）。いちばん苦手なジャンルに「おすすめ」を出す
export default function GenreChart() {
  const { age, S, R } = useApp();
  const rows = CM.stats.byGenre(age);
  const rec = CM.stats.recommend(age);
  const recRow = rows.filter((r) => r.genre === rec)[0];
  const total = rows.reduce((a, r) => a + r.n, 0);
  const color = (r) => (r.rate >= 0.8 ? 'var(--c-main)' : r.rate >= 0.5 ? 'var(--c-happy)' : 'var(--c-warn)');

  return (
    <section className="genre-chart">
      <h2>{R('ジャンルべつの せいかいりつ', 'ジャンル別の正解率')}</h2>
      {total === 0 ? (
        <p className="gc-note">{R('もんだいを といたら、ここに ならぶよ。', '問題を解くと、ここに集計されます。')}</p>
      ) : (
        <>
          <p className="gc-lead">
            {recRow
              ? R('「' + recRow.label + '」が にがてかも。「おふろ」で れんしゅうしよう。', '「' + recRow.label + '」の誤答が多めです。「おふろ（復習）」で優先して出題します。')
              : R('いまのところ、にがてなジャンルは ないよ。', '現在、特に誤答の多いジャンルはありません。')}
          </p>
          <ul className="gc-list">
            {rows.map((r) => (
              <li key={r.genre} className={r.genre === rec ? 'rec' : ''}>
                <span className="gc-label"><Rich v={r.label} age={age} />{r.genre === rec && <b className="gc-rec">おすすめ</b>}</span>
                <span className="gc-bar" aria-hidden="true">
                  {r.n > 0 && <i style={{ width: Math.max(4, Math.round(r.rate * 100)) + '%', background: color(r) }} />}
                </span>
                <span className="gc-num">
                  {r.n ? Math.round(r.rate * 100) + '%' : '-'}
                  <small>{r.n ? r.right + '/' + r.n : S('まだ', '未回答')}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="gc-note">
            {R('はじめて えらんだときと、おふろの ○ × で けいさん。もんだいの かずが すくないうちは、めやすだよ。', '初回の選択と復習の正誤から算出。回答数が少ないうちは目安です。（おすすめは、各ジャンル' + CM.stats.MIN_N + '回以上の回答から表示）')}
          </p>
        </>
      )}
    </section>
  );
}
