// Форма заявки: отправка на /api/lead и состояния без перезагрузки.
// <form data-lead-form> … <p data-lead-status></p> </form>
(function () {
  const MESSAGES = {
    sending: 'Отправляю…',
    success: 'Спасибо! Ваше сообщение отправлено. Я свяжусь с вами.',
    invalid: 'Проверьте имя и телефон или email.',
    error: 'Не получилось отправить сообщение. Пожалуйста, напишите мне в мессенджер.',
  };
  const PHONE = /^[0-9+()\-\s]{7,20}$/;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  document.querySelectorAll('[data-lead-form]').forEach((form) => {
    const status = form.querySelector('[data-lead-status]');
    const button = form.querySelector('[type="submit"]');
    const contact = form.querySelector('[name="contact"]');

    // «Телефон или Email»: принимаем любой из двух форматов
    if (contact) {
      contact.addEventListener('input', () => {
        const v = contact.value.trim();
        contact.setCustomValidity(!v || PHONE.test(v) || EMAIL.test(v) ? '' : 'Укажите телефон или email');
      });
    }

    const set = (state) => {
      form.dataset.state = state;
      if (status) status.textContent = MESSAGES[state] || '';
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const data = Object.fromEntries(new FormData(form));
      set('sending');
      button.disabled = true;
      try {
        const res = await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.ok) {
          form.reset();
          set('success');
        } else {
          set(body.error === 'invalid' ? 'invalid' : 'error');
        }
      } catch (_) {
        set('error');
      } finally {
        button.disabled = false;
      }
    });
  });
})();
