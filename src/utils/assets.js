// Filled in by vite.config.js for a build. The dev server and Node scripts use the plain addresses.
const VERSIONS = typeof __ASSET_VERSIONS__ === 'undefined' ? {} : __ASSET_VERSIONS__;

/**
 * Address of a file in public/ with a mark of its content. The browser may then keep it for good,
 * and files that belong together can never come from two different versions of the site.
 */
export const asset = (path) => (VERSIONS[path] ? `${path}?v=${VERSIONS[path]}` : path);
