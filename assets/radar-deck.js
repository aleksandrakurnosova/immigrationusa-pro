(function () {
  const visual = document.querySelector('.radar-card__visual');
  const front = visual && visual.querySelector('.rd-sheet--1');
  if (!front) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DOCS = [
    null,
    {
      doc: 'EAD',
      rows: [
        ['Категория:', 'C11'],
        ['Номер:', 'IOE 0912 3456 78'],
        ['Выдан:', '04/15/2025'],
        ['Истекает:', '04/14/2027'],
      ],
      ping: 'Продление разрешения на работу',
    },
    {
      doc: 'TPS',
      rows: [
        ['Страна:', 'Украина'],
        ['A-номер:', 'A 240 118 563'],
        ['Выдан:', '08/21/2025'],
        ['Истекает:', '04/19/2027'],
      ],
      ping: 'Перерегистрация TPS',
    },
    {
      doc: 'Паспорт',
      rows: [
        ['Страна:', 'Украина'],
        ['Номер:', 'FX 482 913'],
        ['Выдан:', '06/11/2019'],
        ['Истекает:', '06/11/2029'],
      ],
      ping: 'Срок под контролем',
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
