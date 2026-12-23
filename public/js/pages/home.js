import { html, mount, $, $$ } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { api } from '../lib/api.js';
import { session, keyOf } from '../lib/session.js';
import { setupPage, image, titleUrl, card, row, fillRow, score, playTrailer, toggleSaved, toast, toastError, errorState } from '../lib/ui.js';
import { verdictFor } from '../lib/verdicts.js';

const MOODS = [
  { label: 'Make me laugh', icon: 'laugh', query: 'type=movie&genres=35&minRating=6.5' },
  { label: 'A good cry', icon: 'drop', query: 'type=movie&genres=18,10749&minRating=7' },
  { label: 'Keep me guessing', icon: 'puzzle', query: 'type=movie&genres=9648,53&minRating=6.5' },
  { label: 'Scare me', icon: 'ghost', query: 'type=movie&genres=27&minRating=6.5' },
  { label: 'Take me far away', icon: 'rocket', query: 'type=movie&genres=878,12&minRating=6.5' },
  { label: 'Watch with family', icon: 'family', query: 'type=movie&genres=10751&minRating=6.5' },
  { label: 'Loved in Hindi', icon: 'star', query: 'type=movie&language=hi&minRating=7' },
  { label: 'Under 100 minutes', icon: 'clock', query: 'type=movie&maxRuntime=100&minRating=7' }
];

/* -------------------------------------------------------------- stage --- */
const stage = $('#stage');
let featured = [];
let current = 0;

function paintSave() {
  const item = featured[current];
  const button = $('#stageSave');
  if (!item || !button) return;
  const saved = session.saved[keyOf(item.contentType, item.id)];
  button.setAttribute('aria-pressed', String(Boolean(saved)));
  mount(button, html`${icon(saved ? 'check' : 'plus')}${saved ? 'In watchlist' : 'Watchlist'}`);
}

function show(index) {
  current = index;
  const item = featured[index];
  const still = $('.stage-still', stage);
  const next = new Image();
  next.src = image(item.backdropPath, innerWidth > 780 ? 'w1280' : 'w780');
  next.alt = '';
  if (still.childElementCount) next.className = 'entering';
  next.addEventListener('load', () => {
    if (current !== index) return;
    still.append(next);
    setTimeout(() => { while (still.childElementCount > 1) still.firstElementChild.remove(); }, 550);
  });

  mount('#stageCopy', html`
    <h1>${item.title}</h1>
    <div class="facts"><span>${item.contentType === 'tv' ? 'Series' : 'Movie'}</span><span>${item.year}</span>${score(item)}</div>
    <p class="overview">${item.overview}</p>
    <div class="actions">
      <button class="btn btn-primary" type="button" id="stageTrailer">${icon('play')}Trailer</button>
      <button class="btn btn-ghost" type="button" id="stageSave"></button>
      <a class="btn btn-ghost" href="${titleUrl(item.contentType, item.id)}">Details</a>
    </div>`);
  paintSave();
  $$('.reel button', stage).forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));

  $('#stageSave').addEventListener('click', () => toggleSaved({ type: item.contentType, id: item.id, title: item.title }));
  $('#stageTrailer').addEventListener('click', async (e) => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      const { trailer } = await api.catalogue.title(item.contentType, item.id);
      if (trailer) playTrailer(trailer);
      else toastError(new Error(`TMDb has no trailer for ${item.title} yet`));
    } catch (error) { toastError(error); }
    button.disabled = false;
  });
}

async function loadStage() {
  try {
    const { results } = await api.catalogue.trending('all', 'week');
    featured = results.filter((r) => r.backdropPath && r.overview).slice(0, 7);
    mount('#reel', featured.map((item, i) => html`
      <button type="button" data-frame="${i}" aria-pressed="false" aria-label="Show ${item.title}">
        <img src="${image(item.backdropPath, 'w300')}" alt="" width="300" height="169"><span>${item.title}</span>
      </button>`));
    $('#reel').addEventListener('click', (e) => {
      const frame = e.target.closest('[data-frame]');
      if (frame) show(Number(frame.dataset.frame));
    });
    show(0);
  } catch (error) {
    errorState($('#stageCopy'), error, () => location.reload());
  }
}
document.addEventListener('saved-change', paintSave);

