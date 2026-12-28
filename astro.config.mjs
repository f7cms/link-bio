// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set by the GitHub Pages workflow; a project site lives under /<repo>/.
  site: process.env.ASTRO_SITE,
  base: process.env.ASTRO_BASE || '/',
  compressHTML: true,
  // Link previews and video thumbnails come from other sites; they are downloaded and converted to WebP at build time.
  image: { remotePatterns: [{ protocol: 'https' }] },
  server: { host: '127.0.0.1' },
  // The dev toolbar sits over the bottom of the page, where the docked main action lives.
  devToolbar: { enabled: false },
});
