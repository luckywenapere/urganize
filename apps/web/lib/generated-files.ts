// Files written by a generator, not by hand (#1589). Source-scanning guards
// skip them: types/database.ts names every table, which is not "touching" it.
const GENERATED = ['types/database.ts'];

/** True for a generated file, given its path in any form (absolute or relative, / or \). */
export function isGeneratedSource(path: string): boolean {
  const posix = path.split('\\').join('/');
  return GENERATED.some((file) => posix === file || posix.endsWith(`/${file}`));
}
