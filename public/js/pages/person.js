import { html, mount, $ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { setupPage, image, titleUrl, card, row, score, errorState, formatDate, setTitle } from '../lib/ui.js';

const id = Number(new URLSearchParams(location.search).get('id'));
const main = $('#person');
const SHOWN = 15;
const utc = (d) => formatDate(d, { dateStyle: 'long', timeZone: 'UTC' });

const credit = (c) => html`<li>
  <span class="muted num">${c.year}</span>
  <span><a class="link" href="${titleUrl(c.contentType, c.id)}">${c.title}</a>${c.role && html` <span class="muted">as ${c.role}</span>`}</span>
  ${score(c) || html`<span></span>`}</li>`;

async function load() {
  try {
    const p = await api.catalogue.person(id);
    setTitle(p.name);
    const acting = p.department === 'Acting';
    const credits = p.credits.map((c) => (acting || !c.role ? c : { ...c, title: `${c.title} (${c.role})`, role: null }));
    mount(main, html`
      <div class="person-layout">
        <div class="card-art">${p.profilePath
          ? html`<img src="${image(p.profilePath, 'h632')}" alt="${p.name}" width="421" height="526">`
          : html`<div class="no-art">${p.name}</div>`}</div>
        <div class="person-text">
          <h1>${p.name}</h1>
          <p class="muted">${[p.department, p.birthday && `born ${utc(p.birthday)}`, p.birthplace, p.deathday && `died ${utc(p.deathday)}`].filter(Boolean).join(', ')}</p><br>
          ${p.biography && html`<div class="bio-block"><p class="bio clamped" id="bio">${p.biography}</p>
            <button class="link" type="button" id="bioMore" aria-expanded="false" aria-controls="bio">Read more</button></div>`}
        </div>
      </div>
      ${p.knownFor.length > 0 && row({ id: 'known', title: 'Best known for', content: p.knownFor.map((k) => card(k, acting ? k.role : null)) })}
      ${credits.length > 0 && html`<section class="row"><div class="row-head"><h2>${acting ? 'All roles' : 'All credits'}</h2></div>
        <ul class="credits" id="credits">${credits.slice(0, SHOWN).map(credit)}</ul>
        ${credits.length > SHOWN && html`<div class="more"><button class="btn" type="button" id="allCredits">Show all ${credits.length}</button></div>`}</section>`}`);

    const bio = $('#bio');
    const more = $('#bioMore');
    if (bio && bio.scrollHeight <= bio.clientHeight + 2) more.remove();
    more?.addEventListener('click', () => {
      const open = !bio.classList.toggle('clamped');
      more.textContent = open ? 'Read less' : 'Read more';
      more.setAttribute('aria-expanded', String(open));
    });
    $('#allCredits')?.addEventListener('click', (e) => {
      mount('#credits', credits.map(credit));
      e.target.parentElement.remove();
      $('#credits').children[SHOWN].querySelector('a').focus();
    });
  } catch (error) { errorState(main, error, load); }
}

await setupPage();
load();
