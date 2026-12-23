import { html, mount, $, $$ } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { api, region } from '../lib/api.js';
import { session, keyOf, loginUrl } from '../lib/session.js';
import { VERDICTS, verdictBar, verdictTag, verdictFor } from '../lib/verdicts.js';
import {
  setupPage, image, personUrl, card, personCard, poster, row, score, avatar, playTrailer, toggleSaved, confirmAction,
  toast, toastError, errorState, formatDate, formatNumber, plural, setTitle
} from '../lib/ui.js';

const params = new URLSearchParams(location.search);
const type = params.get('type') === 'tv' ? 'tv' : 'movie';
const id = Number(params.get('id'));
const main = $('#title');
const STATUSES = [['planned', 'Want to watch'], ['watching', 'Watching'], ['watched', 'Watched']];
let title;

const length = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
const money = (n) => formatNumber(n, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const nameOf = (kind, code) => {
  try { return new Intl.DisplayNames(undefined, { type: kind }).of(code); } catch { return code; }
};
const people = (list) => list.map((p, i) => html`${i ? ', ' : ''}<a class="link" href="${personUrl(p.id)}">${p.name}</a>`);

/* ------------------------------------------------------------- layout --- */
const hero = (t) => html`
  <section class="title-hero dark-zone">
    <div class="stage-still">${t.backdropPath && html`<img src="${image(t.backdropPath, innerWidth > 780 ? 'w1280' : 'w780')}" alt="">`}</div>
    <div class="wrap title-layout">
      ${poster(t, 'w500')}
      <div class="title-info">
        <div class="title-names"><h1>${t.title}</h1>${t.tagline && html`<p class="tagline">${t.tagline}</p>`}</div>
        <div class="facts">
          ${t.certification && html`<span class="cert">${t.certification}</span>`}
          <span>${t.year || 'Release date not announced'}</span>
          ${t.runtime && html`<span>${length(t.runtime)}</span>`}
          ${t.numberOfSeasons && html`<span>${plural(t.numberOfSeasons, 'season')}</span>`}
          ${score(t)}
        </div>
        <div class="chips">${t.genres.map((g) => html`<a class="chip" href="/browse.html?type=${type}&genres=${g.id}">${g.name}</a>`)}</div>
        <p class="overview">${t.overview || 'No description yet.'}</p>
        <div class="actions">
          ${t.trailer && html`<button class="btn ${session.user ? 'btn-ghost' : 'btn-primary'}" type="button" id="trailer">${icon('play')}Trailer</button>`}
          <div id="status"></div>
        </div>
      </div>
    </div>
  </section>`;

function facts(t) {
  const list = [
    ['Director', t.directors.length && people(t.directors)],
    ['Created by', t.creators.length && people(t.creators)],
    ['Written by', t.writers.length && people(t.writers)],
    ['Released', t.releaseDate && formatDate(t.releaseDate, { dateStyle: 'long', timeZone: 'UTC' })],
    ['Status', t.status !== 'Released' && t.status],
    ['Language', t.originalLanguage && nameOf('language', t.originalLanguage)],
    ['Network', t.networks.join(', ')],
    ['Studio', t.studios.join(', ')],
    ['Budget', t.budget && money(t.budget)],
    ['Box office', t.revenue && money(t.revenue)]
  ].filter(([, value]) => value);
  return html`<section><h2>Details</h2><dl class="fact-list">${list.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}
    ${(t.imdbId || t.homepage) && html`<div><dt>Links</dt><dd>${t.imdbId && html`<a class="link" href="https://www.imdb.com/title/${t.imdbId}/" target="_blank" rel="noopener">IMDb</a>`} ${
      t.homepage && html`<a class="link" href="${t.homepage}" target="_blank" rel="noopener">Official site</a>`}</dd></div>`}</dl></section>`;
}

function whereToWatch(t) {
  const country = nameOf('region', region());
  const groups = t.providers
    ? [['Stream', t.providers.stream], ['Rent', t.providers.rent], ['Buy', t.providers.buy]].filter(([, l]) => l?.length) : [];
  return html`<section class="where"><h2>Where to watch</h2>
    ${groups.length ? groups.map(([label, list]) => html`<p class="muted small">${label}</p>
      <div class="providers">${list.slice(0, 6).map((p) => html`<img src="${image(p.logoPath, 'w92')}" alt="${p.name}" title="${p.name}" width="46" height="46" loading="lazy">`)}</div>`)
      : html`<p class="muted">Not streaming, renting or selling in ${country} right now.</p>`}
    ${groups.length > 0 && html`<p class="small muted">In ${country}, from JustWatch.${t.providers.link && html` <a class="link" href="${t.providers.link}" target="_blank" rel="noopener">See options</a>`}</p>`}
  </section>`;
}

const season = (s) => html`<li class="season">${s.posterPath
  ? html`<img src="${image(s.posterPath, 'w92')}" alt="" width="46" height="69" loading="lazy">` : html`<span class="no-art"></span>`}
  <div><h3>${s.name}</h3><p class="muted small">${[plural(s.episodes, 'episode'), s.year].filter(Boolean).join(', ')}</p></div></li>`;

/* ------------------------------------------------------------- status --- */
function paintStatus() {
  const status = session.saved[keyOf(type, id)];
  const slot = $('#status');
  if (!slot) return;
  if (!status) {
    mount(slot, html`<button class="btn ${session.user ? 'btn-primary' : 'btn-ghost'}" type="button">${icon('plus')}Watchlist</button>`);
    $('button', slot).addEventListener('click', () => toggleSaved({ type, id, title: title.title }));
    return;
  }
  mount(slot, html`<div class="status-control">
    <select class="select" aria-label="Watchlist status">${STATUSES.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
    <button class="icon-btn" type="button" aria-label="Remove from watchlist">${icon('close')}</button></div>`);
  const select = $('select', slot);
  select.value = status;
  select.addEventListener('change', async () => {
    try {
      await api.watchlist.status(type, id, select.value);
      session.saved[keyOf(type, id)] = select.value;
      toast(`Marked as ${STATUSES.find(([v]) => v === select.value)[1].toLowerCase()}`);
    } catch (error) { select.value = session.saved[keyOf(type, id)]; toastError(error); }
  });
  $('button', slot).addEventListener('click', () => toggleSaved({ type, id, title: title.title }));
}
document.addEventListener('saved-change', (e) => { if (e.detail.type === type && e.detail.id === id) paintStatus(); });

/* ------------------------------------------------------------ verdict --- */
const mine = () => session.ratings[keyOf(type, id)];

function paintPicker() {
  const chosen = mine() && verdictFor(mine()).key;
  $$('.verdict-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === chosen)));
}

function paintCommunity(data) {
  mount('#community', data.ratingCount
    ? html`<p>${plural(data.ratingCount, 'verdict')} from MovieSphere members</p>${verdictBar(data.verdicts)}`
    : html`<p class="muted">No verdicts from members yet.</p>`);
}

async function loadCommunity() {
  try { paintCommunity(await api.ratings.get(type, id)); } catch { mount('#community', ''); }
}

async function rate(value) {
  if (!session.user) return toast('Log in to give a verdict', { label: 'Log in', href: loginUrl() });
  const key = keyOf(type, id);
  const before = session.ratings[key];
  const clearing = before && verdictFor(before).value === value;
  if (clearing) delete session.ratings[key];
  else session.ratings[key] = value;
  paintPicker();
  try {
    if (clearing) await api.ratings.remove(type, id);
    else await api.ratings.set(type, id, value);
    toast(clearing ? 'Verdict removed' : `Saved as ${verdictFor(value).label}`);
    if (!clearing && session.saved[key]) { session.saved[key] = 'watched'; paintStatus(); }
    loadCommunity();
    loadReviews();
  } catch (error) {
    if (before) session.ratings[key] = before; else delete session.ratings[key];
    paintPicker();
    toastError(error);
  }
  return undefined;
}

/* ------------------------------------------------------------ reviews --- */
const reviews = { sort: 'recent', page: 1, list: [], mine: null, total: 0, pages: 1 };

const reviewItem = (r) => html`<li class="review" data-review="${r.reviewId}">
  <div class="review-head">${avatar(r)}<b>${r.username}</b>${verdictTag(r.rating)}
    <span class="muted small">${formatDate(r.createdAt)}${r.edited && ', edited'}</span>${r.isModerated && html`<span class="badge badge-alert">Hidden by a moderator</span>`}</div>
  <p>${r.reviewText}</p>
  ${(r.canEdit || r.canDelete) && html`<div class="review-actions">
    ${r.canEdit && html`<button class="link" type="button" data-edit>Edit</button>`}
    ${r.canDelete && html`<button class="link" type="button" data-delete>Delete</button>`}</div>`}
</li>`;

const reviewForm = (value = '') => html`<form class="review-form" novalidate>
  <label for="reviewText">${value ? 'Edit your review' : 'Your review'}</label>
  <textarea class="input" id="reviewText" name="reviewText" maxlength="2000" placeholder="What worked, and what didn’t?" aria-describedby="reviewHint">${value}</textarea>
  <div class="foot"><span class="field-hint num" id="reviewHint">10 to 2,000 characters</span>
    <span class="actions">${value && html`<button class="btn btn-small btn-ghost" type="button" data-cancel>Cancel</button>`}
    <button class="btn btn-small btn-primary">${value ? 'Save changes' : 'Post review'}</button></span></div></form>`;

function setupForm(slot, existing, done) {
  mount(slot, reviewForm(existing?.reviewText));
  const area = $('textarea', slot);
  const hint = $('#reviewHint', slot);
  area.addEventListener('input', () => { hint.className = 'field-hint num'; hint.textContent = `${formatNumber(area.value.length)} of 2,000`; });
  $('[data-cancel]', slot)?.addEventListener('click', done);
  $('form', slot).addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = area.value.trim();
    if (text.length < 10) {
      hint.className = 'field-error';
      hint.textContent = 'Write at least 10 characters.';
      area.focus();
      return;
    }
    const button = $('.btn-primary', slot);
    button.disabled = true;
    try {
      if (existing) await api.reviews.update(existing.reviewId, text);
      else await api.reviews.create(type, id, text);
      toast(existing ? 'Review updated' : 'Review posted');
      mount(slot, '');
      await loadReviews();
    } catch (error) { button.disabled = false; toastError(error); }
  });
}

