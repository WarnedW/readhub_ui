import { createLiveApp } from './live.js';

const demoMode = new URLSearchParams(location.search).get('demo') === '1';

const app = document.querySelector('#app');
const feedback = document.querySelector('#feedback');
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
const books = {
  port: ['Тихий порт', 'Анна Волкова', 'Фэнтези', '8 глав', 'green'],
  forest: ['Тайны старого леса', 'Александр Ветров', 'Фэнтези', '14 глав', 'green',
    'В мире, где деревья помнят прошлое, одна случайная встреча меняет всё.', 'Новинка'],
  other: ['На другой стороне', 'Мария Ланская', 'Романтика', '12 глав', 'sand',
    'Глава 12 уже доступна. История двух людей, которым предстоит сделать непростой выбор.', 'Новая глава'],
  glass: ['Город из стекла', 'Михаил Левин', 'Фантастика', '4 главы', 'blue'],
  mist: ['Порт в тумане', 'Елена Крылова', 'Драма', '5 глав', 'sand'],
  pier: ['Последний причал', 'Александр Ветров', 'Приключения', '10 глав', 'blue'],
  signal: ['Последний сигнал', 'Алексей К.', 'Детектив', '2 главы', 'rose']
};
const people = [
  ['Анна Волкова', 'Фэнтези · 12 произведений', 'АВ', 'green'],
  ['Михаил Левин', 'Детектив · 8 произведений', 'МЛ', 'sand'],
  ['Елена Крылова', 'Романтика · 6 произведений', 'ЕК', 'blue']
];
const authorEvents = [
  ['✎', 'Новый комментарий к «Тихому порту»', 'Мария оставила комментарий · 12 минут назад', ''],
  ['◎', 'Новый подписчик', 'Ирина подписалась на ваш профиль · 1 час назад', ''],
  ['●', 'Новый читатель', '«Город из стекла» добавили в библиотеку · сегодня', '']
];
const readerEvents = [
  ['✦', 'Вышла новая глава «На другой стороне»', 'Мария Ланская · сегодня', 'Читать', 'book/other'],
  ['◎', 'Анна Волкова опубликовала обновление', 'Вчера', 'Открыть', 'author'],
  ['♡', 'Вам может понравиться «Город из стекла»', '2 дня назад', 'Открыть', 'book/glass']
];

function readState() {
  try { return JSON.parse(localStorage.getItem('readhub-demo')) || {}; }
  catch { return {}; }
}
const saved = demoMode ? readState() : {};
const state = {
  favorites: Array.isArray(saved.favorites) ? saved.favorites : ['port', 'forest'],
  library: Array.isArray(saved.library) ? saved.library : ['port', 'other', 'glass'],
  following: Array.isArray(saved.following) ? saved.following : ['Елена Крылова'],
  history: Array.isArray(saved.history) ? saved.history : ['port', 'other', 'glass'],
  genres: Array.isArray(saved.genres) ? saved.genres : ['Фэнтези'],
  profile: saved.profile || {},
  draft: saved.draft || {},
  feed: 'all'
};

function save() {
  try { localStorage.setItem('readhub-demo', JSON.stringify(state)); }
  catch { /* The demo remains usable when storage is disabled. */ }
}
function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
const url = route => '#' + escapeHTML(route);
const link = (label, route, css = 'link') => '<a class="' + css + '" href="' + url(route) + '">' + label + '</a>';
const button = (label, action, value = '', css = 'btn') =>
  '<button type="button" class="' + css + '" data-action="' + action + '" data-value="' + escapeHTML(value) + '">' + label + '</button>';
const avatar = (label, tone = 'violet') => '<span class="avatar tone-' + tone + '">' + label + '</span>';
const eyebrow = label => '<span class="eyebrow">' + label + '</span>';

