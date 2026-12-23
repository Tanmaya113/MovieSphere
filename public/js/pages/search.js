import { html, mount, $, $$ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { setupPage, card, personCard, skeletons, emptyState, errorState, setTitle, toastError, savedPlace, rememberPlace, returnTo } from '../lib/ui.js';

const TYPES = [['multi', 'Everything'], ['movie', 'Movies'], ['tv', 'Shows'], ['person', 'People']];
const params = new URLSearchParams(location.search);
const text = (params.get('q') || '').trim().slice(0, 100);
let type = TYPES.some(([v]) => v === params.get('type')) ? params.get('type') : 'multi';
let page = 1;
let latest = 0;

async function load(more = false, pages = 1) {
  const turn = ++latest;
  const grid = $('#results');
  if (!more) { page = 1; mount(grid, skeletons(12)); mount('#people', ''); mount('#empty', ''); $('#more').hidden = true; }
  try {
    const wanted = more ? [page + 1] : Array.from({ length: pages }, (_, i) => i + 1);
    const loaded = await Promise.all(wanted.map((p) => api.catalogue.search(text, { type, page: p })));
    if (turn !== latest) return;
    const data = { ...loaded.at(-1), results: loaded.flatMap((d) => d.results), people: loaded.flatMap((d) => d.people || []) };
    page = data.page;
    const people = data.people || [];
    const person = (p) => personCard(p, p.knownFor.join(', '));
    const items = type === 'person' ? people.map(person) : data.results.map((r) => card(r));
    if (more) grid.insertAdjacentHTML('beforeend', html`${items}`);
    else {
      mount(grid, items);
      if (type === 'multi' && people.length) {
        mount('#people', html`<section class="row"><div class="row-head"><h2>People</h2></div><div class="scroller people">${people.map(person)}</div></section>`);
      }
      if (!items.length && !people.length) {
        mount('#empty', emptyState(`No matches for “${text}”`, 'Check the spelling, or try the original title.', { href: '/browse.html', label: 'Browse instead' }));
      }
    }
    $('#more').hidden = page >= data.totalPages;
  } catch (error) {
    if (turn !== latest) return;
    if (more) toastError(error);
    else { mount(grid, ''); errorState($('#empty'), error, () => load()); }
  }
}

const paintTabs = () => mount('#tabs', TYPES.map(([v, l]) =>
  html`<button class="tab" type="button" value="${v}" aria-pressed="${String(v === type)}">${l}</button>`));

$('#tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('button');
  if (!tab || tab.value === type) return;
  type = tab.value;
  history.replaceState(null, '', `?${new URLSearchParams({ q: text, type })}`);
  $$('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b === tab)));
  load();
});
$('#more button').addEventListener('click', () => load(true));

await setupPage();
$('.search input').value = text;
if (text) {
  $('#heading').textContent = `Results for “${text}”`;
  setTitle(text);
  paintTabs();
  const place = savedPlace();
  rememberPlace(() => page);
  await load(false, Math.min(place.pages, 10));
  if (place.y) returnTo(place.y);
} else {
  $('#tabs').hidden = true;
  mount('#empty', emptyState('What are you looking for?', 'Type a title, an actor or a director in the search box above.'));
  $('.search input').focus();
}
