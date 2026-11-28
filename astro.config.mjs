// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  // Set by the GitHub Pages workflow; a project site lives under /<repo>/.
  site: process.env.ASTRO_SITE,
  base: process.env.ASTRO_BASE || '/',
  vite: {
    plugins: [tailwindcss()]
  }
});
