// Форма заявки: отправка на /api/lead и состояния без перезагрузки.
// <form data-lead-form> … <p data-lead-status></p> </form>
(function () {
  const MESSAGES = {
    sending: 'Отправляю…',
    success: 'Спасибо! Заявка отправлена, я свяжусь с вами.',
    invalid: 'Проверьте имя и номер телефона.',
    error: 'Не получилось отправить заявку. Пожалуйста, напишите мне в мессенджер — контакты выше.',
  };

  document.querySelectorAll('[data-lead-form]').forEach((form) => {
    const status = form.querySelector('[data-lead-status]');
    const button = form.querySelector('[type="submit"]');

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
