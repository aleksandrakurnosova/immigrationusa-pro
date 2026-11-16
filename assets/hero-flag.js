(function () {
  const video = document.querySelector("[data-hero-flag]");
  if (!video) return;

  // Save-Data и «уменьшить движение» — остаётся только постер, ролик не грузим
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const saveData = navigator.connection && navigator.connection.saveData;
  let started = false;
  let visible = true;

  video.muted = true;

  function sync() {
    if (!started) return;
    if (saveData || reduce.matches || !visible || document.hidden) {
      video.pause();
      return;
    }
    if (!video.src) {
      video.src = video.dataset.src;
      video.load();
    }
    // iOS в режиме энергосбережения запрещает автозапуск — тогда виден постер
    const p = video.play();
    if (p) p.catch(() => {});
  }

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(video);
  document.addEventListener("visibilitychange", sync);
  if (reduce.addEventListener) reduce.addEventListener("change", sync);

  // ролик не конкурирует с критичными ресурсами: старт после load
  function start() {
    started = true;
    sync();
  }
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
