// Lint only what changed (`pnpm check`).
//
// ESLint can remember its answer for each file and skip the files that have
// not changed. That is only right while everything else an answer depends on
// is the same, so the memory lives in a folder named after a hash of it:
//   - the lockfile (a new ESLint, plugin or preset can answer differently),
//   - the ESLint config files,
//   - the list of files under app/ (@next/next/no-html-link-for-pages asks
//     whether a page exists, so adding a page can change the answer for a file
//     nobody touched),
//   - the Node version.
// Any of those changes and the next check lints everything again. The folder is
// in node_modules, so it is never committed and a fresh clone starts empty.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const PREFIX = 'eslint-check-';

/** Every file under a folder, as sorted paths from `root`, whatever the OS. */
function listFiles(dir, root) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath ?? entry.path, entry.name)).split(sep).join('/'))
    .sort();
}

/** The hash of everything a lint answer depends on besides the file itself. */
export function lintKey(root, appDir, node = process.version) {
  const hash = createHash('sha256').update(node);
  const add = (name, body) => hash.update(`\0${name}\0`).update(body);
  for (const file of [
    'pnpm-lock.yaml',
    'eslint.config.mjs',
    ...listFiles(join(root, 'packages/config/eslint'), root),
    `${appDir}/eslint.config.mjs`,
  ]) {
    const path = join(root, file);
    add(file, existsSync(path) ? readFileSync(path) : '(none)');
  }
  for (const file of listFiles(join(root, appDir, 'app'), root)) add(file, '');
  return hash.digest('hex').slice(0, 16);
}

/** ESLint's flags for this app, and a clear-out of folders with an old key. */
export function lintCacheArgs(root, appDir) {
  const folder = `${PREFIX}${lintKey(root, appDir)}`;
  const parent = join(root, appDir, 'node_modules/.cache');
  if (existsSync(parent)) {
    for (const name of readdirSync(parent)) {
      if (name.startsWith(PREFIX) && name !== folder) rmSync(join(parent, name), { recursive: true, force: true });
    }
  }
  // content, not metadata: a checkout or a rebase rewrites file times.
  // The path is from the app's folder, which ESLint runs in, so a checkout
  // under a folder with a space in its name works on Windows too.
  return ['--cache', '--cache-strategy', 'content', '--cache-location', `node_modules/.cache/${folder}/cache`];
}
