import { useEffect, useState } from 'react';
import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';
import { visibleSigns } from './parts.jsx';
import SplinePet, { splineKeyFor } from './SplinePet.jsx';

const BATH_SHOW_MS = 4000; // おふろから帰ってきたとき、3D の「お風呂」を見せる長さ
let bathShownAt = 0;       // 同じおふろで、2回見せないため

const cfg = CM.config;
const MOOD_MARK = { happy: '✨', normal: '', weak: '💧', faint: '💤' };

// 相棒のセリフ（くだけた口調）
const SAY = {
  happy:  { junior: 'げんきいっぱい！ いつもありがとう。', senior: '元気いっぱいだよ。いつもありがとう。' },
  normal: { junior: 'こんにちは！ きょうもいっしょにがんばろう。', senior: 'こんにちは。今日も一緒にがんばろう。' },
  hunger: { junior: 'おなかがすいたなあ…。ごはんがほしいよ。', senior: 'おなかがすいたよ。ごはんがほしいな。' },
  clean:  { junior: 'ちょっとよごれちゃった。おふろに入《はい》りたいな。', senior: 'ちょっと汚れちゃった。おふろに入りたいな。' },
  faint:  { junior: 'ちからが出《で》ない…。ごはんをたべたら、元気《げんき》になるよ。', senior: '力が出ない…。ごはんを食べたら元気になるよ。' },
  noStock:{ junior: 'もんだいに正解《せいかい》すると、ごはんがもらえるよ。', senior: '問題に正解すると、ごはんがもらえるよ。' },
  hello:  { junior: 'はじめまして！ これから、よろしくね。', senior: 'はじめまして。これからよろしくね。' },
  noSign: { junior: 'まだ問題《もんだい》を解《と》いていないよ。まずは「もんだい」のタブで、あそんでみよう。', senior: 'まだ問題を解いてないよ。まずは「問題」のタブでやってみよう。' },
  eat:    { junior: 'もぐもぐ…おいしい！', senior: 'もぐもぐ…おいしい！' },
  levelUp:{ junior: 'もぐもぐ…おいしい！ レベルアップしたよ！', senior: 'もぐもぐ…おいしい！ レベルが上がったよ。' },
  full:   { junior: 'おなかいっぱいだよ。ちょっとあとで、もらうね。', senior: 'おなかいっぱいだよ。ちょっと後でもらうね。' },
  pat:    { junior: 'えへへ、くすぐったいよ〜！', senior: 'えへへ、くすぐったいな。' },
  bath:   { junior: 'ゴシゴシ…さっぱりした！', senior: 'ゴシゴシ…さっぱりしたよ！' },
};

function Gauge({ label, icon, value, cls }) {
  const low = value < cfg.pet.weakBelow ? ' low' : '';
  return (
    <div className="gauge-row">
      <span className="gauge-label">{icon} {label}</span>
      <b className="gauge-num">{value}</b>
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
//   上：名前・レベル・ゲージ ／ まんなか：草むらに大きくキャラ ／ 下：ボタン・見つけたサイン
export default function Pet({ initialSay }) {
  const { age, S, R, bump, startBath } = useApp();
  const [sayKey, setSayKey] = useState(initialSay);
  const [munch, setMunch] = useState(false);
  const [pat, setPat] = useState(0);
  const [, setTick] = useState(0);

  // おふろ（復習テスト）から帰ってきたばかりなら、少しのあいだ「お風呂」の動き
  const [bathing, setBathing] = useState(() => {
    const at = CM.pet.lastBathAt || 0;
    if (at && at !== bathShownAt && Date.now() - at < 60000) { bathShownAt = at; return true; }
    return false;
  });
  useEffect(() => {
    if (!bathing) return;
    const t = setTimeout(() => setBathing(false), BATH_SHOW_MS);
    return () => clearTimeout(t);
  }, [bathing]);

  // 時間がたつとゲージがへるので、ときどき見なおす
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 20000);
    return () => clearInterval(t);
  }, []);

  const p = CM.pet.get();
  const b = CM.buddy();
  const key = sayKey || (bathing ? 'bath' : p.mood === 'faint' ? 'faint' : p.low ? p.low : p.stock === 0 && p.hunger < 70 ? 'noStock' : p.mood);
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

  // なでる（キャラを押す）：ハートが出て、セリフが変わる
  function petIt() {
    setSayKey('pat');
    setPat((n) => n + 1);
  }

  const face = (
    <div className="pet-face">
      <span className="pet-body"><PetFace mood={p.mood} /></span>
      {MOOD_MARK[p.mood] && <span className="pet-mark" aria-hidden="true">{MOOD_MARK[p.mood]}</span>}
    </div>
  );

  return (
    <section className={'pet-room' + (munch ? ' munch' : '')} data-mood={p.mood} aria-label={b.name + 'のようす'}>
      {/* 上：名前・レベル・ゲージ */}
      <div className="pet-status">
        <p className="pet-name">{b.name} <span className="pet-lv">Lv.{p.level}</span>
          <span className="pet-next">{S('つぎのレベルまで ごはん' + p.toNext + 'こ', 'レベルアップまで あと' + p.toNext + '食')}</span>
        </p>
        <div className="gauges">
          <Gauge label={S('まんぷく', '満腹度')} icon="🍙" value={Math.round(p.hunger)} cls="hunger" />
          <Gauge label={S('きれい', '清潔度')} icon="🫧" value={Math.round(p.clean)} cls="clean" />
        </div>
      </div>

      {/* まんなか：草むらと、大きなキャラ */}
      <div className="pet-field">
        <PixelField />
        <p className="pet-say">
          {player && (key === 'hello' || key === 'normal' || key === 'happy') ? player + '、' : ''}
          <Rich v={SAY[key]} age={age} />
        </p>
        <button type="button" className="pet-char" onClick={petIt} aria-label={b.name + 'をなでる'}>
          {b.spline
            ? <SplinePet scene={b.spline} stateKey={splineKeyFor(p, bathing)} label={b.name} fallback={face} />
            : face}
          {pat > 0 && <span key={pat} className="pet-hearts" aria-hidden="true">💗<i>💗</i><i>💗</i></span>}
        </button>
        <p className="pet-pat-hint" aria-hidden="true">👆 {S('なでてみてね', 'なでてみてね')}</p>
      </div>

      {/* 下：ボタン */}
      <div className="pet-actions">
        <button className="btn primary feed" id="feed" onClick={feed}>🍙 {S('ごはんをあげる', 'ごはんを与える')} <span className="stock">× {p.stock}</span></button>
        <button className="btn bath" id="bath" onClick={bath}>🛁 おふろ（復習テスト）</button>
      </div>
      <p className="pet-found">
        <span>🔍 {R('見《み》つけたサイン', '発見した危険サイン')} <b>{foundCount} / {visible.length}</b></span>
        <span className="pet-hint">{R('正解《せいかい》すると ごはんがもらえるよ（「もんだい」のタブ）', '正解するとごはんを獲得できます（「問題」のタブ）')}</span>
      </p>
    </section>
  );
}

