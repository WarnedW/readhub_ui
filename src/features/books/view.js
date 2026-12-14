import { endpoint, listItems } from '../../shared/http.js';
import { authorRoute, bookRoute } from '../../shared/router.js';
import { cover, empty, escapeHTML as esc, link, list, panel, picture, screen, section } from '../../ui/components.js';
import { feedPage } from '../feed/api.js';

export const bookStatus = { draft: 'Черновик', published: 'Опубликовано', archived: 'В архиве' };
const completion = { ongoing: 'В процессе', completed: 'Завершено' };

export const editorRoute = (book, chapter) => endpoint('editor', { book, chapter });

export function bookCard(book, editing = false) {
  const title = esc(book.title);
  const author = book.author;
  const details = [book.genre, editing ? bookStatus[book.status] : completion[book.completion_status], book.age_rating > 0 ? book.age_rating + '+' : '']
    .filter(Boolean).map(esc).join(' · ');
  const route = editing ? editorRoute(book.id) : bookRoute(book.id);
  return `<article class="book">${picture(book.cover_url, 'picture-cover', cover(title, 'violet'))}
    <div class="book-info">
      ${link(title, route, 'book-title')}
      ${author?.id && !editing ? '<p>' + link(esc(author.display_name), authorRoute(author.id)) + '</p>' : ''}
      ${details ? '<p class="muted">' + details + '</p>' : ''}
    </div>
  </article>`;
}

export function more(path, pagination) {
  return `<div class="actions page-links">
    ${pagination.offset > 0 ? link('← К началу списка', endpoint(path, { q: pagination.q, seed: pagination.seed }), 'btn') : ''}
    ${pagination.next != null ? link('Следующая страница →', endpoint(path, { q: pagination.q, seed: pagination.seed, offset: pagination.next }), 'btn') : ''}
  </div>`;
}

export function createCatalog(api, feed) {
  async function catalog(params, signal, searching = false) {
    const q = searching ? params.get('q')?.trim() || '' : '';
    if (searching && (q.length < 3 || q.length > 255)) {
      return empty('Введите от 3 до 255 символов названия книги.');
    }
    const books = await api.list({
      query: q,
      offset: params.get('offset'),
      seed: searching ? undefined : params.get('seed'),
    }, signal);
    const title = q ? 'Найдено по запросу «' + esc(q) + '»' : 'Произведения';
    return section(title, list(listItems(books), book => bookCard(book), q ? 'Попробуйте другое название.' : 'Опубликованных книг пока нет.') +
      more(searching ? 'search' : 'genre', { next: books.next_offset, offset: books.offset, q, seed: books.seed }));
  }

  async function book(id, params, signal, user) {
    const [details, source] = await Promise.all([api.book(id, signal), api.chapters(id, signal)]);
    const chapters = listItems(source);
    const summary = bookCard(details);
    const chapterId = params.get('read');
    if (chapterId) {
      const current = chapters.find(chapter => chapter.id === chapterId);
      if (!current) return screen('public', 'Глава недоступна', esc(details.title), empty('Проверьте оглавление книги.'), link('К произведению', bookRoute(id), 'btn'));
      const editor = user?.id === details.author.id ? link('Открыть текст в редакторе', editorRoute(id, chapterId), 'btn primary') : '';
      return screen('public', esc(current.title), esc(details.title),
        empty('Чтение полных глав пока недоступно. В ленте можно читать отрывки.') + '<div class="actions">' +
          link('К произведению', bookRoute(id), 'btn') + link('Лента', 'feed', 'btn') + editor + '</div>');
    }
    return screen('public', esc(details.title), esc(details.author.display_name), summary +
      (details.description ? panel('', '<div class="excerpt-text">' + esc(details.description) + '</div>') : '') +
      section('Оглавление', list(chapters, chapter => panel('', link(
        'Глава ' + esc(chapter.number) + '. ' + esc(chapter.title), endpoint(bookRoute(id), { read: chapter.id }), 'book-title')),
      'Опубликованных глав пока нет.')));
  }

  async function authors(signal) {
    const page = await feedPage(null, null, signal);
    const authors = new Map(listItems(page).map(item => [item.author_id, item.author_name]));
    return list([...authors], ([id, name]) => panel('', link(esc(name), authorRoute(id), 'book-title')),
      'Здесь появятся авторы из ленты.');
  }

  async function author(id, signal) {
    const [profile, loaded, published] = await Promise.allSettled([
      api.author(id, signal), feed.load(id, signal), api.authorBooks(id, signal),
    ]);
    if (profile.status === 'rejected') throw profile.reason;
    const value = profile.value;
    const requests = published.status === 'fulfilled' && Array.isArray(published.value.books)
      ? published.value.books.map(bookId => api.book(bookId, signal))
      : [];
    const books = (await Promise.allSettled(requests)).flatMap(item => item.status === 'fulfilled' ? [item.value] : []);
    const avatar = picture(value.avatar_url, 'picture-avatar', '');
    const bio = value.bio ? '<div class="excerpt-text">' + esc(value.bio) + '</div>' : '';
    const works = section('Произведения', published.status === 'fulfilled'
      ? list(books, book => bookCard(book), 'Опубликованных книг пока нет.')
      : empty('Список книг сейчас недоступен.'));
    const excerpts = loaded.status === 'fulfilled' ? loaded.value : { body: empty('Лента автора сейчас недоступна.') };
    return {
      page: screen('public', esc(value.display_name), 'Профиль автора', (bio || avatar ? panel('', avatar + bio) : '') + works + excerpts.body),
      click: excerpts.click,
    };
  }

  return { catalog, book, authors, author };
}
