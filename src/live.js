import { endpoint, listItems, request } from './api.js';
import { createFeedView } from './feed.js';

const sessionKey = 'readhub.session.v1';
const bookRoute = id => 'book/' + encodeURIComponent(id);
const authorRoute = id => 'author/' + encodeURIComponent(id);
const chapterRoute = (bookId, chapterId) => endpoint(bookRoute(bookId), { read: chapterId });
const id = value => encodeURIComponent(value);
const bookStatus = { ongoing: 'В процессе', completed: 'Завершено', draft: 'Черновик', published: 'Опубликовано' };

const titles = {
  feed: ['reader', 'Ваша лента', 'Истории и авторы, которые могут вам понравиться'],
  home: ['public', 'Истории, которые остаются с вами', 'Открывайте новые миры и читайте в своём ритме'],
  genre: ['public', 'Каталог произведений', 'Выберите жанр или найдите произведение через поиск'],
  search: ['public', 'Результаты поиска', 'Поиск по произведениям, авторам и жанрам'],
  book: ['public', 'Произведение', 'Описание и главы'],
  author: ['public', 'Авторы', 'Произведения и отрывки авторов ReadHub'],
  login: ['public', 'Войти в ReadHub', 'Войдите, чтобы ставить реакции и публиковать отрывки'],
  register: ['public', 'Регистрация', 'Создайте аккаунт ReadHub'],
  settings: ['reader', 'Профиль и настройки', 'Личные данные аккаунта'],
  studio: ['author', 'Студия автора', 'Управляйте произведениями и публикациями'],
  works: ['author', 'Мои произведения', 'Опубликованные истории и черновики'],
  editor: ['author', 'Редактор', 'Работайте над произведением и главами'],
  publications: ['author', 'Публикации', 'Отрывки, опубликованные в ленте'],
  'author-start': ['author', 'Создайте профиль автора', 'Заполните профиль, чтобы публиковать произведения'],
  'author-settings': ['author', 'Профиль автора и настройки', 'Управляйте публичным профилем'],
};

function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey));
    return saved?.accessToken && saved.expiresAt > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

