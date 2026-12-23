import { html, mount, $ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { session, requireUser } from '../lib/session.js';
import { setupForm, showMessage, email, newPassword, required, matches } from '../lib/forms.js';
import { setupPage, avatar, titleUrl, formatDate, formatNumber, errorState, openDialog, toast } from '../lib/ui.js';
import { verdictBar, verdictTag } from '../lib/verdicts.js';

const COLOURS = [['#22bbea', 'Cyan'], ['#f2b632', 'Gold'], ['#ff8a70', 'Coral'], ['#7ddf9c', 'Green'], ['#b9a5ff', 'Violet'], ['#ff9ecb', 'Pink']];

const bars = (genres) => {
  const max = Math.max(...genres.map((g) => g.count));
  return html`<ul class="bars">${genres.map((g) => html`<li><span class="name">${g.name}</span>
    <span class="track"><span class="fill" style="width:${(g.count / max) * 100}%"></span></span><span class="num">${g.count}</span></li>`)}</ul>`;
};
const columns = (decades) => {
  const max = Math.max(...decades.map((d) => d.count));
  return html`<ul class="columns">${decades.map((d) => html`<li><span class="sr-only">${d.decade}s: </span>${d.count}<span class="col" style="height:${(d.count / max) * 78}%"></span></li>`)}</ul>
    <ul class="column-labels" aria-hidden="true">${decades.map((d) => html`<li>${d.decade}s</li>`)}</ul>`;
};
const password = (id, name, label, autocomplete) => html`<div class="field"><label for="${id}">${label}</label>
  <div class="password"><input class="input" id="${id}" name="${name}" type="password" autocomplete="${autocomplete}">
  <button type="button" data-reveal aria-label="Show password">Show</button></div></div>`;

const head = (user) => html`${avatar(user)}<div><h1>${user.username}</h1><p class="muted">Member since ${formatDate(user.createdAt || Date.now(), { month: 'long', year: 'numeric' })}</p></div>`;

const taste = (s) => !s.ratingsCount
  ? html`<section class="invite"><div><h2>Your taste shows up here</h2><p>Give verdicts on a few titles to see which genres and decades you go for.</p></div><a class="btn btn-primary" href="/welcome.html">Choose favourites</a></section>`
  : html`<div class="panels taste">
      <section class="panel"><h2>Your verdicts</h2>${verdictBar(s.verdicts)}</section>
      ${s.topGenres.length > 0 && html`<section class="panel"><h2>Genres you like most</h2>${bars(s.topGenres)}</section>`}
      ${s.decades.length > 0 && html`<section class="panel"><h2>Titles rated by decade</h2>${columns(s.decades)}</section>`}
      <section class="panel"><h2>Latest verdicts</h2><ul>${s.recentRatings.map((r) => html`<li class="section-head">
        <a class="link" href="${titleUrl(r.contentType, r.id ?? r.contentId)}">${r.title}</a>${verdictTag(r.rating)}</li>`)}</ul></section>
    </div>`;

function setupSettings(user) {
  mount('#settings', html`
    <section class="panel"><h2>Account</h2><form class="form" id="accountForm">
      <p data-message role="alert" hidden></p>
      <div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email" spellcheck="false" value="${user.email}"></div>
      <div id="confirmEmail" hidden>${password('emailPassword', 'currentPassword', 'Your password, to change the email', 'current-password')}</div>
      <fieldset class="swatches"><legend>Avatar colour</legend>${COLOURS.map(([c, name]) => html`<label><input type="radio" name="avatar" value="${c}" aria-label="${name}" ${c === (user.avatar || COLOURS[0][0]) ? 'checked' : ''}><span style="--c:${c}"></span></label>`)}</fieldset>
      <button class="btn btn-primary">Save changes</button></form></section>
    <section class="panel"><h2>Password</h2><form class="form" id="passwordForm">
      <p data-message role="alert" hidden></p>
      <input type="text" name="username" autocomplete="username" value="${user.email}" hidden>
      ${password('currentPassword', 'currentPassword', 'Current password', 'current-password')}
      ${password('newPassword', 'newPassword', 'New password', 'new-password')}
      ${password('confirm', 'confirm', 'New password again', 'new-password')}
      <button class="btn btn-primary">Change password</button></form></section>
    <section class="panel" id="data"><h2>Your data</h2><p class="muted">Get a copy of everything MovieSphere holds about you, or see <a class="link" href="/data-rights.html">your other rights</a>.</p><br>
      <a class="btn btn-ghost" href="${api.user.exportUrl(user.id)}" download="moviesphere-data.json">Download my data</a></section>
    <section class="panel"><h2>Delete account</h2><p class="muted">Withdraws your consent and removes your account, watchlist, verdicts and reviews for good.</p><br>
      <button class="btn btn-danger" type="button" id="deleteAccount">Delete account</button></section>`);

  const changed = (value) => value.trim().toLowerCase() !== user.email;
  $('#email').addEventListener('input', (e) => { $('#confirmEmail').hidden = !changed(e.target.value); });
  setupForm($('#accountForm'), {
    email,
    currentPassword: (value, form) => (changed(form.elements.email.value) && !value ? 'Enter your password to change the email.' : '')
  }, async (body) => {
    body.email = body.email.trim().toLowerCase();
    await api.user.update(user.id, { avatar: body.avatar, ...(changed(body.email) && { email: body.email, currentPassword: body.currentPassword }) });
    $('#emailPassword').value = '';
    $('#confirmEmail').hidden = true;
    Object.assign(user, { email: body.email, avatar: body.avatar });
    mount('#head', head(user));
    mount('.menu-btn', avatar(user));
    toast('Changes saved');
  });
  setupForm($('#passwordForm'), { currentPassword: required('Enter your current password.'), newPassword, confirm: matches('newPassword') }, async (body) => {
    await api.user.password(user.id, { currentPassword: body.currentPassword, newPassword: body.newPassword });
    $('#passwordForm').reset();
    showMessage($('#passwordForm'), 'Password changed. Other devices have been logged out.', 'ok');
  });
  $('#deleteAccount').addEventListener('click', () => {
    const dialog = openDialog(html`<h2>Delete your account?</h2><p class="muted">Everything you saved is removed and can’t be brought back.</p><br>
      <form class="form"><p data-message role="alert" hidden></p>${password('deletePassword', 'password', 'Your password', 'current-password')}
      <div class="actions"><button class="btn btn-danger">Delete account</button><button class="btn btn-ghost" type="button" data-close>Cancel</button></div></form>`, { label: 'Delete account' });
    setupForm($('form', dialog), { password: required('Enter your password.') }, async (body) => {
      await api.user.remove(user.id, body.password);
      location.replace('/index.html');
    });
  });
}

async function loadStats(user) {
  try {
    const s = await api.user.stats(user.id);
    const tallies = [[s.watchedCount, 'watched'], [s.watchlistCount, 'on your watchlist'], [s.ratingsCount, s.ratingsCount === 1 ? 'verdict' : 'verdicts'], [s.reviewsCount, s.reviewsCount === 1 ? 'review' : 'reviews']];
    mount('#stats', html`<div class="tallies">${tallies.map(([n, l]) => html`<div><b>${formatNumber(n)}</b><span>${l}</span></div>`)}</div>${taste(s)}`);
  } catch (error) { errorState($('#stats'), error, () => loadStats(user)); }
}

await setupPage();
try {
  await requireUser();
  mount('#head', head(session.user));
  setupSettings(session.user);
  await loadStats(session.user);
  // Last, because the stats above push the settings down
  if (location.hash === '#data') $('#data').scrollIntoView({ behavior: 'instant' });
} catch (error) { errorState($('#stats'), error, () => location.reload()); }
