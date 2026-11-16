// Чек-лист в блоке «Подход»: галочки прорисовываются по очереди, в бесконечном цикле.
// Старт — при первом появлении на экране; вне экрана анимация ставится на паузу.
(() => {
  const sheet = document.querySelector('[data-checklist]');
  if (!sheet || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  sheet.classList.add('is-pending');
  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && sheet.classList.contains('is-pending')) {
        sheet.classList.replace('is-pending', 'is-play');
      }
      if (!sheet.classList.contains('is-pending')) {
        sheet.classList.toggle('is-paused', !visible);
      }
    },
    { threshold: 0.5 }
  );
  io.observe(sheet);
})();
