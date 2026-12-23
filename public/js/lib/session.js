import { api } from './api.js';

/** Who is signed in, plus what they saved and rated. Shared by every page. */
export const session = { user: null, saved: {}, ratings: {}, offline: false };

export const keyOf = (type, id) => `${type}_${id}`;

let loading;
export function loadSession() {
  loading = loading || (async () => {
    try {
      session.user = await api.auth.me();
    } catch {
      session.offline = true; // accounts are down; browsing still works
    }
    // Lets the next page reserve room for personal rows before it has asked.
    if (session.user) localStorage.setItem('member', '1');
    else if (!session.offline) localStorage.removeItem('member');
    if (session.user) {
      [session.saved, session.ratings] = await Promise.all([
        api.watchlist.ids().catch(() => ({})),
        api.ratings.mine().catch(() => ({}))
      ]);
    }
    return session;
  })();
  return loading;
}

export const loginUrl = () =>
  `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;

/** For pages that only make sense signed in. Never resolves when redirecting. */
export async function requireUser() {
  await loadSession();
  if (session.user) return session.user;
  if (session.offline) throw new Error('Accounts are temporarily unavailable. Try again in a few minutes.');
  location.replace(loginUrl());
  return new Promise(() => {});
}
