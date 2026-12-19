// Import frontend modules (frontend/src/**/*.js) in node tests: resolves the
// Vite aliases "@/..." and "@shared/..." and reads frontend .js files as ES
// modules (the frontend package has no "type": "module").
//
//   const { importFrontend } = require('./helpers/frontend');
//   const colors = await importFrontend('puzzles/engine/colors.js');

const path = require('path');
const { register } = require('node:module');
const { pathToFileURL } = require('url');

const ROOT = pathToFileURL(path.join(__dirname, '..', '..', '..') + path.sep).href;

let registered = false;
function registerAliases () {
  if (registered) return;
  registered = true;
  register('data:text/javascript,' + encodeURIComponent(`
const ROOT = ${JSON.stringify(ROOT)};
export async function resolve (spec, ctx, next) {
  if (spec.startsWith('@/')) return next(ROOT + 'frontend/src/' + spec.slice(2), ctx);
  if (spec.startsWith('@shared/')) return next(ROOT + 'shared/' + spec.slice(8), ctx);
  return next(spec, ctx);
}
export async function load (url, ctx, next) {
  if (url.startsWith(ROOT + 'frontend/src/') && url.endsWith('.js')) {
    const result = await next(url, { ...ctx, format: 'module' });
    return { ...result, format: 'module' };
  }
  return next(url, ctx);
}`));
}

/** @param {string} file path below frontend/src/ */
async function importFrontend (file) {
  registerAliases();
  return import(ROOT + 'frontend/src/' + file);
}

/** @param {string} file path below shared/ */
async function importShared (file) {
  return import(ROOT + 'shared/' + file);
}

module.exports = { importFrontend, importShared, ROOT };
