import { useState } from 'react';
import CM from '../core/index.js';
import { useApp } from '../AppContext.js';

// 最初だけ：本人の名前 → いっしょに育てる動物 → 動物の名前
export default function Choose({ onDone }) {
  const { S, R } = useApp();
  const [player, setPlayer] = useState('');
  const [picked, setPicked] = useState(null);
  const [petName, setPetName] = useState('');
  const [edited, setEdited] = useState(false);   // 子どもが自分で書きはじめたら、動物ごとの名前で上書きしない

  const ready = !!(picked && petName.trim() && player.trim());

  function pick(a) {
    setPicked(a.id);
    if (!edited) setPetName(a.name);
  }

  function start() {
    if (!ready) return;
    CM.settings.save({ player: player.trim().slice(0, 10) });
    CM.pet.choose(picked, petName);
    onDone();
  }

  const a = picked && CM.config.animals.filter((x) => x.id === picked)[0];

  return (
    <section className="choose">
      <p className="eyebrow">{S('はじめまして', 'はじめに')}</p>

      <div className="name-box player-box">
        <label htmlFor="playername">{S('まずは、きみの なまえを おしえてね', 'まず、あなたの名前（ニックネーム可）を入力してください')}</label>
        <input id="playername" type="text" maxLength={10} autoComplete="off" value={player}
          placeholder={S('なまえ（10もじまで）', '名前（10文字まで）')} onChange={(e) => setPlayer(e.target.value)} />
        <small>{R('ニックネームでも いいよ。', '本名でなくても構いません。')}</small>
      </div>

      <h1>{R('どの子《こ》と いっしょに がんばる？', 'パートナーを選ぼう')}</h1>
      <p className="hero-sub">{R('えらんだ子《こ》に、ごはんをあげて育《そだ》てていくよ。あとからは かえられないから、ゆっくり えらんでね。', '選んだ動物に、ごはんを与えながら育てていきます。後から変更はできないので、じっくり選んでください。')}</p>

      <div className="animals">
        {CM.config.animals.map((x) => (
          <button key={x.id} className="animal" data-animal={x.id} aria-pressed={picked === x.id} onClick={() => pick(x)}>
            {x.image
              ? <img className="animal-img" src={x.image} alt="" />
              : <span className="animal-emoji" aria-hidden="true">{x.emoji}</span>}
            <span className="animal-kind">{x.kind}</span>
          </button>
        ))}
      </div>

      <div className="name-box">
        <label htmlFor="petname">{R('この子《こ》の なまえを つけてね', 'パートナーの名前をつけてください')}</label>
        <input id="petname" type="text" maxLength={8} autoComplete="off" value={petName}
          placeholder={S('なまえ（8もじまで）', '名前（8文字まで）')}
          onChange={(e) => { setPetName(e.target.value); setEdited(true); }}
          onKeyDown={(e) => { if (e.key === 'Enter') start(); }} />
        <small>{R('ほんとうの名前《なまえ》や、学校《がっこう》の名前《なまえ》は つけないでね。', '本名や学校名など、個人が特定される名前は避けてください。')}</small>
      </div>

      <p className="choose-say" aria-live="polite">{a ? S(a.kind + 'を えらんだよ。', a.kind + 'を選択しました。') : ' '}</p>
      <div className="actions"><button className="btn primary" id="adopt" disabled={!ready} onClick={start}>{R('この子《こ》と はじめる', 'この子と始める')}</button></div>
    </section>
  );
}
