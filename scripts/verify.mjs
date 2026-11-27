import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const skipAudit = process.argv.includes('--skip-audit');
const skipCoverage = process.argv.includes('--skip-coverage');

function run(cmd) {
  console.log(`\n[verify] > ${cmd}`);
  execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
}

function checkTrackedRepoCleanliness() {
  const tracked = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);

  const forbidden = tracked.filter(
    (file) =>
      file === '.env' ||
      file.startsWith('node_modules/') ||
      file.includes('/node_modules/') ||
      file.startsWith('dist/') ||
      file.includes('/dist/') ||
      file.startsWith('coverage/') ||
      file.includes('/coverage/'),
  );

  if (forbidden.length > 0) {
    throw new Error(`Forbidden build/secret artifacts tracked in git: ${forbidden.join(', ')}`);
  }

  const objOut = execSync('git count-objects -vH', { cwd: ROOT, encoding: 'utf8' });
  const sizeLines = objOut
    .split(/\r?\n/)
    .filter((l) => l.startsWith('size:') || l.startsWith('size-pack:'))
    .join(' | ');
  console.log(`[verify] Git object size check: ${sizeLines}`);

  const objRaw = execSync('git count-objects -v', { cwd: ROOT, encoding: 'utf8' });
  const getKb = (prefix) => {
    const match = objRaw.match(new RegExp(`^${prefix}:\\s*(\\d+)`, 'm'));
    return match?.[1] ? Number(match[1]) : 0;
  };
  const totalKb = getKb('size') + getKb('size-pack');
  const maxKb = 8 * 1024;
  if (totalKb > maxKb) {
    throw new Error(`Repository object store (${totalKb} KiB) exceeds 8 MB limit (${maxKb} KiB).`);
  }
}

function measureInitialBundle() {
  const indexHtmlPath = path.join(ROOT, 'client/dist/index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const assetRefs = Array.from(
    html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g),
    (m) => m[1],
  ).filter(Boolean);

  let totalGzipBytes = 0;
  const breakdown = [];
  for (const ref of assetRefs) {
    const filePath = path.join(ROOT, 'client/dist', ref.replace(/^\//, ''));
    const buf = fs.readFileSync(filePath);
    const gz = zlib.gzipSync(buf).length;
    totalGzipBytes += gz;
    breakdown.push({
      file: ref,
      rawKb: Number((buf.length / 1024).toFixed(2)),
      gzipKb: Number((gz / 1024).toFixed(2)),
    });
  }

  const totalGzipKb = Number((totalGzipBytes / 1024).toFixed(2));
  console.log('[verify] Initial client JS+CSS assets:', breakdown);
  console.log(`[verify] Total initial gzipped JS+CSS: ${totalGzipKb} KB (limit <= 100.00 KB)`);

  if (totalGzipKb > 100) {
    throw new Error(`Initial client bundle ${totalGzipKb} KB gzipped exceeds 100 KB budget.`);
  }
}

function checkCoverageReports() {
  for (const ws of ['shared', 'server', 'client']) {
    const summaryPath = path.join(ROOT, ws, 'coverage/coverage-summary.json');
    if (!fs.existsSync(summaryPath)) {
      throw new Error(`Missing coverage summary for workspace "${ws}" at ${summaryPath}`);
    }
    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
    const total = summary.total;
    for (const metric of ['lines', 'branches', 'functions', 'statements']) {
      const pct = Number(total?.[metric]?.pct ?? 0);
      if (pct < 90) {
        throw new Error(`Workspace "${ws}" ${metric} coverage ${pct}% is below 90% threshold.`);
      }
    }
    console.log(
      `[verify] Coverage ${ws}: stmts=${total.statements.pct}% branch=${total.branches.pct}% funcs=${total.functions.pct}% lines=${total.lines.pct}%`,
    );
  }
}

function runCleanCloneCheck() {
  console.log(
    '\n[verify] Checking clean-clone typecheck & tests with all dist/ folders deleted...',
  );
  for (const ws of ['shared', 'server', 'client']) {
    fs.rmSync(path.join(ROOT, ws, 'dist'), { recursive: true, force: true });
  }
  run('npm run typecheck');
  run('npm test');
}

checkTrackedRepoCleanliness();
run('npm run lint');
run('npm run format:check');
runCleanCloneCheck();
run('npm run build');
run('npm run typecheck');
run('npm run typecheck:api');
measureInitialBundle();
if (!skipCoverage) {
  run('npm run test:coverage');
  checkCoverageReports();
} else {
  checkCoverageReports();
}
if (!skipAudit) {
  run('npm audit --omit=dev --audit-level=moderate');
}
console.log('\n[verify] ALL VERIFICATION GATES PASSED.');
