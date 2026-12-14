/* ------------------------------------------------------------
   config.js — 全ファイル共通の名前空間と設定（基盤担当が管理）
   ------------------------------------------------------------ */
window.CM = window.CM || {};

CM.config = {
  title: '危機管理ゲーム（仮）',

  // 相棒キャラ。image に 'assets/img/buddy.png' を入れると絵文字から差し替わる
  buddy: { name: 'ホー', emoji: '🦉', image: null },

  ages: { junior: '小中学生', senior: '高校生' },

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
    startHunger: 70, startClean: 70, startStock: 1,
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
