import { defineConfig } from 'vite';
import * as config from './src/config/projectConfig.js';

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Fills {{project.shortName}} and similar markers in index.html from projectConfig.js. */
const projectText = {
  name: 'project-text',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/\{\{([\w.]+)\}\}/g, (_, path) => {
        const value = path.split('.').reduce((obj, key) => obj?.[key], config);
        if (typeof value !== 'string') throw new Error(`index.html memakai {{${path}}}, tetapi nilainya tidak ada di projectConfig.js`);
        return escapeHtml(value);
      }),
  },
};

export default defineConfig({
  plugins: [projectText],
  build: {
    // Three.js alone is larger than the default 500 kB warning; it gets its own cacheable file.
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
});
