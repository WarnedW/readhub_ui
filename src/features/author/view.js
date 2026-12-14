import { listItems } from '../../shared/http.js';
import { authorRoute, bookRoute } from '../../shared/router.js';
import { empty, escapeHTML as esc, link, list, panel, picture, screen, section } from '../../ui/components.js';
import { bookCard, bookStatus, editorRoute, more } from '../books/view.js';

const actionError = '<p class="form-error" role="alert" hidden></p>';

function form(action, fields, label, { book = '', chapter = '', css = '', extra = '' } = {}) {
  return `<form class="form panel ${css}" data-author-form="${action}" data-book="${esc(book)}" data-chapter="${esc(chapter)}">
    ${fields}${actionError}<div class="actions">
      <button class="btn primary" type="submit">${label}</button>${extra}
    </div>
  </form>`;
}

function statusForm(type, id, action, label) {
  return `<form class="status-form" data-author-form="${action}-${type}" data-${type}="${esc(id)}">
    <button class="btn ${action === 'publish' ? 'primary' : ''}" type="submit">${label}</button>${actionError}
  </form>`;
}

function uploadForm(action, label, options) {
  const input = '<label>Файл JPEG, PNG или WebP до 5 МБ<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required></label>';
  return form(action, input, label, options);
}

function selectedText(original, start, end) {
  // Textareas normalize CRLF to LF. Translate the selection back to offsets in the saved text.
  for (const match of original.matchAll(/\r\n/g)) {
    if (match.index < start) start += 1;
    if (match.index < end) end += 1;
  }
  return original.slice(start, end);
}

