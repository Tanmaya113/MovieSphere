import { html, mount, $, $$ } from './html.js';
import { icon, logoMark } from './icons.js';
import { api } from './api.js';
import { session, loadSession, keyOf, loginUrl } from './session.js';

/* ------------------------------------------------------------ helpers --- */
export const image = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;
export const titleUrl = (type, id) => `/movie-details.html?type=${type}&id=${id}`;
export const personUrl = (id) => `/person.html?id=${id}`;
export const formatDate = (date, options = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat(undefined, options).format(new Date(date));
export const formatNumber = (n, options) => new Intl.NumberFormat(undefined, options).format(n);
export const plural = (n, one, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
export const setTitle = (text) => { document.title = `${text} - MovieSphere`; };

/**
 * For lists with "Show more": keeps the number of loaded pages and the scroll
 * position in the history entry, so Back returns to the same place.
 */
export const savedPlace = () => history.state?.place || { pages: 1, y: 0 };
export function rememberPlace(getPages) {
  history.scrollRestoration = 'manual';
  addEventListener('pagehide', () => {
    history.replaceState({ ...history.state, place: { pages: getPages(), y: scrollY } }, '');
  });
}
export const returnTo = (y) => scrollTo({ top: y, behavior: 'instant' });

export function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export const avatar = (user) => html`
  <span class="avatar" aria-hidden="true" style="--avatar:${/^#[0-9a-f]{6}$/i.test(user.avatar || '') ? user.avatar : '#22bbea'}">${
    [...user.username][0].toUpperCase()}</span>`;

/* ------------------------------------------------------------- toasts --- */
export function toast(message, action) {
  let region = $('.toasts');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toasts';
    region.setAttribute('role', 'status');
    document.body.append(region);
  }
  const box = document.createElement('div');
  box.className = 'toast';
  mount(box, html`<span>${message}</span>${action && (action.href
    ? html`<a href="${action.href}">${action.label}</a>`
    : html`<button type="button">${action.label}</button>`)}`);
  $('button', box)?.addEventListener('click', () => { box.remove(); action.run(); });
  region.replaceChildren(box);
  setTimeout(() => box.remove(), action ? 7000 : 3500);
}
export const toastError = (error) => toast(error.message);

/* ------------------------------------------------------------ dialogs --- */
export function openDialog(content, { className = '', label } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = className;
  if (label) dialog.setAttribute('aria-label', label);
  mount(dialog, html`
    <button class="icon-btn dialog-close" type="button" aria-label="Close" data-close>${icon('close')}</button>${content}`);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** Resolves true only if the person presses the confirming button. */
export function confirmAction({ title, text, action }) {
  return new Promise((resolve) => {
    const dialog = openDialog(html`
      <h2>${title}</h2><p class="muted">${text}</p>
      <div class="actions">
        <button class="btn btn-danger" type="button" data-yes>${action}</button>
        <button class="btn btn-ghost" type="button" data-close>Cancel</button>
      </div>`, { label: title });
    $('[data-yes]', dialog).addEventListener('click', () => { dialog.returnValue = 'yes'; dialog.close('yes'); });
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'));
  });
}

export function playTrailer(trailer) {
  openDialog(html`<iframe src="https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&rel=0"
    title="${trailer.name}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture"></iframe>`,
  { className: 'video', label: 'Trailer' });
}

/* -------------------------------------------------------------- cards --- */
export const poster = (item, size = 'w342') => html`
  <div class="card-art">${item.posterPath
    ? html`<img src="${image(item.posterPath, size)}" alt="" width="342" height="513" loading="lazy" decoding="async">`
    : html`<div class="no-art">${item.title}</div>`}</div>`;

export const score = (item) => item.voteAverage > 0 && item.voteCount !== 0
  ? html`<span class="score num">${icon('star')}<span class="sr-only">TMDb score </span>${item.voteAverage.toFixed(1)}</span>` : '';

export function saveButton(item) {
  const saved = Boolean(session.saved[keyOf(item.contentType, item.id)]);
  return html`<button class="save-btn" type="button" data-save data-type="${item.contentType}" data-id="${item.id}"
    data-title="${item.title}" aria-pressed="${String(saved)}" aria-label="${saved ? 'Remove' : 'Add'} ${item.title} ${saved ? 'from' : 'to'} watchlist"
    >${icon(saved ? 'check' : 'plus')}</button>`;
}

export const card = (item, note) => html`
  <article class="card">
    <a class="card-link" href="${titleUrl(item.contentType, item.id)}">
      ${poster(item)}
      <h3 class="card-title">${item.title}</h3>
    </a>
    <div class="card-meta"><span>${item.year || 'TBA'}</span>${item.contentType === 'tv' && html`<span>Series</span>`}${score(item)}</div>
    ${note && html`<p class="card-note">${note}</p>`}
    ${saveButton(item)}
  </article>`;

export const personCard = (person, note) => html`
  <a class="person card-link" href="${personUrl(person.id)}">
    <div class="card-art">${person.profilePath
      ? html`<img src="${image(person.profilePath, 'w185')}" alt="" width="185" height="231" loading="lazy" decoding="async">`
      : html`<div class="no-art">${person.name}</div>`}</div>
    <div class="card-title">${person.name}</div>
    ${note && html`<p class="card-note">${note}</p>`}
  </a>`;

export const skeletons = (count = 10) => Array.from({ length: count }, () =>
  html`<div aria-hidden="true"><div class="skeleton poster"></div><div class="skeleton line"></div></div>`);

export const emptyState = (title, text, action) => html`
  <div class="state"><h2>${title}</h2><p>${text}</p>${action && html`<a class="btn btn-primary" href="${action.href}">${action.label}</a>`}</div>`;

export function errorState(element, error, retry) {
  mount(element, html`<div class="state" role="alert"><h2>This didn’t load</h2><p>${error.message}</p>${
    retry && html`<button class="btn" type="button">Try again</button>`}</div>`);
  $('button', element)?.addEventListener('click', retry);
}

/** Section with a heading and a sideways-scrolling strip. */
export const row = ({ id, title, text, href, content, className = '' }) => html`
  <section class="row" id="${id}" aria-labelledby="${id}-title">
    <div class="row-head">
      <div><h2 id="${id}-title">${title}</h2>${text && html`<p>${text}</p>`}</div>
      <div class="row-nav">
        ${href && html`<a class="link small" href="${href}">See all</a>`}
        <button class="icon-btn" type="button" data-scroll="-1" aria-label="Scroll ${title} back">${icon('left')}</button>
        <button class="icon-btn" type="button" data-scroll="1" aria-label="Scroll ${title} forward">${icon('right')}</button>
      </div>
    </div>
    <div class="scroller ${className}">${content || skeletons()}</div>
  </section>`;

/** Fills a row; a failed or empty row disappears instead of breaking the page. */
export async function fillRow(id, promise, renderItem = (item) => card(item)) {
  const section = document.getElementById(id);
  try {
    const items = await promise;
    if (!items.length) section.remove();
    else mount($('.scroller', section), items.map(renderItem));
  } catch (error) {
    section.remove();
    return error;
  }
  return null;
}

/* ---------------------------------------------------------- watchlist --- */
function paintSaveButtons(type, id) {
  const saved = Boolean(session.saved[keyOf(type, id)]);
  for (const button of $$(`[data-save][data-type="${type}"][data-id="${id}"]`)) {
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${saved ? 'Remove' : 'Add'} ${button.dataset.title} ${saved ? 'from' : 'to'} watchlist`);
    mount(button, icon(saved ? 'check' : 'plus'));
  }
}

/** Adds or removes a title, updating the screen first and undoing on failure. */
export async function toggleSaved({ type, id, title }) {
  await loadSession();
  if (!session.user) {
    toast(session.offline ? 'Accounts are temporarily unavailable' : 'Log in to keep a watchlist',
      session.offline ? null : { label: 'Log in', href: loginUrl() });
    return false;
  }
  const key = keyOf(type, id);
  const before = session.saved[key];
  if (before) delete session.saved[key];
  else session.saved[key] = 'planned';
  paintSaveButtons(type, id);
  document.dispatchEvent(new CustomEvent('saved-change', { detail: { type, id } }));

  try {
    if (before) {
      await api.watchlist.remove(type, id);
      toast(`Removed ${title}`, {
        label: 'Undo',
        run: async () => {
          try {
            await api.watchlist.add(type, id, { title, status: before });
            session.saved[key] = before;
            paintSaveButtons(type, id);
            document.dispatchEvent(new CustomEvent('saved-change', { detail: { type, id, restored: true } }));
          } catch (error) { toastError(error); }
        }
      });
    } else {
      await api.watchlist.add(type, id, { title });
      toast(`Added ${title} to your watchlist`);
    }
    return true;
  } catch (error) {
    if (before) session.saved[key] = before;
    else delete session.saved[key];
    paintSaveButtons(type, id);
    document.dispatchEvent(new CustomEvent('saved-change', { detail: { type, id, restored: true } }));
    toastError(error);
    return false;
  }
}

/* ------------------------------------------------------------- header --- */
const NAV = [
  { href: '/index.html', label: 'Home', icon: 'home' },
  { href: '/browse.html', label: 'Browse', icon: 'grid' },
  { href: '/watchlist.html', label: 'Watchlist', icon: 'bookmark' }
];
const isCurrent = (href) =>
  location.pathname === href || (href === '/index.html' && location.pathname === '/');
const navLinks = (withIcons) => NAV.map((n) =>
  html`<a href="${n.href}" ${isCurrent(n.href) ? html`aria-current="page"` : ''}>${withIcons && icon(n.icon)}${n.label}</a>`);

const accountMenu = () => session.user
  ? html`<div class="menu">
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="accountMenu" aria-label="Account menu">${avatar(session.user)}</button>
      <div class="menu-list" id="accountMenu" hidden>
        <p>${session.user.username}</p>
        <a href="/profile.html">Profile and taste</a>
        <a href="/watchlist.html">Watchlist</a>
        ${session.user.role === 'admin' && html`<a href="/admin-dashboard.html">Admin dashboard</a>`}
        <button type="button" data-logout>Log out</button>
      </div>
    </div>`
  : html`<a class="btn btn-small btn-primary" href="${loginUrl()}">Log in</a>`;

function setupMenu(root) {
  const button = $('.menu-btn', root);
  if (!button) return;
  const list = $('.menu-list', root);
  const toggle = (open) => { list.hidden = !open; button.setAttribute('aria-expanded', String(open)); };
  button.addEventListener('click', () => toggle(list.hidden));
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) toggle(false); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !list.hidden) { toggle(false); button.focus(); }
  });
  $('[data-logout]', root).addEventListener('click', async () => {
    try { await api.auth.logout(); location.href = '/index.html'; } catch (error) { toastError(error); }
  });
}

function setupSearch(form) {
  const input = $('input', form);
  const list = $('.suggestions', form);
  let selected = -1;
  let controller;

  const options = () => $$('[role=option]', list);
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); selected = -1; };
  const select = (index) => {
    const all = options();
    selected = (index + all.length) % all.length;
    all.forEach((o, i) => o.setAttribute('aria-selected', String(i === selected)));
    all[selected].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', all[selected].id);
  };

  const suggest = debounce(async () => {
    const text = input.value.trim();
    controller?.abort();
    if (text.length < 2) return close();
    controller = new AbortController();
    try {
      const { results, people } = await api.catalogue.search(text, {}, controller.signal);
      const items = [
        ...results.slice(0, 6).map((r) => ({ href: titleUrl(r.contentType, r.id), art: r.posterPath, name: r.title, note: `${r.contentType === 'tv' ? 'Series' : 'Movie'}${r.year ? `, ${r.year}` : ''}` })),
        ...people.slice(0, 2).map((p) => ({ href: personUrl(p.id), art: p.profilePath, name: p.name, note: p.knownFor.join(', ') || 'Person' }))
      ];
      if (!items.length) mount(list, html`<p class="suggestion muted">No matches for “${text}”</p>`);
      else {
        mount(list, html`${items.map((item, i) => html`
          <a class="suggestion" role="option" id="suggestion-${i}" aria-selected="false" tabindex="-1" href="${item.href}">
            ${item.art ? html`<img src="${image(item.art, 'w92')}" alt="" width="38" height="58">` : html`<span class="no-art"></span>`}
            <span><b>${item.name}</b><span class="muted small">${item.note}</span></span>
          </a>`)}
          <a class="suggestion suggestion-all link" role="option" id="suggestion-all" aria-selected="false" tabindex="-1" href="/search.html?q=${encodeURIComponent(text)}">All results for “${text}”</a>`);
      }
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      selected = -1;
    } catch (error) {
      if (error.name !== 'AbortError') close();
    }
  }, 220);

  input.addEventListener('input', suggest);
  input.addEventListener('keydown', (e) => {
    if (list.hidden || !options().length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); select(selected + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); select(selected < 0 ? -1 : selected - 1); }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Enter' && selected >= 0) { e.preventDefault(); location.href = options()[selected].href; }
  });
  form.addEventListener('submit', (e) => { if (!input.value.trim()) e.preventDefault(); });
  form.addEventListener('focusout', (e) => { if (!form.contains(e.relatedTarget)) setTimeout(close, 120); });

  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return;
    e.preventDefault();
    input.focus();
  });
}

const themeButton = () => {
  const light = document.documentElement.dataset.theme === 'light';
  return html`<button class="icon-btn" type="button" data-theme-toggle aria-label="Switch to ${light ? 'dark' : 'light'} theme">${icon(light ? 'moon' : 'sun')}</button>`;
};

function toggleTheme(button) {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  mount(button, icon(theme === 'light' ? 'moon' : 'sun'));
  button.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`);
}

/** Members who joined before the current privacy notice are asked to agree to it. */
function askConsent() {
  const bar = document.createElement('section');
  bar.className = 'notice-bar';
  bar.setAttribute('aria-label', 'Privacy notice');
  mount(bar, html`<div class="wrap">
    <p>We have a new <a class="link" href="/privacy.html">privacy notice</a> (<a class="link" href="/privacy-hi.html" lang="hi">हिन्दी</a>). It covers how we use your email, username, lists, verdicts and reviews. If you’d rather not agree, you can <a class="link" href="/profile.html#data">download your data and delete your account</a>.</p>
    <button class="btn btn-small btn-primary" type="button">I’m 18 or over and I agree</button></div>`);
  $('button', bar).addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      session.user.agreed = (await api.user.agree(session.user.id)).agreed;
      bar.remove();
      toast('Thanks, your choice is saved');
    } catch (error) { e.target.disabled = false; toastError(error); }
  });
  $('.site-footer').before(bar);
}

