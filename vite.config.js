import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'READHUB_');
  const services = {
    feed: env.READHUB_FEED_URL || 'http://127.0.0.1:8002/api/v1',
    books: env.READHUB_BOOKS_URL || 'http://127.0.0.1:8001/api/v1',
    auth: env.READHUB_AUTH_URL || 'http://127.0.0.1:8000/api/v1',
  };
  const unavailable = {
    feed: 'Сервис ленты сейчас недоступен.',
    books: 'Сервис каталога сейчас недоступен.',
    auth: 'Сервис авторизации сейчас недоступен.',
  };
  const proxy = Object.fromEntries(Object.entries(services).map(([service, address]) => {
    const prefix = '/api/' + service;
    const target = new URL(address);
    const basePath = target.pathname.replace(/\/$/, '');
    return ['^' + prefix + '/', {
      target: target.origin,
      changeOrigin: true,
      cookieDomainRewrite: '',
      ...(service === 'auth' ? { cookiePathRewrite: { '/auth': '/api/auth/auth' } } : {}),
      rewrite: path => basePath + path.slice(prefix.length),
      configure(server) {
        server.on('error', (_, __, response) => {
          if (!response?.writeHead || response.headersSent || response.writableEnded) return;
          response.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ detail: unavailable[service] }));
        });
      },
    }];
  }));
  return {
    server: { host: '127.0.0.1', port: 3000, proxy },
    preview: { host: '127.0.0.1', port: 4173, proxy },
  };
});
