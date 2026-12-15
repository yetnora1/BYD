// Photos and films live under /cars and /films. On GitHub Pages the site is served from /BYD/,
// so every media path in the data gets the build's base path in front of it.
const BASE = import.meta.env.BASE_URL; // '/' locally, '/BYD/' on GitHub Pages

export const withBase = (data) =>
  JSON.parse(JSON.stringify(data), (_, v) => (typeof v === 'string' && /^\/(cars|films)\//.test(v) ? BASE + v.slice(1) : v));
