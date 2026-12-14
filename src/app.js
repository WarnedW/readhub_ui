import { createAuth } from './features/auth/session.js';
import { captureVerification, createAuthViews } from './features/auth/view.js';
import { createAuthorViews } from './features/author/view.js';
import { createBooksApi } from './features/books/api.js';
import { createCatalog } from './features/books/view.js';
import { createFeedView } from './features/feed/view.js';
import { bookRoute, readRoute } from './shared/router.js';
import { button, empty, escapeHTML as esc, link, panel, screen } from './ui/components.js';
import { authorLinks, readerLinks } from './ui/layout.js';

const routes = {
  feed: ['reader', 'Ваша лента', 'Истории и авторы, которые могут вам понравиться'],
  home: ['public', 'Истории, которые остаются с вами', 'Открывайте новые миры и читайте в своём ритме'],
  genre: ['public', 'Каталог произведений', 'Опубликованные книги ReadHub'],
  search: ['public', 'Результаты поиска', 'Поиск по названию произведения'],
  book: ['public', 'Произведение', 'Описание и главы'],
  author: ['public', 'Авторы', 'Произведения и отрывки авторов ReadHub'],
  login: ['public', 'Войти в ReadHub', 'Войдите, чтобы ставить реакции и публиковать отрывки'],
  register: ['public', 'Регистрация', 'Создайте аккаунт ReadHub'],
  'verify-email': ['public', 'Подтверждение почты', 'Задайте пароль для своего аккаунта'],
  'resend-verification': ['public', 'Получить ссылку для подтверждения', 'Введите почту, которую указали при регистрации'],
  settings: ['reader', 'Профиль и настройки', 'Личные данные аккаунта'],
  studio: ['author', 'Студия автора', 'Управляйте произведениями и публикациями'],
  works: ['author', 'Мои произведения', 'Опубликованные истории и черновики'],
  editor: ['author', 'Редактор', 'Работайте над произведением и главами'],
  publications: ['author', 'Публикации', 'Отрывки, опубликованные в ленте'],
  'author-start': ['author', 'Создайте профиль автора', 'Заполните профиль, чтобы публиковать произведения'],
  'author-settings': ['author', 'Профиль автора и настройки', 'Управляйте публичным профилем'],
};

