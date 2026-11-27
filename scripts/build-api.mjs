import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'server', 'dist');
const BUNDLE_PATH = path.join(OUT_DIR, 'api-bundle.cjs');
const DTS_PATH = path.join(OUT_DIR, 'api-bundle.d.cts');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  await esbuild.build({
    entryPoints: [path.join(ROOT, 'server', 'src', 'vercel.ts')],
    outfile: BUNDLE_PATH,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    sourcemap: false,
    minify: false,
    alias: {
      '@airwise/shared': path.join(ROOT, 'shared', 'src', 'index.ts'),
      '@airwise/shared/schemas': path.join(ROOT, 'shared', 'src', 'schemas.ts'),
    },
    define: {
      'import.meta.url': 'undefined',
    },
  });

  const dts = [
    "import type { Express } from 'express';",
    '',
    'export declare function createApp(): Express;',
    'declare const app: Express;',
    'export default app;',
    '',
  ].join('\n');

  fs.writeFileSync(DTS_PATH, dts, 'utf8');
  console.log(
    `[build-api] Bundled self-contained serverless handler -> ${path.relative(ROOT, BUNDLE_PATH)}`,
  );
}

main().catch((err) => {
  console.error('[build-api] Failed:', err);
  process.exit(1);
});
