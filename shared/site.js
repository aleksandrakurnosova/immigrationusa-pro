// Общее поведение: контакты из конфига, мобильное меню, появление при скролле.
(function () {
  const cfg = window.KC_CONFIG || { instagram: {}, contacts: {} };
  const ig = (cfg.instagram && cfg.instagram.username) || '';

  const links = {
    telegram: cfg.contacts.telegram,
    whatsapp: cfg.contacts.whatsapp,
    email: cfg.contacts.email ? `mailto:${cfg.contacts.email}` : '',
    instagram: ig ? `https://www.instagram.com/${ig}/` : '',
  };

  document.querySelectorAll('[data-contact]').forEach((el) => {
    const href = links[el.dataset.contact];
    if (href) {
      el.href = href;
      if (!href.startsWith('mailto:')) {
        el.target = '_blank';
        el.rel = 'noopener';
      }
    } else {
      el.href = '#contact';
      el.dataset.pending = '';
    }
  });

  document.querySelectorAll('[data-contact-label]').forEach((el) => {
    const key = el.dataset.contactLabel;
    const value = key === 'instagram' ? (ig ? `@${ig}` : '') : cfg.contacts[key];
    if (value) el.textContent = value.replace(/^https?:\/\//, '');
  });

  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // Мобильное меню
  const toggle = document.querySelector('[data-nav-toggle]');
  const menu = document.querySelector('[data-nav-menu]');
  if (toggle && menu) {
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      document.documentElement.classList.toggle('nav-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && setOpen(false));
  }

  // Шапка после прокрутки
  const header = document.querySelector('[data-header]');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Появление элементов
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
  }
  document.documentElement.classList.add('js');
})();