export function createAuthorViews(api, feed, account) {
  const chapterText = new WeakMap();
  let cachedAuthor;
  let cacheUser;
  const clear = () => { cachedAuthor = undefined; cacheUser = undefined; };

  async function ownProfile(signal) {
    if (cachedAuthor !== undefined && cacheUser === account.user.id) return cachedAuthor;
    const owner = account.user.id;
    let profile;
    try {
      profile = await api.ownAuthor(signal);
    } catch (error) {
      if (error.status !== 404) throw error;
      profile = null;
    }
    if (!signal?.aborted && account.user?.id === owner) {
      cachedAuthor = profile;
      cacheUser = owner;
    }
    return profile;
  }

  function profile(author, name) {
    const displayName = author?.display_name || name;
    return form('profile', `<label>Публичное имя<input name="display_name" maxlength="255" value="${esc(displayName)}" required></label>
      <label>Имя<input name="first_name" maxlength="255" value="${esc(author?.first_name || '')}"></label>
      <label>Фамилия<input name="last_name" maxlength="255" value="${esc(author?.last_name || '')}"></label>
      <label>О себе<textarea name="bio">\n${esc(author?.bio || '')}</textarea></label>`,
    author ? 'Сохранить профиль' : 'Создать профиль', { css: 'auth-form' }) +
      (author ? section('Аватар', picture(author.avatar_url, 'picture-avatar', '') +
        uploadForm('avatar', 'Загрузить аватар', { css: 'auth-form' }), link('Публичный профиль →', authorRoute(author.id))) : '');
  }

  function bookForm(book) {
    return form('book', `<label>Название произведения<input name="title" maxlength="255" value="${esc(book?.title || '')}" required></label>
      <label>Жанр<input name="genre" maxlength="100" value="${esc(book?.genre || '')}"></label>
      <label>Описание<textarea name="description">\n${esc(book?.description || '')}</textarea></label>
      <label>Теги через запятую<input name="tags" value="${esc((book?.tags || []).join(', '))}"></label>
      <label>Возрастное ограничение<select name="age_rating">${[0, 6, 12, 16, 18].map(age =>
        `<option value="${age}" ${book?.age_rating === age ? 'selected' : ''}>${age}+</option>`).join('')}</select></label>
      <label>Язык<input name="language" maxlength="35" value="${esc(book?.language || 'ru')}" required></label>
      <label>Состояние<select name="completion_status"><option value="ongoing">В процессе</option>
        <option value="completed" ${book?.completion_status === 'completed' ? 'selected' : ''}>Завершено</option>
      </select></label>`, book ? 'Сохранить произведение' : 'Создать черновик', { book: book?.id });
  }

  async function editor(params, signal) {
    const bookId = params.get('book');
    const chapterId = params.get('chapter');
    if (!bookId) return bookForm();
    if (!chapterId) {
      const [book, result] = await Promise.all([api.ownBook(bookId, signal), api.ownChapters(bookId, signal)]);
      const chapters = listItems(result);
      const actions = `<div class="actions">
        ${book.status === 'published' ? link('Открыть в каталоге', bookRoute(bookId), 'btn') : statusForm('book', bookId, 'publish', 'Опубликовать книгу')}
        ${book.status !== 'archived' ? statusForm('book', bookId, 'archive', 'Архивировать книгу') : ''}
      </div>`;
      return screen('author', esc(book.title), bookStatus[book.status] || '',
        actions + bookForm(book) +
        section('Обложка', picture(book.cover_url, 'picture-cover', '') + uploadForm('cover', 'Загрузить обложку', { book: bookId, css: 'auth-form' })) +
        section('Главы', list(chapters, chapter => panel('', link(
          esc(chapter.number + '. ' + chapter.title), editorRoute(bookId, chapter.id), 'book-title') +
          '<p>' + esc(bookStatus[chapter.status] || '') + '</p>'), 'Глав пока нет.'),
        link('+ Добавить главу', editorRoute(bookId, 'new'), 'btn primary')));
    }
    const isNew = chapterId === 'new';
    const result = await (isNew ? api.ownChapters(bookId, signal) : api.ownChapter(chapterId, signal));
    if (!isNew && result.book_id !== bookId) return empty('Глава не найдена в этом произведении.');
    const chapter = isNew ? null : result;
    const number = chapter?.number || Math.max(0, ...listItems(result).map(row => row.number)) + 1;
    const original = chapter?.text || '';
    const actions = chapter ? `<div class="actions">
      ${chapter.status !== 'published' ? statusForm('chapter', chapterId, 'publish', 'Опубликовать главу') : ''}
      ${chapter.status !== 'archived' ? statusForm('chapter', chapterId, 'archive', 'Архивировать главу') : ''}
    </div>` : '';
    const excerpt = chapter?.status === 'published'
      ? '<button class="btn" type="submit" value="excerpt">Опубликовать выделенный отрывок</button>' : '';
    const editor = form('chapter', `<label>Номер главы<input type="number" min="1" step="1" name="number" value="${esc(number)}" required></label>
      <label>Название главы<input name="title" maxlength="255" value="${esc(chapter?.title || '')}" required></label>
      <label>Текст главы<textarea name="text" rows="12">\n${esc(original)}</textarea></label>
      ${excerpt ? '<small>Выделите фрагмент сохранённого текста. Для появления отрывка в ленте книга и глава должны быть опубликованы.</small>' : ''}`,
      'Сохранить главу', { book: bookId, chapter: chapterId, extra: excerpt });
    return {
      page: screen('author', chapter ? esc(chapter.title) : 'Новая глава', chapter ? bookStatus[chapter.status] : '',
        link('← К произведению', editorRoute(bookId), 'btn') + actions + editor),
      afterRender(app) { chapterText.set(app.querySelector('[data-author-form="chapter"]'), original); },
    };
  }

  async function view(path, params, signal) {
    const author = await ownProfile(signal);
    if (path === 'author-start' || path === 'author-settings') return profile(author, account.user.name);
    if (!author) return empty('Создайте публичный профиль, чтобы публиковать произведения.') +
      link('Создать профиль', 'author-start', 'btn primary');

    if (path === 'studio') return '<div class="actions">' + link('Мои произведения', 'works', 'btn primary') +
      link('Публикации', 'publications', 'btn') + link('Профиль автора', 'author-settings', 'btn') + '</div>';
    if (path === 'works') {
      const books = await api.ownBooks(params.get('offset'), signal);
      return screen('author', 'Мои произведения', 'Опубликованные истории, черновики и архив',
        list(listItems(books), book => bookCard(book, true), 'Произведений пока нет.') +
        more('works', { next: books.next_offset, offset: books.offset }), link('+ Новое произведение', 'editor', 'btn primary'));
    }
    if (path === 'publications') {
      const excerpts = await feed.load(author.id, signal, true);
      return { page: screen('author', 'Публикации', 'Отрывки, опубликованные в ленте', excerpts.body), click: excerpts.click };
    }
    return editor(params, signal);
  }

  async function submit(form, submitter) {
    const action = form.dataset.authorForm;
    const { book, chapter } = form.dataset;
    const data = Object.fromEntries(new FormData(form));
    if (action === 'profile') {
      const author = await ownProfile();
      await api.saveAuthor({ ...data, first_name: data.first_name.trim() || null, last_name: data.last_name.trim() || null }, Boolean(author));
      clear();
      return { route: 'studio', message: 'Профиль сохранён' };
    }
    if (action === 'avatar' || action === 'cover') {
      if (data.file.size > 5 * 1024 * 1024) throw new Error('Файл должен быть не больше 5 МБ.');
      const body = new FormData(form);
      if (action === 'avatar') await api.uploadAvatar(body);
      else await api.uploadCover(book, body);
      clear();
      return { message: 'Изображение загружено' };
    }
    if (action === 'book') {
      const saved = await api.saveBook({ ...data, genre: data.genre.trim() || null,
        tags: data.tags.split(',').map(tag => tag.trim()).filter(Boolean), age_rating: Number(data.age_rating) }, book);
      return { route: editorRoute(saved.id), message: 'Произведение сохранено' };
    }
    if (action === 'chapter') {
      if (submitter?.value === 'excerpt') {
        const original = chapterText.get(form);
        const field = form.elements.text;
        if (field.value !== original.replace(/\r\n?/g, '\n')) throw new Error('Сначала сохраните изменения в главе.');
        await feed.publish(book, chapter, selectedText(original, field.selectionStart, field.selectionEnd));
        return { message: 'Отрывок опубликован', reload: false };
      }
      const saved = await api.saveChapter(book, chapter === 'new' ? null : chapter, { ...data, number: Number(data.number) });
      return { route: editorRoute(book, saved.id), message: 'Глава сохранена' };
    }
    if (action.startsWith('archive') && !window.confirm('Переместить в архив?')) return { reload: false };
    const changes = {
      'publish-book': [api.publishBook, book, 'Книга опубликована'],
      'archive-book': [api.archiveBook, book, 'Книга перемещена в архив'],
      'publish-chapter': [api.publishChapter, chapter, 'Глава опубликована'],
      'archive-chapter': [api.archiveChapter, chapter, 'Глава перемещена в архив'],
    };
    const [mutate, target, message] = changes[action];
    await mutate(target);
    return { message };
  }

  return { view, submit, clear };
}
