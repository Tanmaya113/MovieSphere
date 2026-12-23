import { $, $$ } from './html.js';

export function showMessage(form, message, kind = 'error') {
  const box = $('[data-message]', form);
  box.className = kind === 'error' ? 'form-error' : 'form-ok';
  box.textContent = message;
  box.hidden = !message;
}

function setFieldError(input, message) {
  const field = input.closest('.field');
  let note = $('.field-error', field);
  if (!message) {
    note?.remove();
    input.removeAttribute('aria-invalid');
    return;
  }
  if (!note) {
    note = document.createElement('p');
    note.className = 'field-error';
    note.id = `${input.id}-error`;
    field.append(note);
  }
  note.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', note.id);
}

/**
 * Validates, submits and reports errors beside the fields.
 * `rules` maps input names to functions returning an error message or nothing.
 */
export function setupForm(form, rules, submit) {
  const check = (name) => {
    const message = rules[name](form.elements[name].value, form, form.elements[name]);
    setFieldError(form.elements[name], message);
    return !message;
  };
  form.noValidate = true;
  form.addEventListener('input', (e) => {
    if (rules[e.target.name] && e.target.getAttribute('aria-invalid')) check(e.target.name);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage(form, '');
    const bad = Object.keys(rules).filter((name) => !check(name));
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    const button = $('button:not([type=button])', form);
    button.disabled = true;
    try { await submit(Object.fromEntries(new FormData(form))); } catch (error) { showMessage(form, error.message); }
    button.disabled = false;
  });
  for (const toggle of $$('[data-reveal]', form)) {
    toggle.addEventListener('click', () => {
      const input = $('input', toggle.parentElement);
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggle.textContent = reveal ? 'Hide' : 'Show';
      toggle.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    });
  }
}

export const required = (message) => (value) => (value.trim() ? '' : message);
export const email = (value) => (/^\S+@\S+\.\S+$/.test(value.trim()) ? '' : 'Enter an email address like name@example.com.');
export const newPassword = (value) => (value.length >= 8 ? '' : 'Use at least 8 characters.');
export const ticked = (message) => (value, form, input) => (input.checked ? '' : message);
export const matches = (other) => (value, form) => (value === form.elements[other].value ? '' : 'The two passwords don’t match.');
