const serviceNames = { feed: 'Лента', books: 'Каталог', auth: 'Авторизация' };

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function endpoint(path, query = {}) {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value != null && value !== ''));
  return params.size ? path + '?' + params : path;
}

export async function request(service, path, { method = 'GET', body, token, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;

  const timeout = AbortSignal.timeout(12000);
  const response = await fetch('/api/' + service + path, {
    method,
    headers,
    credentials: 'same-origin',
    body: form || body === undefined ? body : JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  }).catch(error => {
    if (signal?.aborted) throw error;
    throw new ApiError(0, `Сервис «${serviceNames[service]}» сейчас недоступен.`);
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const validation = Array.isArray(data?.detail) ? data.detail.map(item => item.msg).filter(Boolean).join(' · ') : '';
    const detail = typeof data?.detail === 'string' ? data.detail : data?.message;
    const translations = {
      'Invalid email or password': 'Неверная почта или пароль.',
      'Verification link is invalid or expired': 'Ссылка для подтверждения недействительна или истекла.',
      'Request origin is not allowed': 'Этот адрес фронтенда отсутствует в списке разрешённых адресов Auth.',
      'Chapter number already exists': 'В книге уже есть глава с таким номером.',
    };
    const fallback = {
      401: 'Войдите в аккаунт, чтобы продолжить.',
      403: 'У вас нет доступа к этому действию.',
      404: 'Запрошенные данные не найдены.',
      429: 'Слишком много запросов. Попробуйте позже.',
    };
    throw new ApiError(response.status, translations[detail] || detail || validation || fallback[response.status] || `Сервис «${serviceNames[service]}» вернул ошибку HTTP ${response.status}.`, data);
  }
  if (data === null) throw new ApiError(response.status, 'Сервис вернул неожиданный ответ.');
  return data;
}

export function listItems(data) {
  const items = Array.isArray(data) ? data : data?.items;
  if (!Array.isArray(items)) throw new ApiError(200, 'Сервис вернул неожиданный формат списка.');
  return items;
}
