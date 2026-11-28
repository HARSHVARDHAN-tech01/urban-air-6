import fs from 'node:fs';
import path from 'node:path';
import { ESLint } from 'eslint';

const ROOT = process.cwd();
const BASELINE_PATH = path.join(ROOT, 'docs', 'quality-baseline.json');

const STRICT_RULES = {
  complexity: ['error', 10],
  'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
  'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
  'max-depth': ['error', 3],
  'max-params': ['error', 4],
};

function collectSourceFiles() {
  const dirs = ['shared/src', 'server/src', 'client/src'];
  const files = [];
  for (const rel of dirs) {
    const abs = path.join(ROOT, rel);
    const stack = [abs];
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current) continue;
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
          files.push(full);
        }
      }
    }
  }
  return files.sort();
}

function countNonBlankNonCommentLines(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  let inBlock = false;
  let count = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (inBlock) {
      if (line.includes('*/')) inBlock = false;
      continue;
    }
    if (line.startsWith('/*')) {
      if (!line.includes('*/')) inBlock = true;
      continue;
    }
    if (line.startsWith('//')) continue;
    count++;
  }
  return count;
}

async function measure() {
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfig: [
      {
        files: ['shared/src/**/*.ts', 'server/src/**/*.ts', 'client/src/**/*.{ts,tsx}'],
        rules: STRICT_RULES,
      },
    ],
  });

  const files = collectSourceFiles();
  const results = await eslint.lintFiles(files);
  const trackedRules = new Set(Object.keys(STRICT_RULES));

  let violations = 0;
  let maxFileLines = 0;
  let maxFilePath = '';
  const ruleCounts = {
    complexity: 0,
    'max-lines-per-function': 0,
    'max-lines': 0,
    'max-depth': 0,
    'max-params': 0,
  };
  const offenders = [];

  for (const r of results) {
    const rel = path.relative(ROOT, r.filePath).replace(/\\/g, '/');
    const codeLines = countNonBlankNonCommentLines(r.filePath);
    if (codeLines > maxFileLines) {
      maxFileLines = codeLines;
      maxFilePath = rel;
    }
    for (const msg of r.messages) {
      if (!msg.ruleId || !trackedRules.has(msg.ruleId)) continue;
      violations++;
      ruleCounts[msg.ruleId]++;
      offenders.push({ file: rel, line: msg.line, rule: msg.ruleId, message: msg.message });
    }
  }

  return {
    measuredAt: new Date().toISOString(),
    fileCount: files.length,
    totalViolations: violations,
    maxFileLines,
    maxFilePath,
    ruleCounts,
    offenders,
  };
}

function updateCodeQualityDoc(before, after) {
  const docPath = path.join(ROOT, 'docs', 'CODE_QUALITY.md');
  const raw = fs.readFileSync(docPath, 'utf8');
  const startTag = '<!-- EVIDENCE_QUALITY:START -->';
  const endTag = '<!-- EVIDENCE_QUALITY:END -->';
  const startIdx = raw.indexOf(startTag);
  const endIdx = raw.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return;

  const block = `
Captured via \`node scripts/measure-quality.mjs\` on \`${after.measuredAt}\` across all \`src/\` files:

| Metric | Before Phase 1 (\`${before.fileCount}\` files) | After Phase 1 (\`${after.fileCount}\` files) | Enforced Limit |
| :--- | :---: | :---: | :---: |
| Total strict rule violations | ${before.totalViolations} | ${after.totalViolations} | 0 |
| \`complexity\` violations | ${before.ruleCounts.complexity} | ${after.ruleCounts.complexity} | max 10 |
| \`max-lines-per-function\` violations | ${before.ruleCounts['max-lines-per-function']} | ${after.ruleCounts['max-lines-per-function']} | max 60 |
| \`max-lines\` violations | ${before.ruleCounts['max-lines']} | ${after.ruleCounts['max-lines']} | max 250 |
| \`max-depth\` violations | ${before.ruleCounts['max-depth']} | ${after.ruleCounts['max-depth']} | max 3 |
| \`max-params\` violations | ${before.ruleCounts['max-params']} | ${after.ruleCounts['max-params']} | max 4 |
| Largest source file (code lines) | ${before.maxFileLines} (${before.maxFilePath}) | ${after.maxFileLines} (${after.maxFilePath}) | <= 250 |
`;

  const updated = `${raw.slice(0, startIdx + startTag.length)}\n${block.trim()}\n${raw.slice(endIdx)}`;
  fs.writeFileSync(docPath, updated, 'utf8');
}

const isBaseline = process.argv.includes('--save-baseline');
const isUpdateDoc = process.argv.includes('--update-doc');
const snapshot = await measure();

if (isBaseline) {
  fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  console.log('[quality] Saved baseline:', {
    files: snapshot.fileCount,
    totalViolations: snapshot.totalViolations,
    ruleCounts: snapshot.ruleCounts,
    maxFileLines: snapshot.maxFileLines,
    maxFilePath: snapshot.maxFilePath,
  });
} else if (isUpdateDoc) {
  const before = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  updateCodeQualityDoc(before, snapshot);
  console.log('[quality] Updated docs/CODE_QUALITY.md -> violations:', snapshot.totalViolations);
} else {
  console.log(JSON.stringify(snapshot, null, 2));
}
