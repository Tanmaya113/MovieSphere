import { $$ } from '../lib/html.js';
import { api } from '../lib/api.js';
import { setupPage } from '../lib/ui.js';

setupPage();

// The address is a server setting, so changing it needs no edits to the pages.
api.contact().then((email) => {
  if (!email) return;
  for (const link of $$('[data-contact]')) {
    link.href = `mailto:${email}`;
    link.textContent = email;
  }
}).catch(() => { /* the general wording stays */ });