/** Draws the header and footer, then loads the session. */
export async function setupPage() {
  const header = document.createElement('header');
  header.className = 'site-header';
  mount(header, html`
    <div class="wrap">
      <a class="logo" href="/index.html" aria-label="MovieSphere home">${logoMark}<span translate="no">MovieSphere</span></a>
      <nav class="nav" aria-label="Main">${navLinks(false)}</nav>
      <form class="search" action="/search.html" role="search">
        ${icon('search')}
        <input class="input" type="search" name="q" placeholder="Search titles and people…" aria-label="Search titles and people"
          autocomplete="off" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list">
        <kbd aria-hidden="true">/</kbd>
        <div class="suggestions" id="suggestions" role="listbox" aria-label="Suggestions" hidden></div>
      </form>
      <div class="header-actions">${themeButton()}<div id="account"></div></div>
    </div>`);

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  mount(footer, html`<div class="wrap">
    <p>Made by Tanmaya Raghuwanshi. Film data from <a class="link" href="https://www.themoviedb.org">TMDb</a>, streaming info from JustWatch. This product uses the TMDb API but is not endorsed or certified by TMDb.</p>
    <nav aria-label="Links"><a href="/privacy.html">Privacy</a><a href="/data-rights.html">Your data rights</a><a href="/terms.html">Terms</a><a href="https://github.com/Tanmaya113" rel="noopener">GitHub</a><a href="https://www.linkedin.com/in/tanmayaraghuwanshi" rel="noopener">LinkedIn</a></nav>
  </div>`);
  const tabbar = document.createElement('nav');
  tabbar.className = 'tabbar';
  tabbar.setAttribute('aria-label', 'Main');
  mount(tabbar, html`${navLinks(true)}<a href="/profile.html" ${isCurrent('/profile.html') ? html`aria-current="page"` : ''}>${icon('user')}Profile</a>`);

  $('.skip-link').after(header);
  document.body.append(footer, tabbar);

  // Over a film still the header stays light-on-dark, even in the light theme.
  const paint = () => {
    const solid = scrollY > 24;
    header.classList.toggle('solid', solid);
    header.classList.toggle('dark-zone', !solid && Boolean($('.stage, .title-hero')));
  };
  addEventListener('scroll', paint, { passive: true });
  paint();
  setupSearch($('.search', header));

  document.addEventListener('click', (e) => {
    const save = e.target.closest('[data-save]');
    if (save) toggleSaved({ type: save.dataset.type, id: Number(save.dataset.id), title: save.dataset.title });
    const scroll = e.target.closest('[data-scroll]');
    if (scroll) {
      const strip = $('.scroller', scroll.closest('section'));
      strip.scrollBy({ left: strip.clientWidth * 0.85 * Number(scroll.dataset.scroll), behavior: 'smooth' });
    }
    const theme = e.target.closest('[data-theme-toggle]');
    if (theme) toggleTheme(theme);
  });

  await loadSession();
  setupMenu(mount($('#account', header), accountMenu()));
  if (session.user && !session.user.agreed) askConsent();
  return session;
}
