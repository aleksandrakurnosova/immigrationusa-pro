(function () {
  const cfg = window.KC_CONFIG || { instagram: {}, contacts: {} };
  const ig = (cfg.instagram && cfg.instagram.username) || '';
  const tg = (cfg.contacts.telegram || '').replace(/^@/, '');
  const email = cfg.contacts.email || '';
  const wa = String(cfg.contacts.whatsapp || '').replace(/\D/g, '');
  const fb = String(cfg.contacts.facebook || '').trim().replace(/^@/, '');

  const links = {
    telegram: tg ? `https://t.me/${tg}` : '',
    email: email ? `mailto:${email}` : '',
    instagram: ig ? `https://www.instagram.com/${ig}/` : '',
    whatsapp: wa ? `https://wa.me/${wa}` : '',
    facebook: !fb ? '' : /^https?:\/\//.test(fb) ? fb : `https://www.facebook.com/${fb}`,
    registration: cfg.registrationUrl || '',
  };
  const labels = {
    telegram: tg ? `@${tg}` : '',
    instagram: ig ? `@${ig}` : '',
    whatsapp: wa ? `+${wa}` : '',
    facebook: fb && !/^https?:\/\//.test(fb) ? fb : '',
    email,
  };

  document.querySelectorAll('[data-contact]').forEach((el) => {
    const href = links[el.dataset.contact];
    if (href) {
      el.href = href;
      if (!href.startsWith('mailto:')) {
        el.target = '_blank';
        el.rel = 'noopener';
      }
    } else if (el.dataset.contact === 'registration') {
      el.hidden = true;
    } else {
      el.href = '#contact';
      el.dataset.pending = '';
    }
  });

  document.querySelectorAll('[data-contact-label]').forEach((el) => {
    const value = labels[el.dataset.contactLabel];
    if (value) el.textContent = value;
  });

  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  const toggle = document.querySelector('[data-nav-toggle]');
  const menu = document.querySelector('[data-nav-menu]');
  if (toggle && menu) {
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      document.documentElement.classList.toggle('nav-open', open);
    };
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    toggle.addEventListener('click', () => setOpen(!isOpen()));
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !isOpen()) return;
      setOpen(false);
      toggle.focus();
    });
    document.addEventListener('click', (e) => {
      if (isOpen() && !menu.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });
  }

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
