import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Resolves a module directory from an ESM URL, falling back to `process.cwd()` in CJS bundles. */
export function resolveModuleDir(metaUrl: string | undefined): string {
  return typeof metaUrl === 'string' && metaUrl.length > 0
    ? path.dirname(fileURLToPath(metaUrl))
    : process.cwd();
}

/** Directory containing the current module (or `process.cwd()` in bundled CJS). */
export const moduleDir = resolveModuleDir(import.meta.url);

/** Repository root path resolved consistently across ESM source, compiled dist, and CJS bundles. */
export const repoRoot =
  typeof import.meta.url === 'string' && import.meta.url.length > 0
    ? path.resolve(moduleDir, '../../..')
    : process.cwd();
