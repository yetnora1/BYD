import { defineConfig } from 'vite';

// `npm run build:pages` builds for GitHub Pages, where the site lives at /BYD/
export default defineConfig(({ mode }) => ({ base: mode === 'pages' ? '/BYD/' : '/' }));
