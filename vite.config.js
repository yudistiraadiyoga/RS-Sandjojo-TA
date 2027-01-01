import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import * as config from './src/config/projectConfig.js';
import { ALIASES, HOME, NOT_FOUND, ROUTES, canonical, findRoute } from './src/routes.js';

const LANDING = 'src/pages/landing.html';
// Folders a file can simply be dropped into, see src/data/pendingAssetsConfig.js.
const DROP_FOLDERS = ['konsep', 'renders', 'branding'];

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Every file in public/, by its address. Notes for people stay out of the site. */
function publicFiles() {
  // The server builds with Node 18.19, where directory entries have no parentPath yet.
  return readdirSync('public', { recursive: true })
    .map((file) => `/${file}`.replaceAll('\\', '/'))
    .filter((path) => !path.endsWith('.md') && statSync(`public${path}`).isFile());
}

/** A mark of the content of every file in public/, by its address. See src/utils/assets.js. */
const assetVersions = (files) =>
  Object.fromEntries(files.map((path) => [path, createHash('sha256').update(readFileSync(`public${path}`)).digest('hex').slice(0, 8)]));

/**
 * index.html and the 3D landing. The landing is written into the page at `/`, so its first picture shows
 * before any script has run. Every other route gets a copy of index.html without it: nothing of the
 * 3D model is fetched there until the visitor goes to `/`, where src/pages/landing.js adds the same markup.
 */
function pages(versions) {
  const marked = (path) => (versions[path] ? `${path}?v=${versions[path]}` : path);

  /** Fills {{project.author}} and similar markers from projectConfig.js. */
  const fill = (html) =>
    html.replace(/\{\{([\w.]+)\}\}/g, (_, path) => {
      const value = path.split('.').reduce((obj, key) => obj?.[key], config);
      if (typeof value !== 'string') throw new Error(`HTML memakai {{${path}}}, tetapi nilainya tidak ada di projectConfig.js`);
      return escapeHtml(path === 'model.poster' ? marked(value) : value);
    });

  const between = /<!-- landing -->[\s\S]*<!-- \/landing -->/;
  const withLanding = (html) => html.replace(between, () => `<!-- landing -->${readFileSync(LANDING, 'utf8')}<!-- /landing -->`);
  const preload = () => `<link rel="preload" as="fetch" crossorigin="anonymous" href="${marked(config.model.url)}" />`;

  /** The document of one route: its own title and description, and the landing only where it belongs. */
  const documentFor = (html, route) => {
    const isHome = route.path === HOME;
    return (isHome ? html : html.replace(between, '<!-- landing --><!-- /landing -->').replace(preload(), ''))
      .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(route.title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${escapeHtml(route.description ?? config.project.pageDescription)}`)
      .replace('<html lang="id"', `<html lang="id" data-page="${route.page}"`);
  };
  const routeOf = (url = HOME) => findRoute(url.split(/[?#]/)[0]) ?? NOT_FOUND;

  return {
    name: 'pages',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { originalUrl, server }) => {
        const full = fill(withLanding(html)).replace('</head>', `  ${preload()}\n</head>`);
        return server ? documentFor(full, routeOf(originalUrl)) : full;
      },
    },
    // The landing as a string, for a visitor who comes to `/` from another page.
    transform(code, id) {
      if (!id.replaceAll('\\', '/').endsWith(`${LANDING}?raw`)) return null;
      return code.replace(/\{\{[\w.]+\}\}/g, (marker) => JSON.stringify(fill(marker)).slice(1, -1));
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      const html = index.source.toString();
      index.source = documentFor(html, ROUTES[0]);
      const copies = [...ROUTES.slice(1), ...Object.entries(ALIASES).map(([path, to]) => ({ ...findRoute(to), path }))];
      copies.forEach((route) => this.emitFile({ type: 'asset', fileName: `${route.path.slice(1)}/index.html`, source: documentFor(html, route) }));
      this.emitFile({ type: 'asset', fileName: '404.html', source: documentFor(html, NOT_FOUND) });
    },
    writeBundle({ dir }) {
      DROP_FOLDERS.map((name) => resolve(dir, name, 'README.md')).filter((file) => existsSync(file)).forEach((file) => rmSync(file));
    },
    configureServer(server) {
      server.watcher.on('all', (event, file) => {
        const path = file.replaceAll('\\', '/');
        if (path.endsWith(LANDING)) server.ws.send({ type: 'full-reload' });
        // A file that was dropped in or taken away changes what the pages show.
        const dropped = DROP_FOLDERS.some((name) => path.includes(`/public/${name}/`)) && !path.endsWith('.md');
        if (dropped && (event === 'add' || event === 'unlink')) server.restart();
      });
    },
    // The preview answers a route with its own copy, as the real server does.
    configurePreviewServer(server) {
      server.middlewares.use((req, _, next) => {
        const [pathname, query] = req.url.split('?');
        if (findRoute(pathname) && canonical(pathname) !== HOME) req.url = `${pathname.replace(/\/+$/, '')}/index.html${query ? `?${query}` : ''}`;
        next();
      });
    },
  };
}

export default defineConfig(({ command, isPreview }) => {
  const files = publicFiles();
  const building = command === 'build' && !isPreview;
  const versions = building ? assetVersions(files) : {};
  return {
    plugins: [pages(versions)],
    define: {
      ...(building ? { __ASSET_VERSIONS__: versions } : {}),
      __PUBLIC_FILES__: files.filter((path) => DROP_FOLDERS.some((name) => path.startsWith(`/${name}/`))),
    },
    build: {
      // Three.js alone is larger than the default 500 kB warning; it gets its own cacheable file.
      chunkSizeWarningLimit: 700,
      rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    },
  };
});
