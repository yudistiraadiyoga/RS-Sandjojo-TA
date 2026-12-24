import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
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

/** A mark of the content of every file in public/, by its address. See src/utils/assets.js. */
function assetVersions() {
  // The server builds with Node 18.19, where directory entries have no parentPath yet.
  const files = readdirSync('public', { recursive: true }).map((file) => `public/${file}`.replaceAll('\\', '/')).filter((path) => statSync(path).isFile());
  return Object.fromEntries(
    files.map((path) => [path.slice('public'.length), createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 8)])
  );
}

/** Starts the download of the 3D model together with the page, and marks the addresses in index.html. */
const earlyModel = (versions) => {
  const marked = (path) => (versions[path] ? `${path}?v=${versions[path]}` : path);
  return {
    name: 'early-model',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => ({
        html: html.replaceAll(`"${config.model.poster}"`, `"${marked(config.model.poster)}"`),
        tags: [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: marked(config.model.url) }, injectTo: 'head' }],
      }),
    },
  };
};

export default defineConfig(({ command, isPreview }) => {
  const versions = command === 'build' && !isPreview ? assetVersions() : {};
  return {
    plugins: [projectText, earlyModel(versions)],
    define: command === 'build' && !isPreview ? { __ASSET_VERSIONS__: versions } : {},
    build: {
      // Three.js alone is larger than the default 500 kB warning; it gets its own cacheable file.
      chunkSizeWarningLimit: 700,
      rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    },
  };
});
