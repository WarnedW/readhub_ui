export function readRoute() {
  const [path = '', search] = location.hash.slice(1).split('?', 2);
  return { path: path || 'feed', params: new URLSearchParams(search) };
}

export const pathId = value => encodeURIComponent(value);
export const bookRoute = id => 'book/' + pathId(id);
export const authorRoute = id => 'author/' + pathId(id);