function paintReviews() {
  // Never throw away an edit in progress; it repaints when saved or cancelled.
  if ($('#reviewList form')) return;
  const slot = $('#myReview');
  if (!session.user) {
    mount(slot, html`<p class="muted"><a class="link" href="${loginUrl()}">Log in</a> to write a review.</p>`);
  } else if (reviews.mine) mount(slot, '');
  else if (!$('form', slot)) setupForm(slot, null);
  const others = reviews.list.filter((r) => r.reviewId !== reviews.mine?.reviewId);
  const all = reviews.mine ? [reviews.mine, ...others] : others;
  mount('#reviewList', all.length ? all.map(reviewItem) : html`<li class="muted">No reviews yet.</li>`);
  $('#reviewSort').hidden = reviews.total < 2;
  $('#moreReviews').hidden = reviews.page >= reviews.pages;
}

async function loadReviews(more = false) {
  try {
    const data = await api.reviews.get(type, id, { sort: reviews.sort, page: more ? reviews.page + 1 : 1 });
    reviews.list = more ? [...reviews.list, ...data.reviews] : data.reviews;
    reviews.mine = data.myReview;
    reviews.page = data.page;
    reviews.pages = data.totalPages;
    reviews.total = data.totalCount;
    paintReviews();
  } catch (error) {
    if (more || $('#reviewList form')) toastError(error);
    else errorState($('#reviewList'), error, () => loadReviews());
  }
}

