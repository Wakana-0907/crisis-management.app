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
};

CM.scenarios = {};   // id -> シナリオ
CM.signs = {};       // id -> 危ないサイン

CM.register = function (scenario) { CM.scenarios[scenario.id] = scenario; };
CM.registerSigns = function (signs) { Object.assign(CM.signs, signs); };

// AI担当の差し替え口（README参照）
CM.hooks = { makeReview: null };
