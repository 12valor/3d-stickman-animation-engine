const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const engine = path.resolve(__dirname, '..');
const repository = fs.realpathSync(path.resolve(engine, '../../../..'));
const mount = '__episode__';

function inside(root, candidate) {
  const relative = path.relative(root, candidate);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
}

// Resolve an existing ancestor too, so a future file under a junction follows its true location.
function canonical(candidate) {
  try {
    return fs.realpathSync(candidate);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const parent = path.dirname(candidate);
    if (parent === candidate) return candidate;
    return path.join(canonical(parent), path.basename(candidate));
  }
}

function outsideRepository(candidate) {
  const resolved = canonical(path.resolve(candidate));
  if (inside(repository, resolved)) throw new Error('Episode files must be outside the Git repository: ' + resolved);
  return resolved;
}

function productionHome() {
  return outsideRepository(process.env.STICKMAN_PRODUCTIONS_DIR || path.join(os.homedir(), 'Stickman Productions'));
}

function fileWithin(root, name) {
  const base = fs.realpathSync(root);
  const candidate = path.resolve(base, name);
  if (!inside(base, candidate)) return null;
  try {
    const actual = fs.realpathSync(candidate);
    return inside(base, actual) && fs.statSync(actual).isFile() ? actual : null;
  } catch {
    return null;
  }
}

function resolveRenderRequest(url, episodeRoot) {
  let parts;
  try {
    parts = decodeURIComponent(url.split('?')[0]).split(/[\\/]/).filter(Boolean);
  } catch {
    return null;
  }
  if (parts.some(part => part.startsWith('.'))) return null;
  if (parts[0] === mount) return episodeRoot ? fileWithin(episodeRoot, parts.slice(1).join('/')) : null;
  if (parts[0] === 'out') return null;
  return fileWithin(engine, parts.join('/'));
}

module.exports = { engine, repository, mount, outsideRepository, productionHome, fileWithin, resolveRenderRequest };
