// Галерея Reels: загружает публикации с /api/reels и рендерит их в [data-reels].
// Разметка карточек общая, внешний вид задаёт CSS каждой концепции.
//
// <section data-reels data-reels-limit="10" data-reels-preview>
//   <ul data-reels-track></ul>
//   <div data-reels-empty hidden>…</div>
//   <button data-reels-prev> / <button data-reels-next>
//   <span data-reels-progress></span>   (необязательно)
//   <span data-reels-count></span>      (необязательно)
// </section>
(function () {
  const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });

  function excerpt(text, max) {
    const clean = text.replace(/\s+/g, ' ').replace(/#[\p{L}\d_]+/gu, '').trim();
    if (clean.length <= max) return clean;
    return clean.slice(0, max).replace(/\s+\S*$/, '') + '…';
  }

  function card(item, index) {
    const li = document.createElement('li');
    li.className = 'reel';
    const caption = excerpt(item.caption || '', 110);
    const date = item.timestamp ? dateFmt.format(new Date(item.timestamp)) : '';

    const a = document.createElement('a');
    a.className = 'reel__link';
    a.href = item.permalink;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', `Открыть Reels в Instagram${caption ? ': ' + caption : ''}`);

    const media = document.createElement('div');
    media.className = 'reel__media';
    const img = document.createElement('img');
    img.src = item.thumbnail;
    img.alt = caption || 'Обложка Reels';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    media.append(img);
    media.insertAdjacentHTML(
      'beforeend',
      '<span class="reel__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></span>'
    );
    if (item.video) media.dataset.video = item.video;

    const meta = document.createElement('div');
    meta.className = 'reel__meta';
    meta.innerHTML =
      `<span class="reel__index">${String(index + 1).padStart(2, '0')}</span>` +
      (date ? `<time class="reel__date" datetime="${item.timestamp}">${date}</time>` : '');
    const p = document.createElement('p');
    p.className = 'reel__caption';
    p.textContent = caption;

    a.append(media, meta);
    if (caption) a.append(p);
    li.append(a);
    return li;
  }

  // Беззвучное превью при наведении (только мышь, только если видео доступно)
  function attachPreview(track) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    track.addEventListener('pointerover', (e) => {
      const media = e.target.closest('.reel__media[data-video]');
      if (!media || media.querySelector('video')) return;
      const v = document.createElement('video');
      v.src = media.dataset.video;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = 'none';
      media.append(v);
      v.play().then(() => media.classList.add('is-playing')).catch(() => v.remove());
      media.closest('.reel').addEventListener(
        'pointerleave',
        () => {
          media.classList.remove('is-playing');
          v.remove();
        },
        { once: true }
      );
    });
  }

  function wireControls(root, track) {
    const prev = root.querySelector('[data-reels-prev]');
    const next = root.querySelector('[data-reels-next]');
    const progress = root.querySelector('[data-reels-progress]');
    const step = () => {
      const first = track.querySelector('.reel');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return first ? (first.getBoundingClientRect().width + gap) * 2 : track.clientWidth * 0.8;
    };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max - 2;
      if (progress) {
        const ratio = max > 0 ? track.scrollLeft / max : 1;
        const visible = track.scrollWidth ? track.clientWidth / track.scrollWidth : 1;
        progress.style.setProperty('--size', String(Math.max(visible, 0.12)));
        progress.style.setProperty('--pos', String(ratio));
      }
    };
    prev && prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next && next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  // Лента Elfsight Instagram Feed: виджет сам рисует карусель Reels и открывает
  // видео во всплывающем окне на сайте. Наши скелетоны видны, пока он не отрисуется.
  const ELFSIGHT_SRC = 'https://elfsightcdn.com/platform.js';
  function initElfsight(root, id) {
    const box = root.querySelector('[data-reels-elfsight]');
    const track = root.querySelector('[data-reels-track]');
    if (!box) return false;
    // навигацию карусели даёт сам виджет — наши стрелки скрываются через CSS
    root.dataset.provider = 'elfsight';
    root.dataset.state = 'loading';
    box.hidden = false;
    const app = document.createElement('div');
    // без data-elfsight-app-lazy: блок и так загружается лениво (см. IntersectionObserver ниже),
    // а контейнер до отрисовки нулевой высоты и стоит под скелетонами вне экрана
    app.className = `elfsight-app-${id}`;
    box.append(app);

    let timer = 0;
    const ready = () => {
      clearTimeout(timer);
      root.dataset.state = 'elfsight';
      if (track) track.innerHTML = '';
    };
    // виджет не отрисовался (блокировщик, неверный ID, лимит плана) — наше пустое состояние
    const fail = () => {
      mo.disconnect();
      clearTimeout(timer);
      box.hidden = true;
      if (track) track.innerHTML = '';
      root.dataset.state = 'empty';
      const empty = root.querySelector('[data-reels-empty]');
      if (empty) empty.hidden = false;
    };
    // виджет отрисовался — убираем скелетоны
    const mo = new MutationObserver(() => {
      if (app.offsetHeight > 80) {
        mo.disconnect();
        ready();
      }
    });
    mo.observe(app, { childList: true, subtree: true });
    timer = setTimeout(fail, 15000);

    if (!document.querySelector(`script[src="${ELFSIGHT_SRC}"]`)) {
      const s = document.createElement('script');
      s.src = ELFSIGHT_SRC;
      s.async = true;
      s.onerror = fail;
      document.head.append(s);
    }
    return true;
  }

  async function init(root) {
    const elfsightId = window.KC_CONFIG && window.KC_CONFIG.elfsightReelsId;
    if (elfsightId && initElfsight(root, elfsightId)) return;

    const track = root.querySelector('[data-reels-track]');
    const empty = root.querySelector('[data-reels-empty]');
    const limit = Number(root.dataset.reelsLimit) || 12;
    root.dataset.state = 'loading';

    let data = { connected: false, items: [] };
    try {
      const res = await fetch(`/api/reels?limit=${limit}`, { headers: { Accept: 'application/json' } });
      if (res.ok) data = await res.json();
    } catch (_) {
      /* статический хостинг без API — покажем пустое состояние */
    }

    root.querySelectorAll('[data-reels-count]').forEach((el) => {
      el.textContent = data.items.length ? String(data.items.length).padStart(2, '0') : '—';
    });

    if (!data.items || !data.items.length) {
      root.dataset.state = 'empty';
      track.innerHTML = '';
      if (empty) empty.hidden = false;
      root.querySelectorAll('[data-reels-prev],[data-reels-next]').forEach((b) => (b.disabled = true));
      return;
    }

    track.innerHTML = '';
    data.items.forEach((item, i) => track.append(card(item, i)));
    if (empty) empty.hidden = true;
    root.dataset.state = 'ready';
    if (root.hasAttribute('data-reels-preview')) attachPreview(track);
    wireControls(root, track);
  }

  // Загружаем, только когда секция приближается к экрану
  const roots = document.querySelectorAll('[data-reels]');
  if (!('IntersectionObserver' in window)) {
    roots.forEach(init);
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        init(entry.target);
      });
    },
    { rootMargin: '600px 0px' }
  );
  roots.forEach((r) => io.observe(r));
})();
