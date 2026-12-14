/* main.js — 起動 */
document.addEventListener('DOMContentLoaded', function () {
  document.title = CM.config.title;
  document.querySelector('.brand-name').textContent = CM.config.title;
  CM.ui.init(CM.settings.get());
});
