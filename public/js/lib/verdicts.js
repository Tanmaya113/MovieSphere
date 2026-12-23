import { html } from './html.js';
import { icon } from './icons.js';

/** MovieSphere's rating scale: four plain verdicts instead of stars. */
export const VERDICTS = [
  { key: 'trash', value: 1, label: 'Trash', hint: 'Waste of time', icon: 'trash' },
  { key: 'mehhh', value: 2.5, label: 'Mehhh', hint: 'Could be better', icon: 'meh' },
  { key: 'viewable', value: 4, label: 'Viewable', hint: 'Worth watching', icon: 'thumb' },
  { key: 'masterpiece', value: 5, label: 'Masterpiece', hint: 'Absolutely brilliant', icon: 'trophy' }
];

export const verdictFor = (rating) =>
  VERDICTS.reduce((best, v) => (Math.abs(v.value - rating) < Math.abs(best.value - rating) ? v : best));

export function verdictTag(rating) {
  if (!rating) return '';
  const v = verdictFor(rating);
  return html`<span class="verdict-tag ${v.key}">${icon(v.icon)}${v.label}</span>`;
}

/** Stacked bar with a labelled key, so meaning never depends on colour. */
export function verdictBar(counts) {
  const total = VERDICTS.reduce((sum, v) => sum + (counts[v.key] || 0), 0);
  if (!total) return '';
  return html`
    <div class="verdict-bar" aria-hidden="true">
      ${VERDICTS.filter((v) => counts[v.key]).map((v) => html`
        <span class="${v.key}" style="flex:${counts[v.key]}" title="${v.label}: ${counts[v.key]}"></span>`)}
    </div>
    <ul class="verdict-key">
      ${VERDICTS.map((v) => html`<li class="${v.key}">${icon(v.icon)}${v.label} <b class="num">${counts[v.key] || 0}</b></li>`)}
    </ul>`;
}
