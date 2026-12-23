import { html, mount, $ } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { api } from '../lib/api.js';
import { session, requireUser, keyOf } from '../lib/session.js';
import { setupPage, poster, skeletons, errorState, debounce, plural, toastError } from '../lib/ui.js';

const NEEDED = 3;
const WELL_KNOWN = 700; // votes on TMDb
const picked = new Map();
const known = new Map();
let popular = [];
let latest = 0;

const option = (item) => {
  known.set(keyOf(item.contentType, item.id), item);
  return html`<button class="pick-card" type="button" data-key="${keyOf(item.contentType, item.id)}" aria-pressed="${String(picked.has(keyOf(item.contentType, item.id)))}">
    ${poster(item)}<span class="tick">${icon('check')}</span><span class="card-title">${item.title}</span></button>`;
};

function paintCount() {
  const left = NEEDED - picked.size;
  $('#count').textContent = left > 0 ? `Pick ${left} more` : `${plural(picked.size, 'favourite')} chosen`;
  $('#done').disabled = left > 0;
}

function paint(items) {
  mount('#options', items.map(option));
  mount('#none', items.length ? '' : html`<p class="muted">No matches. Try another title.</p>`);
}

async function load() {
  try {
    // Skip the newest releases: most people have not seen them yet.
    const lastSeen = new Date().getFullYear() - 2;
    const pages = await Promise.all([
      api.catalogue.discover('movie', { minRating: 7, yearTo: lastSeen }),
      api.catalogue.discover('movie', { minRating: 7, yearTo: lastSeen, page: 2 }),
      api.catalogue.discover('movie', { language: 'hi', minRating: 7, yearTo: lastSeen }),
      api.catalogue.list('movie', 'top_rated'),
      api.catalogue.discover('tv', { minRating: 8, yearTo: lastSeen })
    ]);
    // Mix the lists so the first screen covers different tastes.
    const mixed = Array.from({ length: 20 }, (_, i) => pages.map((p) => p.results[i])).flat()
      .filter((r) => r?.posterPath && r.voteCount >= WELL_KNOWN);
    popular = [...new Map(mixed.map((r) => [keyOf(r.contentType, r.id), r])).values()].filter((r) => !session.ratings[keyOf(r.contentType, r.id)]);
    paint(popular);
  } catch (error) { mount('#options', ''); errorState($('#none'), error, load); }
}

$('#options').addEventListener('click', (e) => {
  const button = e.target.closest('.pick-card');
  if (!button) return;
  const { key } = button.dataset;
  if (!picked.delete(key)) picked.set(key, known.get(key));
  button.setAttribute('aria-pressed', String(picked.has(key)));
  paintCount();
});

$('#find').addEventListener('input', debounce(async (e) => {
  const text = e.target.value.trim();
  const turn = ++latest;
  if (text.length < 2) { paint([...picked.values(), ...popular.filter((p) => !picked.has(keyOf(p.contentType, p.id)))]); return; }
  try {
    const { results } = await api.catalogue.search(text);
    if (turn === latest) paint(results.filter((r) => r.posterPath));
  } catch (error) { toastError(error); }
}, 250));

$('#done').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  button.textContent = 'Saving…';
  try {
    for (const [key, item] of picked) {
      await api.ratings.set(item.contentType, item.id, 5);
      picked.delete(key);
    }
    location.href = '/index.html#personal';
  } catch (error) { toastError(error); button.textContent = 'Show my picks'; paintCount(); }
});

mount('#options', skeletons(12));
await setupPage();
try { await requireUser(); load(); } catch (error) { mount('#options', ''); errorState($('#none'), error, () => location.reload()); }
