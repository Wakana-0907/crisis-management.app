import CM from './cm.js';
/* ------------------------------------------------------------
   text.js — 文章まわりの道具
   ・pick  : 年齢で文章を出し分ける  "文" または { junior: "文", senior: "文" }
   ・html  : 安全に表示用へ変換。 漢字《かんじ》 と書くとふりがなになる
   ------------------------------------------------------------ */
(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pick(value, age) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (age in value) return value[age];
      return value.senior != null ? value.senior : (value.junior != null ? value.junior : '');
    }
    return value == null ? '' : value;
  }

  function html(value, age) {
    const text = esc(pick(value, age));
    return text
      .replace(/([一-鿿々〆ヶ]+)《([^》]+)》/g, '<ruby>$1<rt>$2</rt></ruby>')
      .replace(/\n/g, '<br>');
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  CM.text = { esc, pick, html, shuffle };
})();