export function createLiveApp(ui) {
  const { app, escapeHTML: esc, layout, screen, section, panel, cover, link, button, chips, notify } = ui;
  let session = readSession();
  let active;
  let returnTo = 'feed';

  function store(value) {
    session = value;
    try {
      if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
      else sessionStorage.removeItem(sessionKey);
    } catch { /* The in-memory session remains available. */ }
  }

  const account = {
    get token() { return session?.expiresAt > Date.now() ? session.accessToken : null; },
    get user() { return this.token ? session.user : null; },
    login() {
      if (!/^(login|register)$/.test(location.hash.slice(1))) returnTo = location.hash.slice(1) || 'feed';
      if (session) {
        store(null);
        feed.clearReactions();
      }
      location.hash = 'login';
    },
  };
  const feed = createFeedView(ui, account);
  const api = (service, path, options) => request(service, path, { token: account.token, ...options });
  const empty = text => panel('', '<p>' + esc(text) + '</p>');
  const stack = html => '<div class="stack">' + html + '</div>';
  const list = (items, render, placeholder) => items.length ? stack(items.map(render).join('')) : empty(placeholder);

  const profileName = user => user?.displayName || user?.display_name || user?.email || '';
  const bookAuthor = book => book.author || {};
  function bookCard(book, editing = false) {
    const title = esc(book.title);
    const author = bookAuthor(book);
    const match = author.id && profileName(author) ? link(esc(profileName(author)), authorRoute(author.id)) : '';
    const subtitle = [book.genre?.name, bookStatus[book.status]].filter(Boolean).map(esc).join(' · ');
    const route = editing ? endpoint('editor', { book: book.id }) : bookRoute(book.id);
    return `<article class="book">${cover(title, 'violet')}<div class="book-info">
      ${link(title, route, 'book-title')}
      ${match ? '<p>' + match + '</p>' : ''}
      ${subtitle ? '<p class="muted">' + subtitle + '</p>' : ''}
    </div></article>`;
  }

  function more(route, cursor) {
    if (!cursor || typeof cursor !== 'string') return '';
    const [path, query] = route.split('?');
    const params = new URLSearchParams(query);
    params.set('cursor', cursor);
    return '<div class="actions page-links">' + link('Следующая страница →', path + '?' + params, 'btn') + '</div>';
  }

  async function catalog(params, signal) {
    const genreId = params.get('genreId');
    const [genres, books] = await Promise.allSettled([
      api('books', '/genres', { signal }),
      api('books', endpoint('/books', { genreId, cursor: params.get('cursor') }), { signal }),
    ]);
    if (books.status === 'rejected') throw books.reason;
    const genresList = genres.status === 'fulfilled' ? listItems(genres.value) : [];
    const filter = genresList.length ? chips([
      ['Все жанры', 'genre'],
      ...genresList.map(genre => [esc(genre.name), endpoint('genre', { genreId: genre.id })]),
    ], esc(genresList.find(genre => genre.id === genreId)?.name || 'Все жанры')) : '';
    return filter + section('Произведения', list(listItems(books.value), book => bookCard(book), 'Книг пока нет.') +
      more(endpoint('genre', { genreId }), books.value.nextCursor));
  }

  async function search(params, signal) {
    const q = params.get('q')?.trim();
    if (!q) return empty('Введите название книги или имя автора в поле поиска.');
    const data = await api('books', endpoint('/search', { q, cursor: params.get('cursor') }), { signal });
    const authors = entry => panel('', link(esc(profileName(entry)), authorRoute(entry.id), 'book-title'));
    return section('Найдено по запросу «' + esc(q) + '»', list(listItems(data), ({ type, data: entry }) => {
      if (type === 'book') return bookCard(entry);
      if (type === 'author') return authors(entry);
      return panel('', link(esc(entry.name), endpoint('genre', { genreId: entry.id }), 'book-title'));
    }, 'Попробуйте другое название, имя автора или жанр.') + more(endpoint('search', { q }), data.nextCursor));
  }

  async function openBook(bookId, params, signal) {
    const path = '/books/' + id(bookId);
    const chapterId = params.get('read');
    if (chapterId) {
      const chapter = await api('books', path + '/chapters/' + id(chapterId), { signal });
      const value = chapter.chapter || chapter;
      const text = chapter.bodyText ?? value.body_text ?? value.bodyText ?? value.content ?? value.text;
      if (typeof text !== 'string') throw new Error('В ответе сервиса нет текста главы.');
      const previous = chapter.previous ? link('← Предыдущая', chapterRoute(bookId, chapter.previous.id), 'btn') : '';
      const next = chapter.next ? link('Следующая →', chapterRoute(bookId, chapter.next.id), 'btn') : '';
      return screen('public', esc(value.title || 'Глава'), esc(chapter.book?.title || ''),
        `<div class="actions">${link('К произведению', bookRoute(bookId), 'btn')}${previous}${next}</div>
        <article class="panel reading-text excerpt-text">${esc(text)}</article>`);
    }
    const detail = await api('books', path, { signal });
    const book = detail.book || detail;
    const cursor = params.get('cursor');
    const chapters = !cursor && detail.chapters ? detail.chapters : await api('books', endpoint(path + '/chapters', { cursor }), { signal });
    const chapterList = listItems(chapters);
    const start = detail.firstFreeChapterId || chapterList.find(chapter => !chapter.access || chapter.access.state === 'available')?.id;
    const about = detail.description || book.description;
    return screen('public', esc(book.title), esc(profileName(bookAuthor(book))),
      (about ? panel('', '<div class="excerpt-text">' + esc(about) + '</div>') : '') +
      section('Оглавление', list(chapterList, chapter => {
        const label = esc(chapter.title || 'Глава');
        return panel('', chapter.access?.state === 'coming_soon' ? label + ' <small>Скоро</small>' :
          link(label, chapterRoute(bookId, chapter.id), 'book-title') +
          (chapter.access?.state === 'locked' ? ' <small>Закрытая глава</small>' : ''));
      }, 'Опубликованных глав пока нет.') + more(bookRoute(bookId), chapters.nextCursor)),
      start ? link('Начать чтение', chapterRoute(bookId, start), 'btn primary') : '');
  }

  function authForm(register) {
    return `<form class="form panel auth-form" data-live-form="${register ? 'register' : 'login'}">
      ${register ? '<label>Имя<input name="displayName" autocomplete="name" required></label>' : ''}
      <label>Почта<input type="email" name="email" autocomplete="email" required></label>
      <label>Пароль<input type="password" name="password" autocomplete="${register ? 'new-password' : 'current-password'}"
        ${register ? 'minlength="8"' : ''} required></label>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">${register ? 'Зарегистрироваться' : 'Войти'}</button>
      ${register ? link('Уже есть аккаунт? Войти', 'login') : link('Создать аккаунт', 'register')}
    </form>`;
  }

  function authorForm() {
    const author = account.user.author || {};
    return `<form class="form panel auth-form" data-live-form="author-profile">
      <label>Публичное имя<input name="displayName" value="${esc(profileName(author) || profileName(account.user))}" required></label>
      <label>О себе<textarea name="bio">${esc(author.bio || '')}</textarea></label>
      <p class="form-error" role="alert" hidden></p>
      <button class="btn primary" type="submit">Сохранить профиль</button></form>`;
  }

  async function editor(params, signal) {
    const bookId = params.get('book');
    const chapterId = params.get('chapter');
    if (!bookId) {
      const genres = listItems(await api('books', '/genres', { signal }));
      if (!genres.length) return empty('В каталоге пока нет жанров для нового произведения.');
      return `<form class="form panel" data-live-form="new-book">
        <label>Название произведения<input name="title" required></label>
        <label>Жанр<select name="genreId">${genres.map(genre => `<option value="${esc(genre.id)}">${esc(genre.name)}</option>`).join('')}</select></label>
        <label>Описание<textarea name="description"></textarea></label>
        <p class="form-error" role="alert" hidden></p><button class="btn primary" type="submit">Сохранить произведение</button>
      </form>`;
    }
    const base = '/me/author/books/' + id(bookId);
    if (!chapterId) {
      const [book, chapters] = await Promise.all([
        api('books', base, { signal }),
        api('books', endpoint(base + '/chapters', { cursor: params.get('cursor') }), { signal }),
      ]);
      return section(esc(book.title), list(listItems(chapters), chapter =>
        panel('', link(esc(chapter.title), endpoint('editor', { book: bookId, chapter: chapter.id }), 'book-title')),
      'Глав пока нет.') + more(endpoint('editor', { book: bookId }), chapters.nextCursor),
      link('+ Добавить главу', endpoint('editor', { book: bookId, chapter: 'new' }), 'btn primary'));
    }
    const chapter = chapterId === 'new' ? null : await api('books', base + '/chapters/' + id(chapterId), { signal });
    const published = chapter?.status === 'published';
    return `<form class="form panel" data-live-form="chapter" data-book="${esc(bookId)}"
      data-chapter="${esc(chapterId)}" data-revision="${esc(chapter?.revision ?? '')}">
      <label>Название главы<input name="title" value="${esc(chapter?.title || '')}" required></label>
      <label>Текст главы<textarea name="bodyText" rows="12" required>${esc(chapter?.bodyText || '')}</textarea></label>
      <p class="form-error" role="alert" hidden></p>
      <div class="actions">
        <button class="btn primary" type="submit" value="save">Сохранить главу</button>
        ${chapter && !published ? '<button class="btn" type="submit" value="publish">Опубликовать сохранённую главу</button>' : ''}
        ${published ? '<button class="btn" type="submit" value="excerpt">Опубликовать выделенный отрывок</button>' : ''}
      </div>
      ${published ? '<small>Выделите фрагмент в сохранённом тексте главы, чтобы опубликовать его в ленте.</small>' : ''}
    </form>`;
  }

  async function handleForm(form, submitter) {
    const type = form.dataset.liveForm;
    const data = Object.fromEntries(new FormData(form));
    if (type === 'login' || type === 'register') {
      const result = await request('auth', '/auth/' + type, { method: 'POST', body: data });
      const accessToken = result.accessToken ?? result.access_token;
      const lifetime = Number(result.expiresInSeconds ?? result.expires_in);
      if (!accessToken) throw new Error('Сервис авторизации не вернул токен входа.');
      const user = result.user || await request('auth', '/me', { token: accessToken });
      if (!form.isConnected) return;
      feed.clearReactions();
      store({ accessToken, user, expiresAt: Date.now() + (lifetime > 0 ? lifetime : 900) * 1000 });
      location.hash = returnTo;
      return;
    }
    if (!account.token) {
      account.login();
      return;
    }
    if (type === 'author-profile') {
      const author = await api('books', '/me/author-profile', { method: 'PUT', body: data });
      if (!form.isConnected) return;
      store({ ...session, user: { ...session.user, author } });
      location.hash = 'studio';
      return;
    }
    if (type === 'new-book') {
      const book = await api('books', '/me/author/books', { method: 'POST', body: data });
      if (form.isConnected) location.hash = endpoint('editor', { book: book.id });
      return;
    }
    const { book, chapter, revision } = form.dataset;
    const base = '/me/author/books/' + id(book) + '/chapters';
    const bodyField = form.elements.bodyText;
    if (submitter?.value === 'excerpt') {
      if (bodyField.value !== bodyField.defaultValue) throw new Error('Сначала сохраните изменения в главе.');
      const text = bodyField.value.slice(bodyField.selectionStart, bodyField.selectionEnd);
      await feed.publish(book, chapter, text);
      if (form.isConnected) notify('Отрывок опубликован');
      return;
    }
    if (submitter?.value === 'publish') {
      if ([...form.elements].some(control => 'defaultValue' in control && control.value !== control.defaultValue)) {
        throw new Error('Сначала сохраните изменения в главе.');
      }
      await api('books', base + '/' + id(chapter) + '/publish', { method: 'POST', body: { expectedRevision: Number(revision) } });
      if (form.isConnected) await load();
      return;
    }
    const isNew = chapter === 'new';
    const saved = await api('books', isNew ? base : base + '/' + id(chapter), {
      method: isNew ? 'POST' : 'PATCH',
      body: isNew ? data : { ...data, expectedRevision: Number(revision) },
    });
    if (!form.isConnected) return;
    if (isNew) location.hash = endpoint('editor', { book, chapter: saved.id });
    else await load();
    notify('Глава сохранена');
  }

  async function load({ focus = false } = {}) {
    active?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    active = controller;
    const hash = location.hash.slice(1) || 'feed';
    const [rawPath, query] = hash.split('?');
    const [path, encodedId] = rawPath.split('/');
    const params = new URLSearchParams(query);
    const meta = titles[path] || ['public', 'Раздел ReadHub', ''];
    const render = (view, options = {}) => {
      if (signal.aborted) return;
      layout(typeof view === 'string' ? screen(...meta, view) : view, rawPath, params, {
        user: account.user,
        focus,
        ...options,
      });
    };
    render('<p class="muted" role="status">Загрузка…</p>', { focus: false });
    let routeId;
    try {
      routeId = encodedId ? decodeURIComponent(encodedId) : '';
      const guestOnly = path === 'login' || path === 'register';
      if (guestOnly) {
        render(authForm(path === 'register'));
        return;
      }
      if ((meta[0] === 'author' || path === 'settings') && !account.token) {
        returnTo = hash;
        render(screen('public', meta[1], meta[2], empty('Войдите, чтобы открыть этот раздел.') + link('Войти', 'login', 'btn primary')));
        return;
      }
      if (path === 'feed' || (path === 'author' && routeId) || path === 'publications') {
        const authorId = path === 'publications' ? account.user.author?.id || account.user.id : routeId;
        if (path === 'publications' && !authorId) {
          render(empty('Для публикаций нужен профиль автора.') + link('Создать профиль', 'author-start', 'btn primary'));
          return;
        }
        const loaded = await feed.load(authorId, signal, path === 'publications');
        if (signal.aborted) return;
        controller.feedClick = loaded.click;
        render(path === 'author' ? loaded.render('public', 'Лента автора', 'Отрывки из произведений автора') : loaded.body);
        return;
      }
      if (path === 'home') {
        render(panel('', '<p>Откройте ленту опубликованных отрывков или найдите историю в каталоге.</p><div class="actions page-links">' +
          link('Открыть ленту', 'feed', 'btn primary') + link('Каталог', 'genre', 'btn') + '</div>'));
      } else if (path === 'genre') {
        render(await catalog(params, signal));
      } else if (path === 'search') {
        render(await search(params, signal));
      } else if (path === 'book' && routeId) {
        render(await openBook(routeId, params, signal));
      } else if (path === 'author') {
        const authors = await api('books', endpoint('/authors', { cursor: params.get('cursor') }), { signal });
        render(list(listItems(authors), author => panel('', link(esc(profileName(author)), authorRoute(author.id), 'book-title')),
          'Авторы пока не добавлены.') + more('author', authors.nextCursor));
      } else if (path === 'settings') {
        render(panel(esc(profileName(account.user)), '<p>' + esc(account.user.email || '') + '</p>') +
          button('Выйти', 'live-logout'));
      } else if (path === 'author-start' || path === 'author-settings') {
        render(authorForm());
      } else if (path === 'studio') {
        render('<div class="actions">' + link('Мои произведения', 'works', 'btn primary') +
          link('Публикации', 'publications', 'btn') + link('Профиль автора', 'author-settings', 'btn') + '</div>');
      } else if (path === 'works') {
        const books = await api('books', endpoint('/me/author/books', { cursor: params.get('cursor') }), { signal });
        render(screen(...meta, list(listItems(books), book => bookCard(book, true), 'Произведений пока нет.') +
          more('works', books.nextCursor), link('+ Новое произведение', 'editor', 'btn primary')));
      } else if (path === 'editor') {
        render(await editor(params, signal));
      } else {
        const title = [...ui.readerLinks, ...ui.authorLinks].find(([route]) => route === path)?.[1];
        render(screen('public', title || meta[1], '', empty('Этот раздел пока доступен в макете.') +
          `<a class="btn" href="?demo=1#${esc(rawPath)}">Открыть макет</a>`));
      }
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 401 && account.token) {
        account.login();
        return;
      }
      const message = error.status === 403 && error.data?.chapter ? 'Для чтения главы нужен доступ.' : error.message;
      render(`<div class="panel" role="alert"><p>${esc(message)}</p>
        <div class="actions page-links">${button('Повторить', 'live-refresh')}
        ${path === 'book' && routeId ? link('К произведению', bookRoute(routeId), 'btn') : ''}</div>
      </div>`);
    }
  }

  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (control?.dataset.feedAction) active?.feedClick?.(control);
    if (control?.dataset.action === 'live-refresh') void load();
    if (control?.dataset.action === 'live-logout') {
      store(null);
      feed.clearReactions();
      location.hash = 'feed';
    }
  });

  app.addEventListener('submit', async event => {
    const form = event.target;
    if (!form.dataset.liveForm) return;
    event.preventDefault();
    const buttons = [...form.querySelectorAll('button[type="submit"]')];
    const error = form.querySelector('.form-error');
    error.hidden = true;
    buttons.forEach(button => { button.disabled = true; });
    try {
      await handleForm(form, event.submitter);
    } catch (failure) {
      if (!form.isConnected) return;
      if (failure.status === 401 && account.token && !['login', 'register'].includes(form.dataset.liveForm)) {
        account.login();
      } else {
        error.textContent = failure.message;
        error.hidden = false;
      }
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  });

  return { load };
}
