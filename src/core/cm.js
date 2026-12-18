/* ------------------------------------------------------------
   cm.js — 全ファイル共通の名前空間と設定（基盤担当が管理）
   ------------------------------------------------------------ */
const CM = {};

CM.config = {
  title: '危機管理ゲーム',

  // 相棒キャラ（動物をえらぶ前に使う、ふだんの姿）
  buddy: { name: 'ホー', emoji: '🦉', image: null },

  // えらべる動物。image に 'assets/img/cat.png' を入れると絵文字から差し替わる
  // 状態ごとに変えたいときは images: { happy, normal, weak, faint } も書ける
  animals: [
    { id: 'owl',     kind: 'ふくろう', name: 'ホー',   emoji: '🦉' },
    { id: 'cat',     kind: 'ねこ',     name: 'ミケ',   emoji: '🐱' },
    { id: 'dog',     kind: 'いぬ',     name: 'コロ',   emoji: '🐶' },
    { id: 'rabbit',  kind: 'うさぎ',   name: 'ミミ',   emoji: '🐰' },
    { id: 'bear',    kind: 'くま',     name: 'モコ',   emoji: '🐻' },
    { id: 'penguin', kind: 'ぺんぎん', name: 'ペン',   emoji: '🐧' },
    { id: 'fox',     kind: 'きつね',   name: 'コン',   emoji: '🦊' },
    // spline に Spline の「Code Export → React」で出た URL を入れると、3D で動く
    // （Spline 側のキー：0 通常 / 1 空腹 / 2 汚れてる / 3 お風呂）
    { id: 'panda',   kind: 'ぱんだ',   name: 'タオ',   emoji: '🐼', spline: 'https://prod.spline.design/AwusvlQJbXnYwN3g/scene.splinecode' },
  ],

  ages: { junior: '小学生', senior: '中高生' },

  defaultTimeLimit: 10,   // 秒。場面ごとに timeLimit で上書きできる
  stopDelayMs: 4000,      // 「危ない展開」を見せてから「ストップ！」が出るまで
  storagePrefix: 'cm.',

  // 育てるキャラ（相棒）の設定。数字を変えると育ち方が変わる
  pet: {
    hungerPerHour: 3,     // 1時間でへる「まんぷく」（0〜100）
    cleanPerHour: 2,      // 1時間でへる「きれい」（0〜100）
    mealGain: 25,         // ごはん1つで増える「まんぷく」
    bathMin: 20,          // おふろ（復習）で、全部まちがえても増える「きれい」
    maxStock: 12,         // もてるごはんの数
    startHunger: 80, startClean: 80, startStock: 1,
    mealsPerLevel: 5,     // ごはんを何個たべるとレベルアップか
    weakBelow: 30,        // どちらかがこれ未満だと「元気をなくす」
    happyAbove: 70,       // 両方がこれ以上だと「げんき」
    // 状態ごとの画像（assets/img/ に置いてパスを書く。null なら絵文字）
    images: { happy: null, normal: null, weak: null, faint: null },
  },
};

CM.scenarios = {};   // id -> シナリオ
CM.signs = {};       // id -> 危ないサイン

CM.register = function (scenario) { CM.scenarios[scenario.id] = scenario; };
CM.registerSigns = function (signs) { Object.assign(CM.signs, signs); };

// AI担当の差し替え口（README参照）
CM.hooks = { makeReview: null };


export default CM;
// 開発用：ブラウザのコンソールから CM.pet.fastForward(24) などを試せる
if (typeof window !== 'undefined') window.CM = CM;
