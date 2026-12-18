import { useEffect, useLayoutEffect, useMemo, useReducer, useState } from 'react';
import CM from './core/index.js';
import { AppContext } from './AppContext.js';
import { Rich } from './components/Rich.jsx';
import Choose from './components/Choose.jsx';
import Pet from './components/Pet.jsx';
import Quest from './components/Quest.jsx';
import Zukan from './components/Zukan.jsx';
import Records from './components/Records.jsx';
import Play from './components/Play.jsx';
import Review from './components/Review.jsx';

const TABS = [
  { id: 'pet', icon: '🍙' },
  { id: 'quest', icon: '🎮' },
  { id: 'zukan', icon: '📖' },
  { id: 'records', icon: '📊' },
];
// 下のタブの名前（年齢で出し分け）
const TAB_NAMES = { junior: ['ごはん', 'もんだい', '図鑑', 'きろく'], senior: ['ごはん', '問題', '図鑑', '記録'] };

export default function App() {
  const [settings, setSettings] = useState(() => CM.settings.get());
  const age = settings.age;
  const [, bump] = useReducer((x) => x + 1, 0);
  const [tab, setTab] = useState('pet');            // いま光らせているタブ
  const [mode, setMode] = useState({ type: 'tab' });  // tab / play / review / loading
  const [cat, setCat] = useState('');
  const [sayOnce, setSayOnce] = useState(undefined);

  const S = (junior, senior) => (age === 'senior' ? senior : junior);
  const R = (junior, senior) => <Rich v={S(junior, senior)} age={age} />;

  // 画面移動（遊んでいるときも、ここへ戻れる）
  const go = (name) => {
    setSayOnce(undefined);
    setMode({ type: 'tab' });
    setTab(name === 'home' ? 'pet' : name);
    window.scrollTo(0, 0);
  };

  const startScenario = (id) => {
    setTab('quest');
    setMode({ type: 'play', run: CM.engine.start(CM.scenarios[id], age), n: Date.now() });
  };

  const openReview = (rv) => {
    if (!rv.qs.length) { go(rv.source === 'bath' ? 'pet' : 'quest'); return; }
    setMode({ type: 'review', rv });
  };
  const makeRv = (source, qs, scenarioId) => ({ age, scenarioId, source, qs, i: 0, correct: 0, earned: 0, results: [] });

  // クリアしたあとの復習
  const startReview = async (run) => {
    setTab('quest'); setMode({ type: 'loading' });
    openReview(makeRv('ending', await CM.review.make(run), run.scenario.id));
  };
  // もんだいのタブの「まちがえた問題」から
  const startMistakes = () => {
    setTab('quest');
    openReview(makeRv('mistake', CM.review.makeMistakes(age), null));
  };
  // ごはんの画面の「おふろ」から
  const startBath = async () => {
    setTab('quest'); setMode({ type: 'loading' });
    openReview(makeRv('bath', await CM.review.makeBath(age), null));
  };

  const setAge = (a) => { CM.settings.save({ age: a }); setSettings(CM.settings.get()); go(tab); };
  const setSlow = (v) => { CM.settings.save({ slow: v }); setSettings(CM.settings.get()); };

  useEffect(() => { document.title = CM.config.title; }, []);
  // 年齢で、色や字の雰囲気を切りかえる（styles/style.css の末尾を見てね）
  useLayoutEffect(() => { document.documentElement.dataset.age = age; }, [age]);

  const ctx = useMemo(
    () => ({ age, S, R, go, bump, cat, setCat, startScenario, startMistakes, startBath }),
    [age, cat, tab] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const hasPet = !!CM.pet.get().animal;
  let screen;
  if (mode.type === 'play') screen = <Play key={mode.n} run={mode.run} onReview={startReview} onAgain={startScenario} />;
  else if (mode.type === 'review') screen = <Review rv={mode.rv} onAgain={startScenario} />;
  else if (mode.type === 'loading') screen = <section className="review"><p className="loading">{R('問題《もんだい》を作《つく》っているよ…', '問題を作成しています…')}</p></section>;
  else if (tab === 'pet') {
    screen = hasPet
      ? <Pet key={sayOnce} initialSay={sayOnce} />
      : <Choose onDone={() => { setSayOnce('hello'); bump(); }} />;
  } else if (tab === 'quest') screen = <Quest />;
  else if (tab === 'zukan') screen = <Zukan />;
  else screen = <Records />;

  return (
    <AppContext.Provider value={ctx}>
      <header className="top">
        <button className="brand" onClick={() => go('pet')} aria-label="ごはんの画面へ">
          <span className="brand-mark" aria-hidden="true">{CM.buddy().emoji}</span>
          <span className="brand-name">{CM.config.title}</span>
        </button>
        <div className="ctrl">
          <div className="seg" role="group" aria-label="年齢">
            {['junior', 'senior'].map((a) => (
              <button key={a} data-age={a} aria-pressed={age === a} onClick={() => setAge(a)}>{CM.config.ages[a]}</button>
            ))}
          </div>
          <label className="slow"><input type="checkbox" id="slow" checked={!!settings.slow} onChange={(e) => setSlow(e.target.checked)} /> 制限時間なし</label>
        </div>
      </header>

      <main id="screen" className="screen" aria-live="polite">{screen}</main>

      <nav className="tabbar" aria-label="メニュー">
        {TABS.map((t, i) => (
          <button key={t.id} data-go={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <span className="tab-icon" aria-hidden="true">{t.icon}</span>
            <span className="tab-name">{TAB_NAMES[age][i]}</span>
          </button>
        ))}
      </nav>
    </AppContext.Provider>
  );
}
