import { trusted } from './html.js';

const PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  star: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="currentColor"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  home: '<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  bookmark: '<path d="M6.5 4h11v16.5L12 16.5l-5.5 4z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  meh: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 15.5h7M9 9.7v.2M15 9.7v.2"/>',
  thumb: '<path d="M7.5 10.5v9.5H4v-9.5zM7.5 11l4-7.5c1.6 0 2.5 1.2 2.2 2.8L13 9.5h5.3c1.3 0 2.2 1.2 1.9 2.4l-1.5 6.3c-.3 1.1-1.2 1.8-2.3 1.8H7.5"/>',
  trophy: '<path d="M7.5 4h9v6a4.5 4.5 0 0 1-9 0zM7.5 5.5H4c0 3.5 1.2 5.2 3.8 5.7M16.5 5.5H20c0 3.5-1.2 5.2-3.8 5.7M12 14.5V18M8.5 20.5h7M9.5 20.5c0-1.5 1-2.5 2.5-2.5s2.5 1 2.5 2.5"/>',
  laugh: '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 13.5h9a4.5 4.5 0 0 1-9 0zM9 9.3v.2M15 9.3v.2"/>',
  drop: '<path d="M12 3.5c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 2.5-6.3 6-10.5z"/>',
  ghost: '<path d="M5.5 20.5V11a6.5 6.5 0 0 1 13 0v9.5l-2.2-1.7-2.1 1.7-2.2-1.7-2.2 1.7-2.1-1.7zM9.5 10.5v.3M14.5 10.5v.3"/>',
  rocket: '<path d="M9 15c-1-5 2-10 10.5-10.5C19 13 14 16 9 15zM9.5 10H6l-2.5 4 4 .500M14 14.5V18l-4 2.5-.5-4M5 19l2-2"/><circle cx="14.5" cy="9.5" r="1.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  family: '<circle cx="8" cy="7.5" r="3"/><circle cx="17" cy="11" r="2.2"/><path d="M2.5 20c.5-4 2.5-6 5.5-6s5 2 5.5 6M14.5 16c3.5-1.5 6 .5 7 4"/>',
  puzzle: '<path d="M9.7 9a2.5 2.5 0 1 1 3.8 2.2c-1 .6-1.5 1.2-1.5 2.3M12 17v.2"/><circle cx="12" cy="12" r="8.5"/>',
  shuffle: '<path d="M4 7h3.5l8 10H20M4 17h3.5l2.5-3.1M13.5 9.1 15.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>'
};

export const icon = (name) => trusted(
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`
);

/** The clapperboard from the MovieSphere logo. */
export const logoMark = trusted(
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2.5 9.3 27.3 4.2c1.2-.2 2 .4 2.2 1.5l.4 2.2L2.5 13.6z" fill="#22bbea"/><path d="M2.5 15h27.5v10.5a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5z" fill="#22bbea"/><path d="M13.8 17.6v7.2l5.8-3.6z" fill="#050b16"/></svg>'
);
