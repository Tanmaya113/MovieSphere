import { html, mount, $, $$ } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { api } from '../lib/api.js';
import { session, requireUser, keyOf } from '../lib/session.js';
import { setupPage, poster, titleUrl, score, skeletons, emptyState, errorState, openDialog, toggleSaved, toast, toastError } from '../lib/ui.js';
import { verdictTag } from '../lib/verdicts.js';

const TABS = [['planned', 'Want to watch'], ['watching', 'Watching'], ['watched', 'Watched']];
const EMPTY = {
  planned: ['Nothing queued up', 'Press the plus on any poster to save it here.'],
  watching: ['Nothing in progress', 'Set a title to Watching when you start it.'],
  watched: ['Nothing watched yet', 'Titles move here when you give them a verdict.']
};
const SORTS = {
  added: (a, b) => new Date(b.addedAt) - new Date(a.addedAt),
  title: (a, b) => a.title.localeCompare(b.title),
  score: (a, b) => (b.voteAverage || 0) - (a.voteAverage || 0),
  year: (a, b) => (b.year || 0) - (a.year || 0)
};
const wanted = new URLSearchParams(location.search).get('status');
let status = TABS.some(([v]) => v === wanted) ? wanted : 'planned';
let items = [];

const itemCard = (i) => html`<article class="watch-card" data-type="${i.contentType}" data-id="${i.id}">
  <div><a class="card-link" href="${titleUrl(i.contentType, i.id)}">${poster(i)}<h2 class="card-title">${i.title}</h2></a>
    <div class="card-meta"><span>${i.year}</span>${i.contentType === 'tv' && html`<span>Series</span>`}${i.userRating ? verdictTag(i.userRating) : score(i)}</div></div>
  <div class="foot"><select class="select" aria-label="Status of ${i.title}">${TABS.map(([v, l]) =>
    html`<option value="${v}" ${v === i.status ? 'selected' : ''}>${l}</option>`)}</select>
    <button class="icon-btn" type="button" aria-label="Remove ${i.title}">${icon('close')}</button></div></article>`;

function paint() {
  mount('#tabs', TABS.map(([v, l]) => html`<button class="tab" type="button" value="${v}" aria-pressed="${String(v === status)}">${l} <span class="num">${items.filter((i) => i.status === v).length}</span></button>`));
  const list = items.filter((i) => i.status === status).sort(SORTS[$('#sort').value]);
  mount('#list', list.map(itemCard));
  mount('#empty', list.length ? '' : emptyState(...EMPTY[status], { href: '/browse.html', label: 'Find something' }));
  $('#tools').hidden = !list.length;
  $('#pick').hidden = status !== 'planned' || list.length < 2;
}

async function load() {
  try { items = await api.watchlist.all(); paint(); } catch (error) { mount('#list', ''); errorState($('#empty'), error, load); }
}

let lastPick;
function pickForMe() {
  const queue = items.filter((i) => i.status === 'planned' && i !== lastPick);
  const item = queue[Math.floor(Math.random() * queue.length)];
  lastPick = item;
  const dialog = openDialog(html`<h2>Tonight, watch this</h2>
    <div class="pick">${poster(item)}<div><h3>${item.title}</h3><div class="card-meta"><span>${item.year}</span>${score(item)}</div><p class="overview" id="pickOverview"></p></div></div>
    <div class="actions"><a class="btn btn-primary" href="${titleUrl(item.contentType, item.id)}">Open it</a><button class="btn btn-ghost" type="button" data-again>${icon('shuffle')}Pick again</button></div>`,
  { label: 'Tonight’s pick' });
  $('[data-again]', dialog).addEventListener('click', () => { dialog.close(); pickForMe(); });
  api.catalogue.title(item.contentType, item.id).then((t) => { $('#pickOverview', dialog).textContent = t.overview; }).catch(() => {});
}

$('#tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('button');
  if (!tab) return;
  status = tab.value;
  history.replaceState(null, '', `?status=${status}`);
  paint();
  $(`#tabs [value=${status}]`).focus();
});
$('#sort').addEventListener('change', paint);
$('#pick').addEventListener('click', pickForMe);

const itemFor = (element) => {
  const { type, id } = element.closest('.watch-card').dataset;
  return items.find((i) => i.contentType === type && i.id === Number(id));
};
$('#list').addEventListener('change', async (e) => {
  const item = itemFor(e.target);
  const next = e.target.value;
  try {
    await api.watchlist.status(item.contentType, item.id, next);
    item.status = next;
    session.saved[keyOf(item.contentType, item.id)] = next;
    toast(`Moved ${item.title} to ${TABS.find(([v]) => v === next)[1]}`);
  } catch (error) { toastError(error); }
  paint();
});
$('#list').addEventListener('click', (e) => {
  const button = e.target.closest('.icon-btn');
  if (!button) return;
  const item = itemFor(button);
  items = items.filter((i) => i !== item);
  paint();
  toggleSaved({ type: item.contentType, id: item.id, title: item.title });
});
document.addEventListener('saved-change', (e) => { if (e.detail.restored) load(); });

mount('#list', skeletons(6));
await setupPage();
try { await requireUser(); load(); } catch (error) { mount('#list', ''); errorState($('#empty'), error, () => location.reload()); }
