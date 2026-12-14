import { avatar, escapeHTML, link } from './components.js';

const readerLinks = [
  ['feed', 'Моя лента', '⌂'], ['subscriptions', 'Подписки', '◎'],
  ['library', 'Моя библиотека', '▤'], ['continue', 'Продолжить чтение', '▷'],
  ['favorites', 'Избранное', '♡'], ['history', 'История чтения', '◷'],
  ['purchases', 'Покупки', '▣'], ['notifications', 'Уведомления', '✦'],
  ['settings', 'Настройки', '⚙']
];
const authorLinks = [
  ['studio', 'Обзор', '⌂'], ['works', 'Мои произведения', '▤'],
  ['editor', 'Редактор', '✎'], ['publications', 'Публикации', '▣'],
  ['promotion', 'Продвижение', '↗'], ['analytics', 'Статистика', '▥'],
  ['audience', 'Аудитория', '◎'], ['monetization', 'Монетизация', '₽'],
  ['author-settings', 'Настройки', '⚙']
];

function header(mode, path, query, user, demo) {
  const name = user?.name || user?.email || 'Профиль';
  const workspace = mode === 'author';
  const publicMode = mode === 'public' || mode === 'map';
  const navigation = publicMode
    ? [['Главная', 'home'], ['Каталог', 'genre'], ['Авторы', 'author'], ['О платформе', 'sitemap']]
    : [['Лента', 'feed'], ['Каталог', 'genre'], ['Авторам', 'studio']];
  const searchLabel = demo ? 'Найти книгу или автора' : 'Найти книгу';
  const guestActions = link('Войти', 'login', 'btn') + link('Регистрация', demo ? 'reader-start' : 'register', 'btn primary');
  const accountActions = user ? link(escapeHTML(name), 'settings', 'btn') : guestActions;
  const demoActions = `<nav class="switch" aria-label="Режим работы">${link('Читаю', 'feed', mode === 'reader' ? 'active' : '')}
    ${link('Пишу', 'studio', workspace ? 'active' : '')}</nav>
    <a class="btn quiet" href="#notifications" aria-label="Уведомления">♧</a>
    <a href="#${workspace ? 'author-settings' : 'settings'}" aria-label="Открыть профиль">${avatar('АК')}</a>`;
  return `<header class="header"><div class="topbar">
    ${link('<span class="logo-mark">R</span><span>ReadHub</span>', demo && mode === 'public' ? 'home' : 'feed', 'logo')}
    <nav class="topnav" aria-label="Главная навигация">${navigation.map(([label, route]) =>
      link(label, route, route === path ? 'active' : '')).join('')}</nav>
    <div class="tools"><form class="search" id="search" role="search"><span aria-hidden="true">⌕</span>
      <input type="search" name="q" value="${escapeHTML(query)}" placeholder="${searchLabel}" aria-label="${searchLabel}" required>
    </form>${demo && ['reader', 'author'].includes(mode) ? demoActions : accountActions}</div>
  </div></header>`;
}

function sidebar(mode, path, name) {
  const author = mode === 'author';
  const initials = escapeHTML(name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase());
  return `<aside class="side">
    <div class="profile">${avatar(initials)}<div><strong>${escapeHTML(name)}</strong><small>${author ? 'Автор' : 'Читатель'}</small></div></div>
    <span class="nav-label">${author ? 'Author Studio' : 'Моё пространство'}</span>
    <button class="btn mobile-menu" type="button" data-action="menu" aria-expanded="false" aria-controls="workspace-nav">Разделы</button>
    <nav id="workspace-nav" aria-label="${author ? 'Студия автора' : 'Кабинет читателя'}">
      ${(author ? authorLinks : readerLinks).map(([route, label, icon]) =>
        `<a href="#${route}"${route === path ? ' class="active" aria-current="page"' : ''}>
          <span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a>`).join('')}
    </nav>
  </aside>`;
}

export function createLayout(app, feedback) {
  let timer;

  function render(page, { path, params, user, aside, focus, demo = false }) {
    const dashboard = ['reader', 'author'].includes(page.mode);
    const heading = document.createElement('span');
    heading.innerHTML = page.title;
    document.title = heading.textContent + ' · ReadHub';
    const name = user?.name || user?.email || (demo ? 'Алексей К.' : 'Гость');
    app.innerHTML = `${header(page.mode, path, params.get('q') || '', user, demo)}
      <div class="layout ${page.mode}">${dashboard ? sidebar(page.mode, path, name) : ''}
      <main id="content" tabindex="-1"><div class="page-head"><div><h1>${page.title}</h1><p>${page.desc}</p></div>${page.action}</div>
      <div class="sections">${page.body}</div></main>
      ${aside ? '<aside class="right" aria-label="Дополнительная информация">' + aside + '</aside>' : ''}</div>`;
    if (focus) app.querySelector('#content').focus({ preventScroll: true });
  }

  function notify(message) {
    feedback.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => { feedback.textContent = ''; }, 3500);
  }

  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (control?.dataset.action === 'menu') {
      const open = app.querySelector('#workspace-nav').classList.toggle('open');
      control.setAttribute('aria-expanded', String(open));
    }
  });
  app.addEventListener('error', event => {
    const image = event.target.closest?.('.picture img');
    if (!image) return;
    image.hidden = true;
    image.nextElementSibling.hidden = false;
  }, true);
  app.addEventListener('submit', event => {
    if (event.target.id !== 'search') return;
    event.preventDefault();
    const q = new FormData(event.target).get('q').trim();
    if (q) location.hash = 'search?' + new URLSearchParams({ q });
  });

  return { render, notify };
}

export { readerLinks, authorLinks };