function readRoute() {
  const [path, params] = location.hash.slice(1).split('?');
  return { path: path || 'feed', params: new URLSearchParams(params) };
}
function header(mode, path, query, user) {
  const isPublic = mode === 'public' || mode === 'map';
  const nav = isPublic ? [['Главная', 'home'], ['Каталог', 'genre'], ['Авторы', 'author'], ['О платформе', 'sitemap']] :
    [['Лента', 'feed'], ['Каталог', 'genre'], ['Авторам', 'studio']];
  const guestActions = link('Войти', 'login', 'btn') + link('Регистрация', demoMode ? 'reader-start' : 'register', 'btn primary');
  const accountActions = user ? link(escapeHTML(user.displayName || user.display_name || user.email || 'Профиль'), 'settings', 'btn') : guestActions;
  return `<header class="header"><div class="topbar">
    ${link('<span class="logo-mark">R</span><span>ReadHub</span>', isPublic ? 'home' : 'feed', 'logo')}
    <nav class="topnav" aria-label="Главная навигация">${nav.map(([label, route]) =>
      link(label, route, route === path || (route === 'feed' && mode === 'reader') ||
        (route === 'studio' && mode === 'author') ? 'active' : '')).join('')}</nav>
    <div class="tools">
      <form class="search" id="search" role="search"><span aria-hidden="true">⌕</span>
        <input type="search" name="q" value="${escapeHTML(query)}" placeholder="Найти книгу или автора" aria-label="Найти книгу или автора" required>
      </form>
      ${!demoMode ? accountActions : isPublic ? guestActions :
        `<nav class="switch" aria-label="Режим работы">${link('Читаю', 'feed', mode === 'reader' ? 'active' : '')}${link('Пишу', 'studio', mode === 'author' ? 'active' : '')}</nav>
        <a class="btn quiet" href="#notifications" aria-label="Уведомления">♧</a>
        <a href="#${mode === 'author' ? 'author-settings' : 'settings'}" aria-label="Открыть профиль">${avatar('АК')}</a>`}
    </div>
  </div></header>`;
}
function sidebar(mode, path, user) {
  const author = mode === 'author';
  const displayName = demoMode ? state.profile.name || 'Алексей К.' : user?.displayName || user?.display_name || user?.email || 'Гость';
  const name = escapeHTML(displayName);
  const initials = escapeHTML(displayName.split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase());
  return `<aside class="side">
    <div class="profile">${avatar(initials)}<div><strong>${name}</strong><small>${author ? 'Автор' : 'Читатель'}</small></div></div>
    <span class="nav-label">${author ? 'Author Studio' : 'Моё пространство'}</span>
    <button class="btn mobile-menu" type="button" data-action="menu" aria-expanded="false" aria-controls="workspace-nav">Разделы</button>
    <nav id="workspace-nav" aria-label="${author ? 'Студия автора' : 'Кабинет читателя'}">
      ${(author ? authorLinks : readerLinks).map(([route, label, icon]) =>
        `<a href="#${route}"${route === path ? ' class="active" aria-current="page"' : ''}>
          <span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a>`).join('')}
    </nav>
  </aside>`;
}
function panel(title, content, tone = '', label = '') {
  return `<div class="panel ${tone ? 'tone-' + tone : ''}">${label ? eyebrow(label) : ''}${title ? '<h3>' + title + '</h3>' : ''}${content}</div>`;
}
function tile(label, title, desc, tone = '', route = '') {
  const tag = route ? 'a' : 'div';
  return `<${tag} class="tile ${tone ? 'tone-' + tone : ''}"${route ? ' href="' + url(route) + '"' : ''}>
    ${eyebrow(label)}<h3>${title}</h3><p>${desc}</p></${tag}>`;
}
const grid = tiles => '<div class="grid-2">' + tiles.join('') + '</div>';
const metrics = items => '<div class="metrics">' + items.map(([label, value, note = '']) =>
  `<div class="stat"><small>${label}</small><strong>${value}</strong>${note ? '<small class="note">' + note + '</small>' : ''}</div>`).join('') + '</div>';
const section = (title, content, action = '') =>
  `<section><div class="section-title"><h2>${title}</h2>${action}</div>${content}</section>`;
const cover = (title, tone) => `<div class="cover tone-${tone}" aria-hidden="true"><small>Обложка</small><strong>${title}</strong></div>`;
const booksList = (ids, variant = '') => '<div class="stack">' +
  (ids.length ? ids.map(id => book(id, variant)).join('') : panel('', '<p>Здесь появятся произведения.</p>')) + '</div>';