/* --------------------------------------------------------------- rows --- */
const because = (reason) => {
  if (!reason) return null;
  const rating = session.ratings[keyOf(reason.contentType, reason.id)];
  if (!rating) return `On your watchlist: ${reason.title}`;
  return `You rated ${reason.title} ${verdictFor(rating).label}`;
};

const PERSONAL_ROWS = () => html`${row({ id: 'picks', title: 'Picked for you' })}${row({ id: 'watching', title: 'Carry on watching', href: '/watchlist.html?status=watching' })}`;
if (localStorage.getItem('member')) mount('#personal', row({ id: 'picks', title: 'Picked for you' }));

mount('#moods', MOODS.map((m) => html`<a class="mood" href="/browse.html?${m.query}">${icon(m.icon)}${m.label}</a>`));
mount('#rows', html`
  ${row({ id: 'now', title: 'In cinemas now', href: '/browse.html?type=movie&sort=newest' })}
  ${row({ id: 'shows', title: 'Shows people are watching', href: '/browse.html?type=tv' })}
  ${row({ id: 'top', title: 'Highest rated films', text: 'By TMDb score', href: '/browse.html?type=movie&sort=rating' })}
  ${row({ id: 'soon', title: 'Coming soon' })}`);

const list = (type, name) => api.catalogue.list(type, name).then((d) => d.results);
const today = new Date().toISOString().slice(0, 10);
const ready = setupPage();
loadStage();

ready.then(async () => {
  paintSave();
  // Cards read the saved state, so they wait for the session.
  fillRow('now', list('movie', 'now_playing'));
  fillRow('shows', list('tv', 'popular'));
  fillRow('top', list('movie', 'top_rated'));
  fillRow('soon', list('movie', 'upcoming').then((r) => r.filter((i) => i.releaseDate > today)));

  if (!session.user) {
    mount('#personal', html`<section class="invite">
      <div><h2>Get picks that fit your taste</h2><p>Choose a few films you love and MovieSphere finds what to watch next, and tells you why it picked each one.</p></div>
      <a class="btn btn-primary" href="/signup.html">Create an account</a></section>`);
    return;
  }

  mount('#personal', PERSONAL_ROWS());
  fillRow('watching', api.watchlist.all().then((all) => all.filter((i) => i.status === 'watching')));
  loadPicks();
});

const pickCard = (item) => html`<div class="pick-item" data-pick="${item.contentType}_${item.id}">${card(item, because(item.reason))}
  <button class="link small" type="button" data-dismiss data-type="${item.contentType}" data-id="${item.id}" data-title="${item.title}"
    aria-label="Not interested in ${item.title}">Not interested</button></div>`;

async function loadPicks() {
  const section = $('#picks');
  if (!section) return;
  try {
    const { status, recommendations } = await api.recommendations(20);
    if (status === 'new') {
      mount(section, html`<div class="invite">
        <div><h2>What do you already love?</h2><p>Pick a few favourites and this space fills with films chosen for you.</p></div>
        <a class="btn btn-primary" href="/welcome.html">Choose favourites</a></div>`);
      return;
    }
    if (status === 'unavailable') {
      mount($('.scroller', section), html`<p class="muted note">Your picks are taking a break because the film database isn’t answering. Try again in a minute.</p>`);
      return;
    }
    if (status === 'avoiding') {
      $('h2', section).textContent = 'Worth a try';
      $('h2', section).insertAdjacentHTML('afterend', html`<p>Popular titles, avoiding what you didn’t like. <a class="link" href="/welcome.html">Add a few favourites</a> for closer matches.</p>`);
    }
    mount($('.scroller', section), recommendations.map(pickCard));
  } catch { section.remove(); }
}

$('#personal').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-dismiss]');
  if (!button) return;
  const { type, id, title } = button.dataset;
  const item = button.closest('.pick-item');
  const next = item.nextElementSibling || item.previousElementSibling;
  item.hidden = true;
  $('[data-dismiss]', next || document)?.focus({ preventScroll: true });
  try {
    await api.dismiss(type, id);
    toast(`You won’t see ${title} in your picks`, {
      label: 'Undo',
      run: async () => {
        try { await api.undismiss(type, id); item.hidden = false; } catch (error) { toastError(error); }
      }
    });
  } catch (error) { item.hidden = false; toastError(error); }
});
