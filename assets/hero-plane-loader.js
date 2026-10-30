// Загрузчик стеклянного самолёта в hero.
// three.js и сцена подгружаются только после загрузки страницы, когда браузер
// простаивает, — первая отрисовка и LCP от них не зависят. Параллакс от курсора
// делается CSS-трансформацией холста (композитор, без перерисовки WebGL).
(function () {
  const canvas = document.querySelector('[data-hero-plane]');
  if (!canvas) return;

  // Стеклянный шейдер рассчитан на видеокарту. При программном рендеринге
  // (нет GPU или он в блок-листе) один кадр считается сотни миллисекунд и
  // подвешивает страницу — в этом случае сцену не запускаем.
  function hasGpu() {
    try {
      const probe = document.createElement('canvas');
      const opts = { failIfMajorPerformanceCaveat: true };
      const gl = probe.getContext('webgl2', opts) || probe.getContext('webgl', opts);
      if (!gl) return false;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
    } catch (_) {
      return false;
    }
  }

  function start() {
    const saveData = navigator.connection && navigator.connection.saveData;
    if (saveData || !hasGpu()) {
      canvas.remove();
      return;
    }
    import('/assets/hero-plane.js')
      .then((m) => m.start(canvas))
      .catch(() => canvas.remove());
  }

  // Запуск: после загрузки страницы и после того, как браузер отрисовал главный
  // контент (LCP), в свободное время — тяжёлая сцена не конкурирует с первым экраном.
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 300));
  const loaded = new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  });
  const painted = new Promise((resolve) => {
    setTimeout(resolve, 3000); // браузеры без LCP в PerformanceObserver
    try {
      new PerformanceObserver((list, observer) => {
        if (list.getEntries().length) {
          observer.disconnect();
          resolve();
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch (_) {
      resolve();
    }
  });
  Promise.all([loaded, painted]).then(() => idle(start, { timeout: 2500 }));

  // Параллакс от курсора: только мышь, не чаще одного раза за кадр
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let pending = null;
  const apply = () => {
    canvas.style.setProperty('--px', (pending.clientX / window.innerWidth - 0.5).toFixed(3));
    canvas.style.setProperty('--py', (pending.clientY / window.innerHeight - 0.5).toFixed(3));
    pending = null;
  };
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!pending) requestAnimationFrame(apply);
      pending = e;
    },
    { passive: true }
  );
})();
