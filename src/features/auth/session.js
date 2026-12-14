import { ApiError, request } from '../../shared/http.js';

const marker = 'readhub.auth.signed-in';
const passwordMin = 15;
const verificationToken = /^[A-Za-z0-9_-]{43}$/;

export const authFields = { passwordMin, verificationToken };

export function createAuth() {
  let accessToken;
  let expiresAt = 0;
  let user;
  let pendingRefresh;
  let signedIn = false;
  try {
    signedIn = localStorage.getItem(marker) === '1';
    // Drop the browser-stored access token used by the initial prototype.
    sessionStorage.removeItem('readhub.session.v1');
  } catch { /* Continue with an in-memory session. */ }

  function remember(value) {
    signedIn = value;
    try {
      if (value) localStorage.setItem(marker, '1');
      else localStorage.removeItem(marker);
    } catch { /* Continue with an in-memory session. */ }
  }

  const locking = task => navigator.locks ? navigator.locks.request(marker, task) : task();
  const auth = (path, options) => request('auth', '/auth' + path, options);

  function accept(tokens) {
    accessToken = tokens.access_token;
    expiresAt = Date.now() + tokens.expires_in * 1000;
    remember(true);
    return accessToken;
  }

  function clear() {
    accessToken = undefined;
    expiresAt = 0;
    user = undefined;
    remember(false);
  }

  function refresh() {
    if (!pendingRefresh) {
      pendingRefresh = locking(async () => {
        try {
          const token = accept(await auth('/refresh', { method: 'POST' }));
          if (!user) user = await auth('/me', { token });
          return token;
        } catch (error) {
          if (error.status === 401) clear();
          throw error;
        }
      }).finally(() => { pendingRefresh = null; });
    }
    return pendingRefresh;
  }

  async function ensureToken() {
    if (accessToken && user && Date.now() + 5000 < expiresAt) return accessToken;
    if (signedIn) return refresh();
    throw new ApiError(401, 'Войдите в аккаунт, чтобы продолжить.');
  }

  return {
    get user() { return user; },
    async restore() {
      if (!signedIn) return;
      try {
        await ensureToken();
      } catch {
        // Public screens remain available while Auth is unavailable.
      }
    },
    async login(body) {
      await locking(async () => {
        const token = accept(await auth('/login', { method: 'POST', body }));
        user = await auth('/me', { token });
      });
    },
    async logout() {
      const token = await ensureToken();
      await locking(async () => {
        await auth('/logout', { method: 'POST', token });
        clear();
      });
    },
    async authorized(send) {
      const token = await ensureToken();
      try {
        return await send(token);
      } catch (error) {
        if (error.status !== 401) throw error;
        // A request sent with the previous token may finish after another request refreshed it.
        const current = accessToken && accessToken !== token && Date.now() < expiresAt ? accessToken : await refresh();
        return send(current);
      }
    },
    invalidate: clear,
    register: body => auth('/register', { method: 'POST', body }),
    resend: body => auth('/resend-verification', { method: 'POST', body }),
    verify: body => auth('/verify-email', { method: 'POST', body }),
  };
}
