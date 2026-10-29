// Liquid Glass: блик за курсором, «перетекающая» линза в навигации,
// подсветка активной секции и преломление фона там, где браузер это умеет.
(function () {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // backdrop-filter с SVG-фильтром поддерживают браузеры на Chromium
  const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  if (brands.some((b) => /Chromium/.test(b.brand))) root.classList.add('lg-refract');

  // ─── Блик, который следует за курсором (не чаще одного раза за кадр) ───
  if (!reduce && window.matchMedia('(hover: hover)').matches) {
    let current = null;
    let pending = null;
    const update = () => {
      const e = pending;
      pending = null;
      const el = e.target.closest ? e.target.closest('.lg') : null;
      if (current && current !== el) current.classList.remove('is-lit');
      current = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      el.classList.add('is-lit');
    };
    document.addEventListener(
      'pointermove',
      (e) => {
        if (!pending) requestAnimationFrame(update);
        pending = e;
      },
      { passive: true }
    );
  }

  // ─── Линза в навигации ───
  const groups = [...document.querySelectorAll('[data-lg-tabs]')].map((nav) => ({
    nav,
    lens: nav.querySelector('.lg-lens'),
    links: [...nav.querySelectorAll('a[href^="#"]')],
    active: null,
  }));

  function place(group, link) {
    const { lens } = group;
    if (!lens) return;
    if (!link) {
      lens.style.opacity = '0';
      group.links.forEach((a) => a.classList.remove('is-active'));
      return;
    }
    const prev = lens.dataset.x ? Number(lens.dataset.x) : link.offsetLeft;
    const x = link.offsetLeft;
    lens.dataset.x = String(x);
    lens.style.opacity = '1';
    lens.style.width = `${link.offsetWidth}px`;
    lens.style.height = `${link.offsetHeight}px`;
    lens.style.transform = `translate(${x}px, ${link.offsetTop}px)`;
    // «жидкое» растяжение на время перехода
    if (!reduce && Math.abs(x - prev) > 4) {
      lens.classList.remove('is-moving');
      void lens.offsetWidth;
      lens.classList.add('is-moving');
    }
    group.links.forEach((a) => a.classList.toggle('is-active', a === link));
  }

  groups.forEach((group) => {
    group.links.forEach((a) => {
      a.addEventListener('pointerenter', () => place(group, a));
      a.addEventListener('focus', () => place(group, a));
    });
    group.nav.addEventListener('pointerleave', () => place(group, group.active));
    group.lens && group.lens.addEventListener('animationend', () => group.lens.classList.remove('is-moving'));
  });

  // ─── Активная секция ───
  const ids = ['approach', 'directions', 'about', 'reels'];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const visible = new Map();
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
        const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
        const id = best && best[1] > 0 ? best[0] : null;
        groups.forEach((group) => {
          group.active = id ? group.links.find((a) => a.getAttribute('href') === `#${id}`) : null;
          if (!group.nav.matches(':hover')) place(group, group.active);
        });
      },
      { threshold: [0, 0.15, 0.3, 0.5], rootMargin: '-20% 0px -35% 0px' }
    );
    sections.forEach((s) => io.observe(s));
  }

  window.addEventListener('resize', () => groups.forEach((g) => place(g, g.active)));
})();