// 草むらの背景（ドット絵：空・雲・草・花）。友達が作った全体の背景とそろえた色
function PixelField() {
  const tufts = [24, 72, 120, 184, 232, 280];
  return (
    <svg className="pixel-field" viewBox="0 0 320 180" preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      <rect width="320" height="45" fill="#A9D3F8" />
      <rect y="45" width="320" height="45" fill="#BCDDFA" />
      <rect y="90" width="320" height="45" fill="#CFE6FB" />
      <g fill="#fff" fillOpacity=".95">
        <rect x="40" y="20" width="16" height="4" /><rect x="34" y="24" width="32" height="4" /><rect x="28" y="28" width="46" height="6" /><rect x="34" y="34" width="34" height="4" />
        <rect x="236" y="36" width="12" height="4" /><rect x="230" y="40" width="28" height="4" /><rect x="226" y="44" width="38" height="6" /><rect x="232" y="50" width="26" height="4" />
      </g>
      {/* 奥の丘 */}
      <rect y="116" width="320" height="64" fill="#9BDD78" />
      <rect x="0" y="108" width="72" height="8" fill="#9BDD78" /><rect x="196" y="104" width="96" height="12" fill="#9BDD78" />
      {/* 手前の草むら */}
      <rect y="132" width="320" height="16" fill="#7ACB5B" />
      <rect y="148" width="320" height="16" fill="#63B94A" />
      <rect y="164" width="320" height="16" fill="#4F9E3C" />
      <g fill="#7ACB5B">
        {tufts.map((x) => <g key={x}><rect x={x} y="124" width="4" height="8" /><rect x={x + 6} y="120" width="4" height="12" /><rect x={x + 12} y="126" width="4" height="6" /></g>)}
      </g>
      <g fill="#4F9E3C">
        <rect x="40" y="140" width="8" height="2" /><rect x="150" y="156" width="8" height="2" /><rect x="260" y="142" width="8" height="2" /><rect x="90" y="170" width="8" height="2" />
      </g>
      {/* 花 */}
      <g>
        <rect x="18" y="150" width="6" height="6" fill="#FFD54A" /><rect x="20" y="152" width="2" height="2" fill="#fff" />
        <rect x="292" y="138" width="6" height="6" fill="#FFC9D4" /><rect x="294" y="140" width="2" height="2" fill="#fff" />
        <rect x="64" y="166" width="6" height="6" fill="#fff" /><rect x="66" y="168" width="2" height="2" fill="#FFD54A" />
        <rect x="248" y="162" width="6" height="6" fill="#FFD54A" /><rect x="250" y="164" width="2" height="2" fill="#fff" />
      </g>
    </svg>
  );
}
