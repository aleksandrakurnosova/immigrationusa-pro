// Hero: последовательное появление карточки .hero__person (по мотивам Ellis).
// Имя (<b>) — слова выезжают из маски; остальной текст — слова поднимаются
// построчно, под каждой строкой прорисовывается линия. Строки берутся из
// фактической раскладки, поэтому текст из CMS может быть любой длины,
// а линии пересчитываются при ресайзе. По окончании разметка текста
// возвращается к исходной — для скринридеров и копирования ничего не меняется.
(() => {
  const root = document.querySelector('.hero__person');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Секунды от загрузки; карточка стартует в CSS с задержкой 0.15s.
  const NAME_AT = 0.25, NAME_STEP = 0.055, NAME_DUR = 0.55;
  const LINES_AT = 0.35, LINE_STEP = 0.08, LINE_DUR = 0.5;
  const DRAW_LAG = 0.4, DRAW_DUR = 0.5;

  const original = root.innerHTML;
  const WORD = /[^ \t\n\r\f]+/g; // &nbsp; не разрывает слово
  const isName = (el) => el.tagName === 'B' || el.tagName === 'STRONG';
  const layer = document.createElement('span');
  layer.className = 'hp-lines';
  layer.setAttribute('aria-hidden', 'true');
  const textEls = () =>
    [...root.children].filter((el) => !isName(el) && el !== layer);

  // Строки текста: объединяем прямоугольники слов с общей средней линией.
  // На время замера сдвиги слов отключаются (!important перекрывает
  // анимацию, не перезапуская её; кадр между add и remove не рисуется).
  function measureLines() {
    root.classList.add('hp-measure');
    const base = root.getBoundingClientRect();
    const range = document.createRange();
    const lines = [];
    for (const el of textEls()) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        for (const m of node.data.matchAll(WORD)) {
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          for (const r of range.getClientRects()) {
            if (!r.width) continue;
            const mid = (r.top + r.bottom) / 2;
            const line = lines.find((l) => Math.abs(l.mid - mid) < r.height / 2);
            if (!line) {
              lines.push({ mid, left: r.left, right: r.right, bottom: r.bottom });
            } else {
              line.left = Math.min(line.left, r.left);
              line.right = Math.max(line.right, r.right);
              line.bottom = Math.max(line.bottom, r.bottom);
            }
          }
        }
      }
    }
    root.classList.remove('hp-measure');
    return lines
      .sort((a, b) => a.mid - b.mid)
      .map((l) => ({
        x: l.left - base.left - root.clientLeft,
        y: l.bottom - base.top - root.clientTop,
        w: l.right - l.left,
      }));
  }

  // Во время анимации задержка линии отсчитывается от её старта, поэтому
  // пересчёт (догрузка шрифта, поворот экрана) не перезапускает прорисовку.
  let startedAt = 0;
  const lineDelay = (i) => LINES_AT + i * LINE_STEP + DRAW_LAG;

  function drawLines() {
    const elapsed = (performance.now() - startedAt) / 1000;
    const items = measureLines().map((l, n) => {
      const i = document.createElement('i');
      if (animating) i.style.setProperty('--d', (lineDelay(n) - elapsed).toFixed(3) + 's');
      i.style.left = l.x + 'px';
      i.style.top = `calc(${l.y}px + var(--hp-line-gap))`;
      i.style.width = l.w + 'px';
      return i;
    });
    layer.replaceChildren(...items);
    return items;
  }

  let animating = false;
  const redraw = () => drawLines();

  root.classList.add('hp-js');
  root.append(layer);
  drawLines();

  if (!reduce) animate();

  new ResizeObserver(redraw).observe(root);
  if (document.fonts) document.fonts.ready.then(redraw);

  function wrapWords(el, masked) {
    const words = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const part of node.data.split(/([ \t\n\r\f]+)/)) {
        if (!part) continue;
        if (/^[ \t\n\r\f]+$/.test(part)) { frag.append(part); continue; }
        const w = document.createElement('span');
        if (masked) {
          const inner = document.createElement('span');
          inner.textContent = part;
          w.className = 'hp-mask';
          w.append(inner);
          words.push(inner);
        } else {
          w.className = 'hp-word';
          w.textContent = part;
          words.push(w);
        }
        frag.append(w);
      }
      node.replaceWith(frag);
    }
    return words;
  }

  function animate() {
    const nameWords = [];
    const textWords = [];
    for (const child of [...root.children]) {
      if (child === layer) continue;
      if (isName(child)) nameWords.push(...wrapWords(child, true));
      else textWords.push(...wrapWords(child, false));
    }

    let end = 0;
    const delay = (el, d, dur) => {
      el.style.setProperty('--d', d.toFixed(3) + 's');
      end = Math.max(end, d + dur);
    };

    nameWords.forEach((w, i) => delay(w, NAME_AT + i * NAME_STEP, NAME_DUR));

    // Номер строки — по вертикальной позиции слова (до запуска анимации).
    let line = -1, lastTop = -Infinity;
    for (const w of textWords) {
      const top = w.getBoundingClientRect().top;
      if (top - lastTop > 4) { line++; lastTop = top; }
      delay(w, LINES_AT + line * LINE_STEP, LINE_DUR);
    }

    // Линия строки — через DRAW_LAG после появления этой строки.
    startedAt = performance.now();
    [...layer.children].forEach((el, i) => delay(el, lineDelay(i), DRAW_DUR));

    root.classList.add('hp-anim');
    animating = true;

    setTimeout(() => {
      root.classList.remove('hp-anim');
      root.innerHTML = original;
      root.append(layer);
      animating = false;
      drawLines();
    }, (end + 0.15) * 1000);
  }
})();
