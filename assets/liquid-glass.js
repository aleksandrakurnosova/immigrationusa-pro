(function () {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const brands = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  if (brands.some((b) => /Chromium/.test(b.brand))) root.classList.add('lg-refract');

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

  const groups = [...document.querySelectorAll('[data-lg-tabs]')].map((nav) => ({
    nav,
    lens: nav.querySelector('.lg-lens'),
    links: [...nav.querySelectorAll('a[href^="#"]')],
    active: null,
    shown: undefined,
    hovered: false,
  }));

  function place(group, link, force) {
    const { lens } = group;
    if (!lens) return;
    if (link === group.shown && !force) return;
    const wasHidden = !group.shown;
    group.shown = link;
    if (!link) {
      lens.style.opacity = '0';
      group.links.forEach((a) => a.classList.remove('is-active'));
      return;
    }
    if (wasHidden) lens.style.transition = 'opacity 0.28s ease';
    lens.style.opacity = '1';
    lens.style.width = `${link.offsetWidth}px`;
    lens.style.height = `${link.offsetHeight}px`;
    lens.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
    group.links.forEach((a) => a.classList.toggle('is-active', a === link));
    if (wasHidden) {
      void lens.offsetWidth;
      lens.style.transition = '';
    }
  }

  groups.forEach((group) => {
    group.links.forEach((a) => {
      a.addEventListener('pointerenter', () => place(group, a));
      a.addEventListener('focus', () => place(group, a));
    });
    group.nav.addEventListener('pointerenter', (e) => {
      group.hovered = e.pointerType === 'mouse';
    });
    group.nav.addEventListener('pointerleave', () => {
      group.hovered = false;
      place(group, group.active);
    });
  });

  const ids = ['top', 'directions', 'about', 'approach', 'reels', 'contact'];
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
          if (!group.hovered) place(group, group.active);
        });
      },
      { threshold: [0, 0.15, 0.3, 0.5], rootMargin: '-20% 0px -35% 0px' }
    );
    sections.forEach((s) => io.observe(s));
  }

  window.addEventListener('resize', () => groups.forEach((g) => place(g, g.active, true)));
})();
