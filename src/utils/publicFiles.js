// Filled in by vite.config.js with the files in public/konsep, public/renders and public/branding.
const FILES = typeof __PUBLIC_FILES__ === 'undefined' ? [] : __PUBLIC_FILES__;

const IMAGE = /\.(webp|avif|jpe?g|png|svg)$/i;
const stem = (path) => path.replace(/\.[a-z]+$/i, '').toLowerCase();

/**
 * Address of an image that is expected at `expected`, such as 'public/konsep/zoning.webp', or null while
 * it is not there yet. Any image type will do, so a .jpg can stand where a .webp was asked for.
 */
export function findPublic(expected) {
  const wanted = stem(expected.replace(/^public/, ''));
  return FILES.find((path) => IMAGE.test(path) && stem(path) === wanted) ?? null;
}
