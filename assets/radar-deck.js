(function () {
  const visual = document.querySelector('.radar-card__visual');
  const front = visual && visual.querySelector('.rd-sheet--1');
  if (!front) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DOCS = [
    null,
    {
      doc: 'I-140',
      rows: [
        ['Категория:', 'EB-1A'],
        ['Receipt №:', 'IOE0912345678'],
        ['Дата подачи:', '04/15/2026'],
        ['RFE до:', '12/08/2026'],
      ],
      ping: 'Дедлайн ответа на RFE',
    },
    {
      doc: 'I-140 / EAD',
      rows: [
        ['Категория:', 'EB-2 NIW'],
        ['Receipt №:', 'IOE0915551234'],
        ['EAD:', 'категория C09'],
        ['Окончание EAD:', '05/19/2027'],
      ],
      ping: 'Продление EAD',
    },
    {
      doc: 'Visa / I-94',
      rows: [
        ['Тип:', 'B-1/B-2'],
        ['Номер визы:', '48219130'],
        ['Admit Until:', '04/20/2027'],
        ['Срок визы:', '01/15/2027'],
      ],
      ping: 'Окончание срока визы',
    },
  ];
  const INTERVAL = 2400;

  const sheets = DOCS.map((data) => {
    if (!data) return front;
    const sheet = front.cloneNode(true);
    sheet.querySelector('.rd-info__doc').textContent = data.doc;
    sheet.querySelectorAll('.rd-info__rows > div').forEach((row, i) => {
      row.querySelector('dt').textContent = data.rows[i][0];
      row.querySelector('dd').textContent = data.rows[i][1];
    });
    const ping = sheet.querySelector('.rd-ping');
    ping.lastChild.textContent = data.ping;
    return sheet;
  });

  visual.querySelectorAll('.rd-sheet--2, .rd-sheet--3').forEach((el) => el.remove());
  sheets.forEach((sheet, i) => {
    sheet.classList.remove('rd-sheet--1');
    sheet.dataset.pos = String(i);
    if (i) visual.appendChild(sheet);
  });
  visual.classList.add('is-deck');

  let order = sheets.slice();
  let timer = 0;
  let busy = false;

  function flip() {
    if (busy) return;
    busy = true;
    const top = order[0];
    order = order.slice(1).concat(top);
    top.classList.add('is-flipping');
    order.forEach((sheet, i) => {
      if (sheet !== top) sheet.dataset.pos = String(i);
    });
    top.addEventListener(
      'animationend',
      () => {
        top.style.transition = 'none';
        top.dataset.pos = String(order.length - 1);
        top.classList.remove('is-flipping');
        void top.offsetWidth;
        top.style.transition = '';
        busy = false;
      },
      { once: true }
    );
  }

  const start = () => {
    if (!timer) timer = setInterval(flip, INTERVAL);
  };
  const stop = () => {
    clearInterval(timer);
    timer = 0;
  };

  let inView = false;
  const sync = () => (inView && !document.hidden ? start() : stop());
  new IntersectionObserver(
    (entries) => {
      inView = entries[0].isIntersecting;
      sync();
    },
    { threshold: 0.3 }
  ).observe(visual);
  document.addEventListener('visibilitychange', sync);
})();
