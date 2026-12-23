/**
 * Tagged template that escapes every value, so names and reviews written by
 * other people can never become markup.
 *
 *   html`<p>${userText}</p>`        escaped
 *   html`<ul>${items.map(...)}</ul>` nested html`` results are kept as markup
 */
class Markup {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function render(value) {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false || value === true) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));

/** Only for markup written in this codebase, such as the icons. */
export const trusted = (markup) => new Markup(markup);

export function mount(target, markup) {
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  element.innerHTML = render(markup);
  return element;
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