export async function startLive(app, ui) {
  const account = createAuth();
  const authViews = createAuthViews(account, captureVerification());
  const api = createBooksApi(account);
  let returnTo = 'feed';
  let active;
  let feedClick;

  function clearFeatureState() {
    feed.clearReactions();
    author.clear();
  }

  function goToLogin(expired = false) {
    returnTo = location.hash.slice(1) || 'feed';
    if (expired) {
      account.invalidate();
      clearFeatureState();
    }
    location.hash = 'login';
  }

  const feed = createFeedView({
    notify: ui.notify,
    session: {
      get user() { return account.user; },
      authorized: account.authorized,
      login: goToLogin,
    },
  });
  const catalog = createCatalog(api, feed);
  const author = createAuthorViews(api, feed, account);

  async function load(focus = false) {
    active?.abort();
    active = new AbortController();
    feedClick = undefined;
    const { signal } = active;
    const { path, params } = readRoute();
    const [page, encodedId] = path.split('/');
    const meta = Object.hasOwn(routes, page) ? routes[page] : ['public', 'Раздел ReadHub', ''];
    const draw = (result, moveFocus = focus) => {
      if (signal.aborted) return;
      const view = result.page || (typeof result === 'string' ? screen(...meta, result) : result);
      const aside = view.mode === 'reader' ? panel('Откройте новую историю', link('Перейти в каталог →', 'genre'), 'violet') :
        view.mode === 'author' ? panel('Быстрые действия', '<div class="stack">' +
          link('Мои произведения', 'works', 'btn quiet') + link('Публикации', 'publications', 'btn quiet') + '</div>') : '';
      ui.render(view, { path, params, user: account.user, aside, focus: moveFocus });
      feedClick = result.click;
      result.afterRender?.(app);
    };

    let routeId;
    draw('<p class="muted" role="status">Загрузка…</p>', false);
    try {
      routeId = encodedId ? decodeURIComponent(encodedId) : '';
      if (meta[0] === 'author' || page === 'settings') await account.restore();
      if (signal.aborted) return;
      if ((meta[0] === 'author' || page === 'settings') && !account.user) {
        returnTo = location.hash.slice(1) || 'feed';
        draw(screen('public', meta[1], meta[2], empty('Войдите, чтобы открыть этот раздел.') + link('Войти', 'login', 'btn primary')));
      } else if (['login', 'register', 'resend-verification', 'verify-email'].includes(page)) {
        draw(authViews.view(page));
      } else if (page === 'feed') {
        const result = await feed.load(null, signal);
        draw({ page: screen(...meta, result.body), click: result.click });
      } else if (page === 'home') {
        draw(panel('', '<p>Откройте ленту опубликованных отрывков или найдите историю в каталоге.</p><div class="actions page-links">' +
          link('Открыть ленту', 'feed', 'btn primary') + link('Каталог', 'genre', 'btn') + '</div>'));
      } else if (page === 'genre' || page === 'search') {
        draw(await catalog.catalog(params, signal, page === 'search'));
      } else if (page === 'book' && routeId) {
        draw(await catalog.book(routeId, params, signal, account.user));
      } else if (page === 'author') {
        draw(routeId ? await catalog.author(routeId, signal) : await catalog.authors(signal));
      } else if (page === 'settings') {
        draw(panel(esc(account.user.name), '<p>' + esc(account.user.email) + '</p>') + button('Выйти', 'live-logout'));
      } else if (meta[0] === 'author') {
        draw(await author.view(page, params, signal));
      } else {
        const label = [...readerLinks, ...authorLinks].find(([route]) => route === page)?.[1];
        draw(screen('public', label || meta[1], '', empty('Этот раздел пока доступен в макете.') +
          `<a class="btn" href="?demo=1#${esc(path)}">Открыть макет</a>`));
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 401 && account.user) {
        goToLogin(true);
        return;
      }
      draw(`<div class="panel" role="alert"><p>${esc(error.message)}</p>
        <div class="actions page-links">${button('Повторить', 'live-refresh')}
        ${page === 'book' && routeId ? link('К произведению', bookRoute(routeId), 'btn') : ''}</div>
      </div>`);
    }
  }

  async function logout(control) {
    control.disabled = true;
    try {
      await account.logout();
      clearFeatureState();
      location.hash = 'feed';
    } catch (error) {
      if (error.status === 401) goToLogin(true);
      else ui.notify(error.message);
    } finally {
      control.disabled = false;
    }
  }

  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.feedAction) void feedClick?.(control);
    if (control.dataset.action === 'live-refresh') void load();
    if (control.dataset.action === 'live-logout') void logout(control);
  });

  app.addEventListener('submit', async event => {
    const form = event.target;
    const authForm = form.dataset.authForm;
    if (!authForm && !form.dataset.authorForm) return;
    event.preventDefault();
    const error = form.querySelector('.form-error');
    error.hidden = true;
    const fields = [...form.querySelectorAll('button[type="submit"]')];
    fields.forEach(button => { button.disabled = true; });
    try {
      if (authForm) {
        const route = await authViews.submit(form);
        if (!form.isConnected) return;
        if (route === 'signed-in') clearFeatureState();
        location.hash = route === 'signed-in' ? returnTo : route;
      } else {
        const result = await author.submit(form, event.submitter);
        if (!form.isConnected) return;
        if (result.message) ui.notify(result.message);
        if (result.route && location.hash.slice(1) !== result.route) location.hash = result.route;
        else if (result.reload !== false) await load();
      }
    } catch (failure) {
      if (!form.isConnected) return;
      if (failure.status === 401 && !authForm) goToLogin(true);
      else {
        error.textContent = failure.message;
        error.hidden = false;
      }
    } finally {
      fields.forEach(button => { button.disabled = false; });
    }
  });

  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0);
    void load(true);
  });

  const initial = load();
  await account.restore();
  await initial;
  if (account.user && !app.querySelector('.tools a[href="#settings"]')) await load();
}
