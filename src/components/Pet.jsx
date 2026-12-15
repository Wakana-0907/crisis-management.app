import { useEffect, useState } from 'react';
import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { visibleSigns } from './parts.jsx';

const cfg = CM.config;
const MOOD_MARK = { happy: '✨', normal: '', weak: '💧', faint: '💤' };

// 相棒のセリフ（くだけた口調）
const SAY = {
  happy:  { junior: 'げんきいっぱい！ いつもありがとう。', senior: '絶好調だよ。いつもありがとな。' },
  normal: { junior: 'こんにちは！ きょうもいっしょにがんばろう。', senior: 'やあ。今日も一緒にやっていこう。' },
  hunger: { junior: 'おなかがすいたなあ…。ごはんがほしいよ。', senior: '腹ぺこで、ちょっと元気が出ないや。ごはんをもらえると助かる。' },
  clean:  { junior: 'ちょっとよごれちゃった。おふろに入《はい》りたいな。', senior: 'ちょっと汚れちゃった。おふろに入りたいところだな。' },
  faint:  { junior: 'ちからが出《で》ない…。ごはんをたべたら、元気《げんき》になるよ。', senior: '力が出ない…。ごはんを食べれば、すぐ回復するよ。' },
  noStock:{ junior: 'もんだいに正解《せいかい》すると、ごはんがもらえるよ。', senior: '問題に正解すると、ごはんを獲得できるよ。' },
  hello:  { junior: 'はじめまして！ これから、よろしくね。', senior: 'はじめまして。これから、よろしくな。' },
  noSign: { junior: 'まだ問題《もんだい》を解《と》いていないよ。まずは「もんだい」のタブで、あそんでみよう。', senior: 'まだ問題を解いてないよ。まず「問題」のタブで、場面に挑戦してみよう。' },
  eat:    { junior: 'もぐもぐ…おいしい！', senior: 'いただきます。…うまい！' },
  levelUp:{ junior: 'もぐもぐ…おいしい！ レベルアップしたよ！', senior: 'いただきます。…うまい！ レベルが上がったぞ。' },
  full:   { junior: 'おなかいっぱいだよ。ちょっとあとで、もらうね。', senior: 'もう満腹だよ。ちょっと後でもらうね。' },
};

function Gauge({ label, icon, value, cls }) {
  const low = value < cfg.pet.weakBelow ? ' low' : '';
  return (
    <div className="gauge-row">
      <span className="gauge-label">{icon} {label}</span>
      <div className={'gauge ' + cls + low} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <span style={{ width: value + '%' }} />
      </div>
    </div>
  );
}

function PetFace({ mood }) {
  const b = CM.buddy();
  const img = (b.images && b.images[mood]) || b.image || (cfg.pet.images && cfg.pet.images[mood]);
  return img
    ? <img className="buddy-img pet-img" src={img} alt="" />
    : <span className="pet-emoji" aria-hidden="true">{b.emoji}</span>;
}

// ごはんの画面（キャラを育てる）
export default function Pet({ initialSay }) {
  const { age, S, R, bump, startBath } = useApp();
  const [sayKey, setSayKey] = useState(initialSay);
  const [munch, setMunch] = useState(false);
  const [, setTick] = useState(0);

  // 時間がたつとゲージがへるので、ときどき見なおす
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 20000);
    return () => clearInterval(t);
  }, []);

  const p = CM.pet.get();
  const b = CM.buddy();
  const key = sayKey || (p.mood === 'faint' ? 'faint' : p.low ? p.low : p.stock === 0 && p.hunger < 70 ? 'noStock' : p.mood);
  const player = CM.settings.get().player;

  const found = CM.found.get();
  const visible = visibleSigns(age);
  const foundCount = visible.filter((id) => found[id]).length;

  function feed() {
    const r = CM.pet.feed();
    if (!r.ok) { setSayKey(r.reason === 'stock' ? 'noStock' : 'full'); return; }
    setSayKey(r.levelUp ? 'levelUp' : 'eat');
    setMunch(true);
    setTimeout(() => setMunch(false), 700);
    bump();
  }

  function bath() {
    // おふろは、問題を1つでも解いていれば入れる（ストップがかかっていなくてもよい）
    if (CM.review.bathSigns().length === 0) { setSayKey('noSign'); return; }
    startBath();
  }

  return (
    <>
      <section className={'pet' + (munch ? ' munch' : '')} data-mood={p.mood} aria-label={b.name + 'のようす'}>
        <div className="pet-face">
          <span className="pet-body"><PetFace mood={p.mood} /></span>
          {MOOD_MARK[p.mood] && <span className="pet-mark" aria-hidden="true">{MOOD_MARK[p.mood]}</span>}
        </div>
        <div className="pet-main">
          <p className="pet-name">{b.name} <span className="pet-lv">Lv.{p.level}</span>
            <span className="pet-next">{S('つぎのレベルまで ごはん' + p.toNext + 'こ', 'レベルアップまで あと' + p.toNext + '食')}</span>
          </p>
          <p className="pet-say">
            {player && (key === 'hello' || key === 'normal' || key === 'happy') ? player + '、' : ''}
            <Rich v={SAY[key]} age={age} />
          </p>
          <div className="gauges">
            <Gauge label={S('まんぷく', '満腹度')} icon="🍙" value={p.hunger} cls="hunger" />
            <Gauge label={S('きれい', '清潔度')} icon="🫧" value={p.clean} cls="clean" />
          </div>
          <div className="actions pet-actions">
            <button className="btn primary" id="feed" onClick={feed}>🍙 {S('ごはんをあげる', 'ごはんを与える')} <span className="stock">× {p.stock}</span></button>
            <button className="btn" id="bath" onClick={bath}>🛁 おふろ（復習テスト）</button>
          </div>
        </div>
      </section>
      <p className="hero-sub pet-sub">
        {R('見《み》つけたサイン', '発見した危険サイン')} <b>{foundCount} / {visible.length}</b>
        {'　'}<span className="pet-hint">{R('正解《せいかい》するとごはんがもらえるよ（「もんだい」のタブ）', '正解するとごはんを獲得できます（「問題」のタブ）')}</span>
      </p>
    </>
  );
}
