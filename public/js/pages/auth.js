import { html, mount, $ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { image } from '../lib/ui.js';
import { logoMark } from '../lib/icons.js';
import { loadSession, session } from '../lib/session.js';
import { setupForm, showMessage, required, email, newPassword, matches, ticked } from '../lib/forms.js';

const params = new URLSearchParams(location.search);

/** Only ever returns to this site, whatever the link says. */
function nextPage() {
  try {
    const url = new URL(params.get('next') || '/index.html', location.origin);
    if (url.origin === location.origin && !/\/(login|signup)(\.html)?$/.test(url.pathname)) return url.pathname + url.search;
  } catch { /* fall through */ }
  return '/index.html';
}

const form = $('form');
const PAGES = {
  login: () => setupForm(form, { email, password: required('Enter your password.') }, async (body) => {
    await api.auth.login(body);
    location.replace(nextPage());
  }),
  signup: () => setupForm(form, {
    username: (v) => (/^[\p{L}\p{N} ._-]{3,30}$/u.test(v.trim()) ? '' : 'Use 3 to 30 letters, numbers, spaces, dots, dashes or underscores.'),
    email,
    password: newPassword,
    adult: ticked('Accounts are for people aged 18 or over who accept the terms.'),
    consent: ticked('Tick this if you agree. You can browse without an account.')
  }, async (body) => {
    await api.auth.signup({ ...body, adult: body.adult === 'yes', consent: body.consent === 'yes' });
    location.replace('/welcome.html');
  }),
  forgot: () => setupForm(form, { email }, async (body) => {
    await api.auth.forgot(body.email);
    showMessage(form, 'If an account uses that address, a reset link is on its way. It works for one hour.', 'ok');
  }),
  reset: () => {
    const token = params.get('token');
    if (!token) {
      showMessage(form, 'This link is incomplete. Open it again from the email, or ask for a new one.');
      $('button:not([type=button])', form).disabled = true;
      return;
    }
    setupForm(form, { password: newPassword, confirm: matches('password') }, async (body) => {
      await api.auth.reset(token, body.password);
      form.reset();
      showMessage(form, 'Password changed. You can log in with it now.', 'ok');
    });
  }
};

const page = document.body.dataset.page;
mount('#logo', html`${logoMark}<span translate="no">MovieSphere</span>`);
PAGES[page]();
for (const link of document.querySelectorAll('[data-keep-next]')) link.search = location.search;

if (matchMedia('(min-width: 48.01rem)').matches) {
  Promise.all([api.catalogue.list('movie', 'top_rated'), api.catalogue.trending('movie', 'week')])
    .then(([a, b]) => {
      const posters = [...new Set([...b.results, ...a.results].map((r) => r.posterPath).filter(Boolean))].slice(0, 25);
      mount('.auth-wall', posters.map((p) => html`<img src="${image(p, 'w342')}" alt="" width="342" height="513">`));
    }).catch(() => {});
}
if (page === 'login' || page === 'signup') {
  await loadSession();
  if (session.user && !$('[data-busy]')) location.replace(nextPage());
}
