import { listItems, request } from '../../shared/http.js';
import { bookRoute, authorRoute } from '../../shared/router.js';
import { escapeHTML as esc, section, panel, cover, link, button } from '../../ui/components.js';
import { feedPage } from './api.js';

export function createFeedView({ session, notify }) {
  const reactions = new Map();
  const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });

  function card(item, own) {
    const id = encodeURIComponent(item.id);
    const book = bookRoute(item.book_id);
    const author = authorRoute(item.author_id);
    const title = esc(item.book_title);
    const time = new Date(item.created_at);
    const selected = reactions.get(item.id);
    const reaction = (value, emoji, label, count) => `<button type="button" class="text-button"
      data-feed-action="reaction" data-id="${id}" data-reaction="${value}" aria-pressed="${selected === value}"
      aria-label="${label}: ${esc(count)}">${emoji} <span>${esc(count)}</span></button>`;
    return `<article class="book feed-book" data-excerpt="${id}">
      ${cover(title, 'violet')}
      <div class="book-info">
        <div class="actions"><span class="status tone-violet">Отрывок</span>
          ${Number.isNaN(time.getTime()) ? '' : `<time class="muted" datetime="${esc(item.created_at)}">${date.format(time)}</time>`}</div>
        ${link(title, book, 'book-title')}
        <p>${link(esc(item.author_name), author)}</p>
        <div class="excerpt-text">${esc(item.text)}</div>
        <div class="book-actions">
          ${link('Читать', book)}
          ${reaction(1, '♡', 'Нравится', item.likes)}
          ${reaction(-1, '−', 'Не нравится', item.dislikes)}
          ${own ? `<button type="button" class="text-button" data-feed-action="delete" data-id="${id}">Удалить</button>` : ''}
        </div>
      </div>
    </article>`;
  }

  async function load(authorId, signal, own = false) {
    const initial = await feedPage(authorId, null, signal);
    const seen = new Map();
    const pages = new Map();
    let next = initial.next_cursor;
    let active = true;
    signal.addEventListener('abort', () => { active = false; }, { once: true });
    const output = items => items.filter(item => !seen.has(item.id)).map(item => {
      seen.set(item.id, item);
      return card(item, own);
    }).join('');

    const items = listItems(initial);
    const markup = output(items);
    items.forEach(item => pages.set(item.id, null));
    const refresh = button('Обновить', 'live-refresh', '', 'text-button link');
    const body = section(authorId && !own ? 'Отрывки автора' : 'Новое и интересное',
      `<div class="stack" id="feed-items">${markup || panel('', '<p>Здесь появятся опубликованные отрывки.</p>')}</div>
      <div class="feed-controls" ${next ? '' : 'hidden'}><button class="btn" type="button" data-feed-action="more">Показать ещё</button></div>`,
      refresh);

    async function click(control) {
      const action = control.dataset.feedAction;
      if (!action || control.disabled) return;
      const item = control.dataset.id ? seen.get(decodeURIComponent(control.dataset.id)) : null;
      if (action !== 'more' && !item) return;
      if (action !== 'more' && !session.user) {
        session.login();
        return;
      }
      if (action === 'delete' && !window.confirm('Удалить отрывок из ленты?')) return;

      const article = control.closest('article');
      const controls = article ? [...article.querySelectorAll('button')] : [control];
      controls.forEach(button => { button.disabled = true; });
      try {
        if (action === 'more') {
          const cursor = next;
          const page = await feedPage(authorId, cursor, signal);
          if (!active) return;
          const newItems = listItems(page);
          newItems.forEach(item => {
            if (!pages.has(item.id)) pages.set(item.id, cursor);
          });
          document.querySelector('#feed-items').insertAdjacentHTML('beforeend', output(newItems));
          next = page.next_cursor;
          control.parentElement.hidden = !next;
          return;
        }
        const path = '/excerpts/' + encodeURIComponent(item.id);
        const authorizingUser = session.user?.id;
        if (action === 'delete') {
          await session.authorized(token => request('feed', path, { method: 'DELETE', token }));
          if (active) {
            article.remove();
            if (!document.querySelector('#feed-items article')) {
              document.querySelector('#feed-items').innerHTML = panel('', '<p>Отрывков пока нет.</p>');
            }
            notify('Отрывок удалён');
          }
          return;
        }

        const value = Number(control.dataset.reaction);
        const remove = reactions.get(item.id) === value;
        await session.authorized(token => request('feed', path + '/reaction', {
          method: remove ? 'DELETE' : 'PUT',
          body: remove ? undefined : { reaction: value },
          token,
        }));
        if (session.user?.id !== authorizingUser) return;
        if (remove) reactions.delete(item.id);
        else reactions.set(item.id, value);
        if (!active) return;

        let current = item;
        try {
          const updated = await feedPage(authorId, pages.get(item.id), signal);
          current = listItems(updated).find(entry => entry.id === item.id) || item;
        } catch {
          if (active) notify('Реакция сохранена. Счётчики обновятся при следующей загрузке.');
        }
        if (!active) return;
        seen.set(item.id, current);
        article.outerHTML = card(current, own);
        document.querySelector(`[data-excerpt="${encodeURIComponent(item.id)}"] [data-reaction="${value}"]`)?.focus();
      } catch (error) {
        if (!active) return;
        if (error.status === 401) session.login(true);
        else notify(error.message);
      } finally {
        controls.forEach(button => { button.disabled = false; });
      }
    }

    return { body, click };
  }

  function publish(bookId, chapterId, text) {
    if (!text.length || [...text].length > 2000) throw new Error('Выберите отрывок длиной от 1 до 2000 символов.');
    return session.authorized(token => request('feed', '/excerpts', {
      method: 'POST',
      body: { book_id: bookId, chapter_id: chapterId, text },
      token,
    }));
  }

  return { load, publish, clearReactions: () => reactions.clear() };
}
