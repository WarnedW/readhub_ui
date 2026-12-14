import { endpoint, request } from '../../shared/http.js';
import { pathId } from '../../shared/router.js';

export function createBooksApi(session) {
  const publicGet = (path, signal) => request('books', path, { signal });
  const own = (path, options) => session.authorized(token => request('books', path, { ...options, token }));
  const book = id => '/books/' + pathId(id);
  const ownBook = id => '/books/me/' + pathId(id);
  const chapter = id => '/chapters/' + pathId(id);

  return {
    list: (query, signal) => publicGet(endpoint('/books', { limit: 20, ...query }), signal),
    book: (id, signal) => publicGet(book(id), signal),
    chapters: (id, signal) => publicGet(book(id) + '/chapters', signal),
    author: (id, signal) => publicGet('/authors/' + pathId(id), signal),
    authorBooks: (id, signal) => publicGet('/books/authors/' + pathId(id) + '/published', signal),
    ownAuthor: signal => own('/authors/me', { signal }),
    saveAuthor: (body, existing) => own(existing ? '/authors/me' : '/authors', { method: existing ? 'PATCH' : 'POST', body }),
    uploadAvatar: body => own('/authors/me/avatar', { method: 'PUT', body }),
    ownBooks: (offset, signal) => own(endpoint('/books/me', { offset }), { signal }),
    ownBook: (id, signal) => own(ownBook(id), { signal }),
    saveBook: (body, id) => own(id ? book(id) : '/books', { method: id ? 'PATCH' : 'POST', body }),
    uploadCover: (id, body) => own(book(id) + '/cover', { method: 'PUT', body }),
    publishBook: id => own(book(id) + '/publish', { method: 'POST' }),
    archiveBook: id => own(book(id), { method: 'DELETE' }),
    ownChapters: (id, signal) => own(ownBook(id) + '/chapters', { signal }),
    ownChapter: (id, signal) => own('/chapters/me/' + pathId(id), { signal }),
    saveChapter: (bookId, chapterId, body) => chapterId
      ? own(chapter(chapterId), { method: 'PATCH', body })
      : own(book(bookId) + '/chapters', { method: 'POST', body }),
    publishChapter: id => own(chapter(id) + '/publish', { method: 'POST' }),
    archiveChapter: id => own(chapter(id), { method: 'DELETE' }),
  };
}
