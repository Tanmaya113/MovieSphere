import { html, mount, $, $$ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { setupPage, card, skeletons, emptyState, errorState, plural, setTitle, toastError, savedPlace, rememberPlace, returnTo } from '../lib/ui.js';

const params = new URLSearchParams(location.search);
const YEAR = new Date().getFullYear();
const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];

/** Filters live in the URL, so a view can be bookmarked, shared and reloaded. */
const SELECTS = {
  sort: { label: 'Sort by', options: [['', 'Most popular'], ['rating', 'Highest rated'], ['newest', 'Newest'], ['oldest', 'Oldest']] },
  minRating: { label: 'TMDb score', options: [['', 'Any score'], ['6.5', '6.5 and up'], ['7', '7 and up'], ['7.5', '7.5 and up'], ['8', '8 and up']] },
  decade: { label: 'Released', options: [['', 'Any time'], [String(YEAR), 'This year'], ...DECADES.map((d) => [`${d}s`, `${d}s`])] },
  language: { label: 'Language', options: [['', 'Any language'], ['hi', 'Hindi'], ['en', 'English'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['bn', 'Bengali'], ['ko', 'Korean'], ['ja', 'Japanese'], ['fr', 'French'], ['es', 'Spanish'], ['de', 'German'], ['it', 'Italian']] },
  maxRuntime: { label: 'Length', options: [['', 'Any length'], ['90', 'Under 90 min'], ['100', 'Under 100 min'], ['120', 'Under 2 hours'], ['150', 'Under 2.5 hours']] }
};

const state = { type: params.get('type') === 'tv' ? 'tv' : 'movie', genres: new Set((params.get('genres') || '').split(/[,|]/).filter((g) => /^\d+$/.test(g))) };
for (const [key, { options }] of Object.entries(SELECTS)) {
  const value = params.get(key) || '';
  state[key] = options.some(([v]) => v === value) ? value : '';
}

let genres = [];
let page = 1;
let request;
const shown = new Set();

function filters() {
  const f = { genres: [...state.genres].join(','), sort: state.sort, minRating: state.minRating, language: state.language };
  if (state.type === 'movie') f.maxRuntime = state.maxRuntime;
  if (state.decade) {
    const start = parseInt(state.decade, 10);
    f.yearFrom = start;
    f.yearTo = state.decade.endsWith('s') ? start + 9 : start;
  }
  return f;
}

function saveUrl() {
  const next = new URLSearchParams({ type: state.type });
  if (state.genres.size) next.set('genres', [...state.genres].join(','));
  for (const key of Object.keys(SELECTS)) if (state[key]) next.set(key, state[key]);
  history.replaceState(null, '', `?${next}`);
}

function paintFilters() {
  $$('#types button').forEach((b) => b.setAttribute('aria-pressed', String(b.value === state.type)));
  mount('#genres', genres.map((g) => html`
    <button class="chip" type="button" value="${g.id}" aria-pressed="${String(state.genres.has(String(g.id)))}">${g.name}</button>`));
  // On phones the genres scroll sideways, so bring the chosen one into view
  const chosen = $('#genres [aria-pressed="true"]');
  if (chosen) $('#genres').scrollLeft = chosen.offsetLeft - $('#genres').offsetLeft - 24;
  for (const key of Object.keys(SELECTS)) $(`#${key}`).value = state[key];
  $('#maxRuntime').closest('.field').hidden = state.type === 'tv';
  $('#clear').hidden = !state.genres.size && !Object.keys(SELECTS).some((k) => state[k]);
  const active = Object.keys(SELECTS).filter((k) => state[k] && !(k === 'maxRuntime' && state.type === 'tv')).length;
  $('#filterToggle').textContent = active ? `Sort and filter (${active})` : 'Sort and filter';
  const names = genres.filter((g) => state.genres.has(String(g.id))).map((g) => g.name);
  const heading = `${names.length ? `${names.join(' and ')} ` : ''}${state.type === 'tv' ? 'shows' : 'movies'}`;
  $('#heading').textContent = names.length ? heading : `Browse ${heading}`;
  setTitle($('#heading').textContent);
}

async function load(more = false, pages = 1) {
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  const results = $('#results');
  if (!more) { page = 1; shown.clear(); mount(results, skeletons(18)); $('#more').hidden = true; }
  const button = $('#more button');
  button.disabled = true;
  try {
    const wanted = more ? [page + 1] : Array.from({ length: pages }, (_, i) => i + 1);
    const loaded = await Promise.all(wanted.map((p) => api.catalogue.discover(state.type, { ...filters(), page: p }, signal)));
    const data = { ...loaded.at(-1), results: loaded.flatMap((d) => d.results) };
    page = data.page;
    // Rankings shift between pages, so the same title can arrive twice.
    const fresh = data.results.filter((r) => !shown.has(r.id) && shown.add(r.id));
    const cards = html`${fresh.map((r) => card(r))}`;
    if (more) {
      const first = results.childElementCount;
      results.insertAdjacentHTML('beforeend', cards);
      $('a', results.children[first])?.focus({ preventScroll: true });
    } else if (!fresh.length) {
      mount(results, '');
      mount('#empty', emptyState('Nothing matches all of that', 'Remove a genre or loosen one of the filters.'));
    } else mount(results, cards);
    $('#empty').hidden = shown.size > 0;
    $('#count').textContent = plural(data.totalResults, 'title');
    $('#more').hidden = page >= data.totalPages || !shown.size;
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (more) toastError(error);
    else { mount(results, ''); $('#empty').hidden = false; $('#count').textContent = ''; errorState($('#empty'), error, () => load()); }
  }
  button.disabled = false;
}

function update() { saveUrl(); paintFilters(); load(); }

async function loadGenres() {
  genres = await api.catalogue.genres(state.type).catch(() => []);
  if (genres.length) state.genres = new Set([...state.genres].filter((id) => genres.some((g) => String(g.id) === id)));
}

mount('#selects', Object.entries(SELECTS).map(([key, s]) => html`
  <div class="field"><label for="${key}">${s.label}</label><select class="select" id="${key}">${
    s.options.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div>`));

$('#types').addEventListener('click', async (e) => {
  const button = e.target.closest('button');
  if (!button || button.value === state.type) return;
  state.type = button.value;
  await loadGenres();
  update();
});
$('#genres').addEventListener('click', (e) => {
  const chip = e.target.closest('button');
  if (!chip) return;
  if (!state.genres.delete(chip.value)) state.genres.add(chip.value);
  update();
  $(`#genres [value="${chip.value}"]`).focus();
});
$('#selects').addEventListener('change', (e) => { state[e.target.id] = e.target.value; update(); });
$('#filterToggle').addEventListener('click', (e) => {
  e.target.setAttribute('aria-expanded', String(e.target.getAttribute('aria-expanded') !== 'true'));
});
$('#clear').addEventListener('click', () => {
  state.genres.clear();
  for (const key of Object.keys(SELECTS)) state[key] = '';
  update();
});
$('#more button').addEventListener('click', () => load(true));

mount('#results', skeletons(18));
await Promise.all([setupPage(), loadGenres()]);
paintFilters();
const place = savedPlace();
rememberPlace(() => page);
await load(false, Math.min(place.pages, 10));
if (place.y) returnTo(place.y);
