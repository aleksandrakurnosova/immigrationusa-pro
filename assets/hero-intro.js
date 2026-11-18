(() => {
  const html = document.documentElement;
  const hero = document.querySelector('.hero');
  if (!hero || !html.classList.contains('hero-intro')) return;
  const title = hero.querySelector('.hero__title-main');

  const LINE_AT = 0.12, LINE_STEP = 0.085, LINE_DUR = 1.15;
  const FONT_WAIT = 900;
  const SPACE = /([ \t\n\r\f]+)/;

  function fontsReady() {
    const fonts = document.fonts;
    if (!fonts || !title) return Promise.resolve();
    const cs = getComputedStyle(title);
    const spec = `${cs.fontStyle} ${cs.fontWeight} 1em ${cs.fontFamily}`;
    const text = title.textContent.trim();
    try {
      if (fonts.check(spec, text)) return Promise.resolve();
    } catch (e) {}
    const timeout = new Promise((r) => setTimeout(r, FONT_WAIT));
    return Promise.race([fonts.load(spec, text).catch(() => {}), timeout]);
  }

  function wrapWords(el) {
    const nodes = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const words = [];
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const part of node.data.split(SPACE)) {
        if (!part) continue;
        if (SPACE.test(part)) {
          frag.append(' ');
          continue;
        }
        const w = document.createElement('span');
        w.textContent = part;
        words.push(w);
        frag.append(w);
      }
      node.replaceWith(frag);
    }
    return words;
  }

  function groupLines(words) {
    const lines = [];
    for (const w of words) {
      const r = w.getBoundingClientRect();
      const last = lines[lines.length - 1];
      if (!last || r.top - last.top > r.height / 2) lines.push({ top: r.top, words: [w] });
      else last.words.push(w);
    }
    return lines.map((l) => l.words);
  }

  function ancestors(node, root) {
    const chain = [];
    for (let p = node.parentNode; p && p !== root; p = p.parentNode) chain.unshift(p);
    return chain;
  }

  function buildLine(words, root, index, elapsed) {
    const mask = document.createElement('span');
    mask.className = 'ht-line';
    const inner = document.createElement('span');
    inner.className = 'ht-line__in';
    inner.style.setProperty('--d', (LINE_AT + index * LINE_STEP - elapsed).toFixed(3) + 's');
    mask.append(inner);

    let open = [];
    words.forEach((w, i) => {
      const chain = ancestors(w, root);
      let k = 0;
      while (k < open.length && k < chain.length && open[k].orig === chain[k]) k++;
      open = open.slice(0, k);
      if (i > 0) (open.length ? open[open.length - 1].clone : inner).append(' ');
      for (let j = k; j < chain.length; j++) {
        const clone = chain[j].cloneNode(false);
        (open.length ? open[open.length - 1].clone : inner).append(clone);
        open.push({ orig: chain[j], clone });
      }
      (open.length ? open[open.length - 1].clone : inner).append(w.textContent);
    });
    return mask;
  }

  function split(original, elapsed) {
    title.innerHTML = original;
    const lines = groupLines(wrapWords(title));
    if (!lines.length) {
      title.innerHTML = original;
      return 0;
    }
    title.replaceChildren(...lines.map((ws, i) => buildLine(ws, title, i, elapsed)));
    title.classList.add('ht-split');
    return LINE_AT + (lines.length - 1) * LINE_STEP + LINE_DUR;
  }

  function start() {
    const original = title ? title.innerHTML : '';
    let duration = 0;
    try {
      if (title) duration = split(original, 0);
    } catch (e) {
      title.innerHTML = original;
    }

    hero.classList.add('is-in');
    document.dispatchEvent(new CustomEvent('hero:start'));
    if (!duration) return;

    const t0 = performance.now();
    const elapsed = () => (performance.now() - t0) / 1000;
    let width = title.clientWidth;
    let timer = 0;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      ro.disconnect();
      if (document.fonts) document.fonts.removeEventListener('loadingdone', resplit);
      title.classList.remove('ht-split');
      title.innerHTML = original;
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(finish, Math.max(0, duration - elapsed() + 0.1) * 1000);
    };
    function resplit() {
      if (done) return;
      title.classList.remove('ht-split');
      try {
        duration = split(original, elapsed());
      } catch (e) {
        duration = 0;
      }
      if (!duration) finish();
      else schedule();
    }

    const ro = new ResizeObserver(() => {
      if (title.clientWidth === width) return;
      width = title.clientWidth;
      resplit();
    });
    ro.observe(title);
    if (document.fonts) document.fonts.addEventListener('loadingdone', resplit);
    schedule();
  }

  fontsReady().then(() => requestAnimationFrame(start));
})();
