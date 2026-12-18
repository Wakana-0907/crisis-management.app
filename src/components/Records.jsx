import CM from '../core/index.js';
import { useApp } from '../AppContext.js';
import { SignChip } from './parts.jsx';
import { plain } from './Rich.jsx';
import GenreChart from './GenreChart.jsx';

// きろく（データ担当が広げる場所）
export default function Records() {
  const { S, R, bump } = useApp();
  const rec = CM.records.list();
  const dec = rec.filter((r) => r.type === 'decision');
  const rv = rec.filter((r) => r.type === 'review');
  const clears = rec.filter((r) => r.type === 'finish').length;
  const timed = dec.filter((r) => r.timedOut).length;
  const answered = dec.filter((r) => !r.timedOut);
  const avg = answered.length
    ? (answered.reduce((a, r) => a + r.ms, 0) / answered.length / 1000).toFixed(1) + ' 秒'
    : '-';

  function save() {
    const blob = new Blob([JSON.stringify({ records: rec, found: CM.found.get() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cm-records.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function wipe() {
    if (confirm(plain(S('きろくと図鑑を、すべて消します。よろしいですか？', '記録と図鑑のデータをすべて消去します。よろしいですか？')))) {
      CM.records.clear();
      CM.found.clear();
      CM.wrong.clear();
      bump();
    }
  }

  return (
    <section className="records">
      <h1>{S('きろく', '記録')}</h1>
      <p className="hero-sub">{R('この端末《たんまつ》のブラウザの中《なか》にだけ保存《ほぞん》されています。名前《なまえ》などは保存《ほぞん》していません。', 'この端末のブラウザ内にのみ保存されます。氏名などの個人情報は保存していません。')}</p>
      <div className="stats">
        <div><b>{clears}</b><span>{R('クリアした回数《かいすう》', 'クリア回数')}</span></div>
        <div><b>{avg}</b><span>{R('選《えら》ぶまでの平均《へいきん》', '決断までの平均時間')}</span></div>
        <div><b>{timed}</b><span>時間切れ</span></div>
        <div><b>{dec.filter((r) => r.danger).length}</b><span>{R('ひっかかった回数《かいすう》', '危険な選択の回数')}</span></div>
      </div>
      <GenreChart />
      <table>
        <thead><tr>
          <th>{R('サイン', '危険サイン')}</th>
          <th>{R('ひっかかった', '引っかかった回数')}</th>
          <th>{R('復習《ふくしゅう》で正解《せいかい》', '復習の正解数')}</th>
        </tr></thead>
        <tbody>
          {Object.keys(CM.signs).map((id) => {
            const missed = dec.filter((r) => r.danger && r.sign === id).length;
            const asked = rv.filter((r) => r.sign === id);
            const right = asked.filter((r) => r.correct).length;
            return <tr key={id}><td><SignChip id={id} /></td><td>{missed}</td><td>{right} / {asked.length}</td></tr>;
          })}
        </tbody>
      </table>
      <div className="actions">
        <button className="btn" id="export" onClick={save}>{R('きろくを保存《ほぞん》', '記録を保存する')}</button>
        <button className="btn ghost" id="wipe" onClick={wipe}>{R('きろくを消《け》す', '記録を消去する')}</button>
      </div>
    </section>
  );
}
