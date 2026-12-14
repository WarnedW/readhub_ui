import { endpoint, request } from '../../shared/http.js';

export function feedPage(authorId, cursor, signal) {
  const path = authorId ? '/feed/authors/' + encodeURIComponent(authorId) : '/feed';
  return request('feed', endpoint(path, {
    limit: 20,
    after_created_at: cursor?.created_at,
    after_id: cursor?.id,
  }), { signal });
}
