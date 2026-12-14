import { escapeHTML as esc, empty, link, panel } from '../../ui/components.js';
import { authFields } from './session.js';

const email = '<label>Почта<input type="email" name="email" maxlength="255" autocomplete="email" required></label>';
const password = signup => `<label>Пароль<input type="password" name="password" minlength="${authFields.passwordMin}" maxlength="128"
  autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>`;
const error = '<p class="form-error" role="alert" hidden></p>';

export function captureVerification() {
  if (location.pathname.replace(/\/$/, '') !== '/verify-email') return null;
  const token = new URLSearchParams(location.search).get('token');
  // Keep the email token out of subsequent URLs and referers.
  history.replaceState(null, '', '/#verify-email');
  return authFields.verificationToken.test(token || '') ? token : null;
}

export function createAuthViews(auth, verificationToken) {
  let verification = verificationToken;
  let notice = '';

  function view(path) {
    if (path === 'verify-email' && !verification) {
      return empty('Откройте свежую ссылку из письма.') + link('Запросить новое письмо', 'resend-verification', 'btn');
    }
    const labels = {
      login: ['Войти', email + password(false), link('Создать аккаунт', 'register') + link('Отправить письмо повторно', 'resend-verification')],
      register: ['Зарегистрироваться', '<label>Имя<input name="name" maxlength="255" autocomplete="name" required></label>' + email, link('Уже есть аккаунт? Войти', 'login')],
      'resend-verification': ['Отправить письмо', email, link('Ко входу', 'login')],
      'verify-email': ['Подтвердить почту', '<p>Задайте пароль длиной от 15 символов.</p>' + password(true) +
        '<label>Повторите пароль<input type="password" name="confirmation" maxlength="128" autocomplete="new-password" required></label>', ''],
    };
    const [label, fields, links] = labels[path];
    return (notice ? panel('', '<p role="status">' + esc(notice) + '</p>') : '') + `<form class="form panel auth-form" data-auth-form="${path}">
      ${fields}${error}<button class="btn primary" type="submit">${label}</button>${links}
    </form>`;
  }

  async function submit(form) {
    const data = Object.fromEntries(new FormData(form));
    const action = form.dataset.authForm;
    if (action === 'login') {
      await auth.login(data);
      notice = '';
      return 'signed-in';
    }
    if (action === 'register') {
      await auth.register({ name: data.name.trim(), email: data.email });
      notice = 'Если регистрация доступна, на почту придёт письмо со ссылкой для установки пароля.';
    } else if (action === 'resend-verification') {
      await auth.resend({ email: data.email });
      notice = 'Если почта ещё не подтверждена, на неё придёт новое письмо.';
    } else {
      if (data.password !== data.confirmation) throw new Error('Введённые пароли различаются.');
      await auth.verify({ token: verification, password: data.password });
      verification = null;
      notice = 'Почта подтверждена. Теперь можно войти.';
    }
    return 'login';
  }

  return { view, submit };
}
