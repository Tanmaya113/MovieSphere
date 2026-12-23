/** Client for the MovieSphere API. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body && JSON.stringify(body)
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Could not reach MovieSphere. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.message || 'Something went wrong. Try again.');
  return data;
}

const query = (params) => {
  const used = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return used.length ? `?${new URLSearchParams(used)}` : '';
};
const post = (path, body) => call(path, { method: 'POST', body: body || {} });
const put = (path, body) => call(path, { method: 'PUT', body });
const del = (path, body) => call(path, { method: 'DELETE', body });

/** Two-letter country used for age ratings and "where to watch". */
export const region = () =>
  localStorage.getItem('region') ||
  (Intl.DateTimeFormat().resolvedOptions().timeZone?.match(/Kolkata|Calcutta/) ? 'IN' : null) ||
  navigator.languages.map((l) => l.match(/-([A-Z]{2})$/)?.[1]).find(Boolean) ||
  'US';

export const api = {
  contact: () => call('/contact').then((d) => d.email),
  catalogue: {
    trending: (type = 'all', window = 'week') => call(`/tmdb/trending/${type}/${window}`),
    list: (type, name, page) => call(`/tmdb/list/${type}/${name}${query({ page })}`),
    genres: (type) => call(`/tmdb/genres/${type}`).then((d) => d.genres),
    discover: (type, filters, signal) => call(`/tmdb/discover/${type}${query(filters)}`, { signal }),
    search: (text, options = {}, signal) => call(`/tmdb/search${query({ query: text, ...options })}`, { signal }),
    title: (type, id) => call(`/tmdb/title/${type}/${id}${query({ region: region() })}`).then((d) => d.title),
    person: (id) => call(`/tmdb/person/${id}`).then((d) => d.person)
  },
  auth: {
    me: () => call('/auth/me').then((d) => d.user),
    login: (body) => post('/auth/login', body),
    signup: (body) => post('/auth/signup', body),
    logout: () => post('/auth/logout'),
    forgot: (email) => post('/auth/forgot-password', { email }),
    reset: (token, newPassword) => post('/auth/reset-password', { token, newPassword })
  },
  user: {
    stats: (id) => call(`/users/${id}/stats`).then((d) => d.stats),
    update: (id, body) => put(`/users/${id}`, body),
    password: (id, body) => put(`/users/${id}/password`, body),
    agree: (id) => put(`/users/${id}/consent`, { adult: true, consent: true }).then((d) => d.user),
    exportUrl: (id) => `/api/users/${id}/export`,
    remove: (id, password) => del(`/users/${id}`, { password })
  },
  watchlist: {
    all: () => call('/watchlist').then((d) => d.watchlist),
    ids: () => call('/watchlist/ids').then((d) => d.ids),
    add: (contentType, contentId, extra) => post('/watchlist', { contentType, contentId, ...extra }),
    status: (type, id, status) => call(`/watchlist/${type}/${id}`, { method: 'PATCH', body: { status } }),
    remove: (type, id) => del(`/watchlist/${type}/${id}`)
  },
  ratings: {
    mine: () => call('/ratings').then((d) => d.ratings),
    get: (type, id) => call(`/ratings/${type}/${id}`),
    set: (contentType, contentId, rating) => post('/ratings', { contentType, contentId, rating }),
    remove: (type, id) => del(`/ratings/${type}/${id}`)
  },
  reviews: {
    get: (type, id, options) => call(`/reviews/${type}/${id}${query(options)}`),
    create: (contentType, contentId, reviewText) => post('/reviews', { contentType, contentId, reviewText }),
    update: (reviewId, reviewText) => put(`/reviews/${reviewId}`, { reviewText }),
    remove: (reviewId) => del(`/reviews/${reviewId}`)
  },
  recommendations: (limit) => call(`/recommendations${query({ limit })}`),
  dismiss: (type, id) => put(`/recommendations/dismissed/${type}/${id}`, {}),
  undismiss: (type, id) => del(`/recommendations/dismissed/${type}/${id}`),
  admin: {
    stats: () => call('/admin/stats').then((d) => d.stats),
    activity: (days) => call(`/admin/activity${query({ days })}`).then((d) => d.activity),
    topContent: (metric) => call(`/admin/top-content${query({ metric })}`).then((d) => d.topContent),
    list: (kind, options) => call(`/admin/${kind}${query(options)}`),
    setRole: (id, role) => put(`/admin/users/${id}/role`, { role }),
    removeUser: (id) => del(`/admin/users/${id}`),
    moderate: (id, isModerated) => put(`/admin/reviews/${id}/moderate`, { isModerated }),
    removeRating: (id) => del(`/admin/ratings/${id}`)
  }
};
