import { html, mount, $, $$ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { session, requireUser } from '../lib/session.js';
import { setupPage, titleUrl, formatDate, formatNumber, emptyState, errorState, confirmAction, debounce, plural, toast, toastError } from '../lib/ui.js';
import { verdictTag } from '../lib/verdicts.js';

const view = $('#view');
const titleLink = (i) => html`<a class="link" href="${titleUrl(i.contentType, i.contentId)}">${i.title}</a>`;

/* ----------------------------------------------------------- overview --- */
const METRICS = { ratings: ['Verdicts', 'verdict'], reviews: ['Reviews', 'review'], users: ['Sign-ups', 'sign-up'] };
const day = (date, options) => formatDate(date, { ...options, timeZone: 'UTC' });

/** Columns per day. A table of the same numbers sits below for screen readers and copying. */
function columnChart(data, key, W) {
  const [H, left, bottom] = [210, 28, 22];
  const max = Math.max(...data.map((d) => d[key]));
  const step = Math.max(1, Math.ceil(max / 4));
  const top = Math.max(step, Math.ceil(max / step) * step);
  const y = (v) => 8 + (H - bottom - 8) * (1 - v / top);
  const slot = (W - left) / data.length;
  const width = Math.min(24, slot - 2);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const every = Math.ceil(data.length / Math.max(2, Math.floor((W - left) / 90)));
  return html`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${METRICS[key][0]} per day">
    ${ticks.map((t) => html`<line class="gridline" x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`)}
    ${data.map((d, i) => {
      const x = left + i * slot + (slot - width) / 2;
      const h = y(0) - y(d[key]);
      const r = Math.min(4, h, width / 2);
      const tip = `${day(d.date, { day: 'numeric', month: 'short' })}: ${plural(d[key], METRICS[key][1])}`;
      return html`<rect class="hit" x="${left + i * slot}" y="0" width="${slot}" height="${H - bottom}" data-tip="${tip}" data-at="${((left + (i + 0.5) * slot) / W) * 100}"/>
        ${h > 0 && html`<path class="mark" pointer-events="none" d="M${x} ${y(0)}V${y(d[key]) + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z"/>`}
        ${i % every === 0 && html`<text class="axis" x="${left + (i + 0.5) * slot}" y="${H - 4}" text-anchor="middle">${day(d.date, { day: 'numeric', month: 'short' })}</text>`}`;
    })}</svg><div class="chart-tip" hidden></div>`;
}

async function overview() {
  mount(view, html`<div class="skeleton" style="height:22rem"></div>`);
  const [stats, activity] = await Promise.all([api.admin.stats(), api.admin.activity(30)]);
  const tallies = [[stats.totalUsers, 'members'], [stats.newUsers, 'joined in the last 30 days'], [stats.totalRatings, 'verdicts'],
    [stats.totalReviews, 'reviews'], [stats.flaggedReviews, 'hidden reviews'], [stats.totalWatchlistItems, 'watchlist entries']];
  mount(view, html`<div class="tallies">${tallies.map(([n, l]) => html`<div><b>${formatNumber(n)}</b><span>${l}</span></div>`)}</div>
    <section class="panel"><div class="section-head"><h2>Last 30 days</h2><select class="select" id="metric" aria-label="Show activity for">${
      Object.entries(METRICS).map(([k, [l]]) => html`<option value="${k}">${l}</option>`)}</select></div>
      <div class="chart" id="chart"></div>
      <details><summary class="link small">Show as a table</summary><div class="table-wrap"><table class="table"><thead><tr><th>Day</th>${
        Object.values(METRICS).map(([l]) => html`<th class="num">${l}</th>`)}</tr></thead><tbody>${[...activity].reverse().map((d) =>
        html`<tr><td>${day(d.date)}</td>${Object.keys(METRICS).map((k) => html`<td class="num">${d[k]}</td>`)}</tr>`)}</tbody></table></div></details></section><br>
    <section class="panel"><div class="section-head"><h2>Top titles</h2><select class="select" id="topMetric" aria-label="Rank titles by">
      <option value="watchlist">Watchlist entries</option><option value="ratings">Verdicts</option><option value="reviews">Reviews</option></select></div><div id="top"></div></section>`);

  const draw = () => mount('#chart', columnChart(activity, $('#metric').value, $('#chart').clientWidth));
  // Drawn at real pixel size, so text and bars never stretch. Also draws the first time.
  new ResizeObserver(draw).observe($('#chart'));
  $('#metric').addEventListener('change', draw);
  const hover = (e) => {
    const tip = $('.chart-tip');
    const { tip: text, at } = e.target.dataset;
    tip.hidden = !text;
    if (text) { tip.textContent = text; tip.style.left = `clamp(5rem, ${at}%, calc(100% - 5rem))`; }
  };
  $('#chart').addEventListener('pointerover', hover);
  $('#chart').addEventListener('pointerleave', () => { $('.chart-tip').hidden = true; });

  const drawTop = async () => {
    try {
      const top = await api.admin.topContent($('#topMetric').value);
      const max = top[0]?.count;
      mount('#top', top.length ? html`<ul class="bars">${top.map((t) => html`<li><a class="link name" href="${titleUrl(t.contentType, t.contentId)}" title="${t.title}">${t.title}</a>
        <span class="track"><span class="fill" style="width:${(t.count / max) * 100}%"></span></span><span class="num">${t.count}</span></li>`)}</ul>` : html`<p class="muted">Nothing yet.</p>`);
    } catch (error) { errorState($('#top'), error, drawTop); }
  };
  $('#topMetric').addEventListener('change', drawTop);
  drawTop();
}

/* ------------------------------------------------------------- tables --- */
const TABLES = {
  users: {
    search: 'Search names and emails…',
    filters: [['', 'Everyone'], ['users', 'Members'], ['admins', 'Admins']],
    sorts: [['', 'Newest'], ['oldest', 'Oldest'], ['username', 'Name']],
    head: ['Member', 'Role', 'Joined', '#Watchlist', '#Verdicts', '#Reviews', ''],
    row: (u) => html`<tr><td><b>${u.username}</b><br><span class="muted">${u.email}</span></td>
      <td>${u.role === 'admin' ? html`<span class="badge badge-accent">Admin</span>` : 'Member'}</td><td>${formatDate(u.createdAt)}</td>
      <td class="num">${u.watchlistCount}</td><td class="num">${u.ratingsCount}</td><td class="num">${u.reviewsCount}</td>
      <td>${u.id !== session.user.id && html`<div class="buttons"><button class="btn btn-small" type="button" data-act="role" data-id="${u.id}">${u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
        ${u.role !== 'admin' && html`<button class="btn btn-small btn-danger" type="button" data-act="deleteUser" data-id="${u.id}">Delete</button>`}</div>`}</td></tr>`
  },
  reviews: {
    search: 'Search review text and names…',
    filters: [['', 'All reviews'], ['active', 'Visible'], ['flagged', 'Hidden']],
    sorts: [['', 'Newest'], ['oldest', 'Oldest']],
    head: ['Review', 'Title', 'Member', 'Posted', ''],
    row: (r) => html`<tr><td class="text">${r.reviewText}${r.isModerated && html`<br><span class="badge badge-alert">Hidden</span>`}</td><td>${titleLink(r)}</td><td>${r.username}</td><td>${formatDate(r.createdAt)}</td>
      <td><div class="buttons"><button class="btn btn-small" type="button" data-act="hide" data-id="${r.reviewId}">${r.isModerated ? 'Show' : 'Hide'}</button>
        <button class="btn btn-small btn-danger" type="button" data-act="deleteReview" data-id="${r.reviewId}">Delete</button></div></td></tr>`
  },
  ratings: {
    search: 'Search titles and names…',
    filters: [['', 'Movies and shows'], ['movie', 'Movies'], ['tv', 'Shows']],
    sorts: [['', 'Newest'], ['oldest', 'Oldest'], ['highest', 'Best verdict'], ['lowest', 'Worst verdict']],
    head: ['Title', 'Verdict', 'Member', 'Given', ''],
    row: (r) => html`<tr><td>${titleLink(r)}</td><td>${verdictTag(r.rating)}</td><td>${r.username}</td><td>${formatDate(r.createdAt)}</td>
      <td><div class="buttons"><button class="btn btn-small btn-danger" type="button" data-act="deleteRating" data-id="${r.ratingId}">Delete</button></div></td></tr>`
  }
};

const ACTIONS = {
  role: async (u) => {
    const promote = u.role !== 'admin';
    if (!await confirmAction({ title: promote ? `Make ${u.username} an admin?` : `Remove ${u.username} as admin?`,
      text: promote ? 'They will be able to delete members and hide reviews.' : 'They keep their account but lose access to this dashboard.', action: promote ? 'Make admin' : 'Remove admin' })) return null;
    await api.admin.setRole(u.id, promote ? 'admin' : 'user');
    return promote ? `${u.username} is now an admin` : `${u.username} is no longer an admin`;
  },
  deleteUser: async (u) => {
    if (!await confirmAction({ title: `Delete ${u.username}?`, text: 'Their account, watchlist, verdicts and reviews are removed. This can’t be undone.', action: 'Delete member' })) return null;
    await api.admin.removeUser(u.id);
    return `Deleted ${u.username}`;
  },
  hide: async (r) => { await api.admin.moderate(r.reviewId, !r.isModerated); return r.isModerated ? 'Review is visible again' : 'Review hidden'; },
  deleteReview: async (r) => {
    if (!await confirmAction({ title: 'Delete this review?', text: `Written by ${r.username}. This can’t be undone.`, action: 'Delete review' })) return null;
    await api.reviews.remove(r.reviewId);
    return 'Review deleted';
  },
  deleteRating: async (r) => {
    if (!await confirmAction({ title: 'Delete this verdict?', text: `${r.username} on ${r.title}. This can’t be undone.`, action: 'Delete verdict' })) return null;
    await api.admin.removeRating(r.ratingId);
    return 'Verdict deleted';
  }
};

async function table(kind) {
  const config = TABLES[kind];
  const query = { page: 1 };
  let rows = [];
  let turn = 0;
  const select = (name, label, options) => html`<select class="select" name="${name}" aria-label="${label}">${options.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>`;
  mount(view, html`<form class="admin-tools" role="search"><input class="input" type="search" name="search" placeholder="${config.search}" aria-label="${config.search.replace('…', '')}" autocomplete="off">
    ${select('filter', 'Filter', config.filters)}${select('sort', 'Sort', config.sorts)}</form><div id="rows"></div>`);
  const slot = $('#rows');

  const load = async () => {
    const mineTurn = ++turn;
    try {
      const data = await api.admin.list(kind, query);
      if (mineTurn !== turn || !slot.isConnected) return;
      rows = data[kind];
      if (!rows.length && query.page > 1) { query.page -= 1; load(); return; }
      mount(slot, rows.length ? html`<div class="table-wrap"><table class="table"><thead><tr>${config.head.map((h) => html`<th scope="col" class="${h[0] === '#' ? 'num' : ''}">${
        h ? h.replace('#', '') : html`<span class="sr-only">Actions</span>`}</th>`)}</tr></thead><tbody>${rows.map(config.row)}</tbody></table></div>
        <div class="pager"><span class="muted num">${formatNumber(data.totalCount)} in total, page ${data.page} of ${data.totalPages}</span>
          <button class="btn btn-small" type="button" data-page="-1" ${data.page <= 1 ? 'disabled' : ''}>Previous</button>
          <button class="btn btn-small" type="button" data-page="1" ${data.page >= data.totalPages ? 'disabled' : ''}>Next</button></div>`
        : emptyState('Nothing here', query.search || query.filter ? 'No matches. Try a different search or filter.' : 'Entries appear here as members add them.'));
    } catch (error) { errorState(slot, error, load); }
  };

  const form = $('.admin-tools');
  const refresh = () => { Object.assign(query, Object.fromEntries(new FormData(form)), { page: 1 }); load(); };
  form.addEventListener('submit', (e) => { e.preventDefault(); refresh(); });
  form.addEventListener('change', refresh);
  form.addEventListener('input', debounce((e) => { if (e.target.name === 'search') refresh(); }, 250));
  slot.addEventListener('click', async (e) => {
    const page = e.target.closest('[data-page]');
    if (page) { query.page += Number(page.dataset.page); load(); }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const item = rows.find((r) => [r.id, r.reviewId, r.ratingId].includes(act.dataset.id));
    try {
      const message = await ACTIONS[act.dataset.act](item);
      if (message) { toast(message); load(); }
    } catch (error) { toastError(error); }
  });
  await load();
}

/* --------------------------------------------------------------- tabs --- */
function open(tab) {
  const name = tab === 'overview' || TABLES[tab] ? tab : 'overview';
  $$('#tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.value === name)));
  history.replaceState(null, '', `?tab=${name}`);
  (name === 'overview' ? overview() : table(name)).catch((error) => errorState(view, error, () => open(name)));
}
$('#tabs').addEventListener('click', (e) => { if (e.target.value) open(e.target.value); });

await setupPage();
try {
  await requireUser();
  if (session.user.role === 'admin') {
    $('#tabs').hidden = false;
    open(new URLSearchParams(location.search).get('tab'));
  } else mount(view, emptyState('Admins only', 'Your account doesn’t have access to this page.', { href: '/index.html', label: 'Go home' }));
} catch (error) { errorState(view, error, () => location.reload()); }