function book(id, variant) {
  const [title, author, genre, chapters, tone, excerpt, label] = books[id];
  const featured = variant === 'feed';
  const work = variant === 'work';
  const [status, statusTone] = ({ port: ['Опубликовано', 'green'], glass: ['В работе', 'sand'],
    signal: ['Черновик', 'soft'] })[id] || ['Опубликовано', 'green'];
  return `<article class="book ${featured ? 'feed-book' : ''} ${work ? 'work' : ''}">
    ${cover(title, work && id === 'port' ? 'violet' : tone)}
    <div class="book-info">
      ${featured ? `<div class="actions"><span class="status tone-${tone}">${label || 'Новое'}</span>${eyebrow(genre + ' · ' + (id === 'other' ? 'Новая глава' : 'Новое произведение'))}</div>` : ''}
      ${link(title, (work ? 'editor?' + new URLSearchParams({ book: id }) : 'book/' + id), 'book-title')}
      <p class="muted">${work ? genre + ' · Последнее обновление сегодня' : author}</p>
      ${featured ? `<p>${excerpt || 'Новая история, к которой хочется возвращаться.'}</p>
        <div class="book-actions">${link('Читать', 'book/' + id)}
          ${toggleButton('library', id, '♧ В библиотеку', '✓ В библиотеке')}
          ${toggleButton('favorites', id, '♡ 128', '♥ 129')}
          ${link('◯ 24', 'book/' + id, 'text-button')}
        </div>` : work ? `<p class="muted">${chapters} · Просмотры произведения</p>` :
          `<p>${link(genre + ' · ' + chapters, 'genre?' + new URLSearchParams({ name: genre }))}</p>
          <p class="muted">${excerpt || 'Новая история, к которой хочется возвращаться. Читайте и следите за обновлениями.'}</p>`}
    </div>
    ${work ? `<div class="actions"><span class="status tone-${statusTone}">${status}</span>${link('Открыть', 'editor?' + new URLSearchParams({ book: id }), 'btn quiet')}</div>` : ''}
  </article>`;
}
function toggleButton(key, value, off, on) {
  const active = state[key].includes(value);
  return `<button class="${key === 'following' ? 'btn ' + (active ? 'quiet' : 'primary') : 'text-button'}"
    type="button" data-action="${key}" data-value="${escapeHTML(value)}" aria-pressed="${active}">${active ? on : off}</button>`;
}
function events(items) {
  return '<div class="event-list">' + items.map(([icon, title, desc, action, route]) =>
    `<div class="event"><span class="symbol" aria-hidden="true">${icon}</span><div class="who"><strong>${title}</strong><small>${desc}</small></div>
      ${action && route ? link(action + ' →', route) : ''}</div>`).join('') + '</div>';
}
function table(columns, rows) {
  return `<div class="table-wrap"><table><thead><tr>${columns.map(column => '<th scope="col">' + column + '</th>').join('')}</tr></thead>
    <tbody>${rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
}
function personList(items) {
  if (!items.length) return '<p>Выберите авторов, на которых хотите подписаться.</p>';
  return items.map(([name, desc, initials, tone]) =>
    `<div class="recommendation">${avatar(initials, tone)}<div class="who">${link('<strong>' + name + '</strong>', 'author?' + new URLSearchParams({ name }), '')}<small>${desc}</small></div>
      ${toggleButton('following', name, 'Подписаться', 'Подписаны')}</div>`).join('');
}
function chips(items, active = '') {
  return '<div class="chips">' + items.map(([label, route]) => link(label, route, 'chip' + (label === active ? ' active' : ''))).join('') + '</div>';
}
function quickPanels(mode, path) {
  if (path === 'feed') return [
    panel('Ваше пространство', metrics([['В библиотеке', 12 + state.library.length - 3], ['Авторов', 8 + state.following.length - 1]])),
    panel('Ваши жанры', chips(['Фэнтези', 'Детектив', 'Романтика', 'Фантастика'].map(name =>
      [name, 'genre?' + new URLSearchParams({ name })]), 'Фэнтези')),
    panel('Авторы для вас', personList(people) + link('Все рекомендации →', 'author')),
    panel('Вы уже прочитали 4 главы на этой неделе', '<p>Продолжайте открывать новые истории и сохранять понравившиеся.</p>', 'violet', 'Ваша активность')
  ].join('');
  if (path === 'studio') return [
    panel('Быстрые действия', '<div class="stack">' + link('＋ Добавить главу', 'editor', 'btn quiet') +
      link('↗ Опубликовать в ленте', 'publications', 'btn quiet') + link('◉ Посмотреть профиль', 'author', 'btn quiet') + '</div>'),
    panel('У вас 3 незавершённых черновика', '<p>Продолжите работу над историями и подготовьте их к публикации.</p>' +
      link('Открыть черновики →', 'works'), 'sand', 'Не забудьте'),
    panel('Ваша аудитория', '<p>За последние 7 дней</p><p>Новые читатели <strong>+128</strong></p><p>Новые подписчики <strong>+24</strong></p>'),
    panel('Расскажите о новой главе', '<p>Короткий анонс в ленте поможет вернуть читателей в вашу историю.</p>' +
      link('Создать публикацию →', 'editor'), 'violet', 'Совет автору')
  ].join('');
  return mode === 'author' ?
    panel('Быстрый доступ', '<p>Последние действия и важные разделы.</p>' + link('Открыть студию →', 'studio'), '', 'Кабинет автора') +
    panel('Рекомендации для вас', '<p>Следите за активностью и развивайте свою аудиторию.</p>', 'violet', 'Советы') :
    panel('Быстрый доступ', '<p>Последние действия и важные разделы.</p>' + link('Продолжить чтение →', 'continue'), '', 'Ваше пространство') +
    panel('Рекомендации для вас', '<p>Откройте новые истории и подпишитесь на любимых авторов.</p>', 'violet', 'Советы');
}

function screen(mode, title, desc, body, action = '') {
  return { mode, title, desc, body, action };
}
function publicHome() {
  return screen('public', 'Истории, которые остаются с вами', 'Открывайте новые миры, следите за авторами и читайте в своём ритме',
    section('Откройте ReadHub', grid([
      tile('Читателю', 'Читайте любимые истории', 'Продолжайте с того места, где остановились.', 'violet', 'reader-start'),
      tile('Автору', 'Найдите своего автора', 'Подписывайтесь и следите за новыми главами.', 'green', 'author')
    ]), link('Всё →', 'sitemap')) +
    section('Популярное сейчас', booksList(['port', 'other', 'glass']), link('Смотреть всё →', 'genre')));
}
function searchPage(params) {
  const query = params.get('q')?.trim() || 'тихий порт';
  const normalized = query.toLocaleLowerCase('ru');
  const example = normalized === 'тихий порт';
  const matches = example ? ['port', 'mist', 'pier'] : Object.keys(books).filter(id =>
    books[id].slice(0, 3).some(text => text.toLocaleLowerCase('ru').includes(normalized)));
  const authors = people.filter(([name]) => name.toLocaleLowerCase('ru').includes(normalized));
  const genres = [...new Set(matches.map(id => books[id][2]))];
  return screen('public', 'Результаты поиска', 'Поиск по произведениям, авторам и жанрам',
    section('Найдено по запросу «' + escapeHTML(query) + '»', grid([
      tile('Фильтр', 'Произведения · ' + (example ? 12 : matches.length), 'Совпадения в названиях и описаниях'),
      tile('Фильтр', 'Авторы · ' + (example ? 4 : authors.length), 'Авторы, связанные с запросом'),
      tile('Фильтр', 'Жанры · ' + genres.length, 'Подходящие категории')
    ]), link('Всё →', 'genre')) +
    section('Произведения', matches.length ? booksList(matches) : panel('', '<p>Попробуйте другое название, имя автора или жанр.</p>'), link('Смотреть всё →', 'genre')) +
    (authors.length ? section('Авторы', panel('', personList(authors))) : ''));
}
function authorPage(params) {
  const name = params.get('name') || people[0][0];
  const known = people.find(person => person[0] === name) || people[0];
  const ids = Object.keys(books).filter(id => books[id][1] === known[0]);
  return screen('public', known[0], 'Автор фэнтези и историй о людях, которые ищут свой путь',
    section('Профиль автора', metrics([
      ['Произведения', '12', 'Опубликовано'], ['Подписчики', '2 460', '+128 за неделю'],
      ['Читателей', '18,4 тыс.', 'За всё время'], ['Оценка', '4,8', 'Отзывы']
    ]), button('За 30 дней →', 'notice', 'Показаны данные за 30 дней', 'text-button link')) +
    section('Об авторе', grid([
      tile('Профиль', 'Биография', 'Пишу истории о выборе, смелости и новых мирах.'),
      tile('Лента', 'Активность', 'Новые главы, анонсы и заметки автора.', '', 'feed')
    ]), link('Всё →', 'feed')) +
    section('Произведения автора', booksList(known[0] === people[0][0] ? ['port', 'forest'] : ids), link('Смотреть всё →', 'genre')));
}
function genrePage(params) {
  const name = params.get('name') || 'Фэнтези';
  const ids = name === 'Фэнтези' ? ['port', 'forest', 'glass'] : Object.keys(books).filter(id => books[id][2] === name);
  return screen('public', escapeHTML(name), 'Подборки произведений и популярные истории',
    section('Подборки жанра', grid([
      tile('Подборка', 'Новые миры', 'Свежие истории и авторские вселенные.', '', 'search?q=' + encodeURIComponent(name)),
      tile('Подборка', 'Популярное', 'Произведения, которые читают сейчас.', '', 'search?q=' + encodeURIComponent(name))
    ]), link('Всё →', 'search?q=' + encodeURIComponent(name))) +
    section('Популярные произведения', booksList(ids), link('Смотреть всё →', 'search?q=' + encodeURIComponent(name))));
}
function feed() {
  const filters = [['all', 'Для вас'], ['following', 'Подписки'], ['new', 'Новое']];
  const followedBooks = Object.keys(books).filter(id => state.following.includes(books[id][1]));
  const ids = { all: ['forest', 'other'], following: followedBooks, new: ['other', 'glass'] }[state.feed];
  return screen('reader', 'Ваша лента', 'Истории и авторы, которые могут вам понравиться',
    '<div class="chips">' + filters.map(([id, label]) =>
      `<button type="button" class="chip ${state.feed === id ? 'active' : ''}" data-action="feed" data-value="${id}" aria-pressed="${state.feed === id}">${label}</button>`).join('') + '</div>' +
    `<article class="book continue">${cover('Тихий порт', 'violet')}
      <div class="book-info">${eyebrow('Продолжить чтение')}${link('Тихий порт', 'book/port', 'book-title')}
      <p class="muted">Глава 3 из 8 · Вы остановились на 64%</p></div>
      ${link('Продолжить', 'book/port?read=3', 'btn primary')}</article>` +
    section('Новое и интересное', booksList(ids, 'feed'), button('Обновить', 'refresh', '', 'text-button link')) +
    panel('Истории, к которым хочется возвращаться',
      '<div class="swatches"><span class="tone-blue"></span><span class="tone-rose"></span><span class="tone-green"></span><span class="tone-sand"></span><span class="tone-violet"></span>' +
      link('Открыть подборку →', 'genre') + '</div>', '', 'Подборка недели') +
    '<p class="feed-end">•••　Лента продолжается. Новые истории появятся ниже.</p>',
    '<button class="btn" type="button" data-action="refresh" aria-label="Обновить ленту">↻</button>');
}
function studio() {
  return screen('author', 'Студия автора', 'Управляйте произведениями и развивайте свою аудиторию',
    metrics([['Просмотры', '12,8', '+18%'], ['Читатели', '2 460', '+12%'], ['Подписчики', '384', '+8%'], ['Черновики', '3', 'В работе']]) +
    section('Мои произведения', booksList(['port', 'glass', 'signal'], 'work'), link('Все произведения →', 'works')) +
    section('Последняя активность', events(authorEvents)), link('+ Новое произведение', 'editor', 'btn primary'));
}

function subscriptions() {
  return screen('reader', 'Подписки', 'Обновления от авторов, за которыми вы следите',
    section('Ваши подписки', grid([
      tile('Авторы', 'Авторы · ' + (12 + state.following.length - 1), 'Новые главы и публикации'),
      tile('Жанры', 'Произведения · 4', 'Истории, за которыми вы следите', '', 'library')
    ]), link('Всё →', 'author')) +
    section('Недавние обновления', events(readerEvents), link('Смотреть всё →', 'notifications')) +
    section('Авторы для вас', panel('', personList(people))));
}
function library(params) {
  const filters = [
    ['all', 'Все произведения', state.library.length + ' произведения'],
    ['reading', 'Читаю', state.library.filter(id => state.history.includes(id)).length + ' произведения'],
    ['later', 'Отложено', state.library.filter(id => !state.history.includes(id)).length + ' произведения'],
    ['finished', 'Прочитано', '0 произведений']
  ];
  const filter = filters.find(([id]) => id === params.get('filter'))?.[0] || 'all';
  const ids = state.library.filter(id => filter === 'all' ||
    (filter === 'reading' && state.history.includes(id)) ||
    (filter === 'later' && !state.history.includes(id)));
  return screen('reader', 'Моя библиотека', 'Все истории, которые вы сохранили для чтения',
    section('Фильтры библиотеки', grid(filters.map(([id, label, desc]) => tile('Фильтр', label, desc, filter === id ? 'violet' : '', 'library?filter=' + id))), link('Всё →', 'library')) +
    section('Недавние добавления', booksList(ids), link('В каталог →', 'genre')));
}
function continuePage() {
  return screen('reader', 'Продолжить чтение', 'Возвращайтесь к историям, которые вы читаете',
    section('Вы остановились здесь', booksList(state.history.slice(0, 3)), link('Смотреть всё →', 'history')) +
    section('Недавно открыто', events(state.history.slice(0, 2).map(id =>
      ['▷', books[id][0], 'Продолжите с последней главы', 'Читать', 'book/' + id + '?read=' + (id === 'port' ? '3' : '1')])), link('Вся история →', 'history')));
}
function favorites() {
  return screen('reader', 'Избранное', 'Произведения, главы и публикации, которые вы отметили',
    section('Категории избранного', grid([
      tile('Категория', 'Произведения', state.favorites.length + ' в избранном'),
      tile('Категория', 'Публикации', 'Анонсы и заметки'),
      tile('Категория', 'Авторы', 'Авторы, за которыми вы следите', '', 'subscriptions')
    ]), link('Всё →', 'library')) +
    section('Сохранённые произведения', booksList(state.favorites), link('Смотреть всё →', 'library')));
}
function history() {
  return screen('reader', 'История чтения', 'Недавно открытые главы и произведения',
    section('Сегодня', events(state.history.map(id => {
      const chapter = id === 'port' ? 3 : 1;
      return ['◷', books[id][0] + ' · Глава ' + chapter, books[id][1], 'Читать', 'book/' + id + '?read=' + chapter];
    })), link('Всё →', 'continue')) +
    section('Статистика чтения', grid([tile('Чтение', 'Прочитано глав', '4 главы за неделю'), tile('Чтение', 'Время чтения', '2 часа за неделю')])));
}
function purchases() {
  return screen('reader', 'Покупки и доступ', 'История покупок и доступ к произведениям',
    section('Ваши покупки', metrics([['Покупки', '6'], ['В доступе', '5'], ['Потрачено', '1 340 ₽'], ['Возвраты', '0']]), link('В каталог →', 'genre')) +
    section('История покупок', table(['Произведение', 'Тип', 'Сумма', 'Дата'], [
      [link('Тихий порт', 'book/port'), 'Полный доступ', '390 ₽', '14 ноября'],
      [link('На другой стороне', 'book/other'), 'Глава', '190 ₽', '10 ноября'],
      [link('Город из стекла', 'book/glass'), 'Полный доступ', '490 ₽', '2 ноября'],
      [link('Тайны старого леса', 'book/forest'), 'Глава', '270 ₽', '25 октября']
    ])));
}
function notifications() {
  const unread = !state.profile.readNotifications;
  return screen('reader', 'Уведомления', 'Обновления, ответы и важные события',
    section('Фильтры', grid([tile('Фильтр', 'Все', 'Все уведомления'), tile('Фильтр', 'Непрочитанные', unread ? '3 новых' : 'Всё прочитано')]),
      button('Отметить всё прочитанным', 'mark-read', '', 'text-button link')) +
    section('Новые', unread ? events(readerEvents) : panel('', '<p>Новых уведомлений нет.</p>')));
}
function profileForm(kind, buttonText) {
  const name = escapeHTML(state.profile.name || (kind === 'author-start' ? '' : 'Алексей К.'));
  const about = escapeHTML(state.profile.about || '');
  const email = escapeHTML(state.profile.email || '');
  return `<form class="form panel" data-form="${kind}">
    <label>Имя<input name="name" value="${name}" placeholder="Ваше имя" required></label>
    <label>Почта<input name="email" type="email" value="${email}" placeholder="name@example.com"></label>
    <label>О себе<textarea name="about" placeholder="Коротко о себе">${about}</textarea></label>
    <button class="btn primary" type="submit">${buttonText}</button>
  </form>`;
}
function settings(mode, params) {
  const author = mode === 'author';
  const route = author ? 'author-settings' : 'settings';
  return screen(mode, author ? 'Профиль автора и настройки' : 'Профиль и настройки',
    author ? 'Управляйте публичным профилем и настройками аккаунта' : 'Управляйте профилем и настройками аккаунта',
    (author || params.has('edit') ? section(author ? 'Публичный профиль' : 'Личные данные', profileForm('profile', 'Сохранить изменения')) : '') +
    section(author ? 'Настройки аккаунта' : 'Личные данные и предпочтения', events([
      ['◎', 'Личные данные', 'Имя, почта и информация о себе', 'Изменить', route + '?edit=1'],
      ['♡', 'Предпочтения', 'Жанры и рекомендации', 'Настроить', 'reader-start'],
      ['✦', 'Уведомления', 'Обновления и события', 'Открыть', 'notifications'],
      ['⚙', 'Режим работы', 'Чтение и публикация историй', 'Перейти', author ? 'feed' : 'author-start']
    ])));
}
function works() {
  return screen('author', 'Мои произведения', 'Опубликованные истории и черновики',
    section('Все произведения', booksList(['port', 'glass', 'signal'], 'work')),
    link('+ Новое произведение', 'editor', 'btn primary'));
}
function editor(params) {
  const id = params.get('book');
  const title = escapeHTML(Object.hasOwn(books, id) ? books[id][0] : state.draft.title || '');
  const body = escapeHTML(state.draft.body || '');
  return screen('author', 'Редактор', 'Работайте над произведением и главами',
    section('Черновик', `<form class="form panel" data-form="draft">
      <label>Название произведения<input name="title" value="${title}" required></label>
      <label>Текст главы<textarea name="body" rows="10" placeholder="Начните писать главу">${body}</textarea></label>
      <button type="submit" class="btn primary">Сохранить черновик</button>
    </form>`));
}
function publications() {
  return screen('author', 'Публикации', 'Следите за состоянием и результатами публикаций',
    section('Активность публикаций', metrics([['Публикации', '24'], ['Просмотры', '8,6 тыс.'], ['Реакции', '1 280'], ['Комментарии', '86']]), link('Создать →', 'editor')) +
    section('Мои публикации', table(['Название', 'Статус', 'Просмотры', 'Дата'], [
      [link('Тихий порт · Глава 8', 'book/port'), 'Опубликовано', '1 240', 'Сегодня'],
      [link('Город из стекла · Глава 4', 'book/glass'), 'Опубликовано', '860', 'Вчера'],
      [link('Последний сигнал', 'editor?book=signal'), 'Черновик', '—', '12 ноября']
    ])));
}
function promotion() {
  return screen('author', 'Продвижение', 'Инструменты, которые помогают найти новых читателей',
    section('Инструменты продвижения', grid([
      tile('Публикация', 'Анонс публикации', 'Расскажите о новой главе.', 'violet', 'editor'),
      tile('Подборка', 'Подборки', 'Добавьте историю в тематическую подборку.', 'green', 'genre'),
      tile('Рекомендации', 'Анонсы', 'Поделитесь обновлениями с читателями.', 'sand', 'publications'),
      tile('События', 'Кампании', 'Отслеживайте результаты размещений.', 'blue', 'analytics')
    ])) + section('Активные кампании', events([
      ['↗', 'Анонс «Тихий порт»', 'Публикация в ленте', 'Открыть', 'publications'],
      ['✦', 'Новые миры', 'Тематическая подборка', 'Открыть', 'genre']
    ])));
}
function analytics() {
  return screen('author', 'Статистика', 'Просмотры, чтение и активность аудитории',
    section('Основные показатели', metrics([['Просмотры', '12,8 тыс.', '+18%'], ['Читатели', '2 460', '+12%'], ['Подписчики', '384', '+8%'], ['Дочитывания', '68%', '+5%']])) +
    section('Динамика произведений', grid([
      tile('Фэнтези', 'Тихий порт', '8,4 тыс. просмотров · 76% дочитываний', '', 'book/port'),
      tile('Фантастика', 'Город из стекла', '3,1 тыс. просмотров · 62% дочитываний', '', 'book/glass')
    ]), link('Все произведения →', 'works')));
}
function audience() {
  return screen('author', 'Аудитория', 'Узнайте больше о читателях и подписчиках',
    section('Ваши читатели', metrics([['Подписчики', '384'], ['Новые читатели', '128'], ['Активные читатели', '840'], ['Комментарии', '36']])) +
    section('Последняя активность', table(['Произведение', 'Читатели', 'Реакции', 'Комментарии'], [
      [link('Тихий порт', 'book/port'), '1 240', '128', '24'],
      [link('Город из стекла', 'book/glass'), '860', '98', '12'],
      [link('Последний сигнал', 'editor?book=signal'), '—', '—', '—']
    ])));
}
function monetization() {
  return screen('author', 'Монетизация', 'Доходы, платный доступ и выплаты',
    section('Финансовые показатели', metrics([['Доход', '18 420 ₽'], ['Продажи', '86'], ['К выплате', '6 800 ₽'], ['Конверсия', '6,8%']])) +
    section('Последние операции', table(['Произведение', 'Тип', 'Сумма', 'Статус'], [
      ['Тихий порт', 'Продажа', '390 ₽', 'Зачислено'],
      ['Город из стекла', 'Продажа', '490 ₽', 'Зачислено'],
      ['На другой стороне', 'Глава', '190 ₽', 'Зачислено']
    ])));
}
function readerStart() {
  const genres = [
    ['Фэнтези', 'Магия и другие миры', 'violet'], ['Детектив', 'Тайны и расследования', 'blue'],
    ['Романтика', 'Истории о чувствах', 'rose'], ['Фантастика', 'Будущее и технологии', 'green'],
    ['Драма', 'Сложные решения', 'sand'], ['Приключения', 'Путешествия и открытия', 'violet']
  ];
  return screen('public', 'Настройте свою ленту', 'Выберите жанры, чтобы получать подходящие рекомендации',
    section('Выберите любимые жанры', grid(genres.map(([genre, desc, tone]) =>
      `<button type="button" class="tile tone-${tone}" style="text-align:left" data-action="genres" data-value="${genre}" aria-pressed="${state.genres.includes(genre)}">
        ${eyebrow('Жанр' + (state.genres.includes(genre) ? ' · Выбрано' : ''))}<strong>${genre}</strong><p>${desc}</p></button>`)),
    link('Пропустить →', 'feed')) + '<div class="actions">' +
    link('Продолжить', 'feed', 'btn primary') + link('Хочу публиковать истории', 'author-start') + '</div>');
}
function authorStart() {
  return screen('public', 'Создайте профиль автора', 'Заполните профиль, чтобы начать публиковать произведения',
    section('Основная информация', profileForm('author-start', 'Создать профиль'), link('В студию →', 'studio')) +
    section('Следующий шаг', grid([
      tile('Редактор', 'Добавить произведение', 'Создайте первую историю.', '', 'editor'),
      tile('Студия', 'Открыть студию', 'Управляйте историями и аудиторией.', '', 'studio')
    ])));
}
function sitemap() {
  const groups = [
    ['Public Experience', [['home', 'Главная страница'], ['genre', 'Каталог произведений'], ['search', 'Поиск и результаты поиска'],
      ['book/port', 'Страница произведения'], ['author', 'Публичный профиль автора'], ['genre', 'Жанры и подборки'],
      ['book/port?read=1', 'Читалка'], ['login', 'Вход и регистрация']]],
    ['Reader Workspace', [['reader-start', 'Регистрация читателя'], ...readerLinks]],
    ['Author Workspace', [['author-start', 'Регистрация автора'], ...authorLinks]],
    ['Navigation & Flow', [['home', 'Просмотр публичных разделов'], ['feed', 'Вход в кабинет читателя'],
      ['search', 'Поиск произведения или автора'], ['continue', 'Продолжение чтения'], ['studio', 'Переход в студию автора'],
      ['editor', 'Создание произведения'], ['publications', 'Управление публикациями']]]
  ];
  return screen('map', 'ReadHub — структура платформы', 'Карта экранов и пользовательских сценариев',
    '<div class="map-grid">' + groups.map(([label, items]) =>
      panel('', '<nav aria-label="' + label + '">' +
        items.map(([route, title]) => link(title, route, '')).join('') + '</nav>', '', label)).join('') + '</div>');
}
function bookPage(id, params) {
  const [title, author, genre, chapters] = books[id];
  const chapter = Number(params.get('read'));
  const reading = Number.isInteger(chapter) && chapter >= 1 && chapter <= parseInt(chapters, 10);
  return screen('public', title, author + ' · ' + genre + ' · ' + chapters,
    reading ? section('Глава ' + chapter, '<article class="panel reading-text"><p>В сумерках город затих. За последним освещённым окном уже никого не было, и только ветер перебирал страницы книги, оставленной на подоконнике.</p></article>',
      link('К произведению →', 'book/' + id)) :
      booksList([id]) + '<div class="actions">' +
      link('Начать чтение', 'book/' + id + '?read=1', 'btn primary') +
      toggleButton('library', id, '♧ В библиотеку', '✓ В библиотеке') +
      toggleButton('favorites', id, '♡ В избранное', '♥ В избранном') + '</div>');
}
function login() {
  return screen('public', 'Войти в ReadHub', 'Откройте демонстрационный кабинет читателя или автора',
    '<div class="actions">' + link('Войти как читатель', 'feed', 'btn primary') + link('Войти как автор', 'studio', 'btn') + '</div>');
}

const pages = {
  feed, studio, sitemap, home: publicHome, search: searchPage, author: authorPage, genre: genrePage,
  subscriptions, library, continue: continuePage, favorites, history, purchases, notifications,
  settings: params => settings('reader', params), publications, promotion, analytics, audience, monetization,
  'author-settings': params => settings('author', params), 'reader-start': readerStart, 'author-start': authorStart,
  works, editor, login
};

function render() {
  const { path, params } = readRoute();
  const id = path.startsWith('book/') ? path.slice(5) : '';
  if (Object.hasOwn(books, id) && params.has('read') && state.history[0] !== id) {
    state.history = [id, ...state.history.filter(previous => previous !== id)];
    save();
  }
  const page = Object.hasOwn(books, id) ? bookPage(id, params) :
    Object.hasOwn(pages, path) ? pages[path](params) : feed();
  layout(page, path, params);
}

function layout(page, path, params, { user, focus = false } = {}) {
  const dashboard = page.mode === 'reader' || page.mode === 'author';
  const aside = dashboard ? (demoMode ? quickPanels(page.mode, path) :
    page.mode === 'reader' ? panel('Откройте новую историю', link('Перейти в каталог →', 'genre'), 'violet') :
      panel('Быстрые действия', '<div class="stack">' + link('Мои произведения', 'works', 'btn quiet') +
        link('Публикации', 'publications', 'btn quiet') + '</div>')) : '';
  document.title = page.title.replace(/&(?:amp|lt|gt|quot|#39);/g,
    entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[entity]) + ' · ReadHub';
  app.innerHTML = `${header(page.mode, path, path === 'search' ? params.get('q') || '' : '', user)}
    <div class="layout ${page.mode}">${dashboard ? sidebar(page.mode, path, user) : ''}
    <main id="content" tabindex="-1"><div class="page-head"><div><h1>${page.title}</h1><p>${page.desc}</p></div>${page.action}</div>
    <div class="sections">${page.body}</div></main>
    ${aside ? '<aside class="right" aria-label="Дополнительная информация">' + aside + '</aside>' : ''}</div>`;
  if (focus) document.querySelector('#content').focus({ preventScroll: true });
}

let notificationTimer;
function notify(message) {
  feedback.textContent = message;
  clearTimeout(notificationTimer);
  notificationTimer = setTimeout(() => { feedback.textContent = ''; }, 2500);
}
app.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  if (action === 'menu') {
    const open = document.querySelector('#workspace-nav').classList.toggle('open');
    control.setAttribute('aria-expanded', String(open));
    return;
  }
  if (!demoMode) return;
  if (action === 'notice' || action === 'refresh') {
    notify(action === 'refresh' ? 'Лента обновлена' : value);
    return;
  }
  if (action === 'feed') state.feed = value;
  if (['favorites', 'library', 'following', 'genres'].includes(action)) {
    state[action] = state[action].includes(value) ? state[action].filter(item => item !== value) : [...state[action], value];
  }
  if (action === 'mark-read') state.profile.readNotifications = true;
  save();
  render();
  [...app.querySelectorAll('button[data-action]')].find(button =>
    button.dataset.action === action && (button.dataset.value || '') === (value || ''))?.focus({ preventScroll: true });
});
app.addEventListener('submit', event => {
  const form = event.target;
  if (!demoMode && form.id !== 'search') return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (form.id === 'search') {
    const q = values.q.trim();
    if (q) location.hash = 'search?' + new URLSearchParams({ q });
    return;
  }
  if (form.dataset.form === 'draft') state.draft = values;
  else Object.assign(state.profile, values);
  save();
  if (form.dataset.form === 'author-start') location.hash = 'studio';
  else render();
  notify(form.dataset.form === 'draft' ? 'Черновик сохранён' : 'Профиль сохранён');
});
const live = demoMode ? null : createLiveApp({
  app, escapeHTML, layout, screen, section, panel, cover, link, button, chips, notify, readerLinks, authorLinks,
});
window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  if (live) {
    void live.load({ focus: true });
  } else {
    render();
    document.querySelector('#content').focus({ preventScroll: true });
  }
});
if (live) void live.load();
else render();