function setupReviews() {
  $('#reviewSort').addEventListener('change', (e) => { reviews.sort = e.target.value; loadReviews(); });
  $('#moreReviews button').addEventListener('click', () => loadReviews(true));
  $('#reviewList').addEventListener('click', async (e) => {
    const item = e.target.closest('[data-review]');
    if (!item) return;
    const { review: reviewId } = item.dataset;
    if (e.target.closest('[data-edit]')) {
      setupForm(item, [reviews.mine, ...reviews.list].find((r) => r?.reviewId === reviewId), () => { mount(item, ''); paintReviews(); });
      $('textarea', item).focus();
    }
    if (e.target.closest('[data-delete]')) {
      if (!await confirmAction({ title: 'Delete this review?', text: 'This can’t be undone.', action: 'Delete review' })) return;
      try { await api.reviews.remove(reviewId); toast('Review deleted'); loadReviews(); } catch (error) { toastError(error); }
    }
  });
}

/* --------------------------------------------------------------- page --- */
async function load() {
  try {
    title = await api.catalogue.title(type, id);
  } catch (error) {
    main.className = 'wrap page';
    errorState(main, error, () => location.reload());
    return;
  }
  setTitle(title.year ? `${title.title} (${title.year})` : title.title);
  const more = [...title.recommendations, ...title.similar]
    .filter((r, i, all) => r.posterPath && all.findIndex((o) => o.id === r.id) === i).slice(0, 18);

  mount(main, html`${hero(title)}
    <div class="wrap title-body">
      <div class="title-main">
        <section aria-labelledby="verdictTitle"><h2 id="verdictTitle">Your verdict</h2>
          <div class="verdict-picker">${VERDICTS.map((v) => html`
            <button class="verdict-btn ${v.key}" type="button" data-key="${v.key}" data-value="${v.value}" aria-pressed="false">${icon(v.icon)}<b>${v.label}</b><small>${v.hint}</small></button>`)}</div>
        </section>
        <section id="community" aria-label="Member verdicts"></section>
        ${title.cast.length > 0 && html`<div>${row({ id: 'cast', title: 'Cast', className: 'people', content: title.cast.map((c) => personCard(c, c.character)) })}</div>`}
        ${title.seasons.length > 0 && html`<section><h2>Seasons</h2><ul>${title.seasons.map(season)}</ul></section>`}
        <section aria-labelledby="reviewsTitle">
          <div class="section-head"><h2 id="reviewsTitle">Reviews</h2>
            <select class="select" id="reviewSort" aria-label="Sort reviews" hidden><option value="recent">Newest</option><option value="highest">Best verdict</option><option value="lowest">Worst verdict</option></select></div>
          <div id="myReview"></div><ul id="reviewList"></ul>
          <div class="more" id="moreReviews" hidden><button class="btn" type="button">More reviews</button></div>
        </section>
      </div>
      <aside class="title-side">${whereToWatch(title)}${facts(title)}</aside>
    </div>
    ${more.length > 0 && html`<div class="wrap">${row({ id: 'more', title: 'More like this', content: more.map((m) => card(m)) })}</div>`}`);

  $('#trailer')?.addEventListener('click', () => playTrailer(title.trailer));
  $('.verdict-picker').addEventListener('click', (e) => {
    const button = e.target.closest('.verdict-btn');
    if (button) rate(Number(button.dataset.value));
  });
  paintStatus();
  paintPicker();
  setupReviews();
  loadCommunity();
  loadReviews();
}

// Keep room for the top of the page, so nothing jumps when it arrives.
mount(main, html`<section class="title-hero dark-zone title-wait" aria-hidden="true"></section>`);
await setupPage();
load();
